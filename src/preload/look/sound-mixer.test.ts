import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SOUND_MIXER, MIXER_MUTED, type SoundMixerConfig } from '../../shared/sound-mixer';

/**
 * The mixer against a stand-in for Krunker's sound manager: what volume each
 * play function is handed, and that switching it off hands the game's own
 * arguments straight through.
 */

type Call = { method: string; args: unknown[] };

let calls: Call[];

function fakeSound(): Record<string, (...args: unknown[]) => unknown> {
  const sound: Record<string, (...args: unknown[]) => unknown> = {};
  for (const method of ['play', 'play3D', 'play3Dv', 'play3Dv2', 'play3DL']) {
    sound[method] = (...args: unknown[]) => {
      calls.push({ method, args });
      return method;
    };
  }
  return sound;
}

beforeEach(() => {
  calls = [];
  vi.resetModules();
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('WebSocket', class {});
  vi.stubGlobal('document', { body: null });
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete (globalThis as { SOUND?: unknown }).SOUND;
});

async function mixer(config: Partial<SoundMixerConfig>) {
  const mod = await import('./sound-mixer');
  mod.setSoundMixer({ ...DEFAULT_SOUND_MIXER, on: true, ...config });
  return mod;
}

describe('sound mixer hooks', () => {
  it('scales the volume argument of each play function', async () => {
    (globalThis as { SOUND?: unknown }).SOUND = fakeSound();
    await mixer({ volumes: { 'mine.shots': 0.5, 'enemy.shots': 0.25 } });
    const sound = (globalThis as unknown as { SOUND: ReturnType<typeof fakeSound> }).SOUND;

    expect(sound.play?.('weapon_2', 0.8)).toBe('play');
    sound.play3D?.('weapon_2', 1, 2, 3);
    sound.play3Dv?.('weapon_2', 1, 2, 3, 4, 0.5);

    expect(calls[0]?.args[1]).toBeCloseTo(0.4);
    // Padded out to the volume's place when the game passed none.
    expect(calls[1]?.args).toEqual(['weapon_2', 1, 2, 3, 0.25]);
    expect(calls[2]?.args[5]).toBeCloseTo(0.125);
  });

  it('mutes with a tiny volume, not a 0 the game reads as full', async () => {
    (globalThis as { SOUND?: unknown }).SOUND = fakeSound();
    await mixer({ rules: [{ name: 'pop_3', volume: 0 }] });
    (globalThis as unknown as { SOUND: ReturnType<typeof fakeSound> }).SOUND.play?.('pop_3');
    expect(calls[0]?.args[1]).toBe(MIXER_MUTED);
  });

  it("passes the game's arguments through untouched when off, and again when back on", async () => {
    (globalThis as { SOUND?: unknown }).SOUND = fakeSound();
    const mod = await mixer({ volumes: { 'mine.shots': 0.5 } });
    const sound = (globalThis as unknown as { SOUND: ReturnType<typeof fakeSound> }).SOUND;

    mod.setSoundMixer({ ...DEFAULT_SOUND_MIXER, on: false, volumes: { 'mine.shots': 0.5 } });
    sound.play?.('weapon_2', 0.8);
    expect(calls[0]?.args).toEqual(['weapon_2', 0.8]);

    mod.setSoundMixer({ ...DEFAULT_SOUND_MIXER, on: true, volumes: { 'mine.shots': 0.5 } });
    sound.play?.('weapon_2', 0.8);
    expect(calls[1]?.args[1]).toBeCloseTo(0.4);
  });

  it('catches the sound manager when the game creates it later', async () => {
    await mixer({ volumes: { 'other.menu_and_store': 0.5 } });
    (globalThis as { SOUND?: unknown }).SOUND = fakeSound();
    (globalThis as unknown as { SOUND: ReturnType<typeof fakeSound> }).SOUND.play?.('hover_0');
    expect(calls[0]?.args[1]).toBe(0.5);
  });

  it('remembers what it heard, newest first, once a name', async () => {
    (globalThis as { SOUND?: unknown }).SOUND = fakeSound();
    const mod = await mixer({});
    const sound = (globalThis as unknown as { SOUND: ReturnType<typeof fakeSound> }).SOUND;
    sound.play?.('a_1');
    sound.play?.('b_1');
    sound.play?.('a_1');
    expect(mod.recentSounds().map((s) => s.name)).toEqual(['a_1', 'b_1']);
  });
});

describe('sound mixer, functions it does not know', () => {
  it('lets them play untouched and lists their sounds as not mixed', async () => {
    const sound = { ...fakeSound(), playLoop: (...args: unknown[]) => calls.push({ method: 'playLoop', args }) };
    (globalThis as { SOUND?: unknown }).SOUND = sound;
    const mod = await mixer({ volumes: { 'mine.wind': 0 } });
    (globalThis as unknown as { SOUND: typeof sound }).SOUND.playLoop('earwind_0', 0.7);
    expect(calls[0]?.args).toEqual(['earwind_0', 0.7]);
    expect(mod.recentSounds()[0]).toEqual({ name: 'earwind_0', by: 'not mixed: playLoop', factor: 1 });
  });
});

describe('sound mixer boost', () => {
  it("raises the gain of the sound Howler started, past what Howler's volume() allows", async () => {
    const gains: number[] = [];
    const node = { gain: { setValueAtTime: (v: number) => gains.push(v) } };
    class Howl {
      play(): number {
        return 7;
      }
      _soundById(id: number) {
        return id === 7 ? { _volume: 0.6, _node: node } : null;
      }
    }
    vi.stubGlobal('Howl', Howl);
    vi.stubGlobal('Howler', { ctx: { currentTime: 0 } });
    const howl = new Howl();
    const sound = fakeSound();
    // The game's play3D starts a Howl, the way playerSound does.
    sound.play3D = (...args: unknown[]) => {
      calls.push({ method: 'play3D', args });
      return howl.play();
    };
    (globalThis as { SOUND?: unknown }).SOUND = sound;
    await mixer({ volumes: { 'enemy.footsteps': 2.5 } });

    (globalThis as unknown as { SOUND: ReturnType<typeof fakeSound> }).SOUND.play3D?.('step_1', 1, 2, 3, 0.8);
    // The game's own volume is passed through untouched...
    expect(calls[0]?.args[4]).toBe(0.8);
    // ...and the sound it started is 2.5x what Howler had it at.
    expect(gains).toEqual([1.5]);
  });
});

describe('sound mixer, sounds started outside the sound manager', () => {
  it('lists them as not mixed, by file name', async () => {
    class Howl {
      _src = 'https://krunker.io/sound/slide_0.mp3?build=x';
      play(): number {
        return 1;
      }
    }
    vi.stubGlobal('Howl', Howl);
    (globalThis as { SOUND?: unknown }).SOUND = fakeSound();
    const mod = await mixer({});
    new Howl().play();
    expect(mod.recentSounds()[0]).toEqual({ name: 'slide_0', by: 'not mixed: direct', factor: 1 });
  });
});
