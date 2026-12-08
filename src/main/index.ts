import { join } from 'node:path';
import { app, BrowserWindow, globalShortcut, ipcMain, session, type WebContents } from 'electron';
import * as clip from './clipboard';
import { createClientContent } from './client-content';
import { isKrunkerOrigin } from '../krunker/constants';
import { gameFontBase64 } from './game-font';
import { BRANDING } from '../shared/branding';
import { IPC } from '../shared/ipc';
import { DEFAULT_CONFIG, type AppConfig, type HotkeyAction } from '../shared/config';
import { ESCAPE_ACCELERATORS, stepEscape, stillHolding, wantEscapeShortcut } from '../shared/escape-lock';
import { findAction } from '../shared/keybind';
import { ConfigStore } from './config/store';
import { hotkeyLock } from './hotkey-lock';
import { registerHandlers } from './ipc/handlers';
import { ServerPinger } from './net/ping';
import { RankedQueue, type QueueState } from './ranked/queue';
import { createRankedWindow, type RankedWindow } from './ranked/window';
import { normaliseToken, rankedMapLabel, rankedRegionLabel } from '../shared/ranked';
import { installRequestFilter, type RequestFilter } from './net/request-filter';
import { refreshKillPacks, retireKillPacks, setAsideCopiedPacks } from './killpack-install';
import { resolveSoundpackRequest, SOUNDPACK_CATALOG, soundSwapActive } from './soundpacks';
import { resolveKillPackFile } from './killsounds';
import { appPaths, ensureUserDirs, killPackDirs, migrateUserData } from './paths';
import { createProtocolInbox, registerProtocolClient } from './protocol';
import { findProtocolUrl } from '../shared/protocol';
import { applySwitches, computeSwitches, gpuEnvironment } from './platform/flags';
import { browserUserAgent } from './platform/user-agent';
import { loadThemes, watchThemes } from './themes';
import {
  buildSwapIndex,
  resolveSwapUrl,
  scanSwapDir,
  type SwapIndex,
  EMPTY_SWAP_INDEX,
} from './swapper';
import { handleSwapProtocol, registerSwapScheme, SwapServer } from './swapper/protocol';
import { createMainWindow } from './window';
import { canUpdate, createUpdater } from './updater';

// ── Identity ──
// Has to happen before getPath('userData'), which is derived from the app
// name, and before the first window, or Windows taskbar pins won't stick.
// (The model id is Windows-only; Electron ignores it elsewhere.)
app.setName(BRANDING.userDataDirName);
app.setAppUserModelId(BRANDING.appId);

// Drop `<app>/<version>` and `Electron/<version>` from the UA. Those are what
// the bot check in front of krunker.io flags, and getting flagged means a
// verification page on every launch. After setName (the app token is built
// from it), before the first request goes out.
app.userAgentFallback = browserUserAgent(app.userAgentFallback);

const log = (...args: unknown[]): void => console.log(BRANDING.logPrefix, ...args);

// Renaming the product moves %APPDATA%. Before appPaths(), which is the first
// thing to resolve userData and so the first thing to create it.
const migratedFrom = migrateUserData(
  BRANDING.legacyUserDataDirNames,
  BRANDING.userDataDirName,
);
if (migratedFrom !== null) log(`migrated settings from "${migratedFrom}"`);

const paths = appPaths();
const config = new ConfigStore<AppConfig>({
  filePath: paths.config,
  defaults: DEFAULT_CONFIG,
  onError: (err) => console.error(BRANDING.logPrefix, 'config write failed:', err),
});

// ── Chromium switches ──
// Module load, not whenReady. Chromium reads its command line during early C++
// startup and silently ignores anything appended after that.
applySwitches(
  app.commandLine,
  computeSwitches(config.get('performance'), config.get('advanced'), process.platform),
);
// The GPU process's environment is ours when Chromium starts it, so this has
// to land now too. See gpuEnvironment.
Object.assign(process.env, gpuEnvironment(config.get('performance'), process.platform, process.env));

// Custom schemes must also be declared before ready.
registerSwapScheme();

// And the one Windows hands us links on. Installed builds get this from the
// installer; this covers the portable exe and a registration since taken over.
registerProtocolClient(log);

/**
 * Where a `nmnez://` link waits for a page to act on it.
 *
 * Built here rather than in `start()` because a link can arrive before the
 * window exists: Windows starts a second instance to deliver one, and the
 * `second-instance` handler below fires whether or not we are ready yet.
 */
const protocolInbox = createProtocolInbox(log);

let mainWindow: BrowserWindow | null = null;
const swapServer = new SwapServer();
let swapIndex: SwapIndex = EMPTY_SWAP_INDEX;
/**
 * The network filter, kept so its URL patterns can be rebuilt.
 *
 * They cover only what is switched on, so anything that changes that has to
 * say so: a feature toggle, or a rescan that finds the first swap file.
 */
let requestFilter: RequestFilter | null = null;
let disposeThemeWatch: (() => void) | null = null;

// ── Ranked queue ──
// Main owns the socket, not a page, so closing or reloading the game window
// doesn't drop you out of the queue. That's the whole reason to queue
// externally and the one thing Krunker's own queue can't do.
let rankedWindow: RankedWindow | null = null;
let rankedToken = '';

const rankedQueue = new RankedQueue({
  onState: (state) => pushRankedState(state),
  onMatch: (mapId, region) => {
    // Bring the window forward. Ten minutes of doing something else is the
    // reason to queue externally in the first place.
    rankedWindow?.focus();
    log(`ranked match: ${rankedMapLabel(mapId)} in ${rankedRegionLabel(region)}`);
  },
});

/**
 * The last state pushed, so a page that has just reloaded can ask for it.
 *
 * Kept here rather than recomputed, because the labels are decorated on the
 * way out and a reader wants exactly what the last push carried.
 */
let lastRankedState: Record<string, unknown> = { status: 'idle' };

/** Decorate raw state with labels the window can render directly. */
function pushRankedState(state: QueueState): void {
  const ranked = config.get('ranked');
  const decorated: Record<string, unknown> = {
    ...state,
    regions: ranked.regions,
  };

  if (state.status === 'matched') {
    decorated['mapLabel'] = rankedMapLabel(state.mapId);
    decorated['regionLabel'] = rankedRegionLabel(state.region);
  }
  if (state.status === 'error') {
    decorated['message'] =
      state.code === 'NO_TOKEN'
        ? 'Not signed in. Open Krunker and log in first'
        : state.code === 'NO_SELECTION'
          ? 'Pick at least one map and region in settings'
          : `Queue error: ${state.code}`;
  }

  rankedWindow?.send(IPC.rankedState, decorated);
  // The game page shows the same queue inline, so it gets the same state.
  // Both can be open at once and neither owns the queue.
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(IPC.rankedState, decorated);
  }
  lastRankedState = decorated;
}

// ── Self-update ──
// Checked once, a little after launch, so it never competes with the game
// loading. The prompt is the renderer's job; main only fetches and installs.
/**
 * Long enough to be off the startup path, short enough that the answer is
 * usually waiting by the time the menu is up. The renderer asks for the
 * result when it is ready, so there is no race to lose.
 */
const UPDATE_CHECK_DELAY_MS = 250;
/**
 * And again on a slow loop, because a client left open all evening should
 * still hear about a release published while it was running.
 */
const UPDATE_RECHECK_MS = 20 * 60 * 1000;

const updater = createUpdater({
  log,
  onState: (state) => {
    const contents = mainWindow?.webContents;
    if (!contents || contents.isDestroyed()) return;
    try {
      contents.send(IPC.updateState, state);
    } catch {
      /* frame gone */
    }
  },
});

const pinger = new ServerPinger({
  onSample: (ms) => {
    const contents = mainWindow?.webContents;
    // The frame can go away mid-navigation while the window survives, and
    // send() throws when it has.
    if (!contents || contents.isDestroyed()) return;
    try {
      contents.send(IPC.serverPing, ms);
    } catch {
      /* frame gone */
    }
  },
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    // Opening a nmnez:// link starts a second copy of the client, which gets
    // as far as failing to take the lock and hands us its command line on the
    // way out. That command line is the link.
    protocolInbox.offer(findProtocolUrl(argv));

    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(start).catch((err: unknown) => {
    console.error(BRANDING.logPrefix, 'startup failed:', err);
    app.quit();
  });
}

function start(): void {
  ensureUserDirs(paths);

  if (config.get('features').resourceSwapper) rescanSwap();
  handleSwapProtocol(swapServer);

  const packDirs = killPackDirs(paths);
  requestFilter = installRequestFilter(session.defaultSession, {
    getFeatures: () => config.get('features'),
    // Served over the swapper's scheme, which answers the ranges audio is
    // loaded in. Ids are only minted for files this found, as for swaps.
    resolveKillPack: (url) => {
      const file = resolveKillPackFile(url, packDirs);
      return file === null ? null : swapServer.urlFor(file);
    },
    // Also over the swapper's scheme, for the same reason: Howler loads the
    // game's sounds in ranges too.
    resolveSoundpack: (url) => {
      const file = resolveSoundpackRequest(url, () => config.get('visuals'), paths.soundpacks);
      return file === null ? null : swapServer.urlFor(file);
    },
    soundpacksActive: () => soundSwapActive(config.get('visuals'), paths.soundpacks),
    resolveSwap: (url) => resolveSwapUrl(url, swapIndex, (abs) => swapServer.urlFor(abs)),
    swapFileCount: () => swapIndex.size,
    onGameSocket: (host, port) => {
      if (config.get('ui').realPing) pinger.setTarget(host, port);
      else pinger.reset();
    },
  });

  // Downloaded kill streak packs a release has since fixed, fetched again in
  // the background. Nothing waits on it: the old files play until it is done.
  // First, copies of our own old packs in the user's folder move out of the
  // way of the current ones, and packs that are now a theme of another go.
  setAsideCopiedPacks(paths.killPacks, paths.replacedKillPacks, log);
  retireKillPacks(paths.installedKillPacks, log);
  void refreshKillPacks(paths.installedKillPacks, log);
  // And soundpacks, which update the same way.
  void refreshKillPacks(paths.soundpacks, log, undefined, SOUNDPACK_CATALOG);

  mainWindow = createMainWindow({ config });

  // The team's badges and settings library. After the window, so it runs
  // while the game loads rather than in front of it; the page asks for it
  // once it is up and waits on the fetch if it has not settled yet.
  const clientContent = createClientContent({
    bundledPath: join(app.getAppPath(), 'assets', 'content', 'client.json'),
    cachePath: paths.clientContentCache,
    screenshotsDir: join(app.getAppPath(), 'assets', 'content', 'screenshots'),
    imageCacheDir: paths.contentImages,
    // Under `npm start` the bundled copy is the repo's file being edited.
    preferBundled: !app.isPackaged,
    log,
  });
  clientContent.start();

  // A cold start from a link carries it on our own command line rather than
  // through second-instance. Offered after attach, so it has somewhere to go.
  protocolInbox.attach(mainWindow);
  protocolInbox.offer(findProtocolUrl(process.argv));

  registerHandlers({
    ipcMain,
    config,
    paths,
    getWindow: () => mainWindow,
    log,
    rescanSwap,
    refreshRequestFilter: () => requestFilter?.refresh(),
    updater,
    clientContent: () => clientContent.get(),
    contentImage: (name) => clientContent.image(name),
  });

  installHotkeys(mainWindow.webContents);
  installRankedIpc();
  installEscapeLockIpc();
  {
    // Focus is half of when Escape may be taken at the OS level: the moment
    // the game is not the focused window, the shortcut has to go.
    const contents = mainWindow.webContents;
    mainWindow.on('focus', () => syncEscapeShortcut(contents));
    mainWindow.on('blur', () => syncEscapeShortcut(contents));
    mainWindow.on('closed', () => releaseEscapeShortcut());
  }

  if (config.get('updates').autoCheck && canUpdate()) {
    setTimeout(() => updater.check(false), UPDATE_CHECK_DELAY_MS).unref();
    setInterval(() => updater.check(false), UPDATE_RECHECK_MS).unref();
  }

  // Edit a stylesheet in a text editor and it shows up in-game on save. A
  // theme is just a <style> element, so there's nothing to reload.
  disposeThemeWatch = watchThemes(paths.themes, () => {
    const contents = mainWindow?.webContents;
    if (!contents || contents.isDestroyed()) return;
    contents.send(IPC.themesChanged, loadThemes(paths.themes));
  });

  // Recover from a renderer crash rather than leaving a blank window up.
  mainWindow.webContents.on('render-process-gone', (_e, details) => {
    console.error(BRANDING.logPrefix, 'renderer gone:', details.reason);
    if (details.reason !== 'clean-exit' && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.reload();
    }
  });

  log('ready');
}

/**
 * Straight `ipcMain.on` rather than the origin-checked registry, because two
 * of these come from our own queue window and it has no Krunker origin to
 * check against. The channels the game page uses still verify the sender.
 */
/**
 * What each page last said about Escape, and whether a press is being taken.
 * Per WebContents so a second window can never take the game's keys.
 */
interface EscapeState {
  pageLocked: boolean;
  /** When the current taken press last heard from its key; null when none. */
  holdingSince: number | null;
}

const escapeState = new WeakMap<WebContents, EscapeState>();
const NO_ESCAPE: EscapeState = { pageLocked: false, holdingSince: null };

/** Whose Escape the OS shortcut is currently taking, if anyone's. */
let escapeShortcutOwner: WebContents | null = null;
/** Which of ESCAPE_ACCELERATORS the OS actually let us have, to give back. */
let escapeShortcutsHeld: string[] = [];

function installEscapeLockIpc(): void {
  ipcMain.on(IPC.escapeReleasesLock, (event, value: unknown) => {
    // A page that is not the game has no business deciding what Escape does.
    if (!isKrunkerOrigin(event.senderFrame?.url ?? '')) return;
    const prev = escapeState.get(event.sender) ?? NO_ESCAPE;
    const locked = value === true;
    // Taking the mouse again means any earlier press is long over.
    escapeState.set(event.sender, { pageLocked: locked, holdingSince: locked ? null : prev.holdingSince });
    syncEscapeShortcut(event.sender);
  });
}

/**
 * Take Escape at the OS level exactly while the game holds the mouse and is
 * the focused window, and not a moment longer. See shared/escape-lock.ts for
 * why before-input-event is too late.
 */
function syncEscapeShortcut(contents: WebContents): void {
  const win = contents.isDestroyed() ? null : BrowserWindow.fromWebContents(contents);
  const want = wantEscapeShortcut({
    pageLocked: (escapeState.get(contents) ?? NO_ESCAPE).pageLocked,
    focused: win !== null && !win.isDestroyed() && win.isFocused(),
  });

  if (want && escapeShortcutOwner === null) {
    // Each one is false if something else on the machine already holds that
    // combination, or Windows keeps it for itself. The rest still work, and
    // the before-input-event path is still there, so a missing one is a
    // slower Escape rather than a broken one.
    for (const accelerator of ESCAPE_ACCELERATORS) {
      if (globalShortcut.register(accelerator, () => takeEscape(contents))) {
        escapeShortcutsHeld.push(accelerator);
      }
    }
    if (escapeShortcutsHeld.length > 0) escapeShortcutOwner = contents;
  } else if (!want && escapeShortcutOwner !== null) {
    releaseEscapeShortcut();
  }
}

function releaseEscapeShortcut(): void {
  if (escapeShortcutOwner === null) return;
  for (const accelerator of escapeShortcutsHeld) globalShortcut.unregister(accelerator);
  escapeShortcutsHeld = [];
  escapeShortcutOwner = null;
}

/**
 * Let go of the mouse for an Escape the OS took, before its keyUp can arrive.
 *
 * The shortcut only takes the keyDown. The keyUp still reaches the window, and
 * Electron hands every Escape event, keyUp included, to Chrome's exclusive
 * access manager before anything else sees it. If the browser still counts the
 * mouse as locked when that keyUp lands, it releases the lock as the user
 * escaping and starts the same 1250ms refusal this exists to avoid.
 *
 * Asking the page to release it was a race against that keyUp: main to the
 * renderer, a turn of Krunker's busy main thread, and back to the browser, all
 * before a quick tap comes back up. A tap that lost it was the one slow click
 * in every four or five.
 *
 * Taking page focus away does it here and now instead. Blurring the web view
 * unlocks the pointer synchronously on the way to Electron's LostPointerLock,
 * which clears the locked state with no refusal attached, the same route
 * Alt-Tab takes and the reason Alt-Tab always clicked straight back in.
 * WM_HOTKEY is posted at keyDown, so this runs before the keyUp is read. Focus
 * goes straight back, and the native window never loses it.
 *
 * The page is still asked as well, in case the lock is somewhere a blur does
 * not reach. Releasing an already released lock does nothing.
 */
function takeEscape(contents: WebContents): void {
  if (contents.isDestroyed()) return;
  const prev = escapeState.get(contents) ?? NO_ESCAPE;
  // The OS took the keyDown, so before-input-event never saw it. Mark the
  // press held, so its repeats and keyUp -- which reach the window once the
  // shortcut is unregistered -- are taken with it.
  escapeState.set(contents, { ...prev, holdingSince: Date.now() });

  const win = BrowserWindow.fromWebContents(contents);
  if (win && !win.isDestroyed()) {
    win.blurWebView();
    win.focusOnWebView();
  }
  contents.send(IPC.releasePointerLock);
}

function installRankedIpc(): void {
  ipcMain.on(IPC.rankedToken, (event, token: unknown) => {
    // Only the real game page may hand us an auth token.
    const url = event.senderFrame?.url ?? '';
    if (!isKrunkerOrigin(url)) return;
    if (typeof token !== 'string') return;
    rankedToken = normaliseToken(token);
  });

  ipcMain.on(IPC.rankedOpen, (event) => {
    const url = event.senderFrame?.url ?? '';
    if (!isKrunkerOrigin(url)) return;
    void openRankedWindow();
  });

  ipcMain.on(IPC.rankedStart, () => {
    const ranked = config.get('ranked');
    rankedQueue.start(rankedToken, ranked.maps, ranked.regions);
  });

  ipcMain.on(IPC.rankedStop, () => rankedQueue.stop());

  // Asked for on page load. See the channel's note in shared/ipc.ts.
  ipcMain.handle(IPC.rankedCurrent, () => lastRankedState);

  ipcMain.on(IPC.rankedSetRegions, (_event, regions: unknown) => {
    // You queue into the regions you started with, so changing them mid-queue
    // would leave the UI describing something the server is not doing. The
    // panel disables the boxes too; this is the half that cannot be clicked
    // around.
    const status = rankedQueue.current.status;
    if (status === 'queued' || status === 'connecting') return;
    if (!Array.isArray(regions)) return;
    const valid = regions.filter((r): r is string => typeof r === 'string');
    config.patch('ranked', { regions: valid });
  });
}

async function openRankedWindow(): Promise<void> {
  if (rankedWindow?.isAlive()) {
    rankedWindow.focus();
    return;
  }
  // Cached after the first fetch, so this only costs anything the once.
  const font = await gameFontBase64();
  // They might have closed it again while the font was in flight.
  if (rankedWindow?.isAlive()) {
    rankedWindow.focus();
    return;
  }

  rankedWindow = createRankedWindow(font, () => {
    rankedWindow = null;
    // Closing the window drops the queue. A socket still running with no way
    // to see or cancel it would be worse.
    rankedQueue.stop();
  });
  // Paint current state as soon as the window can take it.
  rankedWindow.window.webContents.once('did-finish-load', () => {
    pushRankedState(rankedQueue.current);
  });
}

/**
 * Re-read the swap folder. Runs at startup and from the settings tab, so
 * dropping in a texture doesn't mean restarting.
 *
 * URL ids already handed out stay valid: a path that's still there keeps its
 * id, and one that's gone just stops resolving, so nothing in flight breaks.
 */
function rescanSwap(): number {
  swapIndex = buildSwapIndex(scanSwapDir(paths.swap));
  log(`swapper: ${swapIndex.size} file(s)`);
  // Going from no files to some is what decides whether game assets are
  // intercepted at all, so the filter has to hear about it.
  requestFilter?.refresh();
  return swapIndex.size;
}

/**
 * Hotkeys come off `before-input-event`, not `globalShortcut`. globalShortcut
 * takes the key from every other app on the machine while we're only sitting
 * in the background, and pressing F5 in a browser shouldn't reload the game.
 */
function installHotkeys(contents: WebContents): void {
  contents.on('before-input-event', (event, input) => {
    // Ahead of everything else, including the keyDown filter below: taking an
    // Escape press means taking its keyUp and repeats too. See escape-lock.ts.
    const state = escapeState.get(contents) ?? NO_ESCAPE;
    const now = Date.now();
    const step = stepEscape(input, state.pageLocked, stillHolding(state.holdingSince, now));
    // Refreshed on every event of a held press, so only silence expires it.
    escapeState.set(contents, { pageLocked: state.pageLocked, holdingSince: step.holding ? now : null });
    if (step.action !== 'pass') {
      event.preventDefault();
      if (step.action === 'release') contents.send(IPC.releasePointerLock);
      return;
    }

    if (input.type !== 'keyDown') return;
    // Rebind dialog is capturing. Let the key through to the page so it can
    // be bound, and don't act on it.
    if (hotkeyLock.locked) return;

    const action = findAction(
      {
        key: input.key,
        control: input.control,
        shift: input.shift,
        alt: input.alt,
      },
      config.get('hotkeys'),
    );
    if (action === null) return;

    // Forward what the renderer owns, handle the rest here.
    if (
      action === 'toggleSettings' ||
      action === 'togglePerfHud' ||
      action === 'findMatch'
    ) {
      event.preventDefault();
      contents.send(IPC.hotkeyAction, action);
      return;
    }

    event.preventDefault();
    void runMainAction(action, contents);
  });
}

async function runMainAction(action: HotkeyAction, contents: WebContents): Promise<void> {
  const win = mainWindow;
  switch (action) {
    case 'reload':
      contents.reload();
      return;
    case 'toggleFullscreen':
      win?.setFullScreen(!win.isFullScreen());
      return;
    case 'toggleDevTools':
      contents.toggleDevTools();
      return;
    case 'screenshot': {
      if (!win) return;
      const image = await contents.capturePage();
      if (image.isEmpty()) return;
      await clip.writePng(image.toPNG());
      contents.send(IPC.toast, 'Screenshot copied');
      return;
    }
    case 'copyGameLink': {
      await clip.writeText(contents.getURL());
      contents.send(IPC.toast, 'Link copied');
      return;
    }
    case 'joinFromClipboard': {
      const text = await clip.readText();
      if (!/^https:\/\/(?:[a-z0-9-]+\.)*krunker\.io\//i.test(text)) {
        contents.send(IPC.toast, 'No Krunker link on the clipboard');
        return;
      }
      void win?.loadURL(text);
      return;
    }
    case 'rankedRequeue': {
      // Main owns the queue, so this works from anywhere, mid-match included,
      // without opening anything over the game.
      const status = rankedQueue.current.status;
      if (status === 'queued' || status === 'connecting') {
        contents.send(IPC.toast, 'Already in the ranked queue');
        return;
      }
      const ranked = config.get('ranked');
      rankedQueue.start(rankedToken, ranked.maps, ranked.regions);
      const after = rankedQueue.current;
      contents.send(
        IPC.toast,
        after.status === 'error' ? 'Could not start the ranked queue' : 'Ranked queue started',
      );
      return;
    }
    // Renderer-owned, handled before we get here.
    case 'toggleSettings':
    case 'togglePerfHud':
    case 'findMatch':
      return;
  }
}

// A debounced config write still pending is lost if we exit first.
app.on('before-quit', () => {
  // Never leave Escape registered with the OS after the client has gone.
  releaseEscapeShortcut();
  globalShortcut.unregisterAll();
  config.flush();
  disposeThemeWatch?.();
  pinger.stop();
  rankedQueue.stop();
});

// The queue window is supposed to outlive the game window, so only quit once
// every window is gone, that one included.
app.on('window-all-closed', () => app.quit());
