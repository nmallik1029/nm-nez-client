/**
 * IPC channel names, shared by main and preload so the two can't drift apart.
 *
 * Listing a channel here doesn't make it callable. It still has to be
 * registered through the origin-checked registry in `main/ipc/registry.ts`.
 */
export const IPC = {
  /** Renderer -> main. Returns the full AppConfig. */
  configGet: 'config:get',
  /**
   * Renderer -> main. What the running binary can do, as opposed to what the
   * user has turned on. Only main can feature-detect the patched Electron
   * APIs, and the settings UI needs to know whether a change costs a restart
   * before it can say so.
   */
  capabilities: 'app:capabilities',
  /** Renderer -> main. Shallow-merge into one section; returns the new section. */
  configPatch: 'config:patch',
  /** Renderer -> main. Reveal a user folder in Explorer. */
  openFolder: 'app:open-folder',
  /** Renderer -> main. Restart to apply Chromium switch changes. */
  relaunch: 'app:relaunch',
  /** Renderer -> main. Copy the current game link to the clipboard. */
  copyGameLink: 'app:copy-game-link',
  /** Renderer -> main. Read a game link from the clipboard and navigate. */
  joinFromClipboard: 'app:join-from-clipboard',
  /** Renderer -> main. Capture the window to a PNG; returns the saved path. */
  screenshot: 'app:screenshot',
  /** Renderer -> main. Every `.css` in the themes folder, with its contents. */
  themesGet: 'themes:get',
  /** Renderer -> main. Re-scan the swap folder; returns the new file count. */
  swapperRescan: 'swapper:rescan',
  /** Renderer -> main. What is in the swap folder, as `SwapEntry[]`. */
  swapperList: 'swapper:list',
  /**
   * Renderer -> main. Write an uploaded file into the swap folder, then
   * rescan. Args: path (bare name or game path), bytes. Returns `SwapSaveResult`.
   */
  swapperAdd: 'swapper:add',
  /** Renderer -> main. Delete one swap file and rescan; returns `SwapEntry[]`. */
  swapperRemove: 'swapper:remove',
  /** Renderer -> main. The knife library, as `KnifeInfo[]`. See main/swapper/knives.ts. */
  knivesList: 'knives:list',
  /** Renderer -> main. Add a knife as a new entry and use it. Args: `KnifeAdd`. Returns `KnivesResult`. */
  knivesAdd: 'knives:add',
  /** Renderer -> main. Replace one part of a knife. Args: id, part, bytes. Returns `KnivesResult`. */
  knivesPart: 'knives:part',
  /** Renderer -> main. Rename or renumber a knife. Args: id, `{ name?, slot? }`. Returns `KnivesResult`. */
  knivesUpdate: 'knives:update',
  /** Renderer -> main. Use a knife, putting away the one on its slot. Args: id. Returns `KnivesResult`. */
  knivesUse: 'knives:use',
  /** Renderer -> main. Stop using a knife but keep it. Args: id. Returns `KnivesResult`. */
  knivesStop: 'knives:stop',
  /** Renderer -> main. Delete a knife from the library. Args: id. Returns `KnivesResult`. */
  knivesRemove: 'knives:remove',
  /** Renderer -> main. Live lobby list plus per-region latency. */
  matchmakerScan: 'matchmaker:scan',

  /**
   * Game page -> main. Hands over the ranked auth token from localStorage.
   * The queue socket needs it and only the page can see it.
   */
  rankedToken: 'ranked:token',
  /** Game page -> main. Open the standalone queue window. */
  rankedOpen: 'ranked:open',
  /** Queue window -> main. Begin queueing with the configured selection. */
  rankedStart: 'ranked:start',
  /** Queue window -> main. Leave the queue. */
  rankedStop: 'ranked:stop',
  /** Queue window -> main. Persist the region selection. */
  rankedSetRegions: 'ranked:set-regions',
  /** Main -> queue window. Current queue state. */
  rankedState: 'ranked:state',
  /**
   * Renderer -> main. What the queue is doing right now.
   *
   * The queue lives in main and keeps running across a reload or a jump to
   * another server, so a freshly loaded page has to ask rather than wait for
   * the next push: otherwise an already-running queue looks idle until it
   * happens to change state.
   */
  rankedCurrent: 'ranked:current',
  /** Renderer -> main. The match-found sound as a data URL, or null. */
  rankedSound: 'ranked:sound',
  /**
   * Renderer -> main. The two menu screenshots the walkthrough shows,
   * as data URLs. Either may be null if the file is missing.
   */
  setupPreviews: 'setup:previews',
  /**
   * Renderer -> main. The map scenes the sky editor previews against, as data
   * URLs with the sky cut out of them. Empty when none are bundled, which the
   * editor falls back from to a plain block of colour.
   */
  skyScenes: 'sky:scenes',
  /**
   * Renderer -> main. The badge pictures that go beside a name on the
   * scoreboards, as data URLs keyed by the badge id. Empty when the client
   * ships none, which draws no badges rather than broken images.
   */
  badges: 'badges:list',
  /**
   * Renderer -> main. What the team publishes for every client: who wears
   * which badge, and the settings library. A `ClientContent`, from the repo
   * when it can be reached and the last copy otherwise. See
   * main/client-content.ts.
   */
  clientContent: 'content:get',
  /**
   * Renderer -> main. One settings library pick's screenshot, by its file
   * name, as a data URL or null. Fetched the first time it is asked for and
   * kept on disk after.
   */
  contentImage: 'content:image',

  /*
   * Accounts get their own channels rather than riding on config:get and
   * config:patch. Those two are wide open to the settings UI, and these are
   * passwords. This way the only route to a decrypted password is asking for
   * one account by id.
   */
  accountsList: 'accounts:list',
  accountsSave: 'accounts:save',
  accountsRemove: 'accounts:remove',
  accountsRename: 'accounts:rename',
  /** Renderer -> main. Decrypt one account so the page can sign in with it. */
  accountsReveal: 'accounts:reveal',

  /**
   * Renderer -> main. What the updater already found, if anything.
   *
   * The check starts before the page can possibly be listening, so the push
   * alone would be lost on a fast answer. The renderer asks once it is ready
   * instead of main trying to guess when that is.
   */
  updateCurrent: 'update:current',
  /** Renderer -> main. Look for a new release now. */
  updateCheck: 'update:check',
  /** Renderer -> main. Start downloading the release we found. */
  updateDownload: 'update:download',
  /** Renderer -> main. Quit and run the installer. Does not return. */
  updateInstall: 'update:install',
  /** Renderer -> main. Record that the patch notes for this version were shown. */
  updateNotesSeen: 'update:notes-seen',
  /** Main -> renderer. Where the update is up to; see UpdateState. */
  updateState: 'update:state',

  /**
   * Renderer -> main, **sync**. The enabled userscripts, sources and all, as
   * `Userscript[]`. Synchronous because the preload has to run the
   * `@run-at document-start` ones before Krunker's own script, and an invoke
   * resolves too late for that. Asked once per page load; the preload holds
   * the rest for DOM ready.
   */
  userscriptsGet: 'userscripts:get',
  /**
   * Renderer -> main. Every kill streak pack: the ones on disk with their
   * tier counts, and the rest of the catalog. A `KillPackListing`.
   */
  killPacksGet: 'killpacks:get',
  /** Renderer -> main. Download one catalog pack by id. True once it is on disk and checked. */
  killPacksInstall: 'killpacks:install',
  /** Renderer -> main. Delete one downloaded pack by id. Never the user's own. */
  killPacksRemove: 'killpacks:remove',
  /** Renderer -> main. Every soundpack and whether it is installed. A `SoundpackStatus[]`. */
  soundpacksGet: 'soundpacks:get',
  /** Renderer -> main. Download one soundpack by id. True once it is on disk and checked. */
  soundpacksInstall: 'soundpacks:install',
  /** Renderer -> main. Delete one installed soundpack by id. */
  soundpacksRemove: 'soundpacks:remove',
  /**
   * Game page -> main. Whether an Escape press should be taken by main and
   * turned into a release: true while the mouse is locked and nothing is
   * being typed into. See shared/escape-lock.ts.
   */
  escapeReleasesLock: 'pointer-lock:escape-releases',
  /** Main -> game page. Release pointer lock from code, in place of the Escape main took. */
  releasePointerLock: 'pointer-lock:release',
  /**
   * Renderer -> main. What is in the scripts folder, without the sources.
   *
   * Its own channel rather than a flag on userscriptsGet, because that one
   * is the load path and answers with every byte of every file. The QoL
   * panel is drawing a list of names and sizes and has no use for megabytes
   * of JavaScript.
   */
  userscriptsList: 'userscripts:list',
  /** Renderer -> main. Write a dropped `.js` into the scripts folder. */
  userscriptsAdd: 'userscripts:add',
  /** Renderer -> main. Delete one file from the scripts folder. */
  userscriptsRemove: 'userscripts:remove',
  /** Renderer -> main. Suspend global hotkeys while the rebind dialog captures. */
  hotkeyCaptureLock: 'hotkeys:capture-lock',

  /** Main -> renderer. A hotkey fired; payload is a HotkeyAction. */
  hotkeyAction: 'hotkey:action',
  /**
   * Main -> renderer. A `nmnez://` link Windows handed us, verbatim.
   *
   * Sent unparsed on purpose. `shared/protocol.ts` is what decides whether a
   * link is one we act on, and having one answer to that rather than one per
   * side of the IPC boundary is the point of it being shared.
   */
  protocolUrl: 'protocol:url',
  /** Main -> renderer. Transient status text for the in-page toast. */
  toast: 'app:toast',
  /** Main -> renderer. Measured round-trip to the match server, in ms. */
  serverPing: 'ping:sample',
  /**
   * Main -> renderer. Themes folder changed on disk; payload is the fresh
   * list. Edit a stylesheet in an editor and it lands in-game on save.
   */
  themesChanged: 'themes:changed',
} as const;

/** One file in the scripts folder, as the QoL panel lists them. */
/**
 * When a userscript runs, from its `@run-at` header.
 *
 * `start` is `document-start`: before any of the page's own script, which is
 * what a script that hooks the game as it boots is asking for. Everything
 * else, `document-end` and `document-idle` included and a script with no
 * header at all, is `ready`: once the page is built and the client's own UI
 * is in.
 */
export type UserscriptRunAt = 'start' | 'ready';

/** One enabled userscript, as `userscriptsGet` hands it to the page. */
export interface Userscript {
  readonly name: string;
  readonly source: string;
  /** From a Tampermonkey-style `@name` header, falling back to the filename. */
  readonly title: string;
  readonly runAt: UserscriptRunAt;
}

export interface UserscriptInfo {
  /** Filename, which is also its id: the folder cannot hold two. */
  readonly name: string;
  /** From a Tampermonkey-style `@name` header, falling back to the filename. */
  readonly title: string;
  readonly bytes: number;
}

/**
 * What came of trying to save a dropped file.
 *
 * A result rather than a thrown error, because every one of these is
 * something to show the person who dropped the file, and an `invoke`
 * rejection arrives wrapped in "Error invoking remote method" before the
 * sentence anyone wrote.
 */
export interface UserscriptSaveResult {
  readonly ok: boolean;
  /** Why not, ready to read. Empty when it worked. */
  readonly problem: string;
  /** The folder afterwards, whether or not anything changed. */
  readonly scripts: readonly UserscriptInfo[];
}

/** One file in the swap folder, as the QoL panel lists them. */
export interface SwapEntry {
  /** Path from the swap root, POSIX-separated and lowercased. */
  readonly path: string;
  readonly bytes: number;
  /** A data URL of the file for a thumbnail, when it is a small enough image. */
  readonly preview?: string;
}

/** One knife in the library. */
export interface KnifeInfo {
  readonly id: string;
  readonly name: string;
  /** The in-game knife it replaces: melee_<slot>. */
  readonly slot: number;
  /** In the swap folder, so the game loads it. */
  readonly active: boolean;
  readonly added: number;
  readonly model: boolean;
  readonly texture: boolean;
  readonly icon: boolean;
  /** Its icon, or texture, as a data URL when small enough. */
  readonly preview?: string | undefined;
}

export interface KnifeAdd {
  readonly name: string;
  readonly slot: number;
  readonly parts: { readonly model?: Uint8Array; readonly texture?: Uint8Array; readonly icon?: Uint8Array };
}

export interface KnivesResult {
  readonly ok: boolean;
  /** Why not, when it did not work; else what happened. Ready to read. */
  readonly message: string;
  readonly knives: readonly KnifeInfo[];
}

export interface SwapSaveResult {
  readonly ok: boolean;
  /** Why not, ready to read. Empty when it worked. */
  readonly problem: string;
  readonly files: readonly SwapEntry[];
}

export interface ThemeFile {
  readonly name: string;
  readonly css: string;
}

/** Result of one matchmaker scan. */
export interface ScanResult {
  readonly lobbies: readonly import('./matchmaker').Lobby[];
  readonly pings: Readonly<Record<string, number>>;
  /** Present when the scan failed; `lobbies` is then empty. */
  readonly error?: string;
}

/**
 * Where an update has got to.
 *
 * One shape for the whole flow rather than a channel per event, because the
 * UI is a single panel that swaps between these and a flat union is what it
 * actually switches on.
 */
export type UpdateState =
  | { readonly status: 'idle' }
  | { readonly status: 'checking' }
  | { readonly status: 'none'; readonly version: string }
  | { readonly status: 'available'; readonly version: string }
  | { readonly status: 'downloading'; readonly version: string; readonly percent: number }
  | { readonly status: 'ready'; readonly version: string }
  | { readonly status: 'installing'; readonly version: string }
  | { readonly status: 'error'; readonly message: string };

/** What the binary we're running on supports. */
export interface Capabilities {
  /**
   * `BrowserWindow.setFrameCap()` exists, i.e. this is the patched Electron.
   * When true the FPS cap applies immediately instead of on restart.
   */
  readonly liveFrameCap: boolean;
  /**
   * OS-level encryption is available. When false the alt manager hides its
   * save button rather than writing passwords somewhere readable.
   */
  readonly canStoreAccounts: boolean;
  /**
   * This build can update itself, i.e. it's the NSIS install or the Linux
   * AppImage. False for `npm start` and for the portable exe, which has
   * nowhere to install to. The UI hides the update controls rather than offering a
   * button that can only fail.
   */
  readonly canUpdate: boolean;
  /** Running version, so the renderer can tell when it has changed. */
  readonly version: string;
  /**
   * `process.platform` of main, for the settings that differ by OS. The page
   * can't tell reliably by itself: the user agent is ours to rewrite.
   */
  readonly platform: string;
  /** Version the patch notes were last shown for. '' on a fresh install. */
  readonly lastSeenVersion: string;
}

export type IpcChannel = (typeof IPC)[keyof typeof IPC];

/** Folders the settings UI can reveal. Keep in sync with `main/paths.ts`. */
export type OpenableFolder = 'swap' | 'themes' | 'scripts' | 'backgrounds' | 'screenshots';
