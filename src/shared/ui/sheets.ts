import { KRUNKER_BOARD_RANKS, KRUNKER_CHAT, KRUNKER_DOM_IDS, KRUNKER_MENU_CLASS } from '../../krunker/constants';
import { UI_CLASSES, UI_IDS } from './ids';
import hudMinimal from './hud-minimal.css?raw';
import krunkerClassic from './krunker-classic.css?raw';

/**
 * Every stylesheet the client installs, in one file.
 *
 * They used to live beside the component that mounted them, nine template
 * literals across nine modules, which meant restyling anything started with
 * finding out where its rules were. They are all here now, in one place, and
 * the components import what they need. `tokens.ts` holds the values; this
 * holds the rules that spend them.
 *
 * Two things carried over from when these were scattered, because both are
 * still true:
 *
 *  - The settings panel is built from Krunker's own class names (`setHed`,
 *    `setBodH`, `setting settName`, `switch`, `slider round`), so it inherits
 *    the game's fonts, spacing and hover states. What's here only covers what
 *    Krunker has no class for. The more we restyle, the further out of step we
 *    drift when they change their theme.
 *  - The comments explain *why* a rule is shaped the way it is, usually
 *    because of something Krunker's CSS does. Those are the expensive part.
 *    Deleting a rule that looks redundant is how the layout bugs come back.
 */

/**
 * Transient status messages.
 *
 * Krunker has its own notifications, but hooking those means depending on an
 * internal that moves around between updates. Our own element is a few lines
 * and can't break when the game changes.
 */
const toast = `
#${UI_IDS.toast}{position:fixed;left:50%;bottom:46px;transform:translateX(-50%) translateY(8px);
  z-index:var(--nm-z-toast);padding:8px 15px;border-radius:var(--nm-radius);
  background:var(--nm-toast-bg);border:var(--nm-bw) solid var(--nm-toast-border);
  color:var(--nm-text);
  font-family:var(--nm-font);font-size:var(--nm-fs-md);line-height:var(--nm-lh-tight);
  pointer-events:none;opacity:0;transition:opacity var(--nm-med),transform var(--nm-med)}
#${UI_IDS.toast}.kc-show{opacity:1;transform:translateX(-50%) translateY(0)}
`;

/**
 * The shared hover tooltip. One element, reused for every target.
 *
 * `--nm-font` is Krunker's own pixel face. It wants more line-height and no
 * letter-spacing compared to a normal UI font, and it has no real weight axis,
 * so font-weight buys nothing here and risks a synthesised bold.
 */
const tooltip = `
#${UI_IDS.tooltip}{position:fixed;z-index:var(--nm-z-tooltip);max-width:300px;padding:7px 10px;
  border-radius:var(--nm-radius-sm);background:var(--nm-popover-bg);
  border:var(--nm-bw) solid var(--nm-popover-border);color:var(--nm-popover-text);
  font-family:var(--nm-font);font-size:var(--nm-fs-md);line-height:var(--nm-lh-loose);
  white-space:pre-line;
  pointer-events:none;opacity:0;transition:opacity var(--nm-quick);
  box-shadow:0 6px 18px var(--nm-shadow-mid)}
#${UI_IDS.tooltip}.kc-tip-show{opacity:1}
.kc-tip-target{cursor:help}
`;

/**
 * Frame-time HUD.
 *
 * A stylesheet rather than the inline styles this used to set from JS. Inline
 * styles beat every rule a theme could write short of `!important`, so the HUD
 * was the one client surface no theme could touch. Corner and visibility are
 * classes for the same reason.
 */
const perfHud = `
#${UI_IDS.perfHud}{position:fixed;z-index:var(--nm-z-hud);display:none;padding:5px 8px;
  border-radius:var(--nm-radius-sm);background:var(--nm-hud-bg);color:var(--nm-text);
  /* Longhands, not the font shorthand: a raw line-height hidden in a shorthand
     is the one place the token guard cannot see it. */
  font-weight:600;font-size:var(--nm-fs-2xs);line-height:var(--nm-lh-hud);
  font-family:var(--nm-font);letter-spacing:var(--nm-track-xs);
  /* GameFont is not a monospace face, so ask for even digits explicitly.
     Without this the numbers change width as they count and the box, being
     pinned to a corner, twitches on its free edge every frame. */
  font-variant-numeric:tabular-nums;
  pointer-events:none;white-space:pre;
  /* Keep the HUD out of page layout entirely. It shouldn't be able to force a
     reflow of the game UI under it. */
  contain:layout style paint}
#${UI_IDS.perfHud}.kc-hud-on{display:block}
#${UI_IDS.perfHud}.kc-hud-top-left{top:8px;left:8px}
#${UI_IDS.perfHud}.kc-hud-top-right{top:8px;right:8px}
#${UI_IDS.perfHud}.kc-hud-bottom-left{bottom:8px;left:8px}
#${UI_IDS.perfHud}.kc-hud-bottom-right{bottom:8px;right:8px}
`;

/**
 * Client name and version in the in-game HUD, under the round timer.
 *
 * Both blocks match `#matchInfo`'s own rules. The current layout draws a hard
 * four-way outline because the text sits straight on the map; the older one,
 * which the game marks with a `topLeftOld` class, is bigger and goes without.
 * That class turns up after the page loads and can change again mid-session,
 * so this keys off it with `:has()` rather than reading it once on insert.
 */
const watermark = `
#${UI_IDS.watermark}{display:block;color:var(--nm-watermark-text);font-size:var(--nm-fs-xs);
  margin-bottom:5px;
  text-shadow:var(--nm-watermark-outline) -1px -1px 0,var(--nm-watermark-outline) 1px -1px 0,
    var(--nm-watermark-outline) -1px 1px 0,var(--nm-watermark-outline) 1px 1px 0}
#topLeftMatchData:has(> #matchInfo.topLeftOld) > #${UI_IDS.watermark}{
  font-size:var(--nm-fs-xl);margin-bottom:2px;text-shadow:unset}
`;

/** The queue launcher wedged into Krunker's own ranked footer, beside FIND MATCH. */
const queueButton = `
/*
 * Krunker's own ranked footer, with our button standing in for it.
 *
 * FIND MATCH is hidden rather than removed: it is Svelte's element, and
 * taking it out of the DOM invites the framework to put it back or to throw
 * on the next re-render. "All regions" goes with it, because regions are
 * picked in our panel now and two places to choose them is one too many.
 */
/*
 * The :not() is load-bearing. Our button copies their class list so it keeps
 * their size and hover, which means it matches this selector too: without
 * the exclusion this rule hides the replacement along with the original and
 * the footer ends up with no queue button at all.
 */
[class*="footer-controls"] > [class*="queue-all-regions-container"]{display:none !important}
/*
 * Krunker's button is hidden only while it is offering FIND MATCH, which is
 * the one job ours does better. It has a second state, rejoining a ranked
 * game you are already in, and that one we have no replacement for, so it
 * comes back. ranked-button.ts sets the attribute by reading their label.
 */
[class*="footer-controls"] > button[class*="start-button"]:not(#${UI_IDS.queueButton}):not([data-nm-rejoin]){
  display:none !important}
/*
 * One shape, two fills.
 *
 * Both buttons are described by the same rule so they cannot drift apart:
 * the rejoin state is meant to be the QUEUE button in a different colour,
 * and the surest way to keep it that way is not to write it out twice. Only
 * the background differs, further down.
 *
 * !important throughout because ours wears Krunker's start-button class to
 * keep their type metrics, and theirs is their own button, so both are
 * arguing with the game's own declarations.
 */
#${UI_IDS.queueButton},
[class*="footer-controls"] > button[data-nm-rejoin]{
  display:inline-flex !important;align-items:center !important;
  justify-content:center !important;box-sizing:border-box !important;
  padding:15px 40px !important;margin:0 !important;
  border:none !important;border-radius:var(--nm-radius-xs) !important;
  font-size:var(--nm-fs-7xl) !important;font-weight:bold !important;
  text-transform:uppercase !important;text-shadow:none !important;
  color:var(--nm-queue-text) !important;cursor:pointer !important}
#${UI_IDS.queueButton}{background:var(--nm-queue-bg) !important}
[class*="footer-controls"] > button[data-nm-rejoin]{background:var(--nm-rejoin-bg) !important}
/*
 * No hover, and it takes !important to mean it.
 *
 * The button wears Krunker's start-button class so it keeps their type and
 * metrics, which also brings their hover: a lift, a colour change and a
 * background swap. An id beats a class on specificity, but not where theirs
 * is declared !important, so this states every property their rule touches
 * and pins it to the resting value.
 */
#${UI_IDS.queueButton}:hover,
#${UI_IDS.queueButton}:focus,
#${UI_IDS.queueButton}:active{
  background:var(--nm-queue-bg) !important}
[class*="footer-controls"] > button[data-nm-rejoin]:hover,
[class*="footer-controls"] > button[data-nm-rejoin]:focus,
[class*="footer-controls"] > button[data-nm-rejoin]:active{
  background:var(--nm-rejoin-bg) !important}
/* Everything else a hover would move, pinned for both. */
#${UI_IDS.queueButton}:hover,#${UI_IDS.queueButton}:focus,#${UI_IDS.queueButton}:active,
[class*="footer-controls"] > button[data-nm-rejoin]:hover,
[class*="footer-controls"] > button[data-nm-rejoin]:focus,
[class*="footer-controls"] > button[data-nm-rejoin]:active{
  color:var(--nm-queue-text) !important;transform:none !important;
  filter:none !important;box-shadow:none !important;animation:none !important}
`;

/**
 * The Alt Manager window. Krunker's palette, so it reads as part of the game.
 */
/**
 * The first-run walkthrough, over the menu.
 *
 * Same shell as the QoL panel and the alt manager - game-skin greys,
 * hard 2px border, no radius - because it is one more panel of ours opening
 * over Krunker and three panels that each look slightly different is worse
 * than three that look the same.
 *
 * The backdrop is the same scrim as the others, and that is load-bearing
 * rather than consistency for its own sake: every answer here applies as
 * you give it, so picking a look changes the menu three inches behind the
 * panel. An opaque backdrop hides the one thing that makes choosing a look
 * something other than guesswork. It was opaque first, on the theory that
 * a half-lit menu still assembling itself on first launch reads as a bug;
 * the menu is up by the time this opens, so that theory was wrong.
 */
const setupWizard = `
#${UI_IDS.setupWizard}-backdrop{position:fixed;inset:0;z-index:var(--nm-z-update);
  background:var(--nm-game-scrim);
  display:flex;align-items:center;justify-content:center}
#${UI_IDS.setupWizard}{width:min(620px,94vw);max-height:88vh;display:flex;flex-direction:column;
  background:var(--nm-game-bg);border:var(--nm-bw-thick) solid var(--nm-game-border);
  color:var(--nm-game-text);font-family:var(--nm-font-display)}

/* ---- head ---- */
#${UI_IDS.setupWizard} .hd{display:flex;align-items:baseline;gap:14px;padding:14px 20px 12px;
  border-bottom:var(--nm-bw-thick) solid var(--nm-game-border);
  background:var(--nm-game-bg-head)}
#${UI_IDS.setupWizard} .hd .mark{font-size:var(--nm-fs-5xl);letter-spacing:var(--nm-track-xs)}
#${UI_IDS.setupWizard} .hd .mark i{font-style:normal;color:var(--nm-menu-ember)}
#${UI_IDS.setupWizard} .hd .step{margin-left:auto;font-size:var(--nm-fs-xs);
  letter-spacing:var(--nm-track-xl);color:var(--nm-game-text-dim)}

/* ---- body ---- */
#${UI_IDS.setupWizard} .bd{flex:1;overflow-y:auto;padding:20px}
#${UI_IDS.setupWizard} h2{margin:0;font-size:var(--nm-fs-7xl);font-weight:normal;
  letter-spacing:var(--nm-track-xs)}
#${UI_IDS.setupWizard} .lede{margin-top:8px;font-size:var(--nm-fs-lg);line-height:var(--nm-lh);
  color:var(--nm-game-text-body)}
#${UI_IDS.setupWizard} section[hidden]{display:none}

/* A card per answer. The whole card is the target rather than a radio dot
   beside it - there are two or three and they are all that is on screen. */
#${UI_IDS.setupWizard} .choices{margin-top:16px;display:flex;flex-direction:column;gap:var(--nm-gap-sm)}
#${UI_IDS.setupWizard} .choice{display:block;width:100%;text-align:left;cursor:pointer;
  padding:12px 14px;font-family:inherit;
  background:var(--nm-game-row-bg);
  border:var(--nm-bw-thick) solid var(--nm-game-border);
  color:var(--nm-game-text);
  transition:border-color var(--nm-fast),background var(--nm-fast)}
#${UI_IDS.setupWizard} .choice:hover{background:var(--nm-game-row-hover);
  border-color:var(--nm-game-btn-border)}
#${UI_IDS.setupWizard} .choice .t{display:block;font-size:var(--nm-fs-2xl)}
#${UI_IDS.setupWizard} .choice .d{display:block;margin-top:4px;font-size:var(--nm-fs-xs);
  line-height:var(--nm-lh);color:var(--nm-game-text-dim)}
/*
 * A card that carries a screenshot puts it left of its own text.
 *
 * Beside rather than above, and 240px rather than the full width, because
 * two full-bleed 16:9 shots stacked come to roughly 600px of panel before
 * a word of it has been read. At this size the thing they are there to
 * show, which is five coloured buttons against five grey ones, still
 * carries.
 */
#${UI_IDS.setupWizard} .choice.shot{display:flex;align-items:flex-start;gap:14px}
#${UI_IDS.setupWizard} .choice.shot .pic{flex:0 0 auto;width:240px;
  display:block;border:var(--nm-bw) solid var(--nm-game-border);
  /* The menu is pixel art. Smoothing it on the way down turns the type
     into grey mush, and the type is half of what these are showing. */
  image-rendering:pixelated}
#${UI_IDS.setupWizard} .choice.shot .col{flex:1;min-width:0}
#${UI_IDS.setupWizard} .choice.on{border-color:var(--nm-ok-border);background:var(--nm-ok-bg)}
#${UI_IDS.setupWizard} .choice.on .t{color:var(--nm-ok-text-hi)}

/* A script row: name over one line, switch on the right. Matches the
   QoL panel, which is where these are managed afterwards. */
#${UI_IDS.setupWizard} .rows{margin-top:16px;display:flex;flex-direction:column;gap:var(--nm-gap-sm)}
#${UI_IDS.setupWizard} .row{display:flex;align-items:center;gap:12px;padding:11px 12px;
  background:var(--nm-game-row-bg);
  border:var(--nm-bw-thick) solid var(--nm-game-border)}
#${UI_IDS.setupWizard} .row .ico{flex:0 0 auto;font-size:var(--nm-fs-7xl);
  color:var(--nm-game-text-dim)}
#${UI_IDS.setupWizard} .row.live .ico{color:var(--nm-accent)}
#${UI_IDS.setupWizard} .row .txt{flex:1;min-width:0}
#${UI_IDS.setupWizard} .row .nm{font-size:var(--nm-fs-2xl)}
#${UI_IDS.setupWizard} .row .sub{margin-top:2px;font-size:var(--nm-fs-xs);
  line-height:var(--nm-lh);color:var(--nm-game-text-dim)}

/* Said when a screen has nothing to offer, or is not offering it. */
#${UI_IDS.setupWizard} .note{margin-top:16px;padding:13px 14px;background:var(--nm-game-row-bg);
  border-left:var(--nm-bw-heavy) solid var(--nm-game-btn-border);
  font-size:var(--nm-fs-lg);line-height:var(--nm-lh);color:var(--nm-game-text-body)}
#${UI_IDS.setupWizard} .note b{color:var(--nm-game-text);font-weight:normal}
#${UI_IDS.setupWizard} .note p + p{margin-top:10px}

/* ---- foot ---- */
#${UI_IDS.setupWizard} .ft{display:flex;align-items:center;gap:var(--nm-gap-sm);padding:13px 20px;
  border-top:var(--nm-bw-thick) solid var(--nm-game-border);
  background:var(--nm-game-bg-head)}
#${UI_IDS.setupWizard} .ft .gap{flex:1}
#${UI_IDS.setupWizard} button{font-family:inherit;cursor:pointer;padding:8px 18px;
  font-size:var(--nm-fs-md);letter-spacing:var(--nm-track-md);
  border:var(--nm-bw-thick) solid var(--nm-game-btn-border);
  background:var(--nm-game-btn-bg);color:var(--nm-game-btn-text);
  transition:background var(--nm-fast),color var(--nm-fast),border-color var(--nm-fast)}
#${UI_IDS.setupWizard} button:hover{background:var(--nm-game-btn-bg-hover);color:var(--nm-game-text)}
#${UI_IDS.setupWizard} button[disabled]{opacity:.45;cursor:default}
#${UI_IDS.setupWizard} button[disabled]:hover{background:var(--nm-game-btn-bg);
  color:var(--nm-game-btn-text)}
#${UI_IDS.setupWizard} button.go{border-color:var(--nm-ok-border);color:var(--nm-ok-text-hi);
  background:var(--nm-ok-bg)}
#${UI_IDS.setupWizard} button.go:hover{background:var(--nm-ok-bg-hover)}
#${UI_IDS.setupWizard} .sw.on{border-color:var(--nm-ok-border);color:var(--nm-ok)}
#${UI_IDS.setupWizard} .sw.on:hover{background:var(--nm-ok-bg-hover);color:var(--nm-ok-text-hi)}
#${UI_IDS.setupWizard} .sw{min-width:58px}
`;
/**
 * QoL Features: the panel behind the last row of Krunker's left menu.
 *
 * The same shell as the alt manager, the changelog and the
 * walkthrough, for the reason all of those share it: these are four panels
 * of ours opening over the same menu, and four that looked slightly
 * different would read as four programs.
 *
 * What is new here is the tab strip. It sits between the header and the
 * body rather than inside the body, so switching tabs does not move it, and
 * the underline on the open one is the only accent colour on the panel.
 */
const qolPanel = `
#${UI_IDS.qolPanel}-backdrop{position:fixed;inset:0;z-index:var(--nm-z-modal);
  background:var(--nm-game-scrim);
  display:flex;align-items:center;justify-content:center}
#${UI_IDS.qolPanel}{width:min(620px,94vw);max-height:86vh;display:flex;flex-direction:column;
  background:var(--nm-game-bg);border:var(--nm-bw-thick) solid var(--nm-game-border);
  color:var(--nm-game-text);font-family:var(--nm-font-display)}
/* An editor that asked for room (see PanelView.wide): Soundpacks, whose
   Fortnite picks fit on one screen at this width and not at the one above. */
#${UI_IDS.qolPanel}.wide{width:min(1300px,96vw);max-height:92vh}
/* A long list, wide and tall (see PanelSpec.large): the settings library.
   A fixed height, with the body taking whatever the header and tabs leave,
   so a pick opening under the pointer scrolls the list rather than
   stretching the panel. */
#${UI_IDS.qolPanel}.large{width:min(1120px,95vw);height:min(880px,90vh);max-height:none}
#${UI_IDS.qolPanel}.large .bd{flex:1;min-height:0}
#${UI_IDS.qolPanel} .hd{display:flex;align-items:center;gap:10px;padding:14px 18px;
  border-bottom:var(--nm-bw-thick) solid var(--nm-game-border);
  background:var(--nm-game-bg-head)}
#${UI_IDS.qolPanel} .hd h2{margin:0;font-size:var(--nm-fs-4xl);
  letter-spacing:var(--nm-track-xl);font-weight:normal}
/* The way out of an editor. Absent, not greyed out, while there is nothing
   to go back from: an arrow that does nothing is worse than no arrow. */
#${UI_IDS.qolPanel} .back{display:none;padding:0 8px;font-size:var(--nm-fs-7xl);line-height:1}
#${UI_IDS.qolPanel} .back.on{display:block}
/* Material Icons carry the ligature name as text, so anything this panel does
   to type has to be undone here or the glyph renders as the word
   "chevron_left". The face has to be named as well: the button rule below
   sets font-family on every button and outranks the bare .material-icons
   class that would otherwise supply it. See item 7 in krunker/constants.ts. */
#${UI_IDS.qolPanel} .material-icons{font-family:var(--nm-font-icons);
  letter-spacing:normal;text-transform:none}
/* An editor takes the whole body, so the tabs underneath it would be two
   ways of leaving that disagree about where you would end up. */
#${UI_IDS.qolPanel} .tabs.gone{display:none}

/* ---- the tab strip ---- */
/*
 * Equal halves rather than two labels shoved left. With two tabs, a strip
 * of tight text at one end reads as a heading somebody has misaligned; at
 * half the panel each they read as the choice they are.
 */
#${UI_IDS.qolPanel} .tabs{display:flex;background:var(--nm-game-bg-head);
  border-bottom:var(--nm-bw-thick) solid var(--nm-game-border)}
#${UI_IDS.qolPanel} .tab{flex:1;padding:11px 14px;font-family:inherit;cursor:pointer;
  border:0;border-bottom:var(--nm-bw-heavy) solid transparent;background:none;
  font-size:var(--nm-fs-md);letter-spacing:var(--nm-track-lg);text-transform:uppercase;
  color:var(--nm-game-text-dim);
  transition:color var(--nm-fast),background var(--nm-fast),border-color var(--nm-fast)}
#${UI_IDS.qolPanel} .tab:hover{color:var(--nm-game-text);background:var(--nm-game-row-hover)}
#${UI_IDS.qolPanel} .tab.on{color:var(--nm-game-text);border-bottom-color:var(--nm-accent)}

#${UI_IDS.qolPanel} .bd{overflow-y:auto;padding:14px 18px 18px}

/* ---- a row: icon, name over a line, switch ---- */
#${UI_IDS.qolPanel} .row{display:flex;align-items:center;gap:12px;padding:11px 12px;margin-bottom:8px;
  background:var(--nm-game-row-bg);border:var(--nm-bw-thick) solid var(--nm-game-border)}
#${UI_IDS.qolPanel} .row .ico{flex:0 0 auto;font-size:var(--nm-fs-7xl);color:var(--nm-game-text-dim)}
#${UI_IDS.qolPanel} .row.live .ico{color:var(--nm-accent)}
#${UI_IDS.qolPanel} .row .txt{flex:1;min-width:0}
#${UI_IDS.qolPanel} .row .nm{font-size:var(--nm-fs-2xl);overflow:hidden;text-overflow:ellipsis;
  white-space:nowrap}
/* A name you can rename: the settings library's saved settings. A small
   pencil beside it, and the name itself takes the click too. */
#${UI_IDS.qolPanel} .row .nm-line{display:flex;align-items:center;gap:6px;min-width:0}
#${UI_IDS.qolPanel} .row .nm.renamable{min-width:0;cursor:text}
#${UI_IDS.qolPanel} .row .rename-btn{padding:0 2px;border:0;background:none;line-height:1;
  font-size:var(--nm-fs-xl);color:var(--nm-game-text-dim)}
#${UI_IDS.qolPanel} .row .rename-btn:hover{background:none;color:var(--nm-game-text)}
#${UI_IDS.qolPanel} .row .rename{width:100%;box-sizing:border-box;padding:2px 6px;
  font-family:inherit;font-size:var(--nm-fs-2xl);background:var(--nm-game-input-bg);
  color:var(--nm-game-text);border:var(--nm-bw-thick) solid var(--nm-game-input-focus);outline:none}
/* Wraps, unlike the name above it. These are sentences: cut one off at the
   panel edge and the half that says what the feature actually does is the
   half that goes. */
#${UI_IDS.qolPanel} .row .sub{margin-top:2px;font-size:var(--nm-fs-xs);color:var(--nm-game-text-dim);
  line-height:var(--nm-lh)}

/* ---- the settings library's Pro picks (preload/qol/pro-picks.ts) ---- */
/*
 * Rolled up to a name and its marks, in the colour of where it placed, and
 * opened on hover or focus. The opening is a grid row going from 0fr to 1fr,
 * which slides the rest down at its own height rather than a guessed one,
 * and it waits a moment first, so sweeping the pointer down a long list does
 * not open every pick on the way past. Closing does not wait.
 */
#${UI_IDS.qolPanel} .pp-list{display:flex;flex-direction:column;gap:8px;margin-top:8px}
#${UI_IDS.qolPanel} .pp-card{background:var(--nm-game-row-bg);outline:none;
  border:var(--nm-bw-thick) solid var(--nm-game-border);border-left-width:4px;
  transition:border-color var(--nm-fast)}
#${UI_IDS.qolPanel} .pp-card:not([data-place]):hover,
#${UI_IDS.qolPanel} .pp-card:not([data-place]):focus-within{
  border-top-color:var(--nm-game-btn-border);border-right-color:var(--nm-game-btn-border);
  border-bottom-color:var(--nm-game-btn-border)}
/* A placed pick is its colour all the way across, edged in the bright tone
   of it. The fill is the deep tone, so the name and the rest stay white and
   readable on it: white on the bright gold itself is not. */
#${UI_IDS.qolPanel} .pp-card[data-place="1"]{border-color:var(--nm-place-gold);background:var(--nm-place-gold-bg)}
#${UI_IDS.qolPanel} .pp-card[data-place="2"]{border-color:var(--nm-place-silver);background:var(--nm-place-silver-bg)}
#${UI_IDS.qolPanel} .pp-card[data-place="3"]{border-color:var(--nm-place-bronze);background:var(--nm-place-bronze-bg)}
#${UI_IDS.qolPanel} .pp-head{display:flex;align-items:center;gap:10px;padding:10px 14px;min-height:34px;
  cursor:default}
#${UI_IDS.qolPanel} .pp-name{min-width:0;font-size:var(--nm-fs-4xl);letter-spacing:var(--nm-track-xs);
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* The badges sit at the far end of the row, away from the name. */
#${UI_IDS.qolPanel} .pp-marks{flex:0 0 auto;display:flex;align-items:center;gap:8px;margin-left:auto}
#${UI_IDS.qolPanel} .pp-mark{display:block;height:34px;width:auto;max-width:80px;object-fit:contain}
/* A mark whose picture has not shipped yet, as its name. */
#${UI_IDS.qolPanel} .pp-tag{padding:3px 6px;font-size:var(--nm-fs-2xs);letter-spacing:var(--nm-track-lg);
  color:var(--nm-game-text-body);background:var(--nm-game-bg);
  border:var(--nm-bw) solid var(--nm-game-btn-border)}
#${UI_IDS.qolPanel} .pp-more{display:grid;grid-template-rows:0fr;opacity:0;
  transition:grid-template-rows var(--nm-slow) ease,opacity var(--nm-slow) ease}
#${UI_IDS.qolPanel} .pp-card:hover .pp-more,#${UI_IDS.qolPanel} .pp-card:focus-within .pp-more{
  grid-template-rows:1fr;opacity:1;transition-delay:.12s}
#${UI_IDS.qolPanel} .pp-inner{min-height:0;overflow:hidden}
#${UI_IDS.qolPanel} .pp-body{display:flex;gap:16px;padding:2px 14px 14px}
/* 16:9, the shape of the game it is a picture of. */
#${UI_IDS.qolPanel} .pp-shot{flex:0 0 min(400px,46%);aspect-ratio:16/9;overflow:hidden;
  display:flex;align-items:center;justify-content:center;
  background:var(--nm-game-input-bg);border:var(--nm-bw-thick) solid var(--nm-game-border);
  color:var(--nm-game-text-faint);font-size:var(--nm-fs-xs)}
#${UI_IDS.qolPanel} .pp-shot img{display:block;width:100%;height:100%;object-fit:cover}
#${UI_IDS.qolPanel} .pp-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
#${UI_IDS.qolPanel} .pp-line{font-size:var(--nm-fs-lg);color:var(--nm-game-text-body)}
#${UI_IDS.qolPanel} .pp-event{font-size:var(--nm-fs-2xl)}
#${UI_IDS.qolPanel} .pp-desc{font-size:var(--nm-fs-xs);color:var(--nm-game-text-dim);line-height:var(--nm-lh)}
#${UI_IDS.qolPanel} .pp-count{font-size:var(--nm-fs-xs);color:var(--nm-game-text-faint)}
/* On a placed pick's colour the panel's greys go muddy, so the small print
   is white at part strength and the headline line is white outright. */
#${UI_IDS.qolPanel} .pp-card[data-place] .pp-line{color:var(--nm-game-text)}
#${UI_IDS.qolPanel} .pp-card[data-place] .pp-desc,
#${UI_IDS.qolPanel} .pp-card[data-place] .pp-count{color:var(--nm-place-text-soft)}
#${UI_IDS.qolPanel} .pp-actions{margin-top:auto;display:flex;gap:8px}
@media (prefers-reduced-motion: reduce){
  #${UI_IDS.qolPanel} .pp-more{transition:none}
  #${UI_IDS.qolPanel} .pp-card:hover .pp-more,#${UI_IDS.qolPanel} .pp-card:focus-within .pp-more{transition-delay:0s}
}

/* ---- buttons ---- */
/* The tab strip is buttons too, and wins on specificity: a class beats a
   type selector, so .tab keeps its own border and padding. */
#${UI_IDS.qolPanel} button{flex:0 0 auto;font-family:inherit;cursor:pointer;padding:7px 14px;
  font-size:var(--nm-fs-md);letter-spacing:var(--nm-track-md);
  border:var(--nm-bw-thick) solid var(--nm-game-btn-border);
  background:var(--nm-game-btn-bg);color:var(--nm-game-btn-text);
  transition:background var(--nm-fast),color var(--nm-fast),border-color var(--nm-fast)}
#${UI_IDS.qolPanel} button:hover{background:var(--nm-game-btn-bg-hover);color:var(--nm-game-text)}
#${UI_IDS.qolPanel} .sw{min-width:58px}
#${UI_IDS.qolPanel} .sw.on{border-color:var(--nm-ok-border);color:var(--nm-ok)}
#${UI_IDS.qolPanel} .sw.on:hover{background:var(--nm-ok-bg-hover);color:var(--nm-ok-text-hi)}
/* In use, where Apply would be: the switch's ON look, and not a button. */
#${UI_IDS.qolPanel} .sw[disabled]{cursor:default}
#${UI_IDS.qolPanel} .sw.on[disabled]:hover{background:var(--nm-game-btn-bg);color:var(--nm-ok)}
#${UI_IDS.qolPanel} .del{padding:7px 11px;border-color:var(--nm-bad-border);color:var(--nm-bad-text)}
#${UI_IDS.qolPanel} .del:hover,#${UI_IDS.qolPanel} .del.armed{background:var(--nm-bad-bg);
  color:var(--nm-bad-text-hi)}

/* ---- the drop target ---- */
/*
 * Dashed, because that is what a thing you drop onto looks like, and the
 * one place in this client where a border that is not hard-edged is saying
 * something rather than just being softer.
 *
 * Children take no pointer events. Dragging over a child fires dragleave
 * on the zone, and a highlight that flickers as the cursor crosses the two
 * lines of text inside it is exactly the wrong feedback to give somebody
 * holding a file over the target.
 */
#${UI_IDS.qolPanel} .drop{margin-bottom:12px;padding:20px 14px;text-align:center;cursor:pointer;
  background:var(--nm-game-input-bg);
  border:var(--nm-bw-thick) dashed var(--nm-game-btn-border);
  color:var(--nm-game-text-dim);
  transition:background var(--nm-fast),color var(--nm-fast),border-color var(--nm-fast)}
#${UI_IDS.qolPanel} .drop > *{pointer-events:none}
#${UI_IDS.qolPanel} .drop:hover{color:var(--nm-game-text);border-color:var(--nm-game-input-focus)}
#${UI_IDS.qolPanel} .drop.over{background:var(--nm-ok-bg);border-color:var(--nm-ok-border);
  color:var(--nm-ok-text-hi)}
#${UI_IDS.qolPanel} .drop .big{display:block;font-size:var(--nm-fs-2xl)}
#${UI_IDS.qolPanel} .drop .small{display:block;margin-top:4px;font-size:var(--nm-fs-xs)}
/* A name typed for the next drop, in the Textures tab. */
#${UI_IDS.qolPanel} .drop-name{display:block;width:100%;box-sizing:border-box;margin:4px 0 8px;
  padding:7px 9px;font-family:inherit;font-size:var(--nm-fs-md);
  background:var(--nm-game-input-bg);color:var(--nm-game-text);
  border:var(--nm-bw-thick) solid var(--nm-game-border);outline:none}
#${UI_IDS.qolPanel} .drop-name:focus{border-color:var(--nm-game-input-focus)}

/* ---- the Knives tab ---- */
/* One big target that adds a knife, then the library. */
#${UI_IDS.qolPanel} .kn-drop{margin-bottom:8px;padding:22px 14px}
#${UI_IDS.qolPanel} .kn-drop .kn-drop-ico{display:block;margin-bottom:6px;font-size:var(--nm-fs-8xl)}
#${UI_IDS.qolPanel} .kn-head{display:flex;align-items:flex-end;justify-content:space-between;gap:var(--nm-gap-sm);
  margin-top:8px}
#${UI_IDS.qolPanel} .kn-head .sect{margin-bottom:6px}
#${UI_IDS.qolPanel} .kn-folder{padding:4px 10px;font-size:var(--nm-fs-xs)}
#${UI_IDS.qolPanel} .kn-help{margin:0 0 8px}
#${UI_IDS.qolPanel} .kn-blank{padding:22px 0;text-align:center;color:var(--nm-game-text-faint);font-size:var(--nm-fs-md);
  border:var(--nm-bw) dashed var(--nm-game-border)}
/* A knife each: its picture, name, knife number, three parts, and Use / Delete. */
#${UI_IDS.qolPanel} .kn-cards{display:grid;grid-template-columns:1fr;gap:var(--nm-gap-sm)}
#${UI_IDS.qolPanel} .kn-card{display:flex;align-items:center;gap:var(--nm-gap);padding:10px 12px;
  background:var(--nm-game-row-bg);border:var(--nm-bw-thick) solid var(--nm-game-border)}
#${UI_IDS.qolPanel} .kn-card.on{border-color:var(--nm-ok-border)}
#${UI_IDS.qolPanel} .kn-card.over{background:var(--nm-ok-bg);border-style:dashed;border-color:var(--nm-ok-border)}
#${UI_IDS.qolPanel} .kn-thumb{flex:none;width:64px;height:64px;object-fit:contain;
  background:var(--nm-game-input-bg);border:var(--nm-bw) solid var(--nm-game-border)}
#${UI_IDS.qolPanel} .kn-thumb-ico{display:flex;align-items:center;justify-content:center;
  font-size:var(--nm-fs-7xl);color:var(--nm-game-text-faint)}
#${UI_IDS.qolPanel} .kn-card-txt{flex:1;min-width:0}
#${UI_IDS.qolPanel} .kn-card-nm{display:block;width:100%;box-sizing:border-box;padding:2px 4px;margin-left:-4px;
  font-family:inherit;font-size:var(--nm-fs-2xl);color:var(--nm-game-text);background:transparent;
  border:var(--nm-bw) solid transparent;outline:none;text-overflow:ellipsis}
#${UI_IDS.qolPanel} .kn-card-nm:hover{border-color:var(--nm-game-border)}
#${UI_IDS.qolPanel} .kn-card-nm:focus{background:var(--nm-game-input-bg);border-color:var(--nm-game-input-focus)}
#${UI_IDS.qolPanel} .kn-meta{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:4px;
  font-size:var(--nm-fs-xs);color:var(--nm-game-text-faint)}
#${UI_IDS.qolPanel} .kn-badge{padding:1px 7px;border:var(--nm-bw) solid var(--nm-game-border);text-transform:uppercase}
#${UI_IDS.qolPanel} .kn-badge.on{color:var(--nm-ok);border-color:var(--nm-ok-border);background:var(--nm-ok-bg)}
#${UI_IDS.qolPanel} .kn-slot{width:72px;padding:2px 5px;font-family:inherit;font-size:var(--nm-fs-xs);
  background:var(--nm-game-input-bg);color:var(--nm-game-text);
  border:var(--nm-bw) solid var(--nm-game-border);outline:none}
#${UI_IDS.qolPanel} .kn-slot:focus{border-color:var(--nm-game-input-focus)}
#${UI_IDS.qolPanel} .kn-clash{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#${UI_IDS.qolPanel} .kn-parts{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
#${UI_IDS.qolPanel} .kn-part{padding:4px 10px;font-size:var(--nm-fs-xs);color:var(--nm-game-text-faint);
  border-style:dashed}
#${UI_IDS.qolPanel} .kn-part.have{color:var(--nm-ok);border-style:solid;border-color:var(--nm-ok-border);
  background:var(--nm-ok-bg)}
#${UI_IDS.qolPanel} .kn-part.have:hover{background:var(--nm-ok-bg-hover);color:var(--nm-ok-text-hi)}
#${UI_IDS.qolPanel} .kn-actions{display:flex;flex-direction:column;gap:6px;align-self:center}
#${UI_IDS.qolPanel} .kn-use{padding:5px 12px;font-size:var(--nm-fs-xs)}
#${UI_IDS.qolPanel} .kn-use.go{border-color:var(--nm-ok-border);color:var(--nm-ok-text-hi);background:var(--nm-ok-bg)}
#${UI_IDS.qolPanel} .kn-use.go:hover{background:var(--nm-ok-bg-hover)}
#${UI_IDS.qolPanel} .kn-del{padding:5px 12px;font-size:var(--nm-fs-xs)}

/* ---- the rest of the body ---- */
#${UI_IDS.qolPanel} .actions{display:flex;justify-content:flex-end;gap:8px;margin-top:12px}
/* Waiting on a reload, which is the one thing in this panel that has not
   happened yet. Krunker flags a pending setting in red; this is the same
   idea in the client's own caution colours. */
#${UI_IDS.qolPanel} .pend{display:flex;align-items:center;gap:12px;margin-top:12px;padding:11px 12px;
  background:var(--nm-caution-bg);border-left:var(--nm-bw-heavy) solid var(--nm-warn);
  color:var(--nm-caution-text)}
#${UI_IDS.qolPanel} .pend .txt{flex:1;font-size:var(--nm-fs-md);line-height:var(--nm-lh)}
#${UI_IDS.qolPanel} .empty{padding:22px 0;text-align:center;color:var(--nm-game-text-dim);
  font-size:var(--nm-fs-lg)}
#${UI_IDS.qolPanel} .note{margin-top:12px;font-size:var(--nm-fs-xs);color:var(--nm-game-text-faint);
  line-height:var(--nm-lh)}

/* ---- the editors: crosshair, hitmarker, sky ---- */
/*
 * The preview, on one of Krunker's own wall textures.
 *
 * Tiled and pixelated because that is what the game does with them: they are
 * 64px tiles meant to be repeated across a wall, and smoothing one into a
 * gradient would be a backdrop that exists nowhere in the game the crosshair
 * has to be legible in.
 */
#${UI_IDS.qolPanel} .stage{position:relative;height:190px;margin-bottom:6px;overflow:hidden;
  background-color:var(--nm-game-input-bg);background-size:64px 64px;
  image-rendering:pixelated;
  border:var(--nm-bw-thick) solid var(--nm-game-border)}
#${UI_IDS.qolPanel} .grab{position:absolute;top:50%;left:50%;
  transform:translate(-50%,-50%);line-height:0}
#${UI_IDS.qolPanel} .grab.drag{cursor:move;touch-action:none}
/* The image takes no pointer events so the box around it gets them all:
   a drag that starts on a transparent corner of a crosshair is still a drag. */
#${UI_IDS.qolPanel} .art{display:block;pointer-events:none}
#${UI_IDS.qolPanel} .handle{position:absolute;right:-7px;bottom:-7px;width:12px;height:12px;
  background:var(--nm-accent);border:var(--nm-bw) solid var(--nm-game-bg);
  cursor:nwse-resize;touch-action:none}
#${UI_IDS.qolPanel} .stage-nav{position:absolute;left:0;right:0;bottom:0;display:flex;
  align-items:center;justify-content:center;gap:10px;padding:5px;
  background:var(--nm-game-scrim)}
#${UI_IDS.qolPanel} .stage-nav span{min-width:54px;text-align:center;font-size:var(--nm-fs-xs);
  letter-spacing:var(--nm-track-md);color:var(--nm-game-text-dim)}
#${UI_IDS.qolPanel} .stage-nav button{padding:2px 8px;font-size:var(--nm-fs-4xl);line-height:1}

/* ---- one control: label, the thing, its value ---- */
#${UI_IDS.qolPanel} .ctl{display:flex;align-items:center;gap:12px;padding:6px 2px}
#${UI_IDS.qolPanel} .ctl .lbl{flex:0 0 88px;font-size:var(--nm-fs-md);
  color:var(--nm-game-text-body)}
#${UI_IDS.qolPanel} .ctl .rng{flex:1;min-width:0;cursor:pointer;accent-color:var(--nm-accent)}
/* Tabular, so the number beside a slider does not shuffle its own width
   from side to side as you drag it. */
#${UI_IDS.qolPanel} .ctl .val{flex:0 0 42px;text-align:right;font-size:var(--nm-fs-md);
  color:var(--nm-game-text-dim);font-variant-numeric:tabular-nums}
#${UI_IDS.qolPanel} .ctl .sel{flex:1;min-width:0;padding:5px 7px;font-family:inherit;
  font-size:var(--nm-fs-md);background:var(--nm-game-input-bg);color:var(--nm-game-text);
  border:var(--nm-bw-thick) solid var(--nm-game-border);outline:none;cursor:pointer}
#${UI_IDS.qolPanel} .ctl .sel:focus{border-color:var(--nm-game-input-focus)}
#${UI_IDS.qolPanel} .ctl .line{flex:1;min-width:0;padding:5px 7px;font-family:inherit;
  font-size:var(--nm-fs-md);background:var(--nm-game-input-bg);color:var(--nm-game-text);
  border:var(--nm-bw-thick) solid var(--nm-game-border);outline:none}
#${UI_IDS.qolPanel} .ctl .line:focus{border-color:var(--nm-game-input-focus)}
/* The colour wheel. The label sits at the top of it rather than centred on a
   168px disc, where it would float in the middle of nothing. */
#${UI_IDS.qolPanel} .wheel-row{align-items:flex-start}
#${UI_IDS.qolPanel} .wheel{display:flex;flex-direction:column;gap:8px;width:168px}
#${UI_IDS.qolPanel} .wheel-disc{position:relative;width:168px;height:168px;cursor:crosshair;
  touch-action:none}
#${UI_IDS.qolPanel} .wheel-disc canvas{display:block;width:100%;height:100%}
#${UI_IDS.qolPanel} .wheel-mark{position:absolute;width:14px;height:14px;margin:-7px 0 0 -7px;
  box-sizing:border-box;border-radius:50%;border:var(--nm-bw-thick) solid var(--nm-text-hi);
  box-shadow:0 0 0 var(--nm-bw) var(--nm-game-scrim);pointer-events:none}
#${UI_IDS.qolPanel} .wheel-val{width:100%;height:12px;margin:0;-webkit-appearance:none;
  appearance:none;border:var(--nm-bw) solid var(--nm-game-border);cursor:pointer}
#${UI_IDS.qolPanel} .wheel-val::-webkit-slider-thumb{-webkit-appearance:none;width:8px;
  height:18px;background:var(--nm-text-hi);border:var(--nm-bw) solid var(--nm-game-scrim);
  cursor:pointer}
#${UI_IDS.qolPanel} .wheel-hex{display:flex;align-items:center;gap:8px}
#${UI_IDS.qolPanel} .wheel-now{flex:0 0 26px;height:26px;box-sizing:border-box;
  border:var(--nm-bw) solid var(--nm-game-border)}
#${UI_IDS.qolPanel} .ctl .play{flex:0 0 auto;padding:3px 6px;font-size:var(--nm-fs-xl);line-height:1}
/*
 * Soundpacks' Fortnite picks: 24 dropdowns, laid across the wide panel
 * rather than down it, so the tab fits on one screen. Each column is a label,
 * the dropdown and its play button; auto-fill drops to two columns, then one,
 * as the screen narrows, instead of squeezing the dropdowns unreadable.
 */
#${UI_IDS.qolPanel} .sp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));
  column-gap:18px}
#${UI_IDS.qolPanel} .sp-grid .ctl{gap:8px;padding:3px 2px}
/* Gun names run longer than the usual labels, and GameFont is wide: at the
   usual 88px, Submachine Gun and Rocket Launcher wrapped onto two lines. */
#${UI_IDS.qolPanel} .sp-grid .ctl .lbl{flex-basis:150px;white-space:nowrap;overflow:hidden;
  text-overflow:ellipsis}
#${UI_IDS.qolPanel} .sp-foot{display:flex;align-items:center;gap:16px;margin-top:12px}
#${UI_IDS.qolPanel} .sp-foot .note{flex:1;margin-top:0}
#${UI_IDS.qolPanel} .sp-foot .actions{margin-top:0}
/* Sound mixer: Recently played, one button a sound, wrapping. */
#${UI_IDS.qolPanel} .mx-heard{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
#${UI_IDS.qolPanel} .mx-chip{padding:3px 8px;font-size:var(--nm-fs-xs)}
#${UI_IDS.qolPanel} .mx-chip:disabled{opacity:.45;cursor:default}
#${UI_IDS.qolPanel} .sp-grid .ctl .del{flex:none;padding:2px 7px}
/* "1000%" is a digit wider than the usual readout. */
#${UI_IDS.qolPanel} .sp-grid .ctl .val{flex-basis:52px}
#${UI_IDS.qolPanel} .seg{flex:1;display:flex;gap:6px}
#${UI_IDS.qolPanel} .seg button{flex:1;padding:6px 4px;font-size:var(--nm-fs-xs);
  letter-spacing:var(--nm-track-sm)}
#${UI_IDS.qolPanel} .seg button.on{border-color:var(--nm-accent);color:var(--nm-game-text)}
#${UI_IDS.qolPanel} .swatches{flex:1;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
#${UI_IDS.qolPanel} .swatch{width:22px;height:22px;padding:0;
  border:var(--nm-bw-thick) solid var(--nm-game-border)}
#${UI_IDS.qolPanel} .swatch.on{border-color:var(--nm-game-text)}
#${UI_IDS.qolPanel} .pick{width:36px;height:24px;padding:0;cursor:pointer;background:none;
  border:var(--nm-bw-thick) solid var(--nm-game-btn-border)}
#${UI_IDS.qolPanel} .sect{margin:14px 0 2px;font-size:var(--nm-fs-xs);
  letter-spacing:var(--nm-track-lg);text-transform:uppercase;
  color:var(--nm-game-text-dim)}
#${UI_IDS.qolPanel} .hint{margin:6px 0 2px;font-size:var(--nm-fs-xs);
  color:var(--nm-game-text-faint);line-height:var(--nm-lh)}
/*
 * The sky preview: a map with its sky cut out, over the colour you picked.
 *
 * The colour is the element's own background and the screenshot sits on top
 * of it, so the browser composites the two and the map's fogged horizon tints
 * along with the sky, exactly as the game does it. With no scene bundled the
 * picture is simply absent and this is a block of the colour, which is what
 * the editor showed before the scenes existed.
 */
#${UI_IDS.qolPanel} .sky-stage{height:170px;background-size:cover}
#${UI_IDS.qolPanel} .sky-stage .scene{display:block;width:100%;height:100%;
  object-fit:cover;pointer-events:none}
`;

/**
 * The hardpoint enemy counter, in the top-right HUD strip.
 *
 * Krunker's own `statIcon` and `greyInner` classes do the box, so this only
 * sets what they leave: the label against the figure, and the accent on the
 * number so it reads at a glance mid-fight, which is the only time anyone
 * looks at it.
 */
/** The sound mixer's on-screen list of sounds as they play. Never in the way of a click. */
const soundNames = `
#${UI_IDS.soundNames}{position:fixed;right:12px;bottom:110px;z-index:var(--nm-z-hud);pointer-events:none;
  padding:6px 9px;font:var(--nm-fs-xs)/1.4 monospace;color:var(--nm-text);white-space:pre;
  background:var(--nm-game-scrim)}
`;

const hardpointCounter = `
#${UI_IDS.hardpointCounter} .greyInner{display:flex;align-items:center;gap:6px}
#${UI_IDS.hardpointCounter} .lbl{color:var(--nm-text);font-size:var(--nm-fs-xs);
  letter-spacing:var(--nm-track-md);text-transform:uppercase}
#${UI_IDS.hardpointCounter} .val{color:var(--nm-hp-count);font-size:var(--nm-fs-5xl);
  font-weight:bold;min-width:14px;text-align:center;
  /* Tabular so 1 and 4 are the same width; the strip beside it must not
     shuffle every time the count changes. */
  font-variant-numeric:tabular-nums}
`;

/**
 * The inline ranked queue: a panel, and a pill for while it is shut.
 *
 * Same shell as the other client windows. The pill is the part that matters
 * for the feature: the queue survives the panel closing, so there has to be
 * something on screen saying so.
 */
const rankedPanel = `
#${UI_IDS.rankedPanel}-backdrop{position:fixed;inset:0;z-index:var(--nm-z-modal);
  background:var(--nm-game-scrim);
  display:flex;align-items:center;justify-content:center}
#${UI_IDS.rankedPanel}{width:min(460px,92vw);display:flex;flex-direction:column;
  background:var(--nm-game-bg);border:var(--nm-bw-thick) solid var(--nm-game-border);
  color:var(--nm-game-text);font-family:var(--nm-font-display)}
#${UI_IDS.rankedPanel} .hd{padding:14px 18px;
  border-bottom:var(--nm-bw-thick) solid var(--nm-game-border);
  background:var(--nm-game-bg-head)}
#${UI_IDS.rankedPanel} .hd h2{margin:0;font-size:var(--nm-fs-4xl);
  letter-spacing:var(--nm-track-xl);font-weight:normal}
#${UI_IDS.rankedPanel} .bd{padding:18px;display:flex;flex-direction:column;gap:14px}
#${UI_IDS.rankedPanel} .line{display:flex;align-items:center;gap:8px}
#${UI_IDS.rankedPanel} .dot{width:8px;height:8px;flex:0 0 auto;
  background:var(--nm-game-text-dim);transition:background var(--nm-fast)}
#${UI_IDS.rankedPanel} .dot.on{background:var(--nm-ok)}
#${UI_IDS.rankedPanel} .status{font-size:var(--nm-fs-md);
  letter-spacing:var(--nm-track-lg);text-transform:uppercase;color:var(--nm-game-text-dim)}
#${UI_IDS.rankedPanel} .timer{font-size:var(--nm-fs-display);line-height:var(--nm-lh-tight);
  font-variant-numeric:tabular-nums}
#${UI_IDS.rankedPanel} .regions{display:flex;gap:8px;flex-wrap:wrap}
#${UI_IDS.rankedPanel} .regions label{display:flex;align-items:center;gap:6px;
  padding:8px 12px;cursor:pointer;font-size:var(--nm-fs-md);
  background:var(--nm-game-row-bg);
  border:var(--nm-bw-thick) solid var(--nm-game-border)}
#${UI_IDS.rankedPanel} .go{font-family:inherit;cursor:pointer;padding:12px 18px;
  font-size:var(--nm-fs-lg);letter-spacing:var(--nm-track-md);
  text-transform:uppercase;
  border:var(--nm-bw-thick) solid var(--nm-game-btn-border);
  background:var(--nm-game-btn-bg);color:var(--nm-game-btn-text)}
#${UI_IDS.rankedPanel} .go:hover:not(:disabled){background:var(--nm-game-btn-bg-hover);
  color:var(--nm-game-text)}
#${UI_IDS.rankedPanel} .go.live{border-color:var(--nm-ok-border);color:var(--nm-ok)}
#${UI_IDS.rankedPanel} .go:disabled{opacity:.4;cursor:default}
#${UI_IDS.rankedPanel} .note{font-size:var(--nm-fs-xs);color:var(--nm-game-text-faint);
  line-height:var(--nm-lh)}
#${UI_IDS.rankedPanel} .note.bad{color:var(--nm-bad-text)}
/*
 * While searching, the whole panel steps between two greens.
 *
 * steps(1,end) is what makes it snap rather than fade, which is the same
 * call the external queue window made: there is no ambient light anywhere in
 * Krunker's UI, so a soft pulse reads as a web dashboard sitting on top of
 * the game and a hard blink reads as an indicator lamp.
 */
#${UI_IDS.rankedPanel}.live{animation:nmQueueEdge var(--nm-blink) steps(1,end) infinite}
@keyframes nmQueueEdge{
  0%,50%{border-color:var(--nm-rq-go);background:var(--nm-rq-panel-hi)}
  50.01%,100%{border-color:var(--nm-rq-go-dim);background:var(--nm-rq-panel)}
}
#${UI_IDS.rankedPanel}.live .hd{animation:nmQueueHead var(--nm-blink) steps(1,end) infinite}
@keyframes nmQueueHead{
  0%,50%{border-bottom-color:var(--nm-rq-go)}
  50.01%,100%{border-bottom-color:var(--nm-rq-go-dim)}
}
/* Fixed for the life of a queue, and it should look fixed. */
#${UI_IDS.rankedPanel} .regions.locked label{opacity:.5;cursor:default}

/*
 * The pill. Where it goes depends on which screen you are on, so the top and
 * the horizontal edge are set from JS, in preload/ranked/panel.ts:
 *
 *   in a match  under the leaderboard and the counters, on the right
 *   on the menu under CLICK TO PLAY, centred
 *
 * Neither can be a constant. The leaderboard grows with the player count,
 * and Krunker scales its whole UI, so both move.
 */
#${UI_IDS.rankedPill}{position:fixed;top:196px;
  z-index:var(--nm-z-game-overlay);display:flex;align-items:center;gap:10px;
  color:var(--nm-game-text);font-family:var(--nm-font-display);
  font-size:var(--nm-fs-md);
  /* No panel behind it, so the text carries its own legibility the way
     Krunker's own HUD labels do. */
  text-shadow:var(--nm-watermark-outline) -1px -1px 0,var(--nm-watermark-outline) 1px -1px 0,
    var(--nm-watermark-outline) -1px 1px 0,var(--nm-watermark-outline) 1px 1px 0}

/* In a match the pointer is locked, so the buttons are unreachable. */
#${UI_IDS.rankedPill}.bare button{display:none}
#${UI_IDS.rankedPill} .txt{font-variant-numeric:tabular-nums}
#${UI_IDS.rankedPill} button{font-family:inherit;cursor:pointer;padding:4px 10px;
  font-size:var(--nm-fs-xs);letter-spacing:var(--nm-track-md);text-transform:uppercase;
  border:var(--nm-bw) solid var(--nm-game-btn-border);
  background:var(--nm-game-btn-bg);color:var(--nm-game-btn-text)}
#${UI_IDS.rankedPill} button:hover{background:var(--nm-game-btn-bg-hover);
  color:var(--nm-game-text)}
#${UI_IDS.rankedPill} .stop{border-color:var(--nm-bad-border);color:var(--nm-bad-text)}
`;

/**
 * Badges in front of a name, on the two scoreboards.
 *
 * Sat on the baseline, which is where Krunker's own mark sits.
 *
 * This started as a copy of their declarations, which say
 * `vertical-align:middle`, and that was wrong: middle means the middle of the
 * parent's x-height, and the x-height GameFont reports puts an image about
 * seven pixels lower than the same declaration puts one of their glyphs. A
 * glyph is positioned by the font's own baseline metrics and an image is not,
 * so the two do not land in the same place from the same rule. Measured in a
 * real board: theirs 20px tall at 1.0px below the middle of the text, ours at
 * 8.0px below before this and 1.5px below after it.
 *
 * So the alignment is stated rather than inherited. `--nm-badge-drop` is a
 * length, meaning an offset from the baseline: 0 sits the badge's bottom
 * exactly on it, and a negative value pushes it below.
 *
 * The height is in em, so one rule covers a board at 18px and the end-of-match
 * one at 15px. `--nm-badge-size` is where to change it.
 *
 * Two defences against the markup underneath. The name element is
 * `overflow:hidden; white-space:nowrap` in their stylesheet, so a badge that
 * refused to shrink would push the name out of its own box: hence the max
 * width. And the boards are flex containers, so a badge that inherited
 * `flex-shrink` would be squashed by a long name instead of the name being
 * clipped, which is why it is pinned.
 *
 * The last badge gets the wider gap, the one before the name. Last of type
 * is safe here: ours are the only images inside a name element, since the
 * rank icon goes in front of the element rather than into it.
 *
 * The Tab scoreboard takes its size in pixels instead, to match the
 * fixed-size rank icon Krunker draws beside it; see the tokens.
 */
const badges = `
.${UI_CLASSES.badge}{
  height:var(--nm-badge-size);width:auto;max-width:var(--nm-badge-max);
  vertical-align:var(--nm-badge-drop);margin-right:var(--nm-badge-gap);
  flex-shrink:0;object-fit:contain;image-rendering:auto;
  /* Nothing here is clickable, and the boards are drawn over the game. */
  pointer-events:none}
.${UI_CLASSES.badge}:last-of-type{margin-right:var(--nm-badge-name-gap)}
#${KRUNKER_BOARD_RANKS.centreId} .${UI_CLASSES.badge}{height:var(--nm-badge-size-centre)}
`;

/**
 * The Keep switches under the text box in Krunker's Import popup. See
 * preload/settings/import-keep.ts.
 *
 * Only the row is drawn here. The switches are the settings sheet's
 * `.kc-chip`, which is in the page from load, so they read the same here as
 * in the Presets tab.
 */
const importKeep = `
.kc-import-keep{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;
  gap:var(--nm-gap-sm);margin-top:10px}
.kc-import-keep-label{color:var(--nm-text-dim);font-size:var(--nm-fs-lg)}
`;

/**
 * A rank icon on the corner board, between the position and the name.
 *
 * A flex item of its own in the row rather than something inside the name,
 * so it never competes with the badges for first place in there and is never
 * clipped by the name's `overflow:hidden`. No horizontal margin: the counter
 * already ends in 8px and the name opens with 5px of padding, both theirs,
 * and those are the gaps either side of it.
 *
 * The vertical margins are negative by exactly as much as the icon is taller
 * than the text, so its margin box is 1em and no row gets taller than its
 * name makes it. The board lists every player, and a few pixels on each row
 * would push the bottom of the board a whole row further down the screen.
 * `align-self:center` then centres it on the row. `vertical-align` is only
 * there for the day the name stops being a direct child of a flex row, when
 * the icon would fall back to sitting inline.
 *
 * `flex-shrink:0` for the same reason as the badges: a long name gets clipped,
 * and the icon does not get squashed to make room for it.
 */
const boardRanks = `
.${UI_CLASSES.rankIcon}{
  width:var(--nm-rank-icon-size);height:var(--nm-rank-icon-size);
  margin:calc((1em - var(--nm-rank-icon-size)) / 2) 0;
  align-self:center;vertical-align:middle;flex-shrink:0;object-fit:contain;
  pointer-events:none}
`;

/**
 * How far the next rank is, on Krunker's own rank card.
 *
 * A line and a bar, and no box around them. The card already has its own
 * frame and its own padding, and a second panel inside it would read as
 * something bolted on rather than as one more thing the card tells you.
 *
 * Every rule is scoped to our id. The card's classes are Svelte's and carry a
 * build hash, so nothing here reaches for one: this has to be able to sit in
 * markup none of us can see, and the safe way to do that is to style only
 * what we made.
 */
const rankProgress = `
#${UI_IDS.rankProgress}{display:flex;flex-direction:column;gap:6px;
  width:100%;box-sizing:border-box;margin:var(--nm-gap-sm) 0;
  font-family:var(--nm-font-display)}

/* The rank you are in on the left, what it costs to leave it on the right. */
#${UI_IDS.rankProgress} .ends{display:flex;justify-content:space-between;
  align-items:baseline;gap:var(--nm-gap);
  font-size:var(--nm-fs-2xs);letter-spacing:var(--nm-track-md);
  line-height:var(--nm-lh-tight);text-transform:uppercase}
#${UI_IDS.rankProgress} .now{color:var(--nm-rank-text-dim)}
#${UI_IDS.rankProgress} .to{color:var(--nm-rank-text)}

#${UI_IDS.rankProgress} .track{position:relative;height:8px;overflow:hidden;
  border-radius:var(--nm-radius-2xs);background:var(--nm-rank-track)}
/*
 * Width, set inline by rank-progress.ts. The transition is here rather than
 * there so the bar eases into place when the card re-renders mid-queue
 * instead of jumping, which is the same treatment the match search bar gets.
 */
#${UI_IDS.rankProgress} .fill{display:block;height:100%;width:0;
  background:var(--nm-rank-fill);transition:width var(--nm-fast) linear}
`;

const altModal = `
#${UI_IDS.altModal}-backdrop{position:fixed;inset:0;z-index:var(--nm-z-modal);
  background:var(--nm-game-scrim);
  display:flex;align-items:center;justify-content:center}
#${UI_IDS.altModal}{width:min(560px,92vw);max-height:82vh;display:flex;flex-direction:column;
  background:var(--nm-game-bg);border:var(--nm-bw-thick) solid var(--nm-game-border);
  color:var(--nm-game-text);font-family:var(--nm-font-display)}
#${UI_IDS.altModal} .hd{display:flex;align-items:center;justify-content:space-between;
  padding:14px 18px;border-bottom:var(--nm-bw-thick) solid var(--nm-game-border);
  background:var(--nm-game-bg-head)}
#${UI_IDS.altModal} .hd h2{margin:0;font-size:var(--nm-fs-4xl);letter-spacing:var(--nm-track-xl);
  font-weight:normal}
#${UI_IDS.altModal} .bd{overflow-y:auto;padding:14px 18px 18px}
/* Column so the button sits on its own line: inline after wrapped text, it
   never lines up with anything. */
#${UI_IDS.altModal} .warn{display:flex;flex-direction:column;align-items:flex-start;
  gap:var(--nm-gap);
  font-size:var(--nm-fs-md);line-height:var(--nm-lh);margin-bottom:14px;padding:10px 12px;
  background:var(--nm-caution-bg);border:var(--nm-bw-thick) solid var(--nm-bad-border);
  color:var(--nm-caution-text)}
#${UI_IDS.altModal} .row{display:flex;align-items:center;gap:12px;padding:11px 12px;
  margin-bottom:8px;
  background:var(--nm-game-row-bg);border:var(--nm-bw-thick) solid var(--nm-game-border)}
#${UI_IDS.altModal} .row.on{border-color:var(--nm-ok-border);background:var(--nm-ok-bg)}
#${UI_IDS.altModal} .who{flex:1;min-width:0}
#${UI_IDS.altModal} .nm{font-size:var(--nm-fs-2xl);overflow:hidden;text-overflow:ellipsis;
  white-space:nowrap}
#${UI_IDS.altModal} .sub{font-size:var(--nm-fs-xs);color:var(--nm-game-text-dim);margin-top:2px;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#${UI_IDS.altModal} button{font-family:inherit;cursor:pointer;
  border:var(--nm-bw-thick) solid var(--nm-game-btn-border);
  background:var(--nm-game-btn-bg);color:var(--nm-game-btn-text);padding:7px 14px;
  font-size:var(--nm-fs-md);letter-spacing:var(--nm-track-md)}
#${UI_IDS.altModal} button:hover{background:var(--nm-game-btn-bg-hover);
  color:var(--nm-game-text)}
#${UI_IDS.altModal} button.go{border-color:var(--nm-ok-border);color:var(--nm-ok)}
#${UI_IDS.altModal} button.go:hover{background:var(--nm-ok-bg-hover);color:var(--nm-ok-text-hi)}
#${UI_IDS.altModal} button.del{border-color:var(--nm-bad-border);color:var(--nm-bad-text);
  padding:7px 11px}
#${UI_IDS.altModal} button.del:hover{background:var(--nm-bad-bg);color:var(--nm-bad-text-hi)}
#${UI_IDS.altModal} button:disabled{opacity:.4;cursor:default}
/* Square, and centred on the title's optical middle rather than its box. The
   plus is drawn rather than typed: GameFont's own "+" is a heavy pixel glyph
   that reads as some other icon at this size. */
#${UI_IDS.altModal} button.add{display:flex;align-items:center;justify-content:center;
  width:30px;height:30px;padding:0;border-color:var(--nm-ok-border);color:var(--nm-ok)}
#${UI_IDS.altModal} button.add svg{width:14px;height:14px;fill:none;stroke:currentColor;
  stroke-width:2.4;stroke-linecap:round}
#${UI_IDS.altModal} .form{display:flex;flex-direction:column;gap:var(--nm-gap-sm);
  margin-top:14px;
  padding-top:14px;border-top:var(--nm-bw-thick) solid var(--nm-game-border)}
#${UI_IDS.altModal} .form input{font-family:inherit;font-size:var(--nm-fs-lg);padding:8px 10px;
  background:var(--nm-game-input-bg);border:var(--nm-bw-thick) solid var(--nm-game-border);
  color:var(--nm-game-text)}
#${UI_IDS.altModal} .form input:focus{outline:none;border-color:var(--nm-game-input-focus)}
#${UI_IDS.altModal} .form .actions{display:flex;gap:var(--nm-gap-sm);justify-content:flex-end}
#${UI_IDS.altModal} .empty{padding:22px 0;text-align:center;color:var(--nm-game-text-dim);
  font-size:var(--nm-fs-lg)}
#${UI_IDS.altModal} .note{font-size:var(--nm-fs-xs);color:var(--nm-game-text-faint);
  line-height:var(--nm-lh);margin-top:12px}
`;

/** The changelog panel, opened from a row in Krunker's own left menu. */
const changelog = `
#${UI_IDS.changelogModal}-backdrop{position:fixed;inset:0;z-index:var(--nm-z-modal);
  background:var(--nm-game-scrim);
  display:flex;align-items:center;justify-content:center}
#${UI_IDS.changelogModal}{width:min(620px,92vw);max-height:80vh;display:flex;
  flex-direction:column;
  background:var(--nm-game-bg);border:var(--nm-bw-thick) solid var(--nm-game-border);
  color:var(--nm-game-text);font-family:var(--nm-font-display)}
#${UI_IDS.changelogModal} .hd{padding:14px 18px;
  border-bottom:var(--nm-bw-thick) solid var(--nm-game-border);
  background:var(--nm-game-bg-head)}
#${UI_IDS.changelogModal} .hd h2{margin:0;font-size:var(--nm-fs-4xl);
  letter-spacing:var(--nm-track-xl);font-weight:normal}
#${UI_IDS.changelogModal} .bd{overflow-y:auto;padding:6px 18px 18px}
/* One clickable row per version; the changes hang below it. */
#${UI_IDS.changelogModal} .ver{display:flex;align-items:baseline;gap:var(--nm-gap);
  cursor:pointer;
  margin-top:8px;padding:10px 2px;border-bottom:var(--nm-bw-thick) solid var(--nm-game-rule);
  transition:color var(--nm-fast)}
#${UI_IDS.changelogModal} .ver:hover{background:var(--nm-game-row-hover)}
#${UI_IDS.changelogModal} .ver .caret{flex:0 0 14px;font-size:var(--nm-fs-2xs);
  color:var(--nm-game-text-faint);transition:transform var(--nm-fast)}
#${UI_IDS.changelogModal} .ver.open .caret{transform:rotate(90deg)}
#${UI_IDS.changelogModal} .ver .v{font-size:var(--nm-fs-3xl);letter-spacing:var(--nm-track-lg)}
#${UI_IDS.changelogModal} .ver .d{font-size:var(--nm-fs-xs);color:var(--nm-game-text-faint)}
#${UI_IDS.changelogModal} .ver .n{margin-left:auto;font-size:var(--nm-fs-2xs);
  color:var(--nm-game-text-fainter)}
#${UI_IDS.changelogModal} ul{list-style:none;margin:0;padding:4px 0 10px}
#${UI_IDS.changelogModal} ul[hidden]{display:none}
#${UI_IDS.changelogModal} li{display:flex;gap:var(--nm-gap);padding:5px 0;
  font-size:var(--nm-fs-md);line-height:var(--nm-lh);color:var(--nm-game-text-body)}
/*
 * Uniform tag column. min-width:0 is the load-bearing part: a flex item
 * defaults to min-width:auto, so "CHANGED" refused to shrink into the basis
 * and shoved its own line's text further right than the shorter tags.
 * Centring makes the narrower words sit evenly in the same box.
 */
#${UI_IDS.changelogModal} .tag{flex:0 0 74px;min-width:0;text-align:center;
  font-size:var(--nm-fs-2xs);letter-spacing:var(--nm-track-md);padding-top:2px}
#${UI_IDS.changelogModal} .tag.added{color:var(--nm-ok)}
#${UI_IDS.changelogModal} .tag.fixed{color:var(--nm-tag-fixed)}
#${UI_IDS.changelogModal} .tag.changed{color:var(--nm-tag-changed)}
`;

/** Loadout and Customize side by side, with Alt Manager on the row below. */
const menuButtons = `
/* Block with an explicit width and auto left margin, reproducing the right
   alignment the game's text-align:right wrapper gave the stacked buttons. */
#${UI_IDS.classButtonRow}{display:flex;gap:var(--nm-gap-sm);margin:8px 0 0 auto}
#${UI_IDS.classButtonRow} > *{flex:1 1 0;width:auto !important;min-width:0;margin:0}
/*
 * Only the icon comes down, and only the icon can.
 *
 * Krunker sizes this pair for one full-width button and pins the label with
 * #customizeButton{font-size:27px !important} - which both of them carry,
 * the game reuses that id twice - so a plain rule here cannot move it. This
 * did carry font-size:var(--nm-fs-6xl) for a while and it never applied.
 *
 * It does not need to. At half width the label overflowed while the skin was
 * setting it in tracked-out caps; in the game own mixed case it fits with
 * room to spare - measured at 235px of text in a 235px box, no clipping. The
 * icon still comes down, because 27px of label beside 27px of glyph is what
 * pushed it over in the first place.
 */
#${UI_IDS.classButtonRow} .button{padding-left:8px;padding-right:8px;
  justify-content:center;white-space:nowrap}
#${UI_IDS.classButtonRow} .material-icons{font-size:var(--nm-fs-7xl) !important;
  margin-left:4px !important}
/* No height here: the shared .button class already supplies the padding and
   line box that make the other two 44px tall, and an explicit height fights
   it. */
#${UI_IDS.altManagerButton}{margin:8px 0 0 auto;cursor:pointer;white-space:nowrap;
  justify-content:center}
`;

/**
 * The `[T]`/`[M]` prefixes on merged chat. A stylesheet rather than the inline
 * `cssText` this used to set per message, so the colours live with every other
 * colour and a theme can reach them.
 */
const chatTags = `
.kc-chat-tag{float:left;margin-right:4px;font-weight:bold}
.kc-chat-tag.kc-chat-team{color:var(--nm-chat-team)}
.kc-chat-tag.kc-chat-all{color:var(--nm-chat-all)}
`;

/** Krunker hides the inactive channel. Overriding display shows both. */
const chatMerge = `#${KRUNKER_DOM_IDS.chatList} > * { display: block !important; }`;

/**
 * Chat, lifted clear of the menu's own bottom row.
 *
 * Krunker pins chat to `bottom:20px` and then draws the map name, Invite,
 * Join and the five big buttons over the bottom 180px of the same screen, so
 * on the menu the last few messages are behind Quick Match. In a match that
 * corner is empty and the game's own position is right, which is why this is
 * scoped rather than global.
 *
 * `#uiBase.onMenu` is Krunker's own flag for which of the two it is. It is a
 * class on a static element, so it survives the menu rebuilding itself.
 *
 * The lift is a variable because the button block scales with the UI; see
 * `preload/chat-place.ts` for where the number comes from.
 */
const chatPlace = `
#${KRUNKER_DOM_IDS.uiBase}.${KRUNKER_MENU_CLASS} #${KRUNKER_DOM_IDS.chatHolder}{
  bottom:var(--nm-chat-lift) !important}
#${KRUNKER_DOM_IDS.uiBase}.${KRUNKER_MENU_CLASS} #${KRUNKER_DOM_IDS.chatList}{
  max-height:var(--nm-chat-menu-height) !important}
`;

/**
 * Client settings, rendered inside Krunker's own settings window.
 *
 * Only what Krunker has no class for. Everything structural is the game's own
 * CSS, and keeping this small matters: the more we restyle, the further out of
 * step we drift when they change their theme.
 */
const settings = `
/* Matches Krunker's own convention of flagging a setting with a red asterisk
   (Antialiasing, No Textures, Map Details). Red = needs a client restart,
   blue = needs a page reload; the tooltip on the row spells out which. */
.kc-tagline{display:inline-block;margin-left:6px;font-size:var(--nm-fs-2xl);line-height:0;
  vertical-align:-1px;font-weight:700}
.kc-tag-restart{color:var(--nm-restart)}
.kc-tag-reload{color:var(--nm-reload)}
/* Spelled out rather than a third asterisk. The asterisks are about waiting:
   a restart, a reload. This is about the switch possibly leaving the game
   rendering wrong, and nobody should have to learn a symbol to be told that.
   Outlined rather than filled so it reads as a label on the row instead of a
   button someone could press. */
.kc-tag-exp{display:inline-block;margin-left:8px;padding:0 5px;
  font-size:var(--nm-fs-2xs);letter-spacing:var(--nm-track-md);
  color:var(--nm-restart);border:var(--nm-bw) solid var(--nm-restart);
  vertical-align:1px}
/* Krunker's rows rely on their .setBodH parent for the card background, and
   its control is floated rather than laid out, so force label-left /
   buttons-right onto one line instead of letting them stack. */
/* Sits where a button would, when there is nothing to press. */
.kc-note{font-size:var(--nm-fs-xs);color:var(--nm-game-text-dim);padding-right:2px}
.kc-actionrow{display:flex;align-items:center;justify-content:space-between;
  gap:var(--nm-gap-lg);flex-wrap:wrap}
.kc-actionbtns{display:flex;flex-wrap:wrap;gap:var(--nm-gap-sm);align-items:center}
/* Krunker's own .setting-input-wrapper carries float rules that reorder its
   children and interact badly with anything we add, so the numeric row does
   not use it. The row lays itself out, the same way .kc-actionrow does,
   rather than leaning on the game's float behaviour. */
.kc-numrow{display:flex;align-items:center;justify-content:space-between;gap:var(--nm-gap-lg)}
.kc-chiprow{display:block}
.kc-chips{display:flex;flex-wrap:wrap;gap:var(--nm-gap-sm);margin-top:10px}
.kc-chip{padding:7px 14px;border-radius:var(--nm-radius-sm);
  border:var(--nm-bw) solid var(--nm-border);background:var(--nm-surface);
  color:var(--nm-text-dim);font-size:var(--nm-fs-lg);cursor:pointer;font-family:inherit;
  line-height:var(--nm-lh)}
.kc-chip:hover{border-color:var(--nm-border-hover);color:var(--nm-text-mid)}
.kc-chip.on{background:var(--nm-accent-bg);border-color:var(--nm-accent-border);
  color:var(--nm-text-hi)}

/* Map picker: a tile grid with Krunker's own hosted previews. */
.kc-maprow{display:block}
.kc-maphead{display:flex;align-items:center;justify-content:space-between;gap:var(--nm-gap)}
.kc-mapgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));
  gap:var(--nm-gap-sm);margin-top:10px}
.kc-maptile{display:flex;align-items:center;gap:9px;padding:7px 10px;
  border-radius:var(--nm-radius);
  border:var(--nm-bw) solid var(--nm-border);background:var(--nm-surface);cursor:pointer;
  font-size:var(--nm-fs-lg);color:var(--nm-text-body)}
.kc-maptile:hover{border-color:var(--nm-border-hover);color:var(--nm-text-hi)}
.kc-maptile.on{background:var(--nm-accent-bg-soft);border-color:var(--nm-accent-border);
  color:var(--nm-text-hi)}
.kc-maptile img{width:38px;height:26px;object-fit:cover;border-radius:var(--nm-radius-2xs);
  flex:none;background:var(--nm-surface-sunken);image-rendering:auto}
.kc-maptile .kc-mapname{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kc-maptile input[type=checkbox]{accent-color:var(--nm-accent);width:15px;height:15px;flex:none;
  pointer-events:none}
.kc-numrow .kc-numctl{display:flex;align-items:center;gap:var(--nm-gap);flex:none}
.kc-numrow .kc-numctl .sliderM{width:230px;margin:0;display:block}
.kc-numrow .kc-numctl .sliderVal{width:66px;text-align:center;margin:0}
/* Krunker sizes .settingsBtn for short labels like "Reset" and clips anything
   longer to an ellipsis. Let ours size to their text instead. */
.kc-actionbtns .settingsBtn{width:auto;min-width:0;max-width:none;padding:0 14px;
  overflow:visible;text-overflow:clip;white-space:nowrap;
  display:inline-flex;align-items:center;justify-content:center}
/* A select that is shown but not usable. Greyed and unclickable, with
   the reason in its hint - see buildThemeRows in krunker-tab.ts. */
.kc-select-off{opacity:.5;cursor:not-allowed}
/* Presets tab. The name box is Krunker's .inputGrey2, which floats right with
   a margin to suit its own rows; in a flex row the float does nothing and the
   margin only pushes it away from its Save button. */
.kc-actionbtns .kc-preset-name{margin:0;width:170px}
/* Where Apply would be, on the preset the game is using right now. */
.kc-note.kc-preset-inuse{color:var(--nm-accent)}
/* Update and Delete, waiting for their second click. Important, and a class
   more specific, because the NM/NZ menu style sets every .settingsBtn's
   colours with !important and this has to read as a warning under both. */
.kc-actionbtns .settingsBtn.kc-armed{background:var(--nm-danger) !important;
  border-color:var(--nm-danger-border) !important;color:var(--nm-text-hi) !important}
.kc-keywrap{display:flex;align-items:center;gap:var(--nm-gap-sm)}
.kc-keyicon{min-width:104px;text-align:center;cursor:pointer;user-select:none}
.kc-keyicon.kc-capturing{background:var(--nm-accent-bg);color:var(--nm-text-hi);
  border-color:var(--nm-accent)}
.kc-keyicon.kc-clash{border-color:var(--nm-danger-border);color:var(--nm-danger-soft)}
.kc-unbind{color:var(--nm-danger);cursor:pointer;font-size:var(--nm-fs-5xl)}
.kc-unbind:hover{color:var(--nm-danger-hover)}
.kc-reset{color:var(--nm-warn);cursor:pointer;font-size:var(--nm-fs-5xl)}
.kc-reset:hover{color:var(--nm-warn-hover)}
.kc-setbod-collapsed{display:none !important}
.kc-hidden{display:none !important}
`;

/**
 * The section index down the left of the settings window.
 *
 * Positioned rather than laid out: it is an absolute box against the scroll
 * container's parent, so it stays put while the content scrolls without a
 * single line of scroll-handling. The container gets padding on the left to
 * make room, which is the only thing this does to Krunker's own layout.
 *
 * Width is fixed rather than fit-to-content. Section names differ per tab, and
 * a nav that changes width as you move between them makes the whole panel
 * appear to shift.
 */
const sectionNav = `
/* The holder reserves a left column and the index is positioned into it.
   Padding rather than a flex or grid rewrite, because the rows inside are
   Krunker's and rearranging their container is how this breaks on their next
   update. */
/* The holder is the index's containing block. Said with an ID because
   Krunker's own #settHolder rule outranks a bare class, which is what beat an
   earlier attempt at exactly this. */
#settHolder.kc-has-sectnav{position:relative !important;padding-left:190px !important}
/*
 * Hold the panel back until it has its index.
 *
 * Krunker's changeTab does not finish filling #settHolder before it
 * returns, so the microtask that reindexes runs against a panel that is
 * not there yet, gives up, and waits. What paints in the meantime is the
 * real content with no index and no left column - a different layout,
 * for a frame or several, on every tab change.
 *
 * visibility, not display: the box keeps its geometry, so the measuring
 * build() does while this is up still reads true numbers. section-nav.ts
 * takes the class off the moment it has indexed, and a watchdog takes it
 * off regardless, so a panel this cannot index is shown plain rather
 * than hidden forever.
 */
#settHolder.kc-sectnav-wait{visibility:hidden !important}
/*
 * The window stays centred, and stays as tall as whatever section is on it.
 *
 * Two earlier attempts at the same problem, both worse: a floor under the
 * height stopped it moving by leaving a screenful of dead space under a short
 * section, and anchoring the top stopped that but left the window sitting
 * high on the screen. Centred and content-sized is what was wanted; the index
 * is placed against the window and re-placed whenever it resizes, so it
 * follows rather than drifting.
 */
#menuWindow:has(#settHolder.kc-has-sectnav){max-height:86vh !important}
/*
 * Held in place by a transform, set from script each frame.
 *
 * Two earlier attempts both failed on something an ancestor did:
 *
 *  - position:sticky stops working the moment anything between the element
 *    and the scrolling box has overflow:hidden, because that ancestor becomes
 *    the sticky context. The settings window has one.
 *  - position:absolute needs the holder to be the containing block, and the
 *    rule saying so lost to Krunker's own #settHolder rule on specificity, so
 *    the index positioned against the window instead and setting top from the
 *    scroll offset pushed it DOWN as you scrolled.
 *
 * A transform is measured from the element's own layout position. There is no
 * containing block to lose and no ancestor property that can switch it off.
 * The float keeps it out of the rows' flow; the holder's padding reserves the
 * column it sits in.
 *
 * The transform value itself is not computed from scroll offsets either: a
 * third attempt did that and drifted, because scroll events arrive less often
 * than frames during an animated jump. pin() reads where the index actually is
 * and corrects it, every frame, for as long as a scroll is playing.
 */
/* Fixed, and neither floated nor absolute. Two separate reasons:
   As a float it stayed in flow, and Krunker gives every settings row
   clear:both for its float-right switches, so the first row of the first
   section cleared the whole index and left a gap exactly as tall as it.
   Absolute fixed that, but an absolutely positioned child of a scroller still
   scrolls with it, so holding it still meant correcting it every frame, which
   is a frame behind by construction. Fixed does not move at all. Its top and
   left are written from script, because a transformed ancestor becomes the
   containing block and Krunker has one. */
#${UI_IDS.sectionNav}{position:absolute;top:0;left:0;width:172px;
  /* Everything above this is pointer-events:none, #uiBase sets it and each
     window holder keeps it, with Krunker re-enabling it only inside its own
     panels. The index sits outside those now, so it has to say so itself or
     the clicks fall straight through to the settings behind it. */
  pointer-events:auto;
  overflow-y:auto;overscroll-behavior:contain;
  padding:2px 12px 2px 0;box-sizing:border-box;
  border-right:var(--nm-bw) solid var(--nm-kr-rule);
  font-family:var(--nm-font);font-size:var(--nm-fs-md);
  /* Above the rows, so a wide row can't paint over the index. */
  z-index:var(--nm-z-raise)}
/* No scrollbar of its own: one panel should not show two. */
#${UI_IDS.sectionNav}::-webkit-scrollbar{width:0}
/*
 * Krunker's greys, not ours. This sits ON the game's settings panel, which is
 * a mid grey: reaching for --nm-surface here paints a near-black block on it.
 */
/* Wraps rather than clipping. "Crosshair (Third Person)" truncated to
   "Crosshair (Th..." beside a "Crosshair" above it is worse than useless: 
   the two entries read as the same section. */
/* --nm-lh, not --nm-lh-tight: these labels wrap to two and three lines, and
   at 1.2 the wrapped lines of a tall face collide with each other. */
.kc-sectnav-item{padding:8px 12px;margin:0 0 1px;
  color:var(--nm-kr-text-dim);cursor:pointer;
  line-height:var(--nm-lh);overflow-wrap:anywhere;
  border-left:var(--nm-bw-thick) solid transparent;
  transition:color var(--nm-fast),background var(--nm-fast)}
.kc-sectnav-item:hover{color:var(--nm-kr-text);background:var(--nm-kr-fill)}
/* The marker is a left rule rather than a filled pill: the rows to the right
   are already busy, and a solid block here would compete with them. */
.kc-sectnav-item.kc-sectnav-on{color:var(--nm-kr-text);background:var(--nm-kr-fill);
  border-left-color:var(--nm-kr-accent)}

/*
 * Quieter settings rows.
 *
 * Krunker draws every category as a raised card with a heavy header bar and
 * boxes every control, which at this density reads as noise: the screenshot
 * that prompted this had eleven outlined boxes stacked down one column. Cards
 * flatten to a heading and a rule, and rows are separated by a hairline
 * instead of by an outline each.
 *
 * Structure is untouched: same elements, same class names, same behaviour, so
 * the game's own controls keep working.
 */
.kc-has-sectnav .setHed{background:none !important;border:0 !important;
  box-shadow:none !important;
  padding:22px 2px 9px !important;margin:0 !important;
  color:var(--nm-kr-text-faint) !important;
  border-bottom:var(--nm-bw-thick) solid var(--nm-kr-rule) !important}
/*
 * The collapse chevron is a material-icons ligature, and its text content is
 * the ligature NAME. Uppercasing it stops the ligature resolving and the row
 * renders the words "keyboard_arrow_down" instead of an arrow, so the
 * transform has to be taken back off the icon.
 */
.kc-has-sectnav .setHed .material-icons{text-transform:none !important;
  letter-spacing:normal !important}
.kc-has-sectnav .setBodH{background:none !important;border:0 !important;
  box-shadow:none !important;padding:0 !important;margin:0 !important}
/* A hairline per row. Stripes were the first attempt and they were wrong
   twice over: a second pattern competing with the rules, in a tone taken from
   our own palette rather than the panel they were painted on. */
/*
 * Rows are .settName on Krunker's own tabs and "setting settName" on ours, so
 * both are named. Targeting only .setting, which is what this did, meant none
 * of the flattening applied to the game's own tabs at all, which is why they
 * still looked untouched.
 */
.kc-has-sectnav .setting,
.kc-has-sectnav .settName{border:0 !important;background:none !important;
  padding:11px 2px !important;
  border-bottom:var(--nm-bw) solid var(--nm-kr-rule-soft) !important}
.kc-has-sectnav .setBodH > .setting:last-child,
.kc-has-sectnav .setBodH > .settName:last-child{border-bottom:0 !important}
/*
 * A step down from Krunker's own row size.
 *
 * Theirs is set for a panel where every row is boxed and the type has to carry
 * across the gap between boxes. With the boxes gone the rules do that work, and
 * the labels can come down a notch and fit more on screen. !important because
 * Krunker sizes these by id, which outranks any class selector of ours.
 */
.kc-has-sectnav .setting,
.kc-has-sectnav .settName,
.kc-has-sectnav .setting .setting-title,
.kc-has-sectnav .settName .setting-title{font-size:var(--nm-fs-3xl) !important}

/*
 * Krunker's preset tiles: Default / Pro / Performance / Custom.
 *
 * They sit at the top of every tab and overwrite every setting in one click,
 * directly above the thing you opened the window for. The same four names are
 * still in the #settingsPreset dropdown in the header, so nothing is lost: 
 * only the four large boxes in the way of the settings.
 *
 * A class, in the end. An earlier attempt went looking for them by their
 * labels and found the dropdown's option elements instead, because a tile's
 * text is its name AND its description ("DefaultKrunkers default Settings")
 * and so never matches a bare preset name.
 */
.setSugBox2{display:none !important}
`;

/**
 * The match-scan overlay.
 *
 * GameFont is a pixel face, so everything here gets positioned on whole pixels
 * from JS rather than with percentages or translateX(-50%). Centring by
 * transform lands the text on a fractional offset (590.27px, when I measured
 * it), and a pixel font antialiased across two columns looks doubled and
 * smeared.
 */
const scan = `
#${UI_IDS.scan}{position:fixed;inset:0;z-index:var(--nm-z-scan);display:none;
  pointer-events:none;font-family:var(--nm-font-display);
  align-items:center;justify-content:center}
#${UI_IDS.scan}.on{display:flex}

#${UI_IDS.scan} .sc-box{display:flex;flex-direction:column;align-items:center;
  gap:var(--nm-gap-lg);width:min(460px,72vw)}

#${UI_IDS.scan} .sc-title{font-size:var(--nm-fs-8xl);
  letter-spacing:var(--nm-track-xl);text-transform:uppercase;
  color:var(--nm-scan-text);
  text-shadow:0 3px 10px var(--nm-shadow),0 0 2px var(--nm-shadow-strong)}

/*
 * The bar. Square, flat, and the full width of the block.
 *
 * Width rather than a transform, which is the opposite of the usual advice
 * and right here: this animates twice in a run, over hundreds of
 * milliseconds, on an element with nothing beside it to reflow. A scaled
 * child would need its own wrapper to clip against and would stretch the
 * glow with it.
 *
 * The duration below is a placeholder. scan.ts sets transitionDuration
 * inline for each leg, because the two legs are different lengths and the
 * second one only starts when the lobby list lands.
 */
#${UI_IDS.scan} .sc-track{width:100%;height:6px;overflow:hidden;
  background:var(--nm-scan-track)}
#${UI_IDS.scan} .sc-fill{width:0;height:100%;
  background:var(--nm-scan-fill);
  box-shadow:0 0 12px var(--nm-scan-glow);
  transition:width var(--nm-fast) linear}
#${UI_IDS.scan} .sc-fill.bad{background:var(--nm-danger);box-shadow:none}

#${UI_IDS.scan} .sc-note{font-size:var(--nm-fs-xl);
  color:var(--nm-scan-note);letter-spacing:var(--nm-track-sm);
  text-align:center;line-height:var(--nm-lh);
  text-shadow:0 2px 8px var(--nm-shadow)}
#${UI_IDS.scan} .sc-note.bad{color:var(--nm-danger-soft)}

/*
 * Krunker puts its own prompts exactly where the scan text goes. At 1920x1009,
 * #spectButton sits at 428-453 and the note at 435-455. They get hidden for
 * the length of the scan rather than moving our text, since their position
 * moves with the viewport and we'd just collide somewhere else instead.
 *
 * Opacity, not only visibility. The spectate toggle's knob is
 * .sliderSml::before and it still measured as visible with its own element
 * hidden; a universal selector matches elements and never pseudo-elements, so
 * "#spectButton *" can't reach it. Opacity covers the whole subtree,
 * pseudo-elements included, and a descendant can't override an ancestor's
 * opacity the way it can override visibility.
 *
 * transition:none matters as well. visibility is transitionable and the toggle
 * carries a 0.4s transition that would otherwise hold up the hide.
 */
html.kc-scanning #spectButtonHolder,
html.kc-scanning #spectButtonHolder *,
html.kc-scanning #spectButton,
html.kc-scanning #spectButton *,
html.kc-scanning .sliderSml,
html.kc-scanning #instructionHider,
html.kc-scanning #instructionHider *,
html.kc-scanning #instructions{
  visibility:hidden !important;
  opacity:0 !important;
  transition:none !important;
  animation:none !important;
}
html.kc-scanning #spectButton::before,
html.kc-scanning #spectButton::after,
html.kc-scanning .switchsml::before,
html.kc-scanning .switchsml::after,
html.kc-scanning .sliderSml::before,
html.kc-scanning .sliderSml::after{
  visibility:hidden !important;
  opacity:0 !important;
  transition:none !important;
  animation:none !important;
}

/*
 * And one of ours, for the same reason. The ranked pill is placed under CLICK
 * TO PLAY on the menu, which is where the scan note goes, so queueing for
 * ranked and pressing the search key put two "Searching" lines on top of each
 * other.
 *
 * Hidden rather than moved. #instructions is hidden above by visibility, which
 * keeps its layout box, so the pill's anchor stays exactly where it was and
 * there is nowhere for it to be nudged to; and the pill only re-places itself
 * on its one second tick, so anything driven from JS would spend the first of
 * a roughly four second scan still overlapping. A class that is added and
 * removed with the overlay costs neither.
 *
 * Nothing is lost by it going: the queue lives in the main process and keeps
 * running, and the pill comes back with its clock still right the moment the
 * scan ends.
 */
html.kc-scanning #${UI_IDS.rankedPill}{display:none}
`;

/** Keyed by the surface that installs it. */

/**
 * The update prompt. Bottom-right corner rather than centre screen, because
 * an update is never urgent enough to interrupt a round.
 */
const update = `
/*
 * Backdrop as well as a scrim: the menu behind is busy and high-contrast, and
 * dimming alone still left the panel competing with it. The blur is what
 * actually pushes the page back. backdrop-filter is composited, so it costs
 * nothing while the panel is closed and it is only ever up for a few seconds.
 */
#${UI_IDS.updatePanel}-backdrop{position:fixed;inset:0;z-index:var(--nm-z-update);
  background:var(--nm-game-scrim);backdrop-filter:blur(3px);
  display:flex;align-items:center;justify-content:center;
  opacity:0;transition:opacity var(--nm-med)}
#${UI_IDS.updatePanel}-backdrop.kc-in{opacity:1}

#${UI_IDS.updatePanel}{width:min(460px,92vw);background:var(--nm-game-bg);
  border:var(--nm-bw-thick) solid var(--nm-game-border);
  font-family:var(--nm-font-display);color:var(--nm-game-text);
  box-shadow:0 10px 40px var(--nm-shadow-mid);
  transform:scale(.96);transition:transform var(--nm-med)}
#${UI_IDS.updatePanel}-backdrop.kc-in #${UI_IDS.updatePanel}{transform:scale(1)}

#${UI_IDS.updatePanel} .hd{padding:15px 20px;background:var(--nm-game-bg-head);
  border-bottom:var(--nm-bw-thick) solid var(--nm-game-border);
  font-size:var(--nm-fs-4xl);letter-spacing:var(--nm-track-xl)}
#${UI_IDS.updatePanel} .bd{padding:20px}
#${UI_IDS.updatePanel} .msg{font-size:var(--nm-fs-xl);line-height:var(--nm-lh-loose);
  color:var(--nm-game-text-body)}
#${UI_IDS.updatePanel} .ver{color:var(--nm-ok)}
#${UI_IDS.updatePanel} .row{display:flex;gap:11px;margin-top:20px}
#${UI_IDS.updatePanel} button{flex:1;padding:12px 14px;cursor:pointer;font:inherit;
  font-size:var(--nm-fs-lg);letter-spacing:var(--nm-track-md);

  color:var(--nm-game-text);background:var(--nm-upd-btn-bg);
  border:var(--nm-bw-thick) solid var(--nm-upd-btn-border);
  transition:background var(--nm-fast)}
#${UI_IDS.updatePanel} button:hover{background:var(--nm-upd-btn-bg-hover)}
#${UI_IDS.updatePanel} button.go{background:var(--nm-upd-go-bg);
  border-color:var(--nm-upd-go-border)}
#${UI_IDS.updatePanel} button.go:hover{background:var(--nm-upd-go-bg-hover)}
/* Track is always drawn so the panel doesn't resize when the bar appears. */
#${UI_IDS.updatePanel} .bar{height:8px;background:var(--nm-upd-btn-bg);
  border:var(--nm-bw) solid var(--nm-upd-btn-border);margin-top:16px}
#${UI_IDS.updatePanel} .bar i{display:block;height:100%;width:0;
  background:var(--nm-upd-go-border);transition:width var(--nm-slow)}
`;

/**
 * The main-menu skin.
 *
 * Mostly paint, and where it does move a box it says why.
 *
 * The one lesson worth carrying: an earlier cut set left/right on
 * `#subLogoButtons` to make the play row span the frame, and the row vanished.
 * Not because moving it is forbidden, because Krunker centres it with
 * `left:50%` AND `transform:translate(-50%,0)`, so a full-width element got
 * shifted half its new width off the side of the screen. The transform has to
 * be cleared in the same rule. Read what the game already sets before
 * overriding half of it.
 *
 * Hiding a leaf (the ping icon) is fine. Reversing the two lines inside the
 * class card is fine too: that element is already a flex column, so the order
 * flips without the box changing.
 *
 * Specificity: Krunker styles its menu by ID and marks the button colours
 * `!important`, so a bare class rule here silently never applies. Anything
 * that has to win says so, and leans on an ID selector to outrank the game's
 * own `!important` rather than hoping cascade order is enough.
 *
 * Selectors were read off the running client, not guessed. The menu's newer
 * parts are Svelte-compiled and their classes carry a per-build hash
 * (`menuItem svelte-fgmdj8`), so nothing here matches a hash: only ids and
 * the stable half of a class name.
 *
 * Before editing any of this, read "Restyling Krunker" at the bottom of
 * `krunker/constants.ts`. It is the list of things the game's CSS does to a
 * rule you write against it, and every entry on it is a bug that shipped.
 */
const menuSkin = `
/* ---- top bar ---- */
#signupRewardsButton{display:none !important}
#signedOutHeaderBar [class*="ph-icon"]{display:none !important}
/* Krunker's own sign-in button, squared off to match the rest of the bar.
   Our Scripts button used to share this rule; QoL Features replaced it. */
#signedOutHeaderBar [class*="ph-login-wrap"]{
  display:inline-flex !important;align-items:center !important;justify-content:center !important;
  box-sizing:border-box !important;height:34px !important;min-height:34px !important;
  max-height:34px !important;padding:0 16px !important;margin:0 !important;
  font-family:var(--nm-menu-font) !important;
  line-height:1 !important;white-space:nowrap !important;
  border:var(--nm-bw) solid var(--nm-menu-line-hi) !important;border-radius:0 !important;
  background:var(--nm-menu-fill) !important;
  transition:border-color var(--nm-fast),background var(--nm-fast)}
#signedOutHeaderBar [class*="ph-login-wrap"]:hover{border-color:var(--nm-menu-bone) !important;
  background:var(--nm-menu-wash) !important}
#playerHeaderEl .ph-label,#playerHeaderEl .nav-label{font-family:var(--nm-menu-font) !important;
  text-shadow:none !important;transition:color var(--nm-fast)}
/*
 * Colour for the nav on the right, and none for the stats on the left.
 *
 * Those stats are Krunker own colour coding - gold KR, a purple pickaxe, a
 * green trophy, a white pack - and the skin used to paint every one of them
 * the same grey. That is a loss rather than a tidy-up: the hue is how you
 * find the number you want without reading the other three. The typography
 * above still covers both halves of the bar; only the colour stops here.
 */
#playerHeaderEl .nav-label{color:var(--nm-menu-bone) !important}
#playerHeaderEl .nav-item:hover .nav-label{color:var(--nm-menu-bone-hi) !important}
/* Icon text is the ligature name, so uppercase must never reach it. */
#playerHeaderEl .ph-icon,#playerHeaderEl .nav-mat-icon{text-transform:none !important;
  text-shadow:none !important}
#playerHeaderEl .verticalSeparator{background:var(--nm-menu-line-hi) !important;opacity:1 !important}
/* Notifications, and the separators that only existed to fence it off. */
#playerHeaderEl .headerBarRight [class*="nav-notif-section"],
#playerHeaderEl .headerBarRight .verticalSeparator{display:none !important}
/* Settings and More Krunker are labels now, so their icons go with them. One
   rule rather than matching ligature text per item. */
#playerHeaderEl .headerBarRight [class*="nav-mat-icon"]{display:none !important}
/* Krunker draws a box behind a hovered nav item. The label is the affordance;
   the box makes these read as buttons next to the plain Changelog link. */
#playerHeaderEl .headerBarRight [class*="nav-item"]{background:none !important}
#playerHeaderEl .headerBarRight [class*="nav-item"]:hover{background:none !important;
  box-shadow:none !important;transform:none !important}
/* The gap either side of the divider has to be the divider's own, or the two
   buttons sit at different distances from it. */
#signedOutHeaderBar [class*="verticalSeparator"]{margin:0 14px !important}

/* ---- left rail ---- */
/* An inset shadow rather than a positioned pseudo-element: same 2px bar, but
   it needs no containing block, so nothing here has to touch position. */
/* Krunker nudges the row sideways on hover. Pinning both the transform and the
   left padding in BOTH states is what stops it; the row lights up instead. */
#menuItemContainer .menuItem{position:relative !important;transform:none !important;
  padding:9px 12px 9px 16px !important;margin:0 !important;
  transition:background var(--nm-fast)}
#menuItemContainer .menuItem:hover{transform:none !important;
  padding:9px 12px 9px 16px !important;background:var(--nm-menu-wash) !important}
/* The marker starts as a bare vertical stroke and turns into a chevron: same
   element throughout, so it reads as one mark moving rather than two states
   swapping. Borders rather than a filled box, because a chevron is two edges
   of a square rotated 45 degrees. */
#menuItemContainer .menuItem::before{content:'';position:absolute;left:3px;top:50%;
  box-sizing:border-box;width:0;height:14px;margin-top:-7px;opacity:0;
  border-right:var(--nm-bw-thick) solid var(--nm-menu-ember);
  border-top-width:0;border-top-style:solid;border-top-color:var(--nm-menu-ember);
  transform-origin:center}
#menuItemContainer .menuItem:hover::before{
  animation:kc-menu-arrow var(--nm-menu-arrow) ease forwards}
@keyframes kc-menu-arrow{
  0%{opacity:0;width:0;height:14px;margin-top:-7px;border-top-width:0;transform:rotate(0deg)}
  45%{opacity:1;width:0;height:14px;margin-top:-7px;border-top-width:0;transform:rotate(0deg)}
  100%{opacity:1;width:7px;height:7px;margin-top:-4px;
    border-top-width:var(--nm-bw-thick);transform:rotate(45deg)}}
/*
 * Bone at rest, not ash.
 *
 * The game rests these at full strength and the skin dimmed them, on the
 * theory that a quiet rail lets the play row carry the screen. Over a live
 * map it reads as a disabled list instead - the same mistake the match
 * actions below already had to be walked back from. The chevron and the row
 * wash are what mark the hovered row; its label only has to lift a shade.
 */
#menuItemContainer .menuItemTitle{font-family:var(--nm-menu-font) !important;
  color:var(--nm-menu-bone) !important;
  text-shadow:none !important;transition:color var(--nm-fast)}
#menuItemContainer .menuItem:hover .menuItemTitle{color:var(--nm-menu-bone-hi) !important}
#menuItemContainer .menuItemIcon{text-transform:none !important;
  color:var(--nm-menu-bone) !important;text-shadow:none !important}
/* Krunker groups the list with rules, which is what made the gaps uneven.
   Every row now sits on the same rhythm and the grouping goes. */
#menuItemContainer .sidebarDivider{display:none !important}
/* An empty promo row sat between two of the entries and read as a dead gap. */
#updateAd{display:none !important}
/* The "spin available" pill hanging off Store. Matched as "any element inside
   the label" and "anything in the row that is not the icon or the label", so
   it does not depend on the pill's own Svelte-hashed class. */
#menuBtnShop > *{display:none !important}
#menuItemShop > :not([class*="menuItemIcon"]):not([class*="menuItemTitle"]){display:none !important}

/* ---- client wordmark, above Krunker's menu list ---- */
#${UI_IDS.menuMark}{display:flex;align-items:baseline;gap:9px;
  padding:0 0 16px 14px;margin:0 20px 12px 0;
  border-bottom:var(--nm-bw) solid var(--nm-menu-line)}
#${UI_IDS.menuMark} b{font-family:var(--nm-font-display);font-size:var(--nm-fs-7xl);
  font-weight:400;letter-spacing:var(--nm-track-xs);color:var(--nm-menu-bone)}
#${UI_IDS.menuMark} b i{font-style:normal;color:var(--nm-menu-ember)}
#${UI_IDS.menuMark} span{margin-left:auto;font-family:var(--nm-menu-font);
  font-size:var(--nm-fs-2xs);letter-spacing:var(--nm-track-xl);
  color:var(--nm-menu-ash);font-variant-numeric:tabular-nums}
/* The wordmark folds the list away; everything under it hides while folded. */
/* #uiBase is pointer-events:none and Krunker turns clicks back on only for its
   own rows, so without this the wordmark inherits none and every click falls
   through to the game behind it: the fold never toggled. */
#${UI_IDS.menuMark}{cursor:pointer;user-select:none;pointer-events:auto !important}
#${UI_IDS.menuMark} *{pointer-events:none}
#${UI_IDS.menuMark} em{align-self:center;font-style:normal;font-size:var(--nm-fs-3xl);
  color:var(--nm-menu-ash);transition:transform var(--nm-fast),color var(--nm-fast)}
#${UI_IDS.menuMark}:hover em{color:var(--nm-menu-bone)}
.kc-nav-collapsed > #${UI_IDS.menuMark} em{transform:rotate(-90deg)}
.kc-nav-collapsed > #${UI_IDS.menuMark}{margin-bottom:0}
.kc-nav-collapsed > :not(#${UI_IDS.menuMark}){display:none !important}

/* ---- click to play ---- */
/*
 * Krunker own 44px, left alone.
 *
 * This was 15px tracked out to .42em, on the theory that wide small caps
 * ask for a click more quietly than a 44px scale() pulse. Put side by side
 * with the game it reads as a different and more modern piece of software,
 * and it is the clearest single case of the skin retyping a label that was
 * already right. Measured: 44px normal none against our 15px at 6.3px.
 *
 * The breathe stays. That part was about motion rather than type - it
 * drives opacity instead of size, so the biggest thing on the screen stops
 * jumping about without having to be shrunk to manage it.
 */
#instructions{font-family:var(--nm-menu-font) !important;
  color:var(--nm-menu-bone) !important;
  text-shadow:0 2px 18px var(--nm-menu-cta-shadow) !important;
  animation:kc-menu-breathe var(--nm-menu-breathe) ease-in-out infinite !important}
@keyframes kc-menu-breathe{0%,100%{opacity:.8}50%{opacity:1}}

/* ---- match info ---- */
/* "Now Playing:" is a bare text node with no element of its own, so zeroing
   the parent and restoring the child is the only way to drop just that half. */
#mapInfoHld{font-size:0 !important}
#mapInfoHld #mapInfo{font-family:var(--nm-font-display) !important;
  font-size:var(--nm-fs-5xl) !important;color:var(--nm-menu-bone) !important;
  text-shadow:none !important}
/* The map name and the two actions beside it, on one baseline. */
.kc-menu-matchline{display:flex !important;align-items:baseline !important;
  gap:20px !important}
.kc-menu-matchline [class*="match-info-actions"]{margin:0 !important;
  display:flex !important;align-items:baseline !important;gap:12px !important}
#menuRegionLabel{font-family:var(--nm-menu-font) !important;
  color:var(--nm-menu-ash) !important;text-shadow:none !important}
/* Bone at rest, not ash.
   These read as greyed out after you use one, and the reason is the size of
   the step back: hovering lit them from ash to bone, so letting go dropped
   them two thirds of the way to the background, right at the moment you had
   just clicked, which makes it look like a response to the click. Krunker
   changes nothing on click; measured with our own stylesheet stood down, the
   colour and opacity are constant through the whole cycle. So the fix is to
   stop resting so dim. Full strength at rest, white on hover. */
#matchInfoHolder .match-action-btn{font-family:var(--nm-menu-font) !important;
  color:var(--nm-menu-bone) !important;
  text-shadow:none !important;transition:color var(--nm-fast)}
#matchInfoHolder .match-action-btn:hover{color:var(--nm-menu-bone-hi) !important}
#matchInfoHolder .match-action-sep{opacity:1 !important}
/*
 * The width floor belongs to Invite alone, its label becomes "Copied URL"
 * and back, and without a floor the separator and Join move each way.
 *
 * Right-aligned, not left. The slack has to go somewhere, and on the right it
 * sat between Invite and the separator while Join sat hard against it, so the
 * pair read as lopsided. On the left it falls into the gap that was already
 * there after the map name, and both words end up the separator's own
 * distance from it.
 *
 * In LAYOUT pixels, re-measured after the skin stopped retyping this pair.
 * At Krunker own 14px "Copied URL" runs 109.6px on screen, and the UI is
 * scaled 0.869, so the floor has to clear ~126 layout px. It was 104, sized
 * for the 13px the skin used to force here; at the game own size that is
 * short and the row goes back to twitching. Re-measure this whenever the
 * type on this line changes - it is a number about one label at one size,
 * not a constant.
 */
/* justify-content, not text-align. Krunker makes this button a flex
   container, and in one of those the label is an anonymous flex item that
   text-align cannot move: it is applied and simply does nothing. Measured
   with the alignment "set": the glyphs sat 39.6px short of the box's right
   edge, so the gap to the divider was 50px against Join's 10.4. */
#inviteButton{min-width:128px !important;
  justify-content:flex-end !important;text-align:right !important}
/* Clicking Invite swaps its label to "Copied URL" and back a moment later,
   and the row twitched each way.
   Measured on the running client rather than guessed at, twice: the font
   size, the height and the transform are all UNCHANGED through the whole
   thing. It is the label: "Invite" is 61px wide on screen and "Copied URL"
   is 110, so the control resizes to its own text and everything beside it
   reflows.
   A floor wide enough for the longer word is the fix; the transform and type
   below are only insurance. Left-aligned so the word does not jump either. */
#inviteButton,#menuBtnJoin,#inviteButton *,#menuBtnJoin *,
#inviteButton:hover,#menuBtnJoin:hover,#inviteButton:active,#menuBtnJoin:active,
#matchInfoHolder .match-action-btn,#matchInfoHolder .match-action-btn:hover,
#matchInfoHolder .match-action-btn:active{
  /* Krunker rests these at opacity .7, which on top of the skin's mid grey
     reads as a control that has been switched off. Full strength; the colour
     already carries how quiet they are meant to be. */
  opacity:1 !important;
  transform:none !important;animation:none !important;
  font-family:var(--nm-menu-font) !important;
  line-height:1 !important;white-space:nowrap !important}
#matchInfoHolder .match-action-sep{color:var(--nm-menu-line-hi) !important;text-shadow:none !important}

/* ---- telemetry ---- */
/* Same trick as the map name: the unit is a text node beside the numeral, so
   the small size goes on the parent and the numeral takes its own back.
   #menuFPS keeps the colour Krunker sets inline on it, deliberately: that is
   already a green-to-red threshold and it is the one status colour on this
   screen worth reading. */
#menuFPSDisplay,#menuPingDisplay{font-family:var(--nm-menu-font) !important;
  font-size:var(--nm-fs-md) !important;color:var(--nm-menu-ash-dim) !important;
  text-shadow:none !important}
#menuFPS,#menuPingText{font-family:var(--nm-menu-font) !important;
  font-size:var(--nm-fs-7xl) !important;
  font-variant-numeric:tabular-nums;text-shadow:none !important}
#menuPingText{color:var(--nm-menu-bone) !important}
#menuPingText::after{content:' MS';font-size:var(--nm-fs-md);
  color:var(--nm-menu-ash-dim)}
#menuPingIcon{display:none !important}

/* ---- the command bar ---- */
/* Krunker centres this with left:50% plus translate(-50%). Clearing left/right
   without clearing the transform is what shifted it off screen. */
#subLogoButtons{left:0 !important;right:0 !important;bottom:24px !important;
  transform:none !important;
  display:grid !important;grid-template-columns:repeat(5,1fr);
  gap:var(--nm-gap);padding:0 26px;box-sizing:border-box}
/*
 * The match info spans the whole bar; the five buttons take a column each.
 *
 * The two paddings do different jobs and neither is decoration.
 *
 * padding-bottom is the gap down to the play row, and dropping it from 14
 * to 4 is what moves the map name and Invite/Join down: this block is pinned
 * by its bottom edge, so space removed below the line is the only thing that
 * lowers it. Space added above would grow the block upwards and leave the
 * line exactly where it was.
 *
 * Everything here is space, and space is the only lever, because this block
 * is pinned by its bottom edge. Shrink it anywhere and the whole thing slides
 * down: the map name, the FPS row, and chat with them, since chat is placed
 * off the top of this block in preload/chat-place.ts.
 *
 * padding-top is the exception. It sits above the first row, so it moves the
 * block's top edge and nothing else, which makes it the one control over how
 * far up chat sits. It is also the entire gap between the chat input and the
 * map name, so it cannot go to zero: at 30 chat covered Community & Events at
 * the foot of the nav, at 0 it sat on the map name again. 16 clears both.
 *
 * Do not reach for a transform on the line itself. Measured: translating
 * .kc-menu-matchline down 40px moved #subLogoButtons from 916 to -129 and
 * took the play row off the top of the screen.
 */
#matchInfoHolder{grid-column:1/-1;
  border-bottom:var(--nm-bw) solid var(--nm-menu-line) !important;
  padding-top:16px !important;
  padding-bottom:0 !important;margin-bottom:0 !important;gap:4px !important}
/* Krunker's own margins would show up as gaps between grid cells. */
#subLogoButtons > :is(.button,.actionCard){margin:0 !important;width:auto !important}
/* The class card would otherwise sit under the bar now that it reaches the
   right edge. Its transform-origin is bottom right, so raising bottom moves it
   straight up. */
#menuClassContainer{bottom:210px !important}

/* ---- play row: five buttons, five hues ---- */
/*
 * Krunker colour coding, kept, in this skin shape.
 *
 * The game borders these 4px in purple, pink, red and cyan (.buttonP,
 * .buttonPI, .buttonR twice, .buttonG). The skin used to flatten all five
 * to one grey with a white Quick Match as the single primary. Tidier in
 * isolation, wrong in place: the hue is how you hit the right button
 * without reading the row, and dropping it is most of why the menu had
 * stopped looking like Krunker.
 *
 * Ranked takes the client accent rather than the game pink, which frees
 * that pink for Find Game - the game spends its red on both Find Game and
 * Host Game - so no two of the five match. Values in MENU_HUES, tokens.ts.
 *
 * Weight and radius are the game own - 4px and 4px, on buttons of ours
 * that are 368px wide against its 106-192, so the edge reads lighter here
 * than it does there even at the same number. What stays ours is the flat
 * fill and a hover that floods the hue into it rather than Krunker white
 * border and scale(0.95). Both of those are !important on .button:hover,
 * so the hover rule has to name border-color itself - drop it and the
 * hovered button goes white-edged and loses the hue at the moment you are
 * looking straight at it.
 *
 * --kc-hue, not --nm-: that prefix is the token set, guarded by
 * tokens.test.ts. This is plumbing so the two shared rules are written
 * once instead of five times, not a value anyone would theme.
 *
 * :is(.button,.actionCard) because Krunker's October update swapped the
 * ".button small" row for Svelte .actionCard elements under the same ids. The
 * classic sheet (krunker-classic.css) draws those as the old buttons again,
 * and :is() scores as its strongest argument, one class, so these rules
 * weigh exactly what they did when they only said .button.
 */
#subLogoButtons > :is(.button,.actionCard){--kc-hue:var(--nm-menu-line-hi);
  border:var(--nm-bw-chunky) solid var(--kc-hue) !important;
  border-radius:var(--nm-radius) !important;background:var(--nm-menu-fill) !important;
  color:var(--nm-menu-bone) !important;text-shadow:none !important;
  transition:color var(--nm-fast),border-color var(--nm-fast),background var(--nm-fast)}
#subLogoButtons > :is(.button,.actionCard):hover{transform:none !important;
  background:var(--kc-hue) !important;border-color:var(--kc-hue) !important;
  color:var(--nm-menu-ink) !important}
#subLogoButtons > :is(.button,.actionCard):active{transform:none !important}
#subLogoButtons > #menuBtnQuickMatch:is(.button,.actionCard){--kc-hue:var(--nm-menu-purple)}
#subLogoButtons > #menuBtnRanked:is(.button,.actionCard){--kc-hue:var(--nm-menu-ember)}
#subLogoButtons > #menuBtnHost:is(.button,.actionCard){--kc-hue:var(--nm-menu-red)}
#subLogoButtons > #menuBtnBrowser:is(.button,.actionCard){--kc-hue:var(--nm-menu-pink)}
#subLogoButtons > #menuBtnCustomGames:is(.button,.actionCard){--kc-hue:var(--nm-menu-cyan)}
/* The 2x KR badge, in the red the game already draws it. In the accent it
   read as part of the Ranked button rather than as a flag stuck on it. */
#menuBtnRanked .menuItemRankedLabel{background:var(--nm-menu-red) !important;
  color:var(--nm-menu-bone-hi) !important;border-radius:0 !important;transform:none !important;
  animation:none !important;font-family:var(--nm-menu-font) !important;
  font-size:var(--nm-fs-2xs) !important;letter-spacing:var(--nm-track-lg) !important;
  font-weight:400 !important;text-shadow:none !important}

/* ---- class card ---- */
/* The weapon is the headline and the class is its subtitle, so the class goes
   under it. Already a flex column, so reversing changes order and nothing else. */
#menuClassContainerInfo{flex-direction:column-reverse !important}
/*
 * Slide the character render right, off the middle of its own card.
 *
 * Krunker parks it with #classPreviewCanvas{margin-right:-113px}. The canvas
 * sits on its own line above #menuClassContainerInner, that is what the
 * -100px margin-bottom is for, pulling the card back up under it, so this
 * margin moves the render and nothing else. In a text-align:right container
 * a negative right margin hangs the box past the right edge, so a bigger
 * negative number is further right.
 *
 * It reads as left-heavy because the weapon points left: the body is already
 * near the card's centre, and the barrel is the part that runs off the side.
 * Moving the whole render right balances that. 87px here is 53px on screen: 
 * #menuClassContainer is scale(0.7) inside #uiBase's 0.869, so lengths in this
 * subtree land at ~0.61x. The render still clears the right edge of the
 * viewport with room to spare; the overhang was already clipped there before.
 */
#classPreviewCanvas{margin-right:-200px !important}
#menuClassName{font-family:var(--nm-menu-font) !important;
  color:var(--nm-menu-ash) !important;text-shadow:none !important}
#menuClassSubtext{color:var(--nm-menu-bone) !important;text-shadow:none !important}
/*
 * Loadout, Customize and Alt Manager, on the play row pattern.
 *
 * Divided by .7, and that is not a fudge: #menuClassContainer carries
 * transform:scale(0.7) (item 3 in krunker/constants.ts), so a border and a
 * radius written here render at 70% on screen. Left uncompensated these
 * come out visibly thinner than the five buttons below them, which is the
 * one thing they were asked to match. Krunker does not compensate, which
 * is why its own class card looks lighter than its play row.
 *
 * A hue each, from the same set as the play row. Loadout and Customize
 * take cyan and purple; Alt Manager takes the client accent, because it
 * is the one button here that is ours rather than the game own - the same
 * reason Ranked wears it downstairs.
 */
#menuClassContainer .button{--kc-hue:var(--nm-menu-line-hi);
  font-family:var(--nm-menu-font) !important;
  border:calc(var(--nm-bw-chunky) / .7) solid var(--kc-hue) !important;
  border-radius:calc(var(--nm-radius) / .7) !important;
  background:var(--nm-menu-fill) !important;
  color:white !important;text-shadow:none !important;
  transition:color var(--nm-fast),border-color var(--nm-fast),background var(--nm-fast)}
#menuClassContainer .button:hover{color:var(--nm-menu-ink) !important;
  border-color:var(--kc-hue) !important;background:var(--kc-hue) !important;
  filter:none !important;transform:none !important}
#menuClassContainer .button .material-icons{text-transform:none !important;
  color:var(--nm-menu-ash) !important;text-shadow:none !important}
/* The glyph rides the label, or it stays grey on a flooded button. */
#menuClassContainer .button:hover .material-icons{color:var(--nm-menu-ink) !important}
/* Krunker reuses #customizeButton as the id on BOTH of the top two, so
   position in the row is the only thing that tells them apart. Loadout is
   appended first; see accounts/menu-buttons.ts. */
#${UI_IDS.classButtonRow} > .button:nth-child(1){--kc-hue:var(--nm-menu-cyan)}
#${UI_IDS.classButtonRow} > .button:nth-child(2){--kc-hue:var(--nm-menu-purple)}
#menuClassContainer #${UI_IDS.altManagerButton}{--kc-hue:var(--nm-menu-ember)}

/* Krunker's own Changelog link, relocated out of the footer to sit beside
   More Krunker. Matched to the nav labels it now stands with. */
.headerBarRight .kc-menu-headerlink{font-family:var(--nm-menu-font) !important;
  color:var(--nm-menu-bone) !important;
  text-decoration:none !important;text-shadow:none !important;
  margin-left:var(--nm-gap-lg);transition:color var(--nm-fast)}
.headerBarRight .kc-menu-headerlink:hover{color:var(--nm-menu-bone-hi) !important}

/* ---- chat ---- */
/*
 * Krunker draws chat as two rounded translucent boxes with grey pills inside
 * the input bar. Against this menu that reads as a leftover from a different
 * screen, so it gets the same treatment as everything else here: one flat
 * panel, hairline border, square corners.
 *
 * Menu only, and deliberately. In a match the chat sits over live gameplay
 * where Krunker's translucency is doing a job, and a solid panel there would
 * be worse, not better. The onMenu class on #uiBase is the game's own flag
 * for which of the two you are looking at.
 *
 * Message text is left alone. Krunker colours names by team and channel, and
 * a blanket colour here would flatten all of that into one grey.
 */
#${KRUNKER_DOM_IDS.uiBase}.${KRUNKER_MENU_CLASS} #${KRUNKER_DOM_IDS.chatList}{
  background:var(--nm-menu-panel) !important;
  border:var(--nm-bw) solid var(--nm-menu-line) !important;
  /* No bottom edge: the input bar below supplies it, so the two read as one
     panel with a divider rather than two boxes that happen to touch. */
  border-bottom:none !important;border-radius:0 !important;
  padding:10px 12px !important;box-sizing:border-box !important}
#${KRUNKER_DOM_IDS.uiBase}.${KRUNKER_MENU_CLASS} #${KRUNKER_DOM_IDS.chatInputHolder}{
  background:var(--nm-menu-panel) !important;
  border:var(--nm-bw) solid var(--nm-menu-line) !important;
  border-radius:0 !important;overflow:hidden !important}
/* The three grey pills inside the bar. Krunker fills each one; here the panel
   is the fill and a single rule between them is enough to group them. */
#${KRUNKER_DOM_IDS.uiBase}.${KRUNKER_MENU_CLASS} #${KRUNKER_DOM_IDS.chatInputHolder} .greyInlineInner,
#${KRUNKER_DOM_IDS.uiBase}.${KRUNKER_MENU_CLASS} #${KRUNKER_DOM_IDS.chatInputHolder} .greyInlineInnerMid{
  background:transparent !important;border-radius:0 !important;
  color:var(--nm-menu-ash) !important;text-shadow:none !important}
#${KRUNKER_DOM_IDS.uiBase}.${KRUNKER_MENU_CLASS} #${KRUNKER_DOM_IDS.chatInputHolder} .greyInlineInnerMid{
  border-left:var(--nm-bw) solid var(--nm-menu-line) !important;
  border-right:var(--nm-bw) solid var(--nm-menu-line) !important}
#${KRUNKER_DOM_IDS.uiBase}.${KRUNKER_MENU_CLASS} #${KRUNKER_CHAT.inputId}{
  background:transparent !important;border:none !important;border-radius:0 !important;
  color:var(--nm-menu-bone) !important;text-shadow:none !important;
  font-family:var(--nm-menu-font) !important}
#${KRUNKER_DOM_IDS.uiBase}.${KRUNKER_MENU_CLASS} #${KRUNKER_CHAT.inputId}::placeholder{
  color:var(--nm-menu-ash-dim) !important}
/* Krunker's scrollbar is a light grey slab; this one is meant to be found and
   otherwise ignored. */
#${KRUNKER_DOM_IDS.uiBase}.${KRUNKER_MENU_CLASS} #${KRUNKER_DOM_IDS.chatList}::-webkit-scrollbar{
  width:6px}
#${KRUNKER_DOM_IDS.uiBase}.${KRUNKER_MENU_CLASS} #${KRUNKER_DOM_IDS.chatList}::-webkit-scrollbar-track{
  background:transparent}
#${KRUNKER_DOM_IDS.uiBase}.${KRUNKER_MENU_CLASS} #${KRUNKER_DOM_IDS.chatList}::-webkit-scrollbar-thumb{
  background:var(--nm-menu-line-hi);border-radius:0}
`;

/**
 * Krunker's own windows: settings, login, loadout, customize, and the popups.
 *
 * WHY ALMOST NOTHING HERE NAMES A CONTAINER, which is the lesson that cost a
 * release: the first version of this sheet scoped every rule to `#menuWindow`
 * and friends, container ids read out of Krunker's stylesheet and assumed to
 * cover the rest. The settings window happened to be one of them. The login
 * modal was not, so it came through completely unstyled.
 *
 * The scoping was never needed. Krunker's primitives are global classes, 
 * `.button`, `.settName`, `.slider`, `.inputGrey`, and the menu skin's own
 * rules for the few of them it reuses are all ID-scoped
 * (`#subLogoButtons > .button`, `#menuClassContainer .button`). An ID beats a
 * class, so a bare `.button` rule here cannot reach the play row however hard
 * it tries. Specificity does the scoping, and it does it for every window at
 * once, including the ones nobody has enumerated.
 *
 * The panel itself still needs a handle, because a modal's outer box has no
 * shared class at all. `menu-skin.ts` tags those by shape rather than by name
 *, positioned, visible, horizontally centred, big enough to be a window, 
 * and this styles `.kc-menu-modal`.
 *
 * Before editing, read "Restyling Krunker" at the bottom of
 * `krunker/constants.ts`.
 */
const krunkerWindows = `
/* ---- the panel, and what it sits on ---- */
#windowHolder.popupWin,#popupBack,#guidePopupH{background:var(--nm-menu-scrim) !important}
/* Krunker pads the window 20px all round. On the right that left the row
   hairlines stopping short of the edge with the scrollbar just past them,
   which reads as a black bar rather than as margin. Zero, so the rows run to
   the scrollbar and there is no strip left to notice. */
#menuWindow{padding-right:0 !important}
#menuWindow,#menuWindow.dark,#popupContent,#policePopC,#guidePopup,.kc-menu-modal{
  background:var(--nm-menu-panel) !important;
  border:var(--nm-bw) solid var(--nm-menu-line) !important;border-radius:0 !important;
  box-shadow:none !important;color:var(--nm-menu-bone) !important}
#menuWindow.dark div{color:inherit}
/* A modal's own title bar and banner rows carry their own fills. */
.kc-menu-modal [style*="background"]{border-radius:0 !important}

/* ---- tab strip ---- */
#settingsTabLayout{background:none !important;border-radius:0 !important;
  border-bottom:var(--nm-bw) solid var(--nm-menu-line) !important}
.settingTab{background:none !important;border-radius:0 !important;
  font-family:var(--nm-menu-font) !important;
  color:var(--nm-menu-ash) !important;text-shadow:none !important;
  border-bottom:var(--nm-bw-thick) solid var(--nm-menu-scrim-0) !important;
  transition:color var(--nm-fast),border-color var(--nm-fast)}
.settingTab:hover{color:var(--nm-menu-bone) !important;
  border-bottom-color:var(--nm-menu-line-hi) !important}
.settingTab.tabA{background:none !important;color:var(--nm-menu-bone) !important;
  border-bottom-color:var(--nm-menu-ember) !important}

/* ---- section headings ---- */
/* Krunker draws these as a raised grey box with a four-pixel border. A label
   over a rule reads as structure rather than as one more control. */
.setHed,.setHedS{background:none !important;border:0 !important;
  border-bottom:var(--nm-bw) solid var(--nm-menu-line) !important;border-radius:0 !important;
  font-family:var(--nm-menu-font) !important;
  color:var(--nm-menu-ash-dim) !important;text-shadow:none !important;
  padding:0 0 8px !important;margin:26px 0 12px !important}
.setHed:hover,.setHedS:hover{background:none !important;color:var(--nm-menu-ash) !important}
.setHed .material-icons,.setHedS .material-icons{text-transform:none !important}
.setBodH{background:none !important;border-radius:0 !important;
  margin-left:0 !important;padding-left:0 !important;padding-right:0 !important;
  width:100% !important}

/* ---- rows ---- */
.settName,.settNameSmall{font-family:var(--nm-menu-font) !important;
  font-size:var(--nm-fs-lg) !important;letter-spacing:var(--nm-track-xs) !important;
  color:var(--nm-menu-ash) !important;text-shadow:none !important;
  border-bottom:var(--nm-bw) solid var(--nm-menu-line) !important}
.settNameIn:hover{background:var(--nm-menu-wash) !important;
  color:var(--nm-menu-bone) !important;border-radius:0 !important}

/* ---- toggles ---- */
/* Krunker's blue is the last saturated colour in these windows once the greys
   are ours, and marking state is the accent's job. */
.slider,.sliderSml,.sliderCent{background:var(--nm-menu-line-hi) !important;
  border-radius:0 !important}
.slider:before,.sliderSml:before,.sliderCent:before{
  background:var(--nm-menu-bone) !important;border-radius:0 !important}
input:checked + .slider,input:checked + .sliderSml,input:checked + .sliderCent{
  background:var(--nm-menu-ember) !important}
input:checked + .slider:before,input:checked + .sliderSml:before,
input:checked + .sliderCent:before{background:var(--nm-menu-ink) !important}

/* ---- ranges and their value boxes ---- */
.sliderM{background:var(--nm-menu-line-hi) !important;border-radius:0 !important;
  height:4px !important}
.sliderM::-webkit-slider-thumb{background:var(--nm-menu-bone) !important;
  border-radius:0 !important;width:5px !important;height:18px !important}
.sliderM::-moz-range-thumb{background:var(--nm-menu-bone) !important;
  border-radius:0 !important;width:5px !important;height:18px !important;border:0 !important}
.sliderVal{border:var(--nm-bw) solid var(--nm-menu-line-hi) !important;
  border-style:solid !important;border-radius:0 !important;
  background:var(--nm-menu-fill) !important;color:var(--nm-menu-bone) !important;
  font-family:var(--nm-menu-font) !important;font-size:var(--nm-fs-md) !important;
  text-shadow:none !important}

/* ---- inputs ---- */
/* These ship light grey, which is a white box sitting in a dark window. Fields
   stay window-scoped: the game's chat box is an input too. */
.inputGrey,.inputGrey2,
#menuWindow input[type="text"],#menuWindow input[type="password"],
#menuWindow input[type="email"],#menuWindow select,
#popupContent input,#popupContent select,
.kc-menu-modal input[type="text"],.kc-menu-modal input[type="password"],
.kc-menu-modal input[type="email"],.kc-menu-modal select{
  background:var(--nm-menu-fill) !important;color:var(--nm-menu-bone) !important;
  border:var(--nm-bw) solid var(--nm-menu-line-hi) !important;border-radius:0 !important;
  font-family:var(--nm-menu-font) !important;font-size:var(--nm-fs-md) !important;
  text-shadow:none !important}
#menuWindow input::placeholder,#popupContent input::placeholder,
.kc-menu-modal input::placeholder{color:var(--nm-menu-ash-dim) !important}
#menuWindow input:focus,#popupContent input:focus,.kc-menu-modal input:focus{
  border-color:var(--nm-menu-bone) !important;outline:none !important}

/* ---- the small coloured action buttons ---- */
/* Import / Export / Reset ship in three different hues. */
.settingsBtn{background:var(--nm-menu-fill) !important;
  border:var(--nm-bw) solid var(--nm-menu-line-hi) !important;border-radius:0 !important;
  color:var(--nm-menu-ash) !important;font-family:var(--nm-menu-font) !important;
  text-shadow:none !important;
  transition:color var(--nm-fast),border-color var(--nm-fast),background var(--nm-fast)}
.settingsBtn:hover{color:var(--nm-menu-bone) !important;
  border-color:var(--nm-menu-bone) !important;background:var(--nm-menu-wash) !important}
/* Hidden header controls, marked by menu-skin.ts.
   A class rather than an inline style, because the sizing rule below sets
   display:inline-flex !important and an inline display:none loses to it, 
   which is exactly why Manage Ads kept coming back. Two classes beat one. */
#menuWindow .settingsBtn.kc-menu-hidden,#menuWindow .kc-menu-hidden{display:none !important}
/* One height across the header strip, taken from the preset dropdown. */
#menuWindow .settingsBtn,#menuWindow select{
  height:30px !important;min-height:30px !important;box-sizing:border-box !important;
  display:inline-flex !important;align-items:center !important;justify-content:center !important;
  padding:0 12px !important;width:auto !important;min-width:78px !important;
  vertical-align:middle !important;margin:0 3px !important}
/*
 * The Advanced switch.
 *
 * Its whole visible self is one empty div. The track is .advancedSlider, the
 * knob is its ::before, and the word "Advanced" is its ::after, a content
 * string, not a text node. That is why three attempts at finding it by its
 * label came back with nothing: there is no element in the document that says
 * "Advanced" anywhere.
 *
 * Same language as every other toggle in here: track and knob swap on state,
 * and the accent marks on.
 */
#menuWindow .advancedSlider{background:var(--nm-menu-line-hi) !important;
  border-radius:0 !important;transition:background var(--nm-fast)}
#menuWindow .advancedSlider::before{background:var(--nm-menu-bone) !important;
  border-radius:0 !important}
#menuWindow .advancedSlider::after{font-family:var(--nm-menu-font) !important;
  font-size:var(--nm-fs-xs) !important;letter-spacing:var(--nm-track-lg) !important;
  text-transform:uppercase !important;color:var(--nm-menu-bone) !important;
  text-shadow:none !important}
#menuWindow input:checked + .advancedSlider{background:var(--nm-menu-ember) !important}
#menuWindow input:checked + .advancedSlider::before{background:var(--nm-menu-ink) !important}
#menuWindow input:checked + .advancedSlider::after{color:var(--nm-menu-ink) !important}


/* ---- buttons ---- */
/* Global on purpose. The menu skin's own button rules are all ID-scoped, so
   they outrank this and the play row is untouched: see the note at the top. */
.button{border:var(--nm-bw) solid var(--nm-menu-line-hi) !important;
  border-radius:0 !important;background:var(--nm-menu-fill) !important;
  color:var(--nm-menu-ash) !important;text-shadow:none !important;
  transition:color var(--nm-fast),border-color var(--nm-fast),background var(--nm-fast)}
.button:hover{transform:none !important;color:var(--nm-menu-bone) !important;
  border-color:var(--nm-menu-bone) !important;background:var(--nm-menu-wash) !important}
.button:active{transform:none !important}
/* Krunker marks the action it wants you to take with a saturated fill, the
   green Login, Register here, Equip. Same rank, the skin's own accent. */
.button.buttonG,.button.buttonGreen,.termsBtn{
  border-color:var(--nm-menu-ember) !important;color:var(--nm-menu-ember) !important;
  background:var(--nm-menu-ember-wash) !important}
.button.buttonG:hover,.button.buttonGreen:hover,.termsBtn:hover{
  background:var(--nm-menu-ember) !important;color:var(--nm-menu-ink) !important;
  opacity:1 !important}

/* ---- window furniture ---- */
table.twoFATable td{background:var(--nm-menu-fill) !important;
  border-radius:0 !important;color:var(--nm-menu-bone) !important}
table.twoFATable td:hover{background:var(--nm-menu-wash) !important}
.instructionsTabs{background:none !important;
  border-bottom:var(--nm-bw) solid var(--nm-menu-line) !important}
.instructionsTab{color:var(--nm-menu-ash) !important;text-shadow:none !important;
  font-family:var(--nm-menu-font) !important}
.instructionsTab:hover{color:var(--nm-menu-bone) !important}

/* The scrollbar, which otherwise reads as a black bar down the right edge of
   an otherwise flat panel. */
#menuWindow::-webkit-scrollbar{width:8px}
#menuWindow::-webkit-scrollbar-track{background:none}
#menuWindow::-webkit-scrollbar-thumb{background:var(--nm-menu-line-hi);border-radius:0}
#menuWindow::-webkit-scrollbar-thumb:hover{background:var(--nm-menu-ash-dim)}

/* ---- the section index, once the skin is on ---- */
/* Drawn in Krunker's greys by its own sheet, which is right without the skin
   because it sits on the game's grey panel. With the skin that panel is ours. */
#menuWindow #${UI_IDS.sectionNav}{border-right-color:var(--nm-menu-line) !important;
  font-family:var(--nm-menu-font) !important}
#menuWindow .kc-sectnav-item{font-size:var(--nm-fs-2xl) !important;
  color:var(--nm-menu-ash-dim) !important;background:none !important;
  border-left-color:var(--nm-menu-scrim-0) !important}
#menuWindow .kc-sectnav-item:hover{color:var(--nm-menu-bone) !important;
  background:var(--nm-menu-wash) !important}
#menuWindow .kc-sectnav-item.kc-sectnav-on{color:var(--nm-menu-bone) !important;
  background:var(--nm-menu-wash) !important;
  border-left-color:var(--nm-menu-ember) !important}
`;

/**
 * The client's own crosshair.
 *
 * Fixed to the centre of the viewport rather than dropped into Krunker's HUD,
 * so a pixel is a pixel: the game scales its own HUD with a setting, and a
 * crosshair you built at 30px should be 30px whatever that is set to.
 *
 * Hidden by default and shown by a class, because when it is on screen is
 * decided in preload/look/crosshair.ts, from three things the game does.
 */
const crosshair = `
#${UI_IDS.crosshair}{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);
  display:none;pointer-events:none;z-index:var(--nm-z-game-overlay)}
#${UI_IDS.crosshair}.on{display:block}
`;

/**
 * The client's own hitmarker.
 *
 * Its transform is written from JS, because it carries the offset as well as
 * the centring and the two have to be one declaration.
 *
 * On instantly, off over a beat: a hitmarker that fades in is a hitmarker
 * that arrives after the moment it is reporting. The class sets no transition
 * for that reason, and the base rule's transition only ever runs on the way
 * out.
 */
const hitmarker = `
#${UI_IDS.hitmarker}{position:fixed;left:50%;top:50%;
  display:block;opacity:0;pointer-events:none;z-index:var(--nm-z-game-overlay);
  transition:opacity var(--nm-quick)}
#${UI_IDS.hitmarker}.on{opacity:1;transition:none}
`;

/**
 * The kill streak banner, and the pack grid in its QoL editor.
 *
 * One sheet for both because they are one feature: the banner needs defining
 * the first time a streak lands, the grid the first time the editor opens,
 * and whichever comes first brings the other along for nothing.
 *
 * The banner sits on the game-overlay layer, under Krunker's own windows, so
 * opening settings mid-streak still puts settings in front of it. Hidden until
 * it has a src, so there is no broken-image box on screen before the first
 * kill.
 */
/**
 * Krunker's death screen stats panel, gone.
 *
 * Only the box: .death-ui-bottom and its no-killer variant, and the report
 * line at its top. The respawn prompt is #instructions, a separate element,
 * and the chat move on death is keyed on #uiBase.onDeathScrn, so neither is
 * touched.
 *
 * display:none rather than anything gentler, because that is what removes
 * the cost. A hidden element is not laid out, painted or composited, so its
 * drop-shadow filters never run, and Chromium does not fetch background
 * images for it -- which is where the weapon and class icons come from.
 */
/**
 * Live accuracy, top centre or bottom centre of the screen, with the match
 * and life figures side by side in one box.
 *
 * Built from the game's own statIcon and greyInner classes, like the
 * hardpoint counter, so colour and spacing come from the game. Unlike that
 * counter, nothing here recolours the numbers: the whole point is that they
 * read as Krunker's own stats.
 *
 * Top centre is first in Krunker's #topMidHold. That column is text-align
 * centre, so statIcon's inline-block centres itself, and statIcon's own
 * bottom margin spaces it from the game's messages underneath. The column
 * is pulled 5px above the screen and scaled to 0.8, so the top margin is
 * what keeps the box off the edge, and the box is at 0.8 there like
 * everything else the game shows top centre.
 *
 * Bottom centre is positioned, 15px up like Krunker's health box in the
 * corner, with its margins zeroed: an absolute box is placed by its margin
 * edge, and statIcon's 10px bottom margin would lift it off that line.
 *
 * At the game's own statIcon size it was too small, so the whole box is
 * zoomed to twice that. Zoom rather than bigger numbers because
 * most of the box's geometry is Krunker's (greyInner's padding and margin,
 * statIcon's radius), and zoom scales that with the text instead of leaving a
 * large number in a small frame. Unlike a transform it changes layout, so at
 * top centre the rounds score and messages still stack underneath rather than
 * being painted over.
 *
 * Zoom scales the element's own offsets and margins too, so the two
 * placements are written at half: 7.5px here lands 15px from the edge.
 */
const accuracyCounter = `
#${UI_IDS.accuracyCounter}{vertical-align:top;zoom:2}
#${UI_IDS.accuracyCounter}[data-place=top]{margin-top:7.5px}
#${UI_IDS.accuracyCounter}[data-place=bottom]{position:absolute;left:50%;bottom:7.5px;margin:0;
  transform:translateX(-50%)}
#${UI_IDS.accuracyCounter} .greyInner{display:flex;align-items:baseline;gap:var(--nm-gap-lg)}
#${UI_IDS.accuracyCounter},#${UI_IDS.accuracyCounter} .greyInner,#${UI_IDS.accuracyCounter} .lbl,
#${UI_IDS.accuracyCounter} .val{color:var(--nm-accuracy-text) !important}
#${UI_IDS.accuracyCounter} .line{display:flex;align-items:baseline;gap:6px;line-height:1}
#${UI_IDS.accuracyCounter} .lbl{font-size:var(--nm-fs-2xs);letter-spacing:var(--nm-track-md);
  text-transform:uppercase}
/* Tabular and a fixed width, so the box keeps its width as 9% becomes 10%.
   It is centred, so a box that grew would also shift sideways. */
#${UI_IDS.accuracyCounter} .val{min-width:38px;text-align:right;font-size:var(--nm-fs-xl);
  font-variant-numeric:tabular-nums}
`;

const deathStats = `
.death-ui-bottom,.death-ui-bottom-empty,.death-report{display:none !important}
`;

const killStreak = `
#${UI_IDS.killStreakBanner}{position:fixed;left:50%;bottom:30px;width:200px;height:200px;
  object-fit:contain;pointer-events:none;z-index:var(--nm-z-game-overlay);opacity:0;
  transform:translateX(-50%) scale(1);
  transition:opacity var(--nm-slow),transform var(--nm-slow)}
#${UI_IDS.killStreakBanner}:not([src]){display:none}
#${UI_IDS.killStreakBanner}.in{opacity:1}
#${UI_IDS.killStreakBanner}.pop{transform:translateX(-50%) scale(1.3)}

#${UI_IDS.qolPanel} .find{display:block;width:100%;box-sizing:border-box;margin:4px 0 10px;
  padding:7px 9px;font-family:inherit;font-size:var(--nm-fs-md);
  background:var(--nm-game-input-bg);color:var(--nm-game-text);
  border:var(--nm-bw-thick) solid var(--nm-game-border);outline:none}
#${UI_IDS.qolPanel} .find:focus{border-color:var(--nm-game-input-focus)}
#${UI_IDS.qolPanel} .packs{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px}
/* The tile is a box; its face is what you press. A button on a pack that is
   on disk, so it keeps the panel's button hover, re-laid out here and winning
   on specificity, a class beating the type selector. A plain box on one that
   is not, with Install under it. */
#${UI_IDS.qolPanel} .pack{position:relative;display:flex;flex-direction:column;
  background:var(--nm-game-row-bg);border:var(--nm-bw-thick) solid var(--nm-game-border)}
#${UI_IDS.qolPanel} .pack .face{flex:1 1 auto;display:flex;flex-direction:column;align-items:center;
  gap:4px;padding:8px 6px;text-align:center;background:none;border:0}
#${UI_IDS.qolPanel} .pack button.face:hover{background:var(--nm-game-btn-bg-hover)}
#${UI_IDS.qolPanel} .pack button.face:disabled{cursor:default;background:none}
#${UI_IDS.qolPanel} .pack img{width:64px;height:64px;object-fit:contain}
#${UI_IDS.qolPanel} .pack .face .material-icons{width:64px;height:64px;display:flex;
  align-items:center;justify-content:center;font-size:var(--nm-fs-7xl);color:var(--nm-game-text-dim)}
#${UI_IDS.qolPanel} .pack .nm{font-size:var(--nm-fs-xs);line-height:var(--nm-lh);
  color:var(--nm-game-text-body)}
#${UI_IDS.qolPanel} .pack .meta{font-size:var(--nm-fs-xs);color:var(--nm-game-text-faint)}
/* A pack's colours, under its face: each swatch is that colour's first
   banner, small. Wraps for a pack with more colours than fit a row. */
#${UI_IDS.qolPanel} .pack .vars{display:flex;flex-wrap:wrap;justify-content:center;gap:3px;
  margin:0 4px 6px}
/* 22px, so Valorant's four fit one row on the narrowest tile the grid draws. */
#${UI_IDS.qolPanel} .pack .var{width:22px;height:22px;padding:1px;background:none;
  border:var(--nm-bw-thick) solid var(--nm-game-border)}
#${UI_IDS.qolPanel} .pack .var:hover{border-color:var(--nm-game-btn-border)}
#${UI_IDS.qolPanel} .pack .var.on{border-color:var(--nm-accent)}
#${UI_IDS.qolPanel} .pack .var img{width:100%;height:100%}
#${UI_IDS.qolPanel} .pack.on{border-color:var(--nm-accent)}
#${UI_IDS.qolPanel} .pack.on .nm{color:var(--nm-game-text)}
/* Not on disk: dimmer, so the grid reads as what you have and what you could. */
#${UI_IDS.qolPanel} .pack.out .face .material-icons{color:var(--nm-game-text-fainter)}
#${UI_IDS.qolPanel} .pack.out .nm{color:var(--nm-game-text-dim)}
#${UI_IDS.qolPanel} .pack .get{margin:0 6px 6px;padding:4px 0;font-size:var(--nm-fs-xs)}
#${UI_IDS.qolPanel} .pack .get:disabled{cursor:default;color:var(--nm-game-text-faint);
  background:var(--nm-game-btn-bg)}
/* Remove. Small and quiet in the corner until the tile is under the pointer:
   it is there when you want it and not something to press by accident. */
#${UI_IDS.qolPanel} .pack .rm{position:absolute;top:2px;right:2px;width:20px;height:20px;padding:0;
  font-size:var(--nm-fs-md);background:none;border:0;color:var(--nm-game-text-fainter);opacity:.5}
#${UI_IDS.qolPanel} .pack:hover .rm{opacity:1}
#${UI_IDS.qolPanel} .pack .rm:hover{background:none;color:var(--nm-bad-text)}
#${UI_IDS.qolPanel} .pack .rm:disabled{cursor:default;opacity:.25}
`;

export const SHEETS = {
  crosshair,
  hitmarker,
  toast,
  tooltip,
  perfHud,
  watermark,
  queueButton,
  altModal,
  rankedPanel,
  rankProgress,
  badges,
  importKeep,
  boardRanks,
  hardpointCounter,
  soundNames,
  setupWizard,
  qolPanel,
  changelog,
  menuButtons,
  chatTags,
  chatMerge,
  chatPlace,
  settings,
  sectionNav,
  scan,
  update,
  menuSkin,
  krunkerWindows,
  krunkerClassic,
  hudMinimal,
  killStreak,
  deathStats,
  accuracyCounter,
} as const;
