import { MIXER_MAX, MIXER_SLOTS, type MixerGroup, type SoundMixerConfig } from '../../shared/sound-mixer';
import { legacyMixerRunning } from '../look/sound-mixer';
import { showToast } from '../toast';
import type { PanelView, TabContext } from './context';
import { actions, heading, hint, slider } from './controls';
import { featureRow, note } from './row';

/**
 * The sound mixer: a slider per kind of sound, in four groups.
 *
 * Everything applies to the next sound played, so there is nothing to save
 * and nothing to reload. Sliders do not redraw the editor as they move, which
 * would replace the slider under the thumb.
 */

export function soundMixerEditor(): PanelView {
  return { title: 'SOUND MIXER', wide: true, render };
}

const GROUPS: readonly { readonly group: MixerGroup; readonly title: string }[] = [
  { group: 'mine', title: 'Your sounds' },
  { group: 'enemy', title: 'Enemy sounds' },
  { group: 'ally', title: 'Teammates' },
  { group: 'other', title: 'Everything else' },
];

const percent = (n: number): string => (n === 0 ? 'Muted' : `${n}%`);
const TOP = Math.round(MIXER_MAX * 100);

function grid(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'sp-grid';
  return el;
}

function render(body: HTMLElement, ctx: TabContext): void {
  const current = (): SoundMixerConfig => ctx.deps.getVisuals().soundMixer;
  const commit = (change: Partial<SoundMixerConfig>, redraw: boolean): void => {
    ctx.deps.patchVisuals({ soundMixer: { ...current(), ...change } });
    if (redraw) ctx.refresh();
  };
  const start = current();

  body.append(
    featureRow({
      icon: 'tune',
      name: 'Mix sounds',
      sub: 'Turn each kind of sound up or down on its own: yours, enemies\', teammates\' and the rest. 100% is how Krunker plays it, and up to 1000% is louder than the game goes.',
      on: start.on,
      onToggle: () => commit({ on: !current().on }, true),
    }),
  );

  if (legacyMixerRunning()) {
    body.append(
      note(
        'soundMixer.js is also running as a userscript, so every volume is being changed twice. Switch it off under Userscripts and reload.',
      ),
    );
  }

  for (const { group, title } of GROUPS) {
    const sliders = grid();
    for (const { slot, label } of MIXER_SLOTS[group]) {
      sliders.append(
        slider({
          label,
          min: 0,
          max: TOP,
          step: 10,
          value: Math.round((start.volumes[slot] ?? 1) * 100),
          format: percent,
          onChange: (n) => {
            const volumes = { ...current().volumes, [slot]: n / 100 };
            if (n === 100) delete volumes[slot];
            commit({ volumes }, false);
          },
        }),
      );
    }
    body.append(heading(title), sliders);
    if (group === 'ally') {
      body.append(hint('In team modes. Teammates are recognised from the next match you join after switching the mixer on.'));
    }
  }

  body.append(
    featureRow({
      icon: 'subtitles',
      name: 'Show sound names on screen',
      sub: 'Lists each sound as it plays, bottom right, with the slider that set its volume.',
      on: start.showNames,
      onToggle: () => commit({ showNames: !current().showNames }, true),
    }),
    actions([
      {
        label: 'Reset all to 100%',
        danger: true,
        onClick: () => {
          commit({ volumes: {}, rules: [] }, true);
          showToast('Every sound is back to how Krunker plays it');
        },
      },
    ]),
  );
}
