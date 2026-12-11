import { ipcRenderer } from 'electron';
import { BRANDING } from '../shared/branding';
import type { AppConfig, HotkeyAction, HotkeyConfig, HudCorner } from '../shared/config';
import {
  IPC,
  type Capabilities,
  type OpenableFolder,
  type ThemeFile,
  type Userscript,
} from '../shared/ipc';
import { initChat, setChatOptions } from './chat';
import {
  installFixes,
  setAdContainerHiding,
  setDeathStatsHiding,
  setMenuPromoHiding,
  setRawInput,
} from './fixes';
import { installChangelogItem, showPatchNotes } from './changelog';
import { installEscapeLockRelease } from './escape-lock';
import { setCrosshair } from './look/crosshair';
import { setHitmarker } from './look/hitmarker';
import { setKillStreak } from './look/killstreak';
import { applyFortnite, currentFortnite, initFortnite } from './look/soundpacks';
import { installFortniteSound } from './look/fortnite-sound';
import { installSkyHook, setSky } from './look/sky';
import { setSoundMixer } from './look/sound-mixer';
import { fromLegacy, LEGACY_PREFIX } from '../shared/sound-mixer';
import { debounced } from './schedule';
import { normaliseVisuals, type VisualsConfig } from '../shared/visuals';
import { normalisePresets } from '../shared/presets';
import { normaliseImportKeep, type ImportKeep } from '../shared/settings-import';
import { normaliseProfiles } from '../shared/settings-profiles';
import { createPerfHud, type PerfHud } from './hud/perf-hud';
import { createMatchSearch, type MatchSearch } from './matchmaker/scan';
import { installMenuButtons } from './accounts/menu-buttons';
import { installChatPlacement } from './chat-place';
import { setAccuracyCounter, setAccuracyPlacement } from './hud/accuracy';
import { setHardpointCounter } from './hud/hardpoint-counter';
import { installBadges } from './badges';
import { installNameHighlights, repaintBoards, setOwnName } from './name-highlights';
import { setPlayerIcon } from './look/player-icon';
import { installProtocolHost } from './protocol/host';
import { installQol } from './qol/panel';
import { installSettingsLibrary, openSettingsLibrary } from './qol/settings-library';
import { installRankedPanel } from './ranked/panel';
import { setBoardRankIcons } from './ranked/board-icons';
import { installRankProgress } from './ranked/rank-progress';
import { syncScripts } from './scripts/runner';
import { installMenuSkin, setMenuSkin } from './menu-skin';
import { installSetup, toggleSetup } from './setup/wizard';
import { toggleAltManager } from './accounts/modal';
import { watchSessionEnd } from './accounts/login';
import { installModsMenu } from './mods-menu';
import { installRankedLaunchButton } from './ranked-button';
import { installRealPing } from './ping';
import { installImportKeep } from './settings/import-keep';
import { hookKrunkerSettings, type SettingsTab } from './settings/krunker-tab';
import { defineStyle, installTokens } from './style';
import { SHEETS, STYLE_IDS } from '../shared/ui';
import { activeTheme, knownThemes, setActiveTheme, setThemes } from './themes';
import { showToast } from './toast';
import { setWatermark } from './watermark';
import { checkForUpdatesNow, installUpdatePrompt } from './update';

/**
 * Runs in the page's main world (contextIsolation is off) ahead of Krunker's
 * own script, which is what lets the fixes get at page events first. Page
 * script can reach anything we put on `window`, so nothing secret or
 * privileged lives here. The real boundary is the origin check in main.
 *
 * Order matters: event hooks go in synchronously at document-start, since a
 * listener added after Krunker's is too late to intercept anything. Anything
 * that needs config has to wait for an IPC round-trip and so can't sit in
 * that path.
 */

const log = (...args: unknown[]): void => console.log(BRANDING.logPrefix, ...args);

// Tells Krunker a client is present. This used to be what got us the "Client"
// tab in its settings window. The settings redesign ignores it now and we
// inject that tab ourselves, but other parts of the game still read the flag.
(window as unknown as { OffCliV: boolean }).OffCliV = true;

/*
 * Userscripts, fetched once, synchronously, before anything else here.
 *
 * `@run-at document-start` means before the page's own script, and Krunker
 * starts building the game the moment its script runs. Anything behind an
 * await, let alone DOM ready, finds the game already set up and the thing it
 * meant to hook already taken. So this is a sendSync, and the early ones run
 * on the spot, in the main world like every other script here.
 *
 * The rest wait for DOM ready, as they always have. Every script is in exactly
 * one of the two lists and each list is run once, which is what keeps an early
 * script from running a second time with the others.
 */
const userscripts = fetchUserscripts();
runUserscripts(userscripts.filter((s) => s.runAt === 'start'));
const lateUserscripts = userscripts.filter((s) => s.runAt !== 'start');

// Design tokens go in first and synchronously, before anything that references
// them. Doing it inside bootstrap would be too late: that function starts with
// an await, so another surface could define its stylesheet ahead of the tokens
// and land above them in the cascade.
installTokens();

// Krunker's pre-October main menu, which the menu skin and the class buttons
// are both built against. Always on, and straight after the tokens so that
// every sheet defined later, the skin included, lands after it and restyles
// the old layout rather than the new one. See shared/ui/krunker-classic.css.
defineStyle(STYLE_IDS.krunkerClassic, SHEETS.krunkerClassic);

/*
 * The sky is decided by the map JSON, and the menu asks for a map before the
 * config has finished arriving, so the hook has to be in place now and work
 * out what colour it wants later. It holds a map response for the few
 * milliseconds the config takes, which is the only way for the very first
 * map of a session to have the right sky.
 */
installSkyHook();

let hud: PerfHud | null = null;
let settingsTab: SettingsTab | null = null;
let matchSearch: MatchSearch | null = null;
/** Mirror of config, kept in step so the UI can render without a round-trip. */
let config: AppConfig | null = null;

void bootstrap();

async function bootstrap(): Promise<void> {
  try {
    config = (await ipcRenderer.invoke(IPC.configGet)) as AppConfig;
  } catch (err) {
    // Better a plain game window than a dead page.
    console.error(BRANDING.logPrefix, 'failed to read config:', err);
    return;
  }

  // Never fatal. If main can't answer, assume the stock binary and tell the
  // user the FPS cap needs a restart; overstating the cost is the safe way to
  // get this wrong.
  const capabilities: Capabilities = await ipcRenderer
    .invoke(IPC.capabilities)
    .then((c: unknown) => c as Capabilities)
    .catch(
      (): Capabilities => ({
        liveFrameCap: false,
        canStoreAccounts: false,
        canUpdate: false,
        version: '',
        lastSeenVersion: '',
        // Unknown reads as Windows, the settings every build had before Linux.
        platform: '',
      }),
    );

  const cfg = config;
  // Clamped on the way in rather than trusted: the config store merges one
  // level deep, so a section written by an older build arrives with whole
  // objects missing from it.
  cfg.visuals = normaliseVisuals(cfg.visuals);
  // Same again, and more so: the store never looks inside a list at all, and
  // what is in these ends up as arguments to the game's own setSetting, or
  // for profiles, in the game's own import.
  cfg.presets = {
    ...cfg.presets,
    saved: normalisePresets(cfg.presets.saved),
    profiles: normaliseProfiles(cfg.presets.profiles),
    importKeep: normaliseImportKeep(cfg.presets.importKeep),
  };
  // Releases the map request the hook may already be holding.
  setSky(cfg.visuals.sky);
  // As early as the config allows, so the mixer is under every other wrapper
  // on the game's sounds and hears them from the first one.
  setSoundMixer(cfg.visuals.soundMixer);

  installFixes(
    cfg.fixes,
    cfg.ui.hideAdContainers,
    cfg.features.hideMenuPromos,
    capabilities.platform,
  );
  // Escape leaving the game through main rather than the page, which is what
  // lets you click straight back in. Always on. See shared/escape-lock.ts.
  installEscapeLockRelease();
  // A stylesheet only, so it can go in before the page has built anything.
  setDeathStatsHiding(cfg.features.hideDeathStats);
  // Listener only. It sits idle until main reports a sample, so installing it
  // unconditionally costs nothing and saves a reload when the setting goes on.
  installRealPing();

  // Hand the ranked auth token to main. It's in this origin's localStorage so
  // only the page can read it, and the queue socket won't connect without it.
  try {
    const stored = window.localStorage.getItem('__FRVR_auth_access_token');
    if (stored !== null) ipcRenderer.send(IPC.rankedToken, stored);
  } catch {
    // Storage blocked or unavailable; the queue reports NO_TOKEN instead.
  }

  onDomReady(() => {
    // Krunker's own crosshair and hitmarker images, pointed at ours. Early,
    // because both elements are in the document from the start and there is
    // no reason to be a frame late into a match that is already running.
    setCrosshair(cfg.visuals.crosshair);
    setHitmarker(cfg.visuals.hitmarker);
    setKillStreak(effectiveKillStreak(cfg.visuals));
    initFortnite(cfg.visuals);
    // After initFortnite, so the first sound the game loads is already
    // decided, and before any mod can be loaded from the lobby.
    installFortniteSound(currentFortnite);

    hud = createPerfHud({ corner: cfg.ui.perfHudCorner, detail: cfg.ui.perfHudDetail });
    if (cfg.ui.perfHud) hud.show();

    setHardpointCounter(cfg.ui.hardpointCounter);
    // Bottom centre is the only place it goes now; see the accuracy editor.
    setAccuracyPlacement('bottom');
    setAccuracyCounter(cfg.features.accuracyCounter);

    // Before the first pass, so your name is right on the first board drawn.
    setOwnName(cfg.visuals.ownName);
    setPlayerIcon(cfg.visuals.playerIcon);
    installNameHighlights();

    // The badge pictures come from main, so they land after that first pass
    // and it gets redone when they do.
    installBadges(repaintBoards);

    // Same boards, so same moment: they are in the page from load.
    setBoardRankIcons(cfg.features.boardRankIcons);

    // Picks the queue back up after a reload: main has been running it the
    // whole time, so this asks what state it is in rather than starting one.
    installRankedPanel();

    // soundMixer.js's settings, from when the mixer was a userscript.
    importLegacyMixer(cfg);

    // The built-in scripts hook things the game builds later, so they wait
    // for the page like everything else here rather than running at preload.
    syncScripts(cfg.features.enabledScripts);

    settingsTab = hookKrunkerSettings({
      config: cfg,
      capabilities,
      onChange: (section, key, value) => {
        applyLocal(section, key, value);
        void ipcRenderer.invoke(IPC.configPatch, section, { [key]: value });
      },
      onHotkeysChange: (hotkeys: HotkeyConfig) => {
        cfg.hotkeys = hotkeys;
        void ipcRenderer.invoke(IPC.configPatch, 'hotkeys', hotkeys);
      },
      setCaptureLock: (locked) => {
        void ipcRenderer.invoke(IPC.hotkeyCaptureLock, locked);
      },
      openFolder: (folder: OpenableFolder) => {
        void ipcRenderer.invoke(IPC.openFolder, folder);
      },
      relaunch: () => {
        void ipcRenderer.invoke(IPC.relaunch);
      },
      checkForUpdates: checkForUpdatesNow,
      reloadPage: () => window.location.reload(),
      rescanSwap: () => ipcRenderer.invoke(IPC.swapperRescan) as Promise<number>,
      getThemes: knownThemes,
      getActiveTheme: activeTheme,
      openSetup: toggleSetup,
      openSettingsLibrary,
      onThemeSelect: (name) => {
        // Backstop for the picker being switched off in krunker-tab.ts.
        // Worth having twice: the picker only covers the case where the
        // theme is chosen second.
        if (name !== '' && cfg.features.menuSkin) {
          showToast('Set Menu style to Krunker (original) to use your own CSS', 3600);
          return;
        }
        const applied = setActiveTheme(name);
        cfg.features.activeTheme = name;
        void ipcRenderer.invoke(IPC.configPatch, 'features', { activeTheme: name });

        if (name === '') showToast('Theme cleared');
        else if (applied) showToast(`Theme applied: ${name.replace(/\.css$/i, '')}`);
        else showToast(`Could not find "${name}"`);
      },
    });

    matchSearch = createMatchSearch({
      getFilter: () => cfg.matchmaker,
      onToast: showToast,
    });

    // Krunker's own Import, keeping your sensitivity, sounds and keybinds
    // unless told otherwise. The switches are in its popup and in the
    // Settings Library, and both write the same setting.
    const getKeep = (): ImportKeep => cfg.presets.importKeep;
    const setKeep = (next: ImportKeep): void => {
      cfg.presets.importKeep = next;
      void ipcRenderer.invoke(IPC.configPatch, 'presets', { importKeep: next });
    };
    installImportKeep({ getKeep, setKeep });

    // Adds the launcher into Krunker's own ranked panel, beside FIND MATCH.
    installRankedLaunchButton();

    // Mods on the lobby's icon row, and Reset Mods in the windows that load
    // them, so mods can be changed without leaving a ranked or custom game.
    installModsMenu();

    // And, on the card above it, how far the next rank is. Shares the
    // launcher's observer, so this is a registration rather than a second
    // pass over the menu.
    installRankProgress();

    // Krunker allows one sign-in per page load, so a logout has to be caught
    // as it happens or the alt manager can't explain itself later.
    watchSessionEnd();

    // Puts the client name and version under the in-game round timer.
    setWatermark(cfg.ui.watermark);

    // Hosting a tournament lobby from a nmnez:// link. Installed before the
    // menu furniture below because a link can already be waiting: main holds
    // one until the page says it has finished loading, and that is now.
    installProtocolHost();

    // Adds a changelog row at the top of Krunker's own left menu.
    installChangelogItem();

    // The Settings Library at the bottom of it, whole sets of Krunker
    // settings to switch between. Before QoL Features, so it sits just above.
    installSettingsLibrary({
      getProfiles: () => cfg.presets.profiles,
      saveProfiles: (next) => {
        cfg.presets.profiles = next;
        void ipcRenderer.invoke(IPC.configPatch, 'presets', { profiles: next });
      },
      getKeep,
      setKeep,
    });

    // And QoL Features under it: your own userscripts on one tab, ours on the
    // other.
    installQol({
      getFeatures: () => cfg.features,
      patchFeatures: (partial) => {
        // Through applyLocal, so the mirror and any live effect of a feature
        // are the settings tab's business rather than something this panel
        // has its own copy of.
        for (const [key, value] of Object.entries(partial)) applyLocal('features', key, value);
        void ipcRenderer.invoke(IPC.configPatch, 'features', partial);
      },
      getVisuals: () => cfg.visuals,
      patchVisuals: (partial) => patchVisuals(cfg, partial),
      reload: () => window.location.reload(),
    });

    installUpdatePrompt();
    announceUpdate(capabilities);

    // Splits Loadout/Customize into one row and adds Alt Manager below.
    installMenuButtons({
      onAltManager: () => toggleAltManager({ canStore: capabilities.canStoreAccounts }),
    });

    // After installMenuButtons, which is what creates the Alt Manager button
    // the skin then moves into the header.
    installMenuSkin(cfg.features.menuSkin);

    initChat({
      merged: cfg.features.betterChat,
      historyLimit: cfg.features.chatHistoryLimit,
    });

    // Not part of initChat: this is about where the menu puts chat, which is
    // true whether or not the chat features are on.
    installChatPlacement();

    void applyThemes();
    runUserscripts(lateUserscripts);

    // Last, so everything it can switch on is already installed: the skin,
    // the script runner and the theme list are all reachable from here and
    // the walkthrough applies each answer as it is given.
    installSetup(cfg.ui.setupDone);
  });

  log('preload ready');
}

/**
 * How long after the last change the visuals are written to disk.
 *
 * Long enough to cover a slider being dragged, short enough that closing the
 * client straight after picking a colour keeps the colour. Nothing here waits
 * on the save: the page is already showing the change.
 */
const VISUALS_SAVE_MS = 250;

/**
 * Which parts of the section have changed since the last save.
 *
 * Only these are sent. A crosshair or hitmarker image is stored inline as a
 * data URL and can be most of 200KB, so posting the whole section every time
 * somebody nudges the sky colour would put both images through the IPC
 * channel and back onto disk for no reason.
 */
let dirtyVisuals: { -readonly [K in keyof VisualsConfig]?: VisualsConfig[K] } = {};

const saveVisuals = debounced(() => {
  const changed = dirtyVisuals;
  dirtyVisuals = {};
  if (Object.keys(changed).length > 0) void ipcRenderer.invoke(IPC.configPatch, 'visuals', changed);
}, VISUALS_SAVE_MS);

/**
 * Bring soundMixer.js's settings across, once, into the built-in mixer.
 *
 * Only while that script is not running: with it running, both mixers would
 * apply every volume and the import would turn the second one on. Its keys
 * are removed after, so the import cannot happen twice and overwrite
 * anything changed since.
 */
function importLegacyMixer(cfg: AppConfig): void {
  let keys: string[];
  try {
    keys = Object.keys(window.localStorage).filter((key) => key.startsWith(LEGACY_PREFIX));
  } catch {
    return;
  }
  if (keys.length === 0) return;
  if (typeof (window as unknown as { __lombreSoundMixerUnload?: unknown }).__lombreSoundMixerUnload === 'function') return;

  const imported = fromLegacy((key) => window.localStorage.getItem(key));
  patchVisuals(cfg, { soundMixer: imported });
  for (const key of keys) window.localStorage.removeItem(key);
  log('sound mixer: imported soundMixer.js settings');
}

/** Kill streaks play only while the Soundpacks switch is on as well as their own. */
function effectiveKillStreak(visuals: VisualsConfig): VisualsConfig['killStreak'] {
  return { ...visuals.killStreak, on: visuals.soundpacks.on && visuals.killStreak.on };
}

/**
 * Take a change from the QoL editors: apply it now, save it shortly.
 *
 * Only what was actually handed in is re-applied. Repainting a crosshair
 * because the sky changed would be harmless and is exactly the sort of thing
 * that stops being harmless once something else is added to the section.
 */
function patchVisuals(cfg: AppConfig, partial: Partial<VisualsConfig>): void {
  const next = normaliseVisuals({ ...cfg.visuals, ...partial });
  cfg.visuals = next;

  if (partial.sky) {
    setSky(next.sky);
    dirtyVisuals.sky = next.sky;
  }
  if (partial.ownName) {
    setOwnName(next.ownName);
    dirtyVisuals.ownName = next.ownName;
  }
  if (partial.playerIcon) {
    setPlayerIcon(next.playerIcon);
    dirtyVisuals.playerIcon = next.playerIcon;
  }
  if (partial.crosshair) {
    setCrosshair(next.crosshair);
    dirtyVisuals.crosshair = next.crosshair;
  }
  if (partial.hitmarker) {
    setHitmarker(next.hitmarker);
    dirtyVisuals.hitmarker = next.hitmarker;
  }
  if (partial.killStreak || partial.soundpacks) {
    setKillStreak(effectiveKillStreak(next));
    if (partial.killStreak) dirtyVisuals.killStreak = next.killStreak;
  }
  // Saved at once rather than with the rest: see applyFortnite. Kept in the
  // batch as well, so the delayed save never writes an older copy over it.
  if (partial.soundMixer) {
    setSoundMixer(next.soundMixer);
    dirtyVisuals.soundMixer = next.soundMixer;
  }
  if (partial.soundpacks || partial.fortnite) {
    dirtyVisuals.soundpacks = next.soundpacks;
    dirtyVisuals.fortnite = next.fortnite;
    void applyFortnite(next);
  }

  saveVisuals();
}

/**
 * Mirror a change into the local config and apply whatever can take effect now.
 *
 * Nothing handled here should carry a restart or reload asterisk in the
 * settings tab. If the two lists disagree the UI is lying about what a toggle
 * costs.
 */
function applyLocal(section: keyof AppConfig, key: string, value: unknown): void {
  if (config) {
    (config[section] as unknown as Record<string, unknown>)[key] = value;
  }

  if (section === 'ui') {
    if (key === 'perfHud' && hud) {
      if (value === true) hud.show();
      else hud.hide();
    } else if (key === 'perfHudCorner' && hud && typeof value === 'string') {
      hud.setOptions({ corner: value as HudCorner });
    } else if (key === 'perfHudDetail' && hud && (value === 'fps' || value === 'full')) {
      hud.setOptions({ detail: value });
    } else if (key === 'hardpointCounter') {
      setHardpointCounter(value === true);
    } else if (key === 'watermark') {
      setWatermark(value === true);
    } else if (key === 'hideAdContainers') {
      setAdContainerHiding(value === true);
    }
    return;
  }

  if (section === 'fixes') {
    // Applies on the next pointer-lock request, so no reload asterisk.
    if (key === 'rawInput') setRawInput(value === true);
    return;
  }

  if (section === 'features') {
    if (key === 'betterChat' || key === 'chatHistoryLimit') {
      const features = config?.features;
      setChatOptions({
        merged: features?.betterChat === true,
        historyLimit: features?.chatHistoryLimit ?? 0,
      });
    } else if (key === 'accuracyCounter') {
      setAccuracyCounter(value === true);
    } else if (key === 'accuracyPlacement') {
      setAccuracyPlacement('bottom');
    } else if (key === 'boardRankIcons') {
      setBoardRankIcons(value === true);
    } else if (key === 'hideDeathStats') {
      setDeathStatsHiding(value === true);
    } else if (key === 'hideMenuPromos') {
      // Just a stylesheet, so it toggles without a reload.
      setMenuPromoHiding(value === true);
    } else if (key === 'menuSkin') {
      // A stylesheet and two element moves, both reversible, so this one
      // toggles live as well.
      setMenuSkin(value === true);
      // Turning our own styling on puts any custom theme down with it.
      // Leaving it loaded would mean the Theme row reads as set while the
      // picker is greyed out, and the two stylesheets would be arguing
      // underneath - see the note in buildThemeRows.
      if (value === true && activeTheme() !== '') {
        const dropped = activeTheme().replace(/\.css$/i, '');
        setActiveTheme('');
        if (config) config.features.activeTheme = '';
        void ipcRenderer.invoke(IPC.configPatch, 'features', { activeTheme: '' });
        showToast(`Theme "${dropped}" cleared - the NM/NZ style replaces it`, 3600);
      }
    } else if (key === 'resourceSwapper' && value === true) {
      // The folder is only scanned at startup, so enabling the swapper mid-
      // session would otherwise match nothing until the next launch.
      void ipcRenderer.invoke(IPC.swapperRescan);
    }
  }
}

async function applyThemes(): Promise<void> {
  try {
    const themes = (await ipcRenderer.invoke(IPC.themesGet)) as ThemeFile[];
    setThemes(themes);
    const wanted = config?.features.activeTheme ?? '';
    if (wanted !== '' && !setActiveTheme(wanted)) {
      // Theme was deleted while the client was closed. Mention it once and
      // clear the selection, or the warning comes back every launch forever
      // for a file that isn't.
      showToast(`Theme "${wanted}" is missing, selection cleared`);
      if (config) config.features.activeTheme = '';
      void ipcRenderer.invoke(IPC.configPatch, 'features', { activeTheme: '' });
    }
    log(`themes: ${themes.length} file(s), active "${activeTheme() || 'none'}"`);
  } catch (err) {
    console.error(BRANDING.logPrefix, 'theme load failed:', err);
  }
}

function fetchUserscripts(): Userscript[] {
  try {
    const scripts: unknown = ipcRenderer.sendSync(IPC.userscriptsGet);
    return Array.isArray(scripts) ? (scripts as Userscript[]) : [];
  } catch (err) {
    console.error(BRANDING.logPrefix, 'userscript load failed:', err);
    return [];
  }
}

function runUserscripts(scripts: readonly Userscript[]): void {
  for (const script of scripts) {
    try {
      // Running user JavaScript is the whole feature, so implied-eval isn't
      // telling us anything. What actually keeps this sane: the feature is
      // off by default, source only comes from a local folder the user
      // controls, and main still origin-checks any IPC a script attempts.
      //
      // One function scope each, so a `const` collision between two scripts
      // doesn't take both of them down.
      // eslint-disable-next-line @typescript-eslint/no-implied-eval, @typescript-eslint/no-unsafe-call
      new Function(script.source)();
      log(`userscript${script.runAt === 'start' ? ' (document-start)' : ''}: ${script.title}`);
    } catch (err) {
      console.error(BRANDING.logPrefix, `userscript "${script.name}" threw:`, err);
    }
  }
}

// ── Messages from main ──

ipcRenderer.on(IPC.hotkeyAction, (_event, action: HotkeyAction) => {
  if (action === 'toggleSettings') {
    settingsTab?.open();
  } else if (action === 'findMatch') {
    void matchSearch?.run();
  } else if (action === 'togglePerfHud') {
    const visible = hud?.toggle() ?? false;
    applyLocal('ui', 'perfHud', visible);
    void ipcRenderer.invoke(IPC.configPatch, 'ui', { perfHud: visible });
  }
});

ipcRenderer.on(IPC.toast, (_event, message: unknown) => {
  if (typeof message === 'string') showToast(message);
});

// Themes folder changed on disk, so swap the stylesheets in place. This is
// what makes editing a theme in a text editor show up when you save.
ipcRenderer.on(IPC.themesChanged, (_event, themes: unknown) => {
  if (!Array.isArray(themes)) return;
  setThemes(themes as ThemeFile[]);
  // Rebuild the dropdown too, in case a file appeared or vanished.
  settingsTab?.refresh();
});

/**
 * Show what changed, once, after an update.
 *
 * The version is compared against the one the notes were last shown for
 * rather than against anything the updater says, so this fires whichever way
 * the new build arrived: through the in-client updater, or by running a fresh
 * installer over the top.
 *
 * A blank lastSeenVersion means a fresh install, and there is nothing to
 * catch up on then, so it records the version and stays quiet.
 */
function announceUpdate(capabilities: Capabilities): void {
  const { version, lastSeenVersion } = capabilities;
  if (version === '' || version === lastSeenVersion) return;

  if (lastSeenVersion !== '') {
    // A beat after the menu settles, or the panel opens against a page that
    // is still building itself.
    setTimeout(() => showPatchNotes(version), 1200);
  }
  void ipcRenderer.invoke(IPC.updateNotesSeen, version);
}

function onDomReady(fn: () => void): void {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', fn, { once: true });
  } else {
    fn();
  }
}
