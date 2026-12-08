import type { PlayerIconConfig } from '../../shared/visuals';
import type { PanelView, TabContext } from './context';
import { heading, hint } from './controls';
import { imageDrop } from './image-drop';
import { featureRow } from './row';

/**
 * The picture on your in-game player card, bottom left.
 *
 * Stored as the image's own bytes in config, like a dropped crosshair, so it
 * is there on every launch without anything in the swap folder.
 */

export function playerIconEditor(): PanelView {
  return { title: 'PLAYER PICTURE', render };
}

function render(body: HTMLElement, ctx: TabContext): void {
  const current = (): PlayerIconConfig => ctx.deps.getVisuals().playerIcon;
  const commit = (change: Partial<PlayerIconConfig>): void => {
    ctx.deps.patchVisuals({ playerIcon: { ...current(), ...change } });
    ctx.refresh();
  };
  const config = current();

  body.append(
    featureRow({
      icon: 'account_circle',
      name: 'Use my picture',
      sub: 'Shows the image below on the player card in the bottom left during a match.',
      on: config.on,
      onToggle: () => commit({ on: !current().on }),
    }),
    heading('Picture'),
  );

  if (config.image !== '') {
    const preview = document.createElement('img');
    preview.src = config.image;
    preview.alt = '';
    preview.style.cssText = 'display:block;width:96px;height:96px;object-fit:cover;margin:0 auto 12px';
    body.append(preview);
  }

  body.append(
    imageDrop({
      label: config.image === '' ? 'Drop a picture here' : 'Drop a new picture',
      hint: 'PNG, JPEG, GIF or WebP, square works best',
      // Picking one is asking to see it, so it switches itself on.
      onPick: (image) => commit({ image, on: true }),
    }),
  );

  if (config.image !== '') {
    const wrap = document.createElement('div');
    wrap.className = 'actions';
    const clear = document.createElement('button');
    clear.className = 'del';
    clear.textContent = 'Remove picture';
    clear.addEventListener('click', () => commit({ image: '', on: false }));
    wrap.append(clear);
    body.append(wrap);
  }

  body.append(hint('Only you see it. Applies straight away, no reload needed.'));
}
