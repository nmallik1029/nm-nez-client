import {
  DEFAULT_SOUND_MIXER,
  mixedVolume,
  mixerAnswer,
  slotLabel,
  type MixerAnswer,
  type SoundMixerConfig,
} from '../../shared/sound-mixer';
import { SHEETS, STYLE_IDS, UI_IDS } from '../../shared/ui';
import { defineStyle } from '../style';

/**
 * The sound mixer, in the page: every sound the game plays has its volume
 * argument scaled by the slider it belongs to. See shared/sound-mixer.ts for
 * which slider that is.
 *
 * Based on Lombre_Blanche's soundMixer.js. Differences from it:
 *
 *  - Settings come from the client's config and the QoL editor, not from
 *    localStorage and lombreModules.js's Modules menu.
 *  - Wrapped once and never unwrapped, like every other wrapper on `SOUND`
 *    (see game-sound.ts): unwrapping drops whatever wrapped on top since.
 *    Off, each wrapper is one check and a straight call through.
 *  - Nothing is installed until the mixer is first switched on.
 *
 * TEAMMATES. Another player's sound comes from the game's
 * `playerSound(sound, playerId, ...)`, which calls `play3D` and friends. The
 * wrapper on those reads the caller's arguments for the player id, which
 * takes a non-strict function, built with `new Function` since this module is
 * strict. Who is on which team comes from the game socket's player list,
 * read only: the same two messages the original script read, never anyone's
 * position. A socket opened before the mixer was switched on is not watched,
 * so teammates are known from the next match joined.
 */

/** Where the volume argument sits in each of the sound manager's play functions. */
const VOLUME_ARG: Readonly<Record<string, number>> = {
  play: 1,
  play3D: 4,
  play3Dv: 5,
  play3Dv2: 5,
  play3DL: 4,
};

/** How long to keep looking for the sound manager: two minutes, as game-sound.ts. */
const FIND_MS = 120_000;
const FIND_EVERY_MS = 100;
/** Sounds kept for the editor's Recently played list. */
const RECENT_MAX = 16;
/** Lines in the on-screen list. */
const NAMES_MAX = 12;

type PlayFn = ((...args: unknown[]) => unknown) & { __nmMixer?: boolean };
type SoundManager = Record<string, unknown> & { play?: unknown; __nmMixer?: boolean };

let config: SoundMixerConfig = DEFAULT_SOUND_MIXER;
let installed = false;

/** Apply a config. The first one that is on puts the hooks in. */
export function setSoundMixer(next: SoundMixerConfig): void {
  config = next;
  if (next.on && !installed) {
    installed = true;
    watchSockets();
    findSoundManager();
  }
  if (!next.on || !next.showNames) hideNames();
}

/** Is Lombre's own soundMixer.js running too? Both at once applies every volume twice. */
export function legacyMixerRunning(): boolean {
  return typeof (window as unknown as { __lombreSoundMixerUnload?: unknown }).__lombreSoundMixerUnload === 'function';
}

// ── recently played ──

export interface HeardSound {
  readonly name: string;
  /** Where it was decided, for people: a slider's label or a rule's name. */
  readonly by: string;
  readonly factor: number;
}

/** Newest first, one entry per name. */
const recent: HeardSound[] = [];

/** The sounds heard lately, newest first. For the editor's Recently played list. */
export function recentSounds(): readonly HeardSound[] {
  return recent;
}

function heard(name: string, answer: MixerAnswer): void {
  const by = answer.rule
    ? answer.by.startsWith('not mixed') ? answer.by : `rule ${answer.by}`
    : slotLabel(answer.by);
  if (recent[0]?.name !== name) {
    const at = recent.findIndex((entry) => entry.name === name);
    if (at !== -1) recent.splice(at, 1);
    recent.unshift({ name, by, factor: answer.factor });
    if (recent.length > RECENT_MAX) recent.length = RECENT_MAX;
  } else {
    recent[0] = { name, by, factor: answer.factor };
  }
  if (config.showNames) showName(name, by, answer.factor);
}

// ── the hooks ──

function findSoundManager(): void {
  const current = (window as unknown as { SOUND?: SoundManager }).SOUND;
  if (current && typeof current.play === 'function') {
    hookSound(current);
    return;
  }

  // Caught the moment the game makes it, so every sound it ever plays is
  // mixed, from the first.
  const own = Object.getOwnPropertyDescriptor(window, 'SOUND');
  if (!own || own.configurable === true) {
    let value: unknown = own?.value;
    try {
      Object.defineProperty(window, 'SOUND', {
        configurable: true,
        enumerable: true,
        get: () => value,
        set: (next: unknown) => {
          value = next;
          const manager = next as SoundManager | null;
          if (manager && typeof manager.play === 'function') {
            Object.defineProperty(window, 'SOUND', { configurable: true, enumerable: true, writable: true, value: next });
            hookSound(manager);
          }
        },
      });
    } catch {
      // The poll below still finds it.
    }
  }

  // In case the game sets it some other way.
  const started = Date.now();
  const poll = (): void => {
    if (found) return;
    const manager = (window as unknown as { SOUND?: SoundManager }).SOUND;
    if (manager && typeof manager.play === 'function') {
      hookSound(manager);
      return;
    }
    if (Date.now() - started < FIND_MS) setTimeout(poll, FIND_EVERY_MS);
  };
  setTimeout(poll, FIND_EVERY_MS);
}

/** The caller's arguments, which a strict function cannot read. Null where eval is blocked. */
const makeCallerReader = ((): ((run: Run) => PlayFn) | null => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    return new Function(
      'run',
      'return function nmMixer3D() { var a = null; try { var c = nmMixer3D.caller; a = c && c.arguments; } catch (e) {} return run(this, arguments, a); };',
    ) as (run: Run) => PlayFn;
  } catch {
    return null;
  }
})();

type Run = (self: unknown, args: ArrayLike<unknown>, callerArgs: ArrayLike<unknown> | null) => unknown;

/** Set once the sound manager is hooked, which ends the search for it. */
let found = false;

function hookSound(sound: SoundManager): void {
  found = true;
  if (sound.__nmMixer === true) return;
  sound.__nmMixer = true;

  for (const [method, at] of Object.entries(VOLUME_ARG)) {
    const original = sound[method] as PlayFn | undefined;
    if (typeof original !== 'function' || original.__nmMixer === true) continue;
    const positioned = method !== 'play';

    const run: Run = (self, args, callerArgs) => {
      const name = args[0];
      if (!config.on || typeof name !== 'string') return original.apply(self, args as unknown[]);
      inSound++;
      try {
        return mix(self, args, callerArgs, name);
      } finally {
        inSound--;
      }
    };
    const mix = (self: unknown, args: ArrayLike<unknown>, callerArgs: ArrayLike<unknown> | null, name: string): unknown => {
      try {
        const ally =
          positioned &&
          callerArgs !== null &&
          callerArgs[0] === name &&
          isTeammate(callerArgs[1]);
        const answer = mixerAnswer(name, positioned, ally, config);
        heard(name, answer);
        if (answer.factor > 1) return boosted(answer.factor, () => original.apply(self, args as unknown[]));
        if (answer.factor !== 1) {
          const copy = Array.prototype.slice.call(args) as unknown[];
          while (copy.length <= at) copy.push(undefined);
          copy[at] = mixedVolume(copy[at], answer.factor);
          return original.apply(self, copy);
        }
      } catch {
        // Never cost someone a sound over how loud it was going to be.
      }
      return original.apply(self, args as unknown[]);
    };

    const wrapped: PlayFn =
      positioned && makeCallerReader
        ? makeCallerReader(run)
        : function (this: unknown, ...args: unknown[]): unknown {
            return run(this, args, null);
          };
    wrapped.__nmMixer = true;
    sound[method] = wrapped;
  }

  watchUnmapped(sound);
  hookHowler();
}

// ── louder than the game plays it ──

interface HowlSound {
  _volume?: number;
  _node?: { gain?: { setValueAtTime: (value: number, time: number) => void } };
}
interface HowlLike {
  _soundById?: (id: number) => HowlSound | null;
}
type HowlPlay = ((this: HowlLike, ...args: unknown[]) => unknown) & { __nmMixer?: boolean };

/** How deep in the sound manager's own play calls we are; 0 is outside them. */
let inSound = 0;

/** Sounds started by Howler during the boosted call under way, or null when there is none. */
let started: { howl: HowlLike; id: number }[] | null = null;

/**
 * Note every sound Howler starts, so a boosted call can find the ones it made.
 * Howler is Krunker's own copy, a plain global loaded before the game.
 */
function hookHowler(): void {
  const proto = (window as unknown as { Howl?: { prototype?: { play?: HowlPlay } } }).Howl?.prototype;
  const original = proto?.play;
  if (!proto || typeof original !== 'function' || original.__nmMixer === true) return;
  const wrapped: HowlPlay = function (this: HowlLike, ...args: unknown[]): unknown {
    const id = original.apply(this, args);
    if (started !== null && typeof id === 'number') started.push({ howl: this, id });
    // Started by the game without going through its sound manager: not mixed,
    // but listed, so no sound the game plays is out of sight.
    if (inSound === 0 && config.on) {
      try {
        const src = (this as { _src?: unknown })._src;
        const file = String(Array.isArray(src) ? src[0] : src ?? '');
        const name = /\/([^/?#]+?)(?:\.[a-z0-9]+)?(?:[?#].*)?$/i.exec(file)?.[1];
        if (name !== undefined && !file.startsWith('data:')) heard(name, { factor: 1, by: 'not mixed: direct', rule: true });
      } catch {
        // Listening only.
      }
    }
    return id;
  };
  wrapped.__nmMixer = true;
  proto.play = wrapped;
}

interface AudioOut {
  ctx?: {
    destination: unknown;
    createDynamicsCompressor?: () => {
      threshold: { value: number };
      knee: { value: number };
      ratio: { value: number };
      attack: { value: number };
      release: { value: number };
      connect: (to: unknown) => void;
    };
  };
  masterGain?: { connect: (to: unknown) => void; disconnect: () => void };
}

let limited = false;

/**
 * A limiter between the game's master volume and the speakers, put in the
 * first time anything is boosted. A footstep at 10x is well past full scale
 * up close, and without this it would clip into a crackle. It only acts on
 * peaks near full, so the game sounds the same until something boosted is
 * loud enough to need it.
 */
function limitOutput(): void {
  if (limited) return;
  const howler = (window as unknown as { Howler?: AudioOut }).Howler;
  const ctx = howler?.ctx;
  const master = howler?.masterGain;
  if (!ctx?.createDynamicsCompressor || !master) return;
  try {
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.1;
    master.disconnect();
    master.connect(limiter);
    limiter.connect(ctx.destination);
    limited = true;
  } catch {
    // Without it a boost still works; it can only crackle when very loud.
    try {
      master.connect(ctx.destination);
    } catch {
      // Already connected.
    }
  }
}

/**
 * Run one of the game's play calls, then raise the gain of whatever it
 * started by `factor`. The gain node takes values past 1 where Howler's
 * volume() does not, and it is after the 3D panner, so the sound keeps its
 * place and its falloff. Set after the game's call returns, so a volume the
 * game sets on the sound inside the call is boosted rather than undone.
 */
function boosted(factor: number, call: () => unknown): unknown {
  hookHowler();
  limitOutput();
  const outer = started;
  const mine: { howl: HowlLike; id: number }[] = [];
  started = mine;
  let result: unknown;
  try {
    result = call();
  } finally {
    started = outer;
    outer?.push(...mine);
  }
  const ctx = (window as unknown as { Howler?: { ctx?: { currentTime: number } } }).Howler?.ctx;
  for (const { howl, id } of mine) {
    try {
      const sound = howl._soundById?.(id);
      const gain = sound?._node?.gain;
      if (ctx && gain) gain.setValueAtTime((sound?._volume ?? 1) * factor, ctx.currentTime);
    } catch {
      // Louder or not, the sound already plays.
    }
  }
  return result;
}

/**
 * Any other `play...` the sound manager has, wrapped to be heard but not
 * changed: where its volume goes is not known, so it is not touched. A sound
 * that comes this way shows in Recently played and on screen as "not mixed",
 * with the function's name, which is what it takes to add it above.
 */
function watchUnmapped(sound: SoundManager): void {
  const names = new Set<string>();
  for (let o: object | null = sound; o !== null && o !== Object.prototype; o = Object.getPrototypeOf(o) as object | null) {
    for (const key of Object.getOwnPropertyNames(o)) if (/^play/.test(key) && !(key in VOLUME_ARG)) names.add(key);
  }
  for (const method of names) {
    const original = sound[method] as PlayFn | undefined;
    if (typeof original !== 'function' || original.__nmMixer === true) continue;
    const wrapped: PlayFn = function (this: unknown, ...args: unknown[]): unknown {
      const name = args[0];
      if (config.on && typeof name === 'string') {
        try {
          heard(name, { factor: 1, by: `not mixed: ${method}`, rule: true });
        } catch {
          // Listening only.
        }
      }
      return original.apply(this, args);
    };
    wrapped.__nmMixer = true;
    sound[method] = wrapped;
  }
}

// ── teammates ──

/** Player id to team, null in a free-for-all. */
const teamOf = new Map<number, unknown>();
let myAccount: number | null = null;
let myId: number | null = null;
let myTeam: unknown = null;

function isTeammate(id: unknown): boolean {
  if (typeof id !== 'number' || id === myId || myTeam === null || myTeam === undefined) return false;
  const team = teamOf.get(id);
  return team !== null && team !== undefined && team === myTeam;
}

/** Fields of one player's block in a "0" message, as the original script found them. */
const F = { ID: 1, NAME: 5, TEAM: 9, NAME_AGAIN: 28, ACCOUNT: 31 } as const;

function blockSize(p: readonly unknown[]): number {
  const first = p[0] as string;
  for (let i = F.ACCOUNT + 1; i < p.length; i++) {
    const at = p[i];
    if (
      typeof at === 'string' &&
      at.length === first.length &&
      typeof p[i + F.ID] === 'number' &&
      typeof p[i + F.NAME] === 'string' &&
      p[i + F.NAME] === p[i + F.NAME_AGAIN]
    ) {
      return i;
    }
  }
  return p.length;
}

function onPlayers(p: unknown): void {
  if (!Array.isArray(p) || typeof p[0] !== 'string') return;
  const list = p as unknown[];
  const size = blockSize(list);
  if (size <= 0) return;
  for (let i = 0; i + F.ACCOUNT < list.length; i += size) {
    const id = list[i + F.ID];
    if (typeof id !== 'number') continue;
    const team = list[i + F.TEAM];
    teamOf.set(id, team);
    if (myAccount !== null && list[i + F.ACCOUNT] === myAccount) {
      myId = id;
      myTeam = team;
    }
  }
}

function onSocketMessage(data: unknown): void {
  if (!(data instanceof ArrayBuffer) || data.byteLength < 4) return;
  const bytes = new Uint8Array(data);
  const type = messageType(bytes);
  if (type !== '0' && type !== 'a' && type !== 'init') return;
  try {
    const msg = decode(bytes) as unknown[];
    if (type === '0') onPlayers(msg[1]);
    else if (type === 'a') myAccount = typeof msg[2] === 'number' ? msg[2] : myAccount;
    else {
      // A new game.
      teamOf.clear();
      myId = null;
      myTeam = null;
    }
  } catch {
    // Not a message we understand; nothing depends on it.
  }
}

/**
 * Listen to every socket's messages after the game's own handler has had
 * them. Read only: the game's handler is called first and its answer
 * returned, and the property reads back as the game's own function.
 */
function watchSockets(): void {
  if (!makeCallerReader) return; // Without the caller's arguments, teams are no use.
  const proto = WebSocket.prototype;
  const onmessage = Object.getOwnPropertyDescriptor(proto, 'onmessage');
  if (!onmessage?.get || !onmessage.set) return;
  // Kept to be called with the socket as `this`, through .call and .apply.
  /* eslint-disable @typescript-eslint/unbound-method */
  const getter = onmessage.get;
  const setter = onmessage.set;
  const add = proto.addEventListener;
  const remove = proto.removeEventListener;
  /* eslint-enable @typescript-eslint/unbound-method */

  type Handler = (this: WebSocket, event: MessageEvent) => unknown;
  const wrapped = new WeakMap<Handler, Handler>();
  const originals = new WeakMap<Handler, Handler>();
  const wrap = (fn: Handler): Handler => {
    let w = wrapped.get(fn);
    if (!w) {
      w = function (this: WebSocket, event: MessageEvent): unknown {
        // eslint-disable-next-line prefer-rest-params
        const result = fn.apply(this, arguments as unknown as [MessageEvent]);
        try {
          onSocketMessage(event?.data);
        } catch {
          // Read only; never the game's problem.
        }
        return result;
      };
      wrapped.set(fn, w);
      originals.set(w, fn);
    }
    return w;
  };

  Object.defineProperty(proto, 'onmessage', {
    configurable: true,
    enumerable: onmessage.enumerable ?? true,
    get(this: WebSocket) {
      const current = getter.call(this) as Handler | null;
      return (current && originals.get(current)) ?? current;
    },
    set(this: WebSocket, fn: unknown) {
      setter.call(this, typeof fn === 'function' ? wrap(fn as Handler) : fn);
    },
  });
  proto.addEventListener = function (
    this: WebSocket,
    type: string,
    fn: unknown,
    options?: boolean | AddEventListenerOptions,
  ): void {
    if (type === 'message' && typeof fn === 'function') {
      add.call(this, type, wrap(fn as Handler) as EventListener, options);
      return;
    }
    // eslint-disable-next-line prefer-rest-params
    add.apply(this, arguments as unknown as Parameters<typeof add>);
  } as typeof add;
  proto.removeEventListener = function (
    this: WebSocket,
    type: string,
    fn: unknown,
    options?: boolean | EventListenerOptions,
  ): void {
    if (type === 'message' && typeof fn === 'function' && wrapped.has(fn as Handler)) {
      remove.call(this, type, wrapped.get(fn as Handler) as EventListener, options);
      return;
    }
    // eslint-disable-next-line prefer-rest-params
    remove.apply(this, arguments as unknown as Parameters<typeof remove>);
  } as typeof remove;
}

/** A message's type, read off its first bytes without decoding the rest. */
function messageType(u: Uint8Array): string | null {
  let i: number;
  const first = u[0] ?? 0;
  if ((first & 0xf0) === 0x90) i = 1;
  else if (first === 0xdc) i = 3;
  else return null;
  const b = u[i] ?? 0;
  if ((b & 0xe0) !== 0xa0) return null;
  const n = b & 0x1f;
  if (n === 0 || n > 6) return null;
  let s = '';
  for (let j = 1; j <= n; j++) s += String.fromCharCode(u[i + j] ?? 0);
  return s;
}

/** A minimal msgpack reader: only what the game sends. Binary blobs come back as null. */
function decode(u: Uint8Array): unknown {
  const view = new DataView(u.buffer, u.byteOffset, u.byteLength);
  const text = new TextDecoder();
  let pos = 0;
  const byte = (): number => {
    if (pos >= u.length) throw new Error('msgpack: out of data');
    return u[pos++] as number;
  };
  const str = (n: number): string => {
    const s = text.decode(u.subarray(pos, pos + n));
    pos += n;
    return s;
  };
  const arr = (n: number): unknown[] => {
    const a = new Array<unknown>(n);
    for (let i = 0; i < n; i++) a[i] = read();
    return a;
  };
  const map = (n: number): Record<string, unknown> => {
    const o: Record<string, unknown> = {};
    for (let i = 0; i < n; i++) {
      const k = String(read());
      o[k] = read();
    }
    return o;
  };
  const read = (): unknown => {
    const b = byte();
    if (b <= 0x7f) return b;
    if (b >= 0xe0) return b - 0x100;
    if ((b & 0xe0) === 0xa0) return str(b & 0x1f);
    if ((b & 0xf0) === 0x90) return arr(b & 0x0f);
    if ((b & 0xf0) === 0x80) return map(b & 0x0f);
    let v: number;
    switch (b) {
      case 0xc0: return null;
      case 0xc2: return false;
      case 0xc3: return true;
      case 0xc4: v = byte(); pos += v; return null;
      case 0xc5: v = view.getUint16(pos); pos += 2 + v; return null;
      case 0xc6: v = view.getUint32(pos); pos += 4 + v; return null;
      case 0xca: v = view.getFloat32(pos); pos += 4; return v;
      case 0xcb: v = view.getFloat64(pos); pos += 8; return v;
      case 0xcc: return byte();
      case 0xcd: v = view.getUint16(pos); pos += 2; return v;
      case 0xce: v = view.getUint32(pos); pos += 4; return v;
      case 0xcf: v = Number(view.getBigUint64(pos)); pos += 8; return v;
      case 0xd0: v = view.getInt8(pos); pos += 1; return v;
      case 0xd1: v = view.getInt16(pos); pos += 2; return v;
      case 0xd2: v = view.getInt32(pos); pos += 4; return v;
      case 0xd3: v = Number(view.getBigInt64(pos)); pos += 8; return v;
      case 0xd9: v = byte(); return str(v);
      case 0xda: v = view.getUint16(pos); pos += 2; return str(v);
      case 0xdb: v = view.getUint32(pos); pos += 4; return str(v);
      case 0xdc: v = view.getUint16(pos); pos += 2; return arr(v);
      case 0xdd: v = view.getUint32(pos); pos += 4; return arr(v);
      case 0xde: v = view.getUint16(pos); pos += 2; return map(v);
      case 0xdf: v = view.getUint32(pos); pos += 4; return map(v);
      default: throw new Error(`msgpack type ${b.toString(16)}`);
    }
  };
  return read();
}

// ── sound names on screen ──

interface NameLine {
  text: string;
  count: number;
}

const lines: NameLine[] = [];
let box: HTMLElement | null = null;

function showName(name: string, by: string, factor: number): void {
  if (!document.body) return;
  if (!box || !box.isConnected) {
    defineStyle(STYLE_IDS.soundNames, SHEETS.soundNames);
    box = document.createElement('div');
    box.id = UI_IDS.soundNames;
    document.body.appendChild(box);
  }
  const text = `${name}  ${by} ${Math.round(factor * 100)}%`;
  const top = lines[0];
  if (top && top.text === text) top.count++;
  else lines.unshift({ text, count: 1 });
  if (lines.length > NAMES_MAX) lines.length = NAMES_MAX;
  box.textContent = lines.map((l) => (l.count > 1 ? `${l.text} x${l.count}` : l.text)).join('\n');
}

function hideNames(): void {
  box?.remove();
  box = null;
  lines.length = 0;
}
