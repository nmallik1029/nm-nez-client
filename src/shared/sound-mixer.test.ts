import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SOUND_MIXER,
  fromLegacy,
  LEGACY_PREFIX,
  MIXER_MUTED,
  mixedVolume,
  mixerAnswer,
  normaliseSoundMixer,
  slotFor,
  type SoundMixerConfig,
} from './sound-mixer';

const ON: SoundMixerConfig = { ...DEFAULT_SOUND_MIXER, on: true };

describe('slotFor', () => {
  it('splits a kind into yours and enemies by whether it was positioned', () => {
    expect(slotFor('weapon_2', false)).toBe('mine.shots');
    expect(slotFor('weapon_2', true)).toBe('enemy.shots');
    expect(slotFor('step_1', true)).toBe('enemy.footsteps');
  });

  it('gives slides, jumps and the rush of air at speed a slider each', () => {
    expect(slotFor('slide_0', false)).toBe('mine.slides');
    expect(slotFor('jump_1', false)).toBe('mine.jumps');
    expect(slotFor('shoe_28', true)).toBe('enemy.jumps');
    expect(slotFor('earwind_0', false)).toBe('mine.wind');
    expect(slotFor('whoosh_0', false)).toBe('mine.wind');
  });

  it('moves the old movement slider onto all three', () => {
    const c = normaliseSoundMixer({ volumes: { 'mine.jump_land_slide': 0.3, 'mine.slides': 0.8 } });
    expect(c.volumes).toEqual({ 'mine.jumps': 0.3, 'mine.slides': 0.8, 'mine.wind': 0.3 });
  });

  it('tries reload, aim and equip before shots and melee', () => {
    expect(slotFor('weapon_upgraded', false)).toBe('mine.reload_aim_equip');
    expect(slotFor('melee_equip', false)).toBe('mine.reload_aim_equip');
    expect(slotFor('reload_3', true)).toBe('enemy.reload_aim_equip');
  });

  it('keeps one-group kinds in their group whatever the position', () => {
    expect(slotFor('hit_0', true)).toBe('mine.hitmarkers');
    expect(slotFor('takedmg_1', false)).toBe('enemy.damage_taken');
    expect(slotFor('hover_0', false)).toBe('other.menu_and_store');
    expect(slotFor('zzz_unknown', false)).toBe('other.everything_else');
  });
});

describe('mixerAnswer', () => {
  it('leaves a sound alone with nothing moved', () => {
    expect(mixerAnswer('weapon_2', false, false, ON).factor).toBe(1);
  });

  it("uses the sound's slider", () => {
    const config = { ...ON, volumes: { 'enemy.footsteps': 0.4 } };
    expect(mixerAnswer('step_1', true, false, config).factor).toBe(0.4);
    expect(mixerAnswer('step_1', false, false, config).factor).toBe(1);
  });

  it('puts a teammate on the teammates slider, but only a positioned sound', () => {
    const config = { ...ON, volumes: { 'ally.all': 0.2, 'enemy.shots': 0.9 } };
    expect(mixerAnswer('weapon_2', true, true, config).factor).toBe(0.2);
    expect(mixerAnswer('weapon_2', true, false, config).factor).toBe(0.9);
    expect(mixerAnswer('weapon_2', false, true, config).factor).toBe(1);
  });

  it('lets an exact rule win, then the longest * rule, over everything', () => {
    const config = {
      ...ON,
      volumes: { 'ally.all': 0.2 },
      rules: [
        { name: 'weapon_*', volume: 0.7 },
        { name: 'weapon_4*', volume: 0.3 },
        { name: 'weapon_45', volume: 0 },
      ],
    };
    expect(mixerAnswer('weapon_45', true, true, config)).toEqual({ factor: 0, by: 'weapon_45', rule: true });
    expect(mixerAnswer('weapon_41', true, true, config).factor).toBe(0.3);
    expect(mixerAnswer('weapon_2', true, true, config).factor).toBe(0.7);
  });
});

describe('mixedVolume', () => {
  it("scales what the game passed, reading nothing as Krunker's 1", () => {
    expect(mixedVolume(0.8, 0.5)).toBeCloseTo(0.4);
    expect(mixedVolume(undefined, 0.5)).toBe(0.5);
    expect(mixedVolume(0, 0.5)).toBe(0.5);
  });

  it("leaves the game's volume alone for a boost, which is applied after", () => {
    expect(mixedVolume(0.8, 2.5)).toBe(0.8);
  });

  it('never hands the game a 0, which it would play at full', () => {
    expect(mixedVolume(1, 0)).toBe(MIXER_MUTED);
    expect(mixedVolume(1, 0)).toBeGreaterThan(0);
  });
});

describe('normaliseSoundMixer', () => {
  it('starts off and empty', () => {
    expect(normaliseSoundMixer(undefined)).toEqual(DEFAULT_SOUND_MIXER);
  });

  it('drops unknown slots, full volumes and bad numbers, and clamps the rest', () => {
    const c = normaliseSoundMixer({
      on: true,
      volumes: { 'mine.shots': 0.5, 'enemy.footsteps': 40, 'mine.nope': 0.2, 'other.menu_and_store': -1, 'ally.all': 'x', 'mine.melee': 1 },
    });
    expect(c.volumes).toEqual({ 'mine.shots': 0.5, 'enemy.footsteps': 10, 'other.menu_and_store': 0 });
  });

  it('keeps good rules once each, and drops bad names', () => {
    const c = normaliseSoundMixer({
      rules: [
        { name: 'pop_3', volume: 0 },
        { name: 'pop_3', volume: 1 },
        { name: 'weapon_4*', volume: 50 },
        { name: '<img>', volume: 0.5 },
        { name: 'a*b', volume: 0.5 },
        null,
      ],
    });
    expect(c.rules).toEqual([
      { name: 'pop_3', volume: 0 },
      { name: 'weapon_4*', volume: 10 },
    ]);
  });
});

describe('fromLegacy', () => {
  it("reads soundMixer.js's settings", () => {
    const store: Record<string, string> = {
      status: 'true',
      my_sounds__shots: '50',
      enemy_sounds__footsteps: '150',
      my_sounds__jump_land_slide: '40',
      ally_sounds__all_ally_sounds: '20',
      other_sounds__menu_and_store: '0',
      other_sounds__custom_sounds: JSON.stringify({ pop_3: 0, 'weapon_4*': 40 }),
      other_sounds__show_sound_names: 'true',
    };
    const read = (key: string): string | null =>
      key.startsWith(LEGACY_PREFIX) ? (store[key.slice(LEGACY_PREFIX.length)] ?? null) : null;

    expect(fromLegacy(read)).toEqual({
      on: true,
      volumes: {
        'mine.shots': 0.5,
        'enemy.footsteps': 1.5,
        'mine.jumps': 0.4,
        'mine.slides': 0.4,
        'mine.wind': 0.4,
        'ally.all': 0.2,
        'other.menu_and_store': 0,
      },
      rules: [
        { name: 'pop_3', volume: 0 },
        { name: 'weapon_4*', volume: 0.4 },
      ],
      showNames: true,
    });
  });

  it('keeps it off when the script was switched off', () => {
    expect(fromLegacy((key) => (key === `${LEGACY_PREFIX}status` ? 'false' : null)).on).toBe(false);
  });
});
