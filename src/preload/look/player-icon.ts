import { STYLE_IDS } from '../../shared/ui';
import type { PlayerIconConfig } from '../../shared/visuals';
import { removeStyle, defineStyle } from '../style';

/**
 * Your own picture on the in-game player card, bottom left.
 *
 * Done with CSS `content` on the card's image rather than by rewriting its
 * src: Krunker rebuilds that card as you spawn and change class, and a
 * stylesheet holds through every rebuild where a patched attribute would be
 * put back by the next one. Chromium lets `content: url()` replace what an
 * <img> draws, so there is nothing to observe and nothing to undo.
 *
 * The image is a validated base64 data URL (see `image()` in
 * shared/visuals.ts), which is what makes it safe to put inside url("").
 */
export function setPlayerIcon(config: PlayerIconConfig): void {
  if (!config.on || config.image === '') {
    removeStyle(STYLE_IDS.playerIcon);
    return;
  }
  const url = `url("${config.image}")`;
  defineStyle(
    STYLE_IDS.playerIcon,
    // The class picture only. The card's other image, #bottomLeftChallIcon,
    // is the challenge badge on the right and stays the game's.
    `#bottomLeftClassImg{content:${url} !important;object-fit:cover !important}`,
  );
}
