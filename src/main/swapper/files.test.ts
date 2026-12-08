import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  MAX_SWAP_FILE_BYTES,
  listSwapFiles,
  normaliseSwapPath,
  removeSwapFile,
  saveSwapFile,
} from './files';

/**
 * The QoL panel writes into the swap folder on the page's behalf, so the
 * path check is what stands between a renderer string and the filesystem.
 */

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'swap-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const bytes = (n = 4): Uint8Array => new Uint8Array(n).fill(7);

describe('normaliseSwapPath', () => {
  it('takes a bare name or a game path, lowercased with forward slashes', () => {
    expect(normaliseSwapPath('Wall_0.PNG')).toBe('wall_0.png');
    expect(normaliseSwapPath('textures\\wall_0.png')).toBe('textures/wall_0.png');
    expect(normaliseSwapPath('/textures/wall_0.png')).toBe('textures/wall_0.png');
  });

  it('refuses anything that could leave the folder', () => {
    expect(normaliseSwapPath('../evil.png')).toBeNull();
    expect(normaliseSwapPath('textures/../../evil.png')).toBeNull();
    expect(normaliseSwapPath('C:/Windows/evil.png')).toBeNull();
    expect(normaliseSwapPath('textures//x.png')).toBeNull();
    expect(normaliseSwapPath('.hidden.png')).toBeNull();
    expect(normaliseSwapPath('')).toBeNull();
  });

  it('keeps out of folders other features own', () => {
    expect(normaliseSwapPath('scripts/x.png')).toBeNull();
    expect(normaliseSwapPath('themes/x.png')).toBeNull();
    expect(normaliseSwapPath('sounds/killstreak/x.mp3')).toBeNull();
    // Only the reserved folder itself, not everything under sounds.
    expect(normaliseSwapPath('sounds/hit.mp3')).toBe('sounds/hit.mp3');
  });
});

describe('saveSwapFile', () => {
  it('writes into the mirrored path and lists it', () => {
    expect(saveSwapFile(dir, 'textures/wall_0.png', bytes(10))).toBe('ok');
    expect(readFileSync(join(dir, 'textures', 'wall_0.png')).byteLength).toBe(10);
    expect(listSwapFiles(dir)).toEqual([
      {
        path: 'textures/wall_0.png',
        bytes: 10,
        preview: `data:image/png;base64,${Buffer.from(bytes(10)).toString('base64')}`,
      },
    ]);
  });

  it('refuses types the game does not load, and bad sizes', () => {
    expect(saveSwapFile(dir, 'run.exe', bytes())).toBe('type');
    expect(saveSwapFile(dir, 'empty.png', new Uint8Array(0))).toBe('size');
    expect(saveSwapFile(dir, 'huge.png', new Uint8Array(MAX_SWAP_FILE_BYTES + 1))).toBe('size');
    expect(saveSwapFile(dir, '../out.png', bytes())).toBe('name');
    expect(listSwapFiles(dir)).toEqual([]);
  });
});

describe('removeSwapFile', () => {
  it('deletes a listed file and refuses a path outside', () => {
    saveSwapFile(dir, 'wall_0.png', bytes());
    expect(removeSwapFile(dir, 'wall_0.png')).toBe(true);
    expect(existsSync(join(dir, 'wall_0.png'))).toBe(false);
    expect(removeSwapFile(dir, '../wall_0.png')).toBe(false);
  });
});
