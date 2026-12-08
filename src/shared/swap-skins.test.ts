import { describe, expect, it } from 'vitest';
import { groupSkins, isSkinDrop, planSkin } from './swap-skins';

const e = (path: string): { path: string; bytes: number } => ({ path, bytes: 1 });

describe('groupSkins', () => {
  it('ties a model, texture and icon together by folder and number', () => {
    const { skins, loose } = groupSkins([
      e('models/melee/melee_0.obj'),
      e('textures/melee/icon_0.png'),
      e('textures/melee/melee_0.png'),
      e('wall_0.png'),
    ]);
    expect(skins).toEqual([
      {
        folder: 'melee',
        index: 0,
        model: 'models/melee/melee_0.obj',
        icon: 'textures/melee/icon_0.png',
        texture: 'textures/melee/melee_0.png',
        paths: ['models/melee/melee_0.obj', 'textures/melee/icon_0.png', 'textures/melee/melee_0.png'],
      },
    ]);
    expect(loose.map((x) => x.path)).toEqual(['wall_0.png']);
  });

  it('keeps different slots apart, and leaves a lone texture loose', () => {
    const { skins, loose } = groupSkins([
      e('models/melee/melee_0.obj'),
      e('models/melee/melee_3.obj'),
      e('textures/wall_0.png'),
      e('textures/brick/brick_0.png'),
    ]);
    expect(skins.map((s) => `${s.folder}/${s.index}`)).toEqual(['melee/0', 'melee/3']);
    expect(loose.map((x) => x.path).sort()).toEqual(['textures/brick/brick_0.png', 'textures/wall_0.png']);
  });
});

describe('planSkin', () => {
  it('files each part where the game asks for it', () => {
    expect(planSkin(['Melee_0.obj', 'melee_0.png', 'icon_0.png'])).toEqual({
      ok: true,
      targets: [
        { name: 'Melee_0.obj', path: 'models/melee/melee_0.obj' },
        { name: 'melee_0.png', path: 'textures/melee/melee_0.png' },
        { name: 'icon_0.png', path: 'textures/melee/icon_0.png' },
      ],
    });
  });

  it('needs a folder when only the icon says anything', () => {
    expect(planSkin(['icon_0.png']).ok).toBe(false);
    expect(planSkin(['icon_0.png'], 'melee')).toEqual({
      ok: true,
      targets: [{ name: 'icon_0.png', path: 'textures/melee/icon_0.png' }],
    });
  });

  it('refuses names it cannot place', () => {
    expect(planSkin(['knife.obj']).ok).toBe(false);
    expect(planSkin(['melee_0.mp3']).ok).toBe(false);
    expect(planSkin(['melee_0.obj'], '../x').ok).toBe(false);
  });
});

describe('isSkinDrop', () => {
  it('is a skin when there is a model or an item icon', () => {
    expect(isSkinDrop(['melee_0.obj', 'melee_0.png'])).toBe(true);
    expect(isSkinDrop(['icon_3.png'])).toBe(true);
    expect(isSkinDrop(['wall_0.png', 'brick_0.png'])).toBe(false);
  });
});
