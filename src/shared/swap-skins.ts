/**
 * Skins in the swap folder: a model and its textures, treated as one thing.
 *
 * A swapped skin is several files in two trees that mirror the game's paths:
 *
 *   models/melee/melee_0.obj      the mesh
 *   textures/melee/melee_0.png    what is painted on it
 *   textures/melee/icon_0.png     the picture in the class/loadout menu
 *
 * The folder (`melee`) is the item type and the number is the slot, so
 * `melee` + `0` is the key that ties the three together. Grouping on it lets
 * the QoL panel show one row per skin, and filing on it lets you drop the
 * files of a skin together and have each go where the game will ask for it.
 *
 * Pure, so the folder logic is testable without a filesystem.
 */

export interface SwapSkin {
  /** Item type, the folder under models/ and textures/. */
  readonly folder: string;
  /** The slot number shared by every part. */
  readonly index: number;
  readonly model?: string;
  readonly texture?: string;
  readonly icon?: string;
  /** Every path that belongs to it, for deleting the skin in one go. */
  readonly paths: readonly string[];
}

export const MODEL_EXTENSIONS = ['obj', 'glb', 'gltf'] as const;
export const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif'] as const;

const PART = /^(models|textures)\/([a-z0-9_-]+)\/([a-z0-9-]+(?:_[a-z0-9-]+)*?)_(\d+)\.([a-z0-9]+)$/;

/** Split the swap listing into skins and everything else. */
export function groupSkins<T extends { readonly path: string }>(
  entries: readonly T[],
): { skins: SwapSkin[]; loose: T[] } {
  const skins = new Map<string, { -readonly [K in keyof SwapSkin]: SwapSkin[K] }>();
  const loose: T[] = [];

  for (const entry of entries) {
    const match = PART.exec(entry.path);
    if (!match) {
      loose.push(entry);
      continue;
    }
    const [, tree, folder = '', stem = '', number = '', ext = ''] = match;
    const isModel = tree === 'models' && (MODEL_EXTENSIONS as readonly string[]).includes(ext);
    const isImage = tree === 'textures' && (IMAGE_EXTENSIONS as readonly string[]).includes(ext);
    if (!isModel && !isImage) {
      loose.push(entry);
      continue;
    }

    const index = Number(number);
    const key = `${folder}/${index}`;
    const skin = skins.get(key) ?? { folder, index, paths: [] };
    skin.paths = [...skin.paths, entry.path];
    if (isModel) skin.model = entry.path;
    else if (stem === 'icon') skin.icon = entry.path;
    else skin.texture = entry.path;
    skins.set(key, skin);
  }

  // A lone texture with no model and no icon is just a texture, and reads
  // better in the plain list than as a "skin" of one part.
  const out: SwapSkin[] = [];
  for (const skin of skins.values()) {
    if (skin.model === undefined && skin.icon === undefined) {
      for (const path of skin.paths) {
        const entry = entries.find((e) => e.path === path);
        if (entry) loose.push(entry);
      }
    } else {
      out.push(skin);
    }
  }

  out.sort((a, b) => a.folder.localeCompare(b.folder) || a.index - b.index);
  return { skins: out, loose };
}

export type SkinPlan =
  | { readonly ok: true; readonly targets: readonly { readonly name: string; readonly path: string }[] }
  | { readonly ok: false; readonly problem: string };

const STEM = /^(.+?)_(\d+)$/;

function split(name: string): { stem: string; ext: string } {
  const lower = name.trim().toLowerCase();
  const dot = lower.lastIndexOf('.');
  return dot <= 0
    ? { stem: lower, ext: '' }
    : { stem: lower.slice(0, dot), ext: lower.slice(dot + 1) };
}

/**
 * Where each file of a dropped skin goes.
 *
 * Files keep their own names, which for a downloaded skin are already the
 * game's (`melee_0.obj`, `melee_0.png`, `icon_0.png`). The folder comes from
 * the override when one is typed, or else from the model's or texture's
 * name: `melee_0` is in `melee`. The icon is named `icon_N` whatever the
 * item, so it cannot say which folder it is in and follows the others.
 */
export function planSkin(names: readonly string[], folderOverride = ''): SkinPlan {
  if (names.length === 0) return { ok: false, problem: 'No files' };

  const override = folderOverride.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  if (override !== '' && !/^[a-z0-9_-]+$/.test(override)) {
    return { ok: false, problem: `"${folderOverride}" is not a folder name` };
  }

  const parts = names.map((name) => ({ name, ...split(name) }));

  let folder = override;
  if (folder === '') {
    for (const part of parts) {
      const match = STEM.exec(part.stem);
      if (match && match[1] !== 'icon') {
        folder = match[1] ?? '';
        break;
      }
    }
  }
  if (folder === '') {
    return {
      ok: false,
      problem: 'Could not tell what item this skin is for. Type its folder, e.g. melee',
    };
  }

  const targets: { name: string; path: string }[] = [];
  for (const part of parts) {
    if (!STEM.test(part.stem)) {
      return { ok: false, problem: `"${part.name}" should end in _<number>, like melee_0.obj` };
    }
    const file = `${part.stem}.${part.ext}`;
    if ((MODEL_EXTENSIONS as readonly string[]).includes(part.ext)) {
      targets.push({ name: part.name, path: `models/${folder}/${file}` });
    } else if ((IMAGE_EXTENSIONS as readonly string[]).includes(part.ext)) {
      targets.push({ name: part.name, path: `textures/${folder}/${file}` });
    } else {
      return { ok: false, problem: `"${part.name}" is not a model or an image` };
    }
  }
  return { ok: true, targets };
}

/**
 * Does a drop look like a skin rather than loose files?
 *
 * A model says so outright, and so does an `icon_N` image, since nothing but
 * an item carries one. Plain textures on their own are just textures, and
 * keep their own names in the swap root.
 */
export function isSkinDrop(names: readonly string[]): boolean {
  return names.some((name) => {
    const { stem, ext } = split(name);
    if ((MODEL_EXTENSIONS as readonly string[]).includes(ext)) return true;
    return /^icon_\d+$/.test(stem) && (IMAGE_EXTENSIONS as readonly string[]).includes(ext);
  });
}

// ── knives ──

/** The item folder knives live in: models/melee/, textures/melee/. */
export const KNIFE_FOLDER = 'melee';
/** Highest knife number the tab takes. Krunker's skin ids are well under this. */
export const KNIFE_MAX = 99_999;

export type KnifePlan =
  | {
      readonly ok: true;
      readonly slot: number;
      readonly targets: readonly { readonly name: string; readonly path: string }[];
    }
  | { readonly ok: false; readonly problem: string };

/**
 * Where each file of a dropped knife skin goes.
 *
 * Up to three files: the model (.obj), the texture painted on it, and the
 * icon shown in the loadout. Any of them alone is fine, so a texture can be
 * redone without the model. An image is the icon when its name says
 * `icon` or `preview`, else it is the texture.
 *
 * The game asks for `melee_<n>.obj`, `melee_<n>.png` and `icon_<n>.png`
 * whatever the files were called, so they are renamed to that. The number is
 * read off the files when they carry one, like a downloaded `melee_12.obj`,
 * and is `slot` when they do not. Images keep a .png path because that is
 * the one the game asks for: Chromium reads the picture by its bytes, not
 * its name, so a JPEG still loads.
 */
export function planKnife(names: readonly string[], slot = 0): KnifePlan {
  if (names.length === 0) return { ok: false, problem: 'No files' };

  let found: number | null = null;
  const parsed = names.map((name) => ({ name, ...split(name) }));
  for (const part of parsed) {
    const match = /_(\d+)$/.exec(part.stem);
    if (!match) continue;
    const n = Number(match[1]);
    if (found !== null && found !== n) {
      return { ok: false, problem: 'Those files are for different knives. Drop one knife at a time.' };
    }
    found = n;
  }
  const number = found ?? slot;
  if (!Number.isInteger(number) || number < 0 || number > KNIFE_MAX) {
    return { ok: false, problem: 'That is not a knife number' };
  }

  const targets: { name: string; path: string }[] = [];
  const taken = new Set<string>();
  for (const part of parsed) {
    let path: string;
    let kind: string;
    if (part.ext === 'obj') {
      kind = 'model';
      path = `models/${KNIFE_FOLDER}/${KNIFE_FOLDER}_${number}.obj`;
    } else if ((IMAGE_EXTENSIONS as readonly string[]).includes(part.ext)) {
      const icon = /icon|preview/.test(part.stem);
      kind = icon ? 'icon' : 'texture';
      path = icon
        ? `textures/${KNIFE_FOLDER}/icon_${number}.png`
        : `textures/${KNIFE_FOLDER}/${KNIFE_FOLDER}_${number}.png`;
    } else if ((MODEL_EXTENSIONS as readonly string[]).includes(part.ext)) {
      return { ok: false, problem: `"${part.name}": Krunker's knives are .obj models` };
    } else {
      return { ok: false, problem: `"${part.name}" is not a knife model or picture` };
    }
    if (taken.has(kind)) {
      return { ok: false, problem: `Two ${kind}s in one drop. A knife has one model, one texture and one icon.` };
    }
    taken.add(kind);
    targets.push({ name: part.name, path });
  }
  return { ok: true, slot: number, targets };
}
