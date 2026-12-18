import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { app, shell, type BrowserWindow } from 'electron';
import { isKrunkerOrigin } from '../../krunker/constants';
import { BRANDING } from '../../shared/branding';
import { CONFIG_SECTIONS, type AppConfig } from '../../shared/config';
import {
  IPC,
  type Capabilities,
  type KnivesResult,
  type OpenableFolder,
  type ScanResult,
  type SwapSaveResult,
  type Userscript,
  type UserscriptSaveResult,
} from '../../shared/ipc';
import { clampFrameCap } from '../platform/flags';
import { appImageRestart, installKind } from '../platform/install-kind';
import { createAccountStore } from '../accounts';
import { canUpdate, currentUpdateState, type UpdaterControls } from '../updater';
import type { Credentials } from '../../shared/accounts';
import type { ClientContent } from '../../shared/client-content';
import { fetchLobbies, fetchRegionPings } from '../matchmaker';
import {
  listUserscripts,
  loadLookPreviews,
  loadBadges,
  loadSkyScenes,
  loadMatchSound,
  loadUserscripts,
  removeUserscript,
  saveUserscript,
  type SaveProblem,
} from '../assets';
import {
  describeInstallFailure,
  installKillPack,
  listKillPackEntries,
  removeKillPack,
} from '../killpack-install';
import { SOUNDPACK_CATALOG, soundpackStatus } from '../soundpacks';
import { isPackId } from '../../shared/killstreak';
import { loadThemes } from '../themes';
import * as clip from '../clipboard';
import {
  listSwapFiles,
  removeSwapFile,
  saveSwapFile,
  type SwapSaveProblem,
} from '../swapper/files';
import {
  addKnife,
  listKnives,
  removeKnife,
  setKnifePart,
  stopKnife,
  updateKnife,
  useKnife,
  type KnifeOpResult,
} from '../swapper/knives';
import type { ConfigStore } from '../config/store';
import { hotkeyLock } from '../hotkey-lock';
import { killPackDirs, type AppPaths } from '../paths';
import { createIpcRegistry, type IpcMainLike, type IpcRegistry } from './registry';

export interface HandlerDeps {
  readonly ipcMain: IpcMainLike;
  readonly config: ConfigStore<AppConfig>;
  readonly paths: AppPaths;
  readonly getWindow: () => BrowserWindow | null;
  readonly log: (...args: unknown[]) => void;
  /** Re-read the swap folder; returns the new file count. */
  readonly rescanSwap: () => number;
  /**
   * Rebuild the network filter's URL patterns.
   *
   * They only cover what is switched on, so a feature that decides whether
   * game assets are intercepted has to say when it changes.
   */
  readonly refreshRequestFilter: () => void;
  readonly updater: UpdaterControls;
  /** The team's content file, once its fetch has settled; see main/client-content.ts. */
  readonly clientContent: () => Promise<ClientContent>;
  /** One settings library pick's screenshot, as a data URL, or null. */
  readonly contentImage: (name: string) => Promise<string | null>;
}

/** Structural check on credentials arriving from the renderer. */
function isCredentials(value: unknown): value is Credentials {
  if (value === null || typeof value !== 'object') return false;
  const { username, password } = value as { username?: unknown; password?: unknown };
  return typeof username === 'string' && username !== '' && typeof password === 'string';
}

export function registerHandlers(deps: HandlerDeps): IpcRegistry {
  const { config, paths, getWindow, log } = deps;

  const accounts = createAccountStore({
    read: () => config.get('accounts'),
    // set(), not patch(). patch spreads, which would turn the array into an
    // object keyed by index.
    write: (next) => config.set('accounts', next),
    log,
  });

  const registry = createIpcRegistry(deps.ipcMain, {
    isTrustedOrigin: isKrunkerOrigin,
    onRejected: (channel, url) =>
      console.warn(BRANDING.logPrefix, `blocked IPC "${channel}" from ${url ?? 'a dead frame'}`),
  });

  // `accounts` is stripped out. It's encrypted passwords, and page script has
  // no business seeing even the ciphertext. The rest is just settings.
  registry.handle(IPC.configGet, () => {
    const { accounts: _accounts, ...rest } = config.all();
    return rest;
  });

  registerAccountHandlers();

  registry.handle(IPC.configPatch, (_e, section: unknown, partial: unknown) => {
    // Arguments cross a trust boundary even from a trusted origin, since a
    // hostile userscript runs at the same origin as the game. Check the shape
    // instead of taking the caller's word for the section name.
    if (typeof section !== 'string' || !isConfigSection(section)) {
      throw new Error(`Unknown config section: ${String(section)}`);
    }
    if (partial === null || typeof partial !== 'object' || Array.isArray(partial)) {
      throw new Error('Config patch must be an object');
    }
    config.patch(section, partial);
    applyLiveMainSideEffects(section, partial as Record<string, unknown>);
    return config.get(section);
  });

  registry.handle(IPC.capabilities, (): Capabilities => ({
    liveFrameCap: hasLiveFrameCap(),
    canStoreAccounts: accounts.canEncrypt,
    canUpdate: canUpdate(),
    version: app.getVersion(),
    lastSeenVersion: config.get('updates').lastSeenVersion,
    platform: process.platform,
  }));

  registry.handle(IPC.updateCurrent, () => currentUpdateState());
  registry.handle(IPC.updateCheck, () => deps.updater.check(true));
  registry.handle(IPC.updateDownload, () => deps.updater.download());
  registry.handle(IPC.updateInstall, () => deps.updater.install());
  // Written once the notes have actually been shown, so a crash between
  // updating and reading them means you still get them next launch.
  registry.handle(IPC.updateNotesSeen, (_e, version: unknown) => {
    if (typeof version !== 'string' || version === '') return false;
    config.patch('updates', { lastSeenVersion: version });
    return true;
  });

  /**
   * Every argument gets checked. These run at the same origin as any
   * userscript you've enabled, and a loose `id` here would be a way to fish
   * for another account's password.
   */
  function registerAccountHandlers(): void {
    registry.handle(IPC.accountsList, (_e, activeUsername: unknown) =>
      accounts.list(typeof activeUsername === 'string' ? activeUsername : ''),
    );

    registry.handle(IPC.accountsSave, (_e, label: unknown, credentials: unknown) => {
      if (typeof label !== 'string') throw new Error('Malformed label');
      if (!isCredentials(credentials)) throw new Error('A username and password are required');
      return accounts.save(label, credentials);
    });

    registry.handle(IPC.accountsRemove, (_e, id: unknown) =>
      typeof id === 'string' && accounts.remove(id),
    );

    registry.handle(IPC.accountsRename, (_e, id: unknown, label: unknown) =>
      typeof id === 'string' && typeof label === 'string' && accounts.rename(id, label),
    );

    registry.handle(IPC.accountsReveal, (_e, id: unknown) =>
      typeof id === 'string' ? accounts.reveal(id) : null,
    );
  }

  /**
   * Settings main can apply without a restart.
   *
   * Background throttling looks like a window-creation flag, since it's set
   * through webPreferences at startup, but Electron has a runtime setter for
   * it too, so making anyone restart would be silly. Same story for the frame
   * cap on the patched build.
   */
  function applyLiveMainSideEffects(
    section: keyof AppConfig,
    partial: Record<string, unknown>,
  ): void {
    const has = (key: string): boolean => Object.prototype.hasOwnProperty.call(partial, key);

    // Which requests are worth intercepting at all is decided by these four,
    // so any of them moving means the filter has to be rebuilt.
    if (
      section === 'features' &&
      ['blockAds', 'resourceSwapper', 'hideBunnies', 'hideTurfBanners'].some(has)
    ) {
      deps.refreshRequestFilter();
    }

    // Whether Krunker's sounds are answered at all follows these two.
    if (section === 'visuals' && ['soundpacks', 'fortnite'].some(has)) {
      deps.refreshRequestFilter();
    }

    if (section === 'fixes' && has('disableBackgroundThrottle')) {
      const contents = getWindow()?.webContents;
      if (!contents || contents.isDestroyed()) return;
      contents.setBackgroundThrottling(partial['disableBackgroundThrottle'] !== true);
      return;
    }

    if (section === 'performance' && has('frameCap')) {
      applyFrameCap(clampFrameCap(partial['frameCap']));
    }
  }

  /**
   * Retune the cap on the live window. Only the patched Electron has this. On
   * a stock binary the method isn't there and the cap stays whatever the
   * launch flag set, which is why the settings UI asks before dropping the
   * "restart" tag.
   */
  function applyFrameCap(fps: number): void {
    const win = getWindow();
    if (!win || win.isDestroyed()) return;
    const patched = win as BrowserWindow & { setFrameCap?: (fps: number) => void };
    if (typeof patched.setFrameCap !== 'function') return;
    patched.setFrameCap(fps);
    log(`frame cap -> ${fps === 0 ? 'uncapped' : String(fps)}`);
  }

  function hasLiveFrameCap(): boolean {
    const win = getWindow();
    if (!win || win.isDestroyed()) return false;
    return typeof (win as BrowserWindow & { setFrameCap?: unknown }).setFrameCap === 'function';
  }

  // Every theme, whatever the cssThemes toggle says. The renderer needs the
  // full list to draw the per-theme switches, and keeping the text in memory
  // is what makes switching instant.
  registry.handle(IPC.themesGet, () => loadThemes(paths.themes));

  // Read each time the editor opens, so a pack dropped in shows up without
  // a restart. Its files are looked up as they are asked for, so it plays
  // straight away as well, and so does one that has just been installed.
  registry.handle(IPC.killPacksGet, () =>
    listKillPackEntries(killPackDirs(paths), paths.installedKillPacks),
  );

  // True, or a few words on why not for the page to show. Never a throw: the
  // whole error goes in the log, and only the gist goes to the toast.
  registry.handle(IPC.killPacksInstall, async (_e, id: unknown) => {
    if (!isPackId(id)) return false;
    try {
      await installKillPack(id, paths.installedKillPacks);
      log(`kill streak pack ${id} installed`);
      return true;
    } catch (err) {
      console.warn(BRANDING.logPrefix, `kill streak pack ${id} not installed:`, err);
      return describeInstallFailure(err);
    }
  });

  // Soundpacks install through the same machinery as kill streak packs, with
  // their own catalog and folder. Installing or removing one changes whether
  // the game's sounds need answering, so the filter is rebuilt after either.
  registry.handle(IPC.soundpacksGet, () => soundpackStatus(paths.soundpacks));

  registry.handle(IPC.soundpacksInstall, async (_e, id: unknown) => {
    if (!isPackId(id)) return false;
    try {
      await installKillPack(id, paths.soundpacks, undefined, SOUNDPACK_CATALOG);
      log(`soundpack ${id} installed`);
      return true;
    } catch (err) {
      console.warn(BRANDING.logPrefix, `soundpack ${id} not installed:`, err);
      return describeInstallFailure(err);
    } finally {
      deps.refreshRequestFilter();
    }
  });

  registry.handle(IPC.soundpacksRemove, (_e, id: unknown) => {
    if (!isPackId(id)) return false;
    try {
      return removeKillPack(id, paths.soundpacks);
    } catch (err) {
      console.warn(BRANDING.logPrefix, `soundpack ${id} not removed:`, err);
      return false;
    } finally {
      deps.refreshRequestFilter();
    }
  });

  registry.handle(IPC.killPacksRemove, (_e, id: unknown) => {
    if (!isPackId(id)) return false;
    try {
      return removeKillPack(id, paths.installedKillPacks);
    } catch (err) {
      console.warn(BRANDING.logPrefix, `kill streak pack ${id} not removed:`, err);
      return false;
    }
  });

  registry.handle(IPC.rankedSound, () =>
    loadMatchSound(paths.sounds, join(app.getAppPath(), 'assets')),
  );

  registry.handle(IPC.setupPreviews, () => loadLookPreviews(join(app.getAppPath(), 'assets')));

  registry.handle(IPC.skyScenes, () => loadSkyScenes(join(app.getAppPath(), 'assets')));

  registry.handle(IPC.badges, () => loadBadges(join(app.getAppPath(), 'assets', 'badges')));

  registry.handle(IPC.clientContent, () => deps.clientContent());

  // The name is checked again where it becomes a path and an address.
  registry.handle(IPC.contentImage, (_e, name: unknown) =>
    typeof name === 'string' ? deps.contentImage(name) : null,
  );

  registry.handle(IPC.swapperRescan, () => deps.rescanSwap());

  registry.handle(IPC.swapperList, () => listSwapFiles(paths.swap));

  registry.handle(IPC.swapperAdd, (_e, name: unknown, data: unknown): SwapSaveResult => {
    // Uint8Array survives structured clone as itself; anything else is not a file.
    if (typeof name !== 'string' || !(data instanceof Uint8Array)) {
      return { ok: false, problem: 'That is not a file', files: listSwapFiles(paths.swap) };
    }
    const problem = saveSwapFile(paths.swap, name, data);
    if (problem === 'ok') deps.rescanSwap();
    return {
      ok: problem === 'ok',
      problem: swapSaveMessage(problem, name),
      files: listSwapFiles(paths.swap),
    };
  });

  registry.handle(IPC.swapperRemove, (_e, name: unknown) => {
    if (typeof name === 'string' && removeSwapFile(paths.swap, name)) deps.rescanSwap();
    return listSwapFiles(paths.swap);
  });

  // The knife library. Every change can touch the swap folder, so each one
  // rescans, and each answers with the whole library so the tab redraws
  // from what is on disk rather than what it thinks happened.
  const knives = (result: KnifeOpResult): KnivesResult => {
    deps.rescanSwap();
    return {
      ok: result.ok,
      message: result.ok ? result.note : result.problem,
      knives: listKnives(paths.knives, paths.swap),
    };
  };
  const knifeArgs = (value: unknown): { name: unknown; slot: unknown; parts: unknown } =>
    typeof value === 'object' && value !== null
      ? (value as { name: unknown; slot: unknown; parts: unknown })
      : { name: undefined, slot: undefined, parts: undefined };

  registry.handle(IPC.knivesList, () => listKnives(paths.knives, paths.swap));
  registry.handle(IPC.knivesAdd, (_e, input: unknown) =>
    knives(addKnife(paths.knives, paths.swap, knifeArgs(input))),
  );
  registry.handle(IPC.knivesPart, (_e, id: unknown, part: unknown, data: unknown) =>
    knives(setKnifePart(paths.knives, paths.swap, id, part, data)),
  );
  registry.handle(IPC.knivesUpdate, (_e, id: unknown, change: unknown) =>
    knives(
      updateKnife(
        paths.knives,
        paths.swap,
        id,
        typeof change === 'object' && change !== null ? (change as { name?: unknown; slot?: unknown }) : {},
      ),
    ),
  );
  registry.handle(IPC.knivesUse, (_e, id: unknown) => knives(useKnife(paths.knives, paths.swap, id)));
  registry.handle(IPC.knivesStop, (_e, id: unknown) => knives(stopKnife(paths.knives, paths.swap, id)));
  registry.handle(IPC.knivesRemove, (_e, id: unknown) => knives(removeKnife(paths.knives, paths.swap, id)));

  registry.handle(IPC.matchmakerScan, async (): Promise<ScanResult> => {
    // Pings run alongside the list rather than after. They're cached for a
    // minute, so most scans settle as fast as the list on its own.
    const [lobbies, pings] = await Promise.all([
      fetchLobbies(),
      // A ping failure shouldn't sink the scan. An unranked list still works.
      fetchRegionPings().catch(() => ({})),
    ]);
    return { lobbies, pings };
  });

  registerUserscriptHandlers();

  /**
   * The scripts folder, as the QoL panel sees it.
   *
   * These write to disk on behalf of the page, which is a bigger thing than
   * the rest of this file does, so the whole surface is one plain filename
   * inside one folder: `isScriptFileName` refuses anything that could name
   * a path, and the size is capped the same way the loader caps it. What
   * this is not is a new capability for a hostile script: anything already
   * running here runs at the game's origin and can reach config:patch, and
   * a script cannot enable itself into a folder it could not already ask
   * the user to open.
   */
  function registerUserscriptHandlers(): void {
    // Sync, and asked at the very top of the preload, so the page is held
    // until this returns: with the feature off it returns before touching
    // the disk. Empty is also what a refused or failed call gets, which
    // reads to the page as no scripts rather than a frozen window.
    const none: Userscript[] = [];
    registry.handleSync(
      IPC.userscriptsGet,
      (): Userscript[] => {
        const features = config.get('features');
        if (!features.userscripts) return none;
        const off = new Set(features.disabledUserscripts);
        return loadUserscripts(paths.scripts).filter((script) => !off.has(script.name));
      },
      none,
    );

    registry.handle(IPC.userscriptsList, () => listUserscripts(paths.scripts));

    registry.handle(IPC.userscriptsAdd, (_e, name: unknown, source: unknown): UserscriptSaveResult => {
      if (typeof name !== 'string' || typeof source !== 'string') {
        return { ok: false, problem: 'That is not a file', scripts: listUserscripts(paths.scripts) };
      }

      const problem = saveUserscript(paths.scripts, name, source);
      return {
        ok: problem === 'ok',
        problem: saveMessage(problem, name),
        scripts: listUserscripts(paths.scripts),
      };
    });

    registry.handle(IPC.userscriptsRemove, (_e, name: unknown) => {
      if (typeof name === 'string') removeUserscript(paths.scripts, name);
      return listUserscripts(paths.scripts);
    });
  }

  registry.handle(IPC.hotkeyCaptureLock, (_e, locked: unknown) => {
    hotkeyLock.set(locked === true);
    return hotkeyLock.locked;
  });

  registry.handle(IPC.openFolder, (_e, which: unknown) => {
    const dir = folderPath(paths, which);
    if (dir === null) throw new Error(`Unknown folder: ${String(which)}`);
    try {
      mkdirSync(dir, { recursive: true });
    } catch {
      // Already there, or we can't make it. openPath reports either one.
    }
    void shell.openPath(dir);
    return dir;
  });

  registry.handle(IPC.relaunch, () => {
    // Chromium reads its switches once at process start, so anything that
    // changes them needs a restart to land.
    config.flush();
    const kind = installKind({ isPackaged: app.isPackaged, platform: process.platform, env: process.env });
    const restart = appImageRestart(kind, process.env, process.argv, process.pid);
    if (restart === null) {
      app.relaunch();
    } else {
      // See appImageRestart for why an AppImage can't use app.relaunch().
      spawn(restart.command, restart.args, { detached: true, stdio: 'ignore' }).unref();
    }
    app.exit(0);
  });

  registry.handle(IPC.copyGameLink, async () => {
    const url = getWindow()?.webContents.getURL() ?? '';
    if (url === '') return null;
    await clip.writeText(url);
    return url;
  });

  registry.handle(IPC.joinFromClipboard, async () => {
    const text = await clip.readText();
    // Krunker only. Pasting some other URL shouldn't turn a window with our
    // preload attached into a general browser.
    if (!isKrunkerOrigin(text)) return null;
    void getWindow()?.loadURL(text);
    return text;
  });

  registry.handle(IPC.screenshot, async () => {
    const win = getWindow();
    if (!win) return null;

    const image = await win.webContents.capturePage();
    if (image.isEmpty()) return null;

    const png = image.toPNG();
    await clip.writePng(png);

    try {
      mkdirSync(paths.screenshots, { recursive: true });
      const file = join(paths.screenshots, `krunker-${timestamp()}.png`);
      writeFileSync(file, png);
      log('screenshot saved:', file);
      return file;
    } catch (err) {
      // Clipboard copy already worked, so this is a partial success, not
      // something worth putting an error in front of anyone for.
      log('screenshot: saved to clipboard only:', err);
      return 'clipboard';
    }
  });

  return registry;
}

/** A refused save, in words the person who dropped the file can act on. */
function saveMessage(problem: SaveProblem, name: string): string {
  switch (problem) {
    case 'ok':
      return '';
    case 'name':
      return `"${name}" is not a plain .js filename`;
    case 'size':
      return `"${name}" is too big to run as a userscript`;
    case 'write':
      return `Could not write "${name}" to the scripts folder`;
  }
}

function swapSaveMessage(problem: SwapSaveProblem, name: string): string {
  switch (problem) {
    case 'ok':
      return '';
    case 'name':
      return `"${name}" is not a name the swapper can use`;
    case 'type':
      return `"${name}" is not an image, sound or model the game loads`;
    case 'size':
      return `"${name}" is empty or too big (25MB limit)`;
    case 'write':
      return `Could not write "${name}" to the swap folder`;
  }
}

function isConfigSection(value: string): value is keyof AppConfig {
  // Off the shared list, so a config section added later can't quietly end up
  // unpatchable.
  return (CONFIG_SECTIONS as readonly string[]).includes(value);
}

function folderPath(paths: AppPaths, which: unknown): string | null {
  const map: Record<OpenableFolder, string> = {
    swap: paths.swap,
    themes: paths.themes,
    scripts: paths.scripts,
    backgrounds: paths.backgrounds,
    screenshots: paths.screenshots,
  };
  if (typeof which !== 'string') return null;
  return Object.prototype.hasOwnProperty.call(map, which)
    ? map[which as OpenableFolder]
    : null;
}

function timestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}` +
    `-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
  );
}
