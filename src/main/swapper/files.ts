import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, posix, resolve, sep } from 'node:path';
import type { SwapEntry } from '../../shared/ipc';
import { RESERVED_SUBDIRS, scanSwapDir } from './index';

/**
 * Adding and removing swap files from the QoL panel.
 *
 * The swapper has always been "drop a file in a folder", which means finding
 * %APPDATA%, knowing the folder is called swap and knowing to mirror the
 * game's paths. This is the same folder with the page doing the writing: the
 * bytes come over IPC and main decides where they land.
 *
 * Main decides, not the page. The name arrives from a renderer, so it is
 * treated like any other untrusted path: no absolute paths, no `..`, nothing
 * into a folder another feature owns, and only file types the game actually
 * loads.
 */

/** What the game loads that is worth swapping: images, sounds, models. */
export const SWAP_EXTENSIONS: readonly string[] = [
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.mp3',
  '.ogg',
  '.wav',
  '.obj',
  '.glb',
  '.gltf',
];

/** A texture pack's worth in one file is still a lot smaller than this. */
export const MAX_SWAP_FILE_BYTES = 25 * 1024 * 1024;


export type SwapSaveProblem = 'ok' | 'name' | 'type' | 'size' | 'write';

/**
 * Turn a name from the page into a safe path under the swap root, or null.
 *
 * Accepts a bare filename (`wall_0.png`) or a path mirroring the game's
 * (`textures/wall_0.png`, with either slash). Lowercased, because the
 * swapper's lookup is.
 */
export function normaliseSwapPath(raw: string): string | null {
  const trimmed = raw.trim().replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase();
  if (trimmed === '' || trimmed.length > 200) return null;

  const parts = trimmed.split('/');
  for (const part of parts) {
    if (part === '' || part === '.' || part === '..') return null;
    // Drive letters and the characters Windows refuses in a name.
    if (/[<>:"|?*]/.test(part)) return null;
    // Control characters, NUL included.
    if ([...part].some((ch) => ch.charCodeAt(0) < 0x20)) return null;
    if (part.startsWith('.')) return null;
  }

  const path = parts.join('/');
  for (const reserved of RESERVED_SUBDIRS) {
    if (path === reserved || path.startsWith(`${reserved}/`)) return null;
  }
  return path;
}

function hasSwapExtension(path: string): boolean {
  return SWAP_EXTENSIONS.includes(posix.extname(path));
}

/** Absolute path for a normalised one, refusing anything that escapes the root. */
function absoluteIn(root: string, path: string): string | null {
  const base = resolve(root);
  const target = resolve(base, ...path.split('/'));
  return target.startsWith(base + sep) ? target : null;
}

/** Images small enough to send whole as a thumbnail. Textures and icons are tiny. */
const PREVIEW_MAX_BYTES = 256 * 1024;
const PREVIEW_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

/** Everything the swapper would serve, smallest path first. */
export function listSwapFiles(root: string): SwapEntry[] {
  return scanSwapDir(root)
    .map((file): SwapEntry => {
      let bytes = 0;
      try {
        bytes = statSync(file.absolute).size;
      } catch {
        // Vanished between the scan and the stat; list it as empty.
      }
      const type = PREVIEW_TYPES[posix.extname(file.relative)];
      if (type === undefined || bytes === 0 || bytes > PREVIEW_MAX_BYTES) {
        return { path: file.relative, bytes };
      }
      try {
        const data = readFileSync(file.absolute).toString('base64');
        return { path: file.relative, bytes, preview: `data:${type};base64,${data}` };
      } catch {
        return { path: file.relative, bytes };
      }
    })
    .sort((a, b) => a.path.localeCompare(b.path));
}

export function saveSwapFile(root: string, rawPath: string, data: Uint8Array): SwapSaveProblem {
  const path = normaliseSwapPath(rawPath);
  if (path === null) return 'name';
  if (!hasSwapExtension(path)) return 'type';
  if (data.byteLength === 0 || data.byteLength > MAX_SWAP_FILE_BYTES) return 'size';

  const target = absoluteIn(root, path);
  if (target === null) return 'name';

  try {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, data);
    return 'ok';
  } catch {
    return 'write';
  }
}

/** Delete one swap file. False if the name was refused or the delete failed. */
export function removeSwapFile(root: string, rawPath: string): boolean {
  const path = normaliseSwapPath(rawPath);
  if (path === null) return false;
  const target = absoluteIn(root, path);
  if (target === null) return false;
  try {
    rmSync(target);
    return true;
  } catch {
    return false;
  }
}
