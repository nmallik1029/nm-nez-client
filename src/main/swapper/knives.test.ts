import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { addKnife, listKnives, removeKnife, setKnifePart, stopKnife, updateKnife, useKnife } from './knives';

/**
 * The library exists so that adding a knife never loses another: these are
 * mostly about what ends up in the swap folder, which is what the game sees.
 */

let dir: string;
let lib: string;
let swap: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'knives-'));
  lib = join(dir, 'knives');
  swap = join(dir, 'swap');
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const bytes = (fill: number): Uint8Array => new Uint8Array(4).fill(fill);
const model = (slot: number): string => join(swap, 'models', 'melee', `melee_${slot}.obj`);
const texture = (slot: number): string => join(swap, 'textures', 'melee', `melee_${slot}.png`);
const icon = (slot: number): string => join(swap, 'textures', 'melee', `icon_${slot}.png`);
const first = (): number => readFileSync(model(0))[0] ?? -1;

function add(name: string, slot: number, fill: number, withTexture = true): string {
  const result = addKnife(lib, swap, {
    name,
    slot,
    parts: { model: bytes(fill), ...(withTexture ? { texture: bytes(fill) } : {}) },
  });
  if (!result.ok) throw new Error(result.problem);
  return result.id;
}

describe('knife library', () => {
  it('keeps the first knife when a second is added on the same number', () => {
    const a = add('A', 0, 1);
    const b = add('B', 0, 2);

    const list = listKnives(lib, swap);
    expect(list.map((k) => [k.name, k.active])).toEqual([
      ['B', true],
      ['A', false],
    ]);
    expect(first()).toBe(2);

    expect(useKnife(lib, swap, a).ok).toBe(true);
    expect(first()).toBe(1);
    expect(listKnives(lib, swap).find((k) => k.id === b)?.active).toBe(false);
  });

  it('puts the game’s part back when the knife in use has none', () => {
    add('A', 0, 1);
    expect(existsSync(texture(0))).toBe(true);
    add('B', 0, 2, false);
    expect(existsSync(model(0))).toBe(true);
    expect(existsSync(texture(0))).toBe(false);
  });

  it('knives on different numbers are both in use', () => {
    add('A', 0, 1);
    add('B', 7, 2);
    expect(listKnives(lib, swap).every((k) => k.active)).toBe(true);
    expect(existsSync(model(0)) && existsSync(model(7))).toBe(true);
  });

  it('moves a knife in use to its new number', () => {
    const a = add('A', 0, 1);
    expect(updateKnife(lib, swap, a, { slot: 4, name: 'Renamed' }).ok).toBe(true);
    expect(existsSync(model(0))).toBe(false);
    expect(existsSync(model(4))).toBe(true);
    expect(listKnives(lib, swap)[0]).toMatchObject({ name: 'Renamed', slot: 4, active: true });
  });

  it('put away and delete clear the swap folder, and only delete forgets', () => {
    const a = add('A', 0, 1);
    stopKnife(lib, swap, a);
    expect(existsSync(model(0))).toBe(false);
    expect(listKnives(lib, swap)).toHaveLength(1);

    useKnife(lib, swap, a);
    removeKnife(lib, swap, a);
    expect(existsSync(model(0))).toBe(false);
    expect(listKnives(lib, swap)).toHaveLength(0);
  });

  it('replacing a part of the knife in use updates the swap folder', () => {
    const a = add('A', 0, 1);
    expect(setKnifePart(lib, swap, a, 'icon', bytes(9)).ok).toBe(true);
    expect(readFileSync(icon(0))[0]).toBe(9);
    expect(listKnives(lib, swap)[0]?.icon).toBe(true);
  });

  it('adopts knives that were already in the swap folder, once', () => {
    mkdirSync(join(swap, 'models', 'melee'), { recursive: true });
    mkdirSync(join(swap, 'textures', 'melee'), { recursive: true });
    writeFileSync(model(3), bytes(5));
    writeFileSync(icon(3), bytes(5));

    const list = listKnives(lib, swap);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: 'Knife 3', slot: 3, active: true, model: true, icon: true, texture: false });
    expect(listKnives(lib, swap)).toHaveLength(1);

    // And a new knife on the same number keeps it.
    add('New', 3, 6);
    expect(listKnives(lib, swap).map((k) => [k.name, k.active])).toEqual([
      ['New', true],
      ['Knife 3', false],
    ]);
  });

  it('refuses bad ids, numbers, parts and files', () => {
    expect(useKnife(lib, swap, '../x').ok).toBe(false);
    expect(addKnife(lib, swap, { name: 'x', slot: -1, parts: { model: bytes(1) } }).ok).toBe(false);
    expect(addKnife(lib, swap, { name: 'x', slot: 0, parts: {} }).ok).toBe(false);
    expect(addKnife(lib, swap, { name: 'x', slot: 0, parts: { model: new Uint8Array(0) } }).ok).toBe(false);
    const a = add('A', 0, 1);
    expect(setKnifePart(lib, swap, a, 'knife.json', bytes(1)).ok).toBe(false);
    expect(updateKnife(lib, swap, a, { name: '  ' }).ok).toBe(false);
  });
});
