import { randomUUID } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import type { KnifeInfo } from '../../shared/ipc';
import {
  isKnifeSlot,
  KNIFE_FOLDER,
  KNIFE_PARTS,
  knifeSwapPath,
  type KnifePart,
} from '../../shared/swap-skins';
import { MAX_SWAP_FILE_BYTES } from './files';

/**
 * The knife library: every knife skin you have added, kept whether or not
 * it is in use.
 *
 * The swap folder can only hold one skin per in-game knife, because the
 * game asks for `melee_<n>.obj` and there is one file by that name. Writing
 * a dropped knife straight in there is how adding a second knife quietly
 * replaced the first. So each knife lives in its own folder here:
 *
 *   knives/<id>/knife.json    { name, slot, active, added }
 *   knives/<id>/model.obj
 *   knives/<id>/texture.png
 *   knives/<id>/icon.png
 *
 * and "using" one copies its files into the swap folder at its slot. Using
 * another knife on the same slot puts the first one away, still in the
 * library, one click from coming back.
 *
 * Knives already in the swap folder from before the library (or put there
 * by hand) are adopted the first time the list is read, so nothing that
 * was working stops working.
 */

interface KnifeMeta {
  name: string;
  slot: number;
  active: boolean;
  added: number;
}

const FILE: Record<KnifePart, string> = {
  model: 'model.obj',
  texture: 'texture.png',
  icon: 'icon.png',
};

const ID = /^[a-z0-9-]{1,40}$/;
const NAME_MAX = 40;
const PREVIEW_MAX_BYTES = 256 * 1024;

export type KnifeOpResult =
  | { readonly ok: true; readonly id: string; readonly note: string }
  | { readonly ok: false; readonly problem: string };

// ── reading ──────────────────────────────────────────────────────────────

function readMeta(lib: string, id: string): KnifeMeta | null {
  try {
    const raw = JSON.parse(readFileSync(join(lib, id, 'knife.json'), 'utf8')) as Partial<KnifeMeta>;
    return {
      name: typeof raw.name === 'string' && raw.name.trim() !== '' ? raw.name.slice(0, NAME_MAX) : 'Knife',
      slot: isKnifeSlot(raw.slot) ? raw.slot : 0,
      active: raw.active === true,
      added: typeof raw.added === 'number' ? raw.added : 0,
    };
  } catch {
    return null;
  }
}

function writeMeta(lib: string, id: string, meta: KnifeMeta): void {
  writeFileSync(join(lib, id, 'knife.json'), JSON.stringify(meta, null, 2));
}

function ids(lib: string): string[] {
  try {
    return readdirSync(lib, { withFileTypes: true })
      .filter((e) => e.isDirectory() && ID.test(e.name))
      .map((e) => e.name);
  } catch {
    return [];
  }
}

function all(lib: string): { id: string; meta: KnifeMeta }[] {
  const out: { id: string; meta: KnifeMeta }[] = [];
  for (const id of ids(lib)) {
    const meta = readMeta(lib, id);
    if (meta) out.push({ id, meta });
  }
  return out;
}

function has(lib: string, id: string, part: KnifePart): boolean {
  return existsSync(join(lib, id, FILE[part]));
}

function preview(lib: string, id: string): string | undefined {
  for (const part of ['icon', 'texture'] as const) {
    const file = join(lib, id, FILE[part]);
    try {
      const size = statSync(file).size;
      if (size === 0 || size > PREVIEW_MAX_BYTES) continue;
      return `data:image/png;base64,${readFileSync(file).toString('base64')}`;
    } catch {
      // Not there; try the next.
    }
  }
  return undefined;
}

/**
 * Every knife in the library: in use first, then newest first.
 *
 * Adopts any knife in the swap folder that no knife in the library is using
 * first, so the list is the whole truth about what the game will load.
 */
export function listKnives(lib: string, swap: string): KnifeInfo[] {
  adoptSwapKnives(lib, swap);
  return all(lib)
    .map(({ id, meta }) => ({
      id,
      name: meta.name,
      slot: meta.slot,
      active: meta.active,
      added: meta.added,
      model: has(lib, id, 'model'),
      texture: has(lib, id, 'texture'),
      icon: has(lib, id, 'icon'),
      preview: preview(lib, id),
    }))
    .sort((a, b) => Number(b.active) - Number(a.active) || b.added - a.added || a.id.localeCompare(b.id));
}

/** Swap files for knives, by slot: `{ 3: { model: '/abs/melee_3.obj' } }`. */
function swapKnives(swap: string): Map<number, Partial<Record<KnifePart, string>>> {
  const out = new Map<number, Partial<Record<KnifePart, string>>>();
  const look = (dir: string, re: RegExp, part: (stem: string) => KnifePart | null): void => {
    let names: string[];
    try {
      names = readdirSync(dir);
    } catch {
      return;
    }
    for (const name of names) {
      const match = re.exec(name.toLowerCase());
      if (!match) continue;
      const which = part(match[1] ?? '');
      const slot = Number(match[2]);
      if (which === null || !isKnifeSlot(slot)) continue;
      const entry = out.get(slot) ?? {};
      entry[which] ??= join(dir, name);
      out.set(slot, entry);
    }
  };
  look(join(swap, 'models', KNIFE_FOLDER), /^(melee)_(\d+)\.obj$/, () => 'model');
  look(join(swap, 'textures', KNIFE_FOLDER), /^(melee|icon)_(\d+)\.(?:png|jpe?g|webp)$/, (stem) =>
    stem === 'icon' ? 'icon' : 'texture',
  );
  return out;
}

/** Take knives that are only in the swap folder into the library, in use. */
export function adoptSwapKnives(lib: string, swap: string): number {
  const used = new Set(all(lib).filter((k) => k.meta.active).map((k) => k.meta.slot));
  let adopted = 0;
  for (const [slot, parts] of swapKnives(swap)) {
    if (used.has(slot)) continue;
    const id = newId();
    try {
      mkdirSync(join(lib, id), { recursive: true });
      for (const part of KNIFE_PARTS) {
        const from = parts[part];
        if (from !== undefined) copyFileSync(from, join(lib, id, FILE[part]));
      }
      writeMeta(lib, id, { name: `Knife ${slot}`, slot, active: true, added: Date.now() - 1 });
      adopted++;
    } catch {
      rmSync(join(lib, id), { recursive: true, force: true });
    }
  }
  return adopted;
}

// ── the swap folder ──────────────────────────────────────────────────────

/** Copy a knife's parts over its slot; a part it lacks goes back to the game's. */
function apply(lib: string, swap: string, id: string, slot: number): void {
  for (const part of KNIFE_PARTS) {
    const target = join(swap, ...knifeSwapPath(part, slot).split('/'));
    const source = join(lib, id, FILE[part]);
    if (existsSync(source)) {
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(source, target);
    } else {
      rmSync(target, { force: true });
    }
  }
}

/** Put the game's own knife back on a slot. */
function clear(swap: string, slot: number): void {
  for (const part of KNIFE_PARTS) {
    rmSync(join(swap, ...knifeSwapPath(part, slot).split('/')), { force: true });
  }
}

/**
 * Make knife `id` the one on its slot. Returns the name of the knife it put
 * away, if there was one.
 */
function activate(lib: string, swap: string, id: string, meta: KnifeMeta): string | null {
  let replaced: string | null = null;
  for (const other of all(lib)) {
    if (other.id === id || !other.meta.active || other.meta.slot !== meta.slot) continue;
    writeMeta(lib, other.id, { ...other.meta, active: false });
    replaced = other.meta.name;
  }
  apply(lib, swap, id, meta.slot);
  writeMeta(lib, id, { ...meta, active: true });
  return replaced;
}

// ── changing ─────────────────────────────────────────────────────────────

function newId(): string {
  return `${Date.now().toString(36)}-${randomUUID().slice(0, 8)}`;
}

function checkBytes(data: unknown): data is Uint8Array {
  return data instanceof Uint8Array && data.byteLength > 0 && data.byteLength <= MAX_SWAP_FILE_BYTES;
}

function cleanName(name: unknown): string | null {
  if (typeof name !== 'string') return null;
  // Control characters out; the name is only ever shown, never a path.
  const clean = [...name].filter((ch) => ch.charCodeAt(0) >= 0x20).join('').trim().slice(0, NAME_MAX);
  return clean === '' ? null : clean;
}

function known(lib: string, id: unknown): { id: string; meta: KnifeMeta } | null {
  if (typeof id !== 'string' || !ID.test(id)) return null;
  const meta = readMeta(lib, id);
  return meta ? { id, meta } : null;
}

const GONE: KnifeOpResult = { ok: false, problem: 'That knife is not in your library any more' };

/**
 * Add a knife as a new library entry, and use it.
 *
 * Never writes over another knife's files: the worst it does is put another
 * knife on the same slot away, and it says so.
 */
export function addKnife(
  lib: string,
  swap: string,
  input: { name: unknown; slot: unknown; parts: unknown },
): KnifeOpResult {
  const name = cleanName(input.name) ?? 'Knife';
  if (!isKnifeSlot(input.slot)) return { ok: false, problem: 'That is not a knife number' };
  const slot = input.slot;
  if (typeof input.parts !== 'object' || input.parts === null) return { ok: false, problem: 'No files' };

  const parts = input.parts as Partial<Record<KnifePart, unknown>>;
  const given = KNIFE_PARTS.filter((part) => parts[part] !== undefined);
  if (given.length === 0) return { ok: false, problem: 'No files' };
  for (const part of given) {
    if (!checkBytes(parts[part])) return { ok: false, problem: `The ${part} is empty or too big (25MB limit)` };
  }

  const id = newId();
  try {
    mkdirSync(join(lib, id), { recursive: true });
    for (const part of given) writeFileSync(join(lib, id, FILE[part]), parts[part] as Uint8Array);
    const meta: KnifeMeta = { name, slot, active: false, added: Date.now() };
    writeMeta(lib, id, meta);
    const replaced = activate(lib, swap, id, meta);
    return {
      ok: true,
      id,
      note:
        replaced === null
          ? `Added "${name}" on knife #${slot}.`
          : `Added "${name}" on knife #${slot}. "${replaced}" is still in your library.`,
    };
  } catch {
    rmSync(join(lib, id), { recursive: true, force: true });
    return { ok: false, problem: 'Could not save the knife' };
  }
}

/** Replace, or add, one part of a knife. */
export function setKnifePart(lib: string, swap: string, id: unknown, part: unknown, data: unknown): KnifeOpResult {
  const knife = known(lib, id);
  if (!knife) return GONE;
  if (typeof part !== 'string' || !(KNIFE_PARTS as readonly string[]).includes(part)) {
    return { ok: false, problem: 'Not a knife part' };
  }
  if (!checkBytes(data)) return { ok: false, problem: 'That file is empty or too big (25MB limit)' };
  try {
    writeFileSync(join(lib, knife.id, FILE[part as KnifePart]), data);
    if (knife.meta.active) apply(lib, swap, knife.id, knife.meta.slot);
    return { ok: true, id: knife.id, note: `Updated "${knife.meta.name}".` };
  } catch {
    return { ok: false, problem: 'Could not save the file' };
  }
}

/** Rename a knife, or move it to another in-game knife. */
export function updateKnife(
  lib: string,
  swap: string,
  id: unknown,
  change: { name?: unknown; slot?: unknown },
): KnifeOpResult {
  const knife = known(lib, id);
  if (!knife) return GONE;
  const meta = { ...knife.meta };
  if (change.name !== undefined) {
    const name = cleanName(change.name);
    if (name === null) return { ok: false, problem: 'A knife needs a name' };
    meta.name = name;
  }
  let note = `Saved "${meta.name}".`;
  try {
    if (change.slot !== undefined && change.slot !== meta.slot) {
      if (!isKnifeSlot(change.slot)) return { ok: false, problem: 'That is not a knife number' };
      if (meta.active) {
        clear(swap, meta.slot);
        meta.slot = change.slot;
        const replaced = activate(lib, swap, knife.id, meta);
        note = replaced === null
          ? `"${meta.name}" is on knife #${meta.slot} now.`
          : `"${meta.name}" is on knife #${meta.slot} now. "${replaced}" is still in your library.`;
        return { ok: true, id: knife.id, note };
      }
      meta.slot = change.slot;
      note = `"${meta.name}" will go on knife #${meta.slot} when you use it.`;
    }
    writeMeta(lib, knife.id, meta);
    return { ok: true, id: knife.id, note };
  } catch {
    return { ok: false, problem: 'Could not save the knife' };
  }
}

/** Put a knife on its slot, putting away whatever was there. */
export function useKnife(lib: string, swap: string, id: unknown): KnifeOpResult {
  const knife = known(lib, id);
  if (!knife) return GONE;
  try {
    const replaced = activate(lib, swap, knife.id, knife.meta);
    return {
      ok: true,
      id: knife.id,
      note: replaced === null ? `Using "${knife.meta.name}".` : `Using "${knife.meta.name}" in place of "${replaced}".`,
    };
  } catch {
    return { ok: false, problem: 'Could not copy the knife into the swap folder' };
  }
}

/** Stop using a knife: the game's own comes back, the skin stays in the library. */
export function stopKnife(lib: string, swap: string, id: unknown): KnifeOpResult {
  const knife = known(lib, id);
  if (!knife) return GONE;
  try {
    if (knife.meta.active) clear(swap, knife.meta.slot);
    writeMeta(lib, knife.id, { ...knife.meta, active: false });
    return { ok: true, id: knife.id, note: `Put "${knife.meta.name}" away.` };
  } catch {
    return { ok: false, problem: 'Could not take the knife out of the swap folder' };
  }
}

/** Delete a knife from the library, and from the game if it was in use. */
export function removeKnife(lib: string, swap: string, id: unknown): KnifeOpResult {
  const knife = known(lib, id);
  if (!knife) return GONE;
  try {
    if (knife.meta.active) clear(swap, knife.meta.slot);
    rmSync(join(lib, knife.id), { recursive: true, force: true });
    return { ok: true, id: knife.id, note: `Removed "${knife.meta.name}".` };
  } catch {
    return { ok: false, problem: 'Could not remove the knife' };
  }
}
