import {
  HITMARKER_START_COLOR,
  MARKER_PRESETS,
  MARKER_START_COLOR,
  OWN_NAME_START_COLOR,
  SKY_START_COLOR,
} from './ui/tokens';
import { isPackId, MAX_VARIANTS, retiredPack } from './killstreak';
import { DEFAULT_FORTNITE, normaliseFortnite, type FortniteConfig } from './soundpacks';
import { DEFAULT_SOUND_MIXER, normaliseSoundMixer, type SoundMixerConfig } from './sound-mixer';

/**
 * The three things the client draws over Krunker's own art: a crosshair, a
 * hitmarker, and the colour of the sky.
 *
 * All three are the same idea. Krunker keeps its crosshair in `#aimDot` and
 * its hitmarker in `#hitmarker`, and both are plain `<img>` elements it only
 * ever sets a `src` on, so a client does not have to draw an overlay, track
 * hits, or know when a round starts: it sets the `src` and the game keeps
 * doing the showing and hiding. The sky is one field in the map JSON, so that
 * one is answered before the game ever sees it.
 *
 * That is also the fix for the bug this started as. A custom crosshair in
 * Krunker is a URL, and a URL on Discord stops resolving the moment the CDN
 * expires the link, which leaves you in a match with no crosshair at all. An
 * image dropped here is read off your disk and stored as its own bytes, so
 * there is nothing left to go and fetch.
 *
 * The shapes live here rather than beside the canvas that paints them because
 * the geometry is arithmetic and the painting is four canvas calls: this way
 * the part worth testing is testable in a plain node test, with no DOM.
 */

export type MarkerShape = 'cross' | 't' | 'x' | 'circle' | 'dot';

export const MARKER_SHAPES: readonly MarkerShape[] = ['cross', 't', 'x', 'circle', 'dot'];

/** What one drawn marker looks like. Shared by the crosshair and hitmarker. */
export interface MarkerSpec {
  readonly shape: MarkerShape;
  /** Arm length, measured from the end of the gap outwards. */
  readonly length: number;
  readonly thickness: number;
  /** Empty space at the centre, from the middle to where an arm starts. */
  readonly gap: number;
  /** Centre dot diameter. 0 for none. Drawn on any shape. */
  readonly dot: number;
  /** Dark edge around everything, so it reads on a light wall. 0 for none. */
  readonly outline: number;
  /** '#rrggbb'. */
  readonly color: string;
  /** 0..1. */
  readonly opacity: number;
}

export interface CrosshairConfig {
  readonly on: boolean;
  /**
   * A dropped image, as a data URL, or ''.
   *
   * Wins over the drawn marker when set, because someone who has just
   * dropped a PNG in expects to see the PNG. Clearing it goes back to the
   * marker, which is still there underneath.
   */
  readonly image: string;
  /** On-screen width of that image, in pixels. Height follows the aspect. */
  readonly imageSize: number;
  readonly marker: MarkerSpec;
}

export interface HitmarkerConfig {
  readonly on: boolean;
  readonly image: string;
  readonly imageSize: number;
  readonly marker: MarkerSpec;
  /** Nudge from the centre of the screen, in pixels. */
  readonly offsetX: number;
  readonly offsetY: number;
}

export interface SkyConfig {
  readonly on: boolean;
  /** '#rrggbb'. */
  readonly color: string;
}

/**
 * Your own name on the leaderboards, in a colour you pick, and under a name
 * you pick if you want one.
 *
 * The same thing `shared/highlights.ts` does for the names written into the
 * client, but set from the QoL panel by whoever is playing, and only ever
 * about themselves. Nobody else sees it: it is painted on your copy of the
 * boards and goes nowhere.
 */
export interface OwnNameConfig {
  /** The colour and bold. The name below has its own off, which is empty. */
  readonly on: boolean;
  /** '#rrggbb'. */
  readonly color: string;
  readonly bold: boolean;
  /** Shown in place of your name. Empty shows your real one. */
  readonly alias: string;
}

/**
 * Your picture on the in-game player card, bottom left.
 *
 * Kept as the image's own bytes, like a dropped crosshair, so it cannot stop
 * resolving the way a hosted link does.
 */
export interface PlayerIconConfig {
  readonly on: boolean;
  /** A data URL, or '' for none. */
  readonly image: string;
}

/** Longest name the alias field takes. Krunker's own names are shorter. */
export const OWN_ALIAS_MAX = 24;

/**
 * An alias as it can be stored: one line of plain text, trimmed and capped.
 *
 * It only ever reaches the page as a text node's data, so nothing in it can
 * be markup. Control characters go because a line break or a tab in a
 * leaderboard row is only ever a mistake.
 */
export function normaliseAlias(value: unknown): string {
  if (typeof value !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, OWN_ALIAS_MAX).trim();
}

/**
 * Kill streak sounds.
 *
 * Not drawn over Krunker's art like the other three, but it is a banner as
 * much as a sound, and it wants exactly what they already have: an editor in
 * the QoL panel, applying live as you pick, saved a moment later.
 */
export interface KillStreakConfig {
  readonly on: boolean;
  /** A pack id, installed or the user's own. Empty until one is picked. */
  readonly pack: string;
  /** 0 to 1. */
  readonly volume: number;
  /** The picture at the bottom of the screen. Off keeps the sounds. */
  readonly banners: boolean;
  /**
   * The colour picked for each pack that comes in more than one, by pack id.
   * Per pack, so going back to one finds it the colour you left it in. A
   * pack with no entry shows its first.
   */
  readonly variants: Readonly<Record<string, number>>;
}

/**
 * The Soundpacks row's switch: everything under it plays only while this is
 * on, each game's own switch as well. See shared/soundpacks.ts.
 */
export interface SoundpacksConfig {
  readonly on: boolean;
}

export interface VisualsConfig {
  readonly sky: SkyConfig;
  readonly ownName: OwnNameConfig;
  readonly playerIcon: PlayerIconConfig;
  readonly crosshair: CrosshairConfig;
  readonly hitmarker: HitmarkerConfig;
  /** Valorant's tab: kill streak announcers. */
  readonly killStreak: KillStreakConfig;
  readonly soundpacks: SoundpacksConfig;
  /** Fortnite's tab: gun, hit and headshot sounds. */
  readonly fortnite: FortniteConfig;
  /** A volume per kind of sound. See shared/sound-mixer.ts. */
  readonly soundMixer: SoundMixerConfig;
}

/** Ranges every number is held inside. The editors read them for their sliders. */
export const MARKER_LIMITS = {
  length: { min: 0, max: 40 },
  thickness: { min: 1, max: 12 },
  gap: { min: 0, max: 40 },
  dot: { min: 0, max: 14 },
  outline: { min: 0, max: 4 },
  opacity: { min: 0.1, max: 1 },
  /** Both the dropped-image width and the hitmarker's drawn size. */
  imageSize: { min: 8, max: 256 },
  /** How far from centre the hitmarker can be pushed. */
  offset: { min: -300, max: 300 },
} as const;

/**
 * The biggest image we will take, as base64 characters.
 *
 * This ends up in config.json, which is read at startup and rewritten on
 * every settings change, so it is not somewhere to put a 4MB screenshot.
 * 256KB of base64 is a generous crosshair and still a file that loads
 * instantly.
 */
export const MAX_IMAGE_CHARS = 256 * 1024;

const HEX = /^#[0-9a-f]{6}$/i;

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX.test(value);
}

/**
 * '#b48cff' as 11832063.
 *
 * Krunker writes map colours both ways: `sky` came back as `"#dce8ed"` on one
 * map and as `14477549` on another, which is the same colour packed into an
 * integer. Whatever a map used is what it gets back, so the rewrite never
 * changes the shape of the field it is answering.
 */
export function colorToInt(hex: string): number {
  return Number.parseInt(hex.slice(1), 16);
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function color(value: unknown, fallback: string): string {
  return isHexColor(value) ? value.toLowerCase() : fallback;
}

/**
 * A data URL for an image, or ''.
 *
 * Anything else is dropped rather than repaired. This is the one field here
 * that is long enough to hide something in, and a `src` is a fetch: a
 * `https://` URL that arrived through a hostile userscript editing the
 * config would be a request we made on its behalf, which is exactly what
 * this feature exists to stop being possible.
 */
function image(value: unknown): string {
  if (typeof value !== 'string' || value === '') return '';
  if (value.length > MAX_IMAGE_CHARS) return '';
  return /^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(value) ? value : '';
}

export function normaliseMarker(value: unknown, fallback: MarkerSpec): MarkerSpec {
  const raw = (value ?? {}) as Partial<MarkerSpec>;
  const shape = MARKER_SHAPES.includes(raw.shape as MarkerShape)
    ? (raw.shape as MarkerShape)
    : fallback.shape;
  const L = MARKER_LIMITS;
  return {
    shape,
    length: clamp(raw.length, L.length.min, L.length.max, fallback.length),
    thickness: clamp(raw.thickness, L.thickness.min, L.thickness.max, fallback.thickness),
    gap: clamp(raw.gap, L.gap.min, L.gap.max, fallback.gap),
    dot: clamp(raw.dot, L.dot.min, L.dot.max, fallback.dot),
    outline: clamp(raw.outline, L.outline.min, L.outline.max, fallback.outline),
    color: color(raw.color, fallback.color),
    opacity: clamp(raw.opacity, L.opacity.min, L.opacity.max, fallback.opacity),
  };
}

/**
 * Put a whole visuals section into range.
 *
 * Called on the way out of the config and again on the way in from the
 * editors. The config store only merges one level deep, so a section written
 * by an older build arrives with whole objects missing, and page script can
 * patch config with anything at all: both are the same problem, and this is
 * the one answer to it.
 */
export function normaliseVisuals(value: unknown): VisualsConfig {
  const raw = (value ?? {}) as Partial<VisualsConfig>;
  const sky = (raw.sky ?? {}) as Partial<SkyConfig>;
  const ownName = (raw.ownName ?? {}) as Partial<OwnNameConfig>;
  const playerIcon = (raw.playerIcon ?? {}) as Partial<PlayerIconConfig>;
  const crosshair = (raw.crosshair ?? {}) as Partial<CrosshairConfig>;
  const hitmarker = (raw.hitmarker ?? {}) as Partial<HitmarkerConfig>;
  const killStreak = (raw.killStreak ?? {}) as Partial<KillStreakConfig>;
  const { pack: streakPack, variants: streakVariants } = movePick(
    isPackId(killStreak.pack) ? killStreak.pack : '',
    normaliseVariants(killStreak.variants),
  );
  const soundpacks = (raw.soundpacks ?? {}) as Partial<SoundpacksConfig>;
  const L = MARKER_LIMITS;

  return {
    sky: {
      on: sky.on === true,
      color: color(sky.color, DEFAULT_VISUALS.sky.color),
    },
    ownName: {
      on: ownName.on === true,
      color: color(ownName.color, DEFAULT_VISUALS.ownName.color),
      bold: ownName.bold === true,
      alias: normaliseAlias(ownName.alias),
    },
    playerIcon: {
      on: playerIcon.on === true,
      image: image(playerIcon.image),
    },
    crosshair: {
      on: crosshair.on === true,
      image: image(crosshair.image),
      imageSize: clamp(
        crosshair.imageSize,
        L.imageSize.min,
        L.imageSize.max,
        DEFAULT_VISUALS.crosshair.imageSize,
      ),
      marker: normaliseMarker(crosshair.marker, DEFAULT_VISUALS.crosshair.marker),
    },
    hitmarker: {
      on: hitmarker.on === true,
      image: image(hitmarker.image),
      imageSize: clamp(
        hitmarker.imageSize,
        L.imageSize.min,
        L.imageSize.max,
        DEFAULT_VISUALS.hitmarker.imageSize,
      ),
      marker: normaliseMarker(hitmarker.marker, DEFAULT_VISUALS.hitmarker.marker),
      offsetX: clamp(hitmarker.offsetX, L.offset.min, L.offset.max, 0),
      offsetY: clamp(hitmarker.offsetY, L.offset.min, L.offset.max, 0),
    },
    killStreak: {
      on: killStreak.on === true,
      // Becomes a folder and a URL, so an id that fails the check is dropped
      // rather than cleaned: a pack that has been quietly renamed is not the
      // pack anyone picked.
      pack: streakPack,
      volume: clamp(killStreak.volume, 0, 1, DEFAULT_VISUALS.killStreak.volume),
      // Anything but an explicit false is on. Configs saved before this
      // switch existed have no field, and they were showing banners.
      banners: killStreak.banners !== false,
      variants: streakVariants,
    },
    soundpacks: {
      // Saved before Soundpacks existed, the row it replaced switched kill
      // streaks alone, so someone who had them on has Soundpacks on and keeps
      // hearing them.
      on: typeof soundpacks.on === 'boolean' ? soundpacks.on : killStreak.on === true,
    },
    fortnite: normaliseFortnite(raw.fortnite),
    soundMixer: normaliseSoundMixer(raw.soundMixer),
  };
}

/**
 * What both editors open on.
 *
 * A plain green cross at Krunker's own weight, and the hitmarker as the X
 * everyone already knows, so the first thing anyone sees is a crosshair that
 * looks like a crosshair rather than a blank canvas and eight sliders.
 */
/**
 * A pick of a pack that is now a theme of another moves to that pack and
 * theme (see RETIRED_PACKS): Reaver V26 in its third colour is Reaver's fifth
 * theme. Colours remembered for other retired packs have nowhere to go.
 */
function movePick(pack: string, variants: Record<string, number>): { pack: string; variants: Record<string, number> } {
  const moved = pack === '' ? null : retiredPack(pack, variants[pack] ?? 1);
  const kept: Record<string, number> = {};
  for (const [id, variant] of Object.entries(variants)) if (retiredPack(id) === null) kept[id] = variant;
  if (moved === null) return { pack, variants: kept };
  if (moved.variant > 1) kept[moved.id] = moved.variant;
  else delete kept[moved.id];
  return { pack: moved.id, variants: kept };
}

/** Picks past this many are dropped: one per pack in the catalog, and room for the user's own. */
const MAX_VARIANT_PICKS = 256;

/**
 * Keep a colour pick only for a real pack id and a colour past the first:
 * the first is what a pack with no entry shows anyway. Whether the pack has
 * that many colours is for the player to decide, against the pack on disk.
 */
function normaliseVariants(value: unknown): Record<string, number> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return {};
  const picks: Record<string, number> = {};
  let kept = 0;
  for (const [id, pick] of Object.entries(value)) {
    if (kept >= MAX_VARIANT_PICKS) break;
    if (!isPackId(id) || typeof pick !== 'number' || !Number.isInteger(pick) || pick < 2 || pick > MAX_VARIANTS) continue;
    picks[id] = pick;
    kept++;
  }
  return picks;
}

export const DEFAULT_VISUALS: VisualsConfig = {
  sky: { on: false, color: SKY_START_COLOR },
  ownName: { on: false, color: OWN_NAME_START_COLOR, bold: false, alias: '' },
  playerIcon: { on: false, image: '' },
  crosshair: {
    on: false,
    image: '',
    imageSize: 32,
    marker: {
      shape: 'cross',
      length: 7,
      thickness: 2,
      gap: 4,
      dot: 0,
      outline: 1,
      color: MARKER_START_COLOR,
      opacity: 1,
    },
  },
  hitmarker: {
    on: false,
    image: '',
    imageSize: 40,
    marker: {
      shape: 'x',
      length: 8,
      thickness: 3,
      gap: 3,
      dot: 0,
      outline: 1,
      color: HITMARKER_START_COLOR,
      opacity: 1,
    },
    offsetX: 0,
    offsetY: 0,
  },
  killStreak: { on: false, pack: '', volume: 0.3, banners: true, variants: {} },
  soundpacks: { on: false },
  fortnite: DEFAULT_FORTNITE,
  soundMixer: DEFAULT_SOUND_MIXER,
};

export { MARKER_PRESETS };

/** One arm, as a line the painter strokes at `thickness`. */
export interface MarkerLine {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

/**
 * Where every part of a marker goes, on a square canvas of `size`.
 *
 * Lines rather than rectangles so the X is the same arithmetic as the cross
 * instead of a special case: a diagonal arm is not an axis-aligned box, and
 * once you are stroking a line for one you may as well stroke one for both.
 */
export interface MarkerGeometry {
  /** Canvas edge, in CSS pixels. Always at least 4. */
  readonly size: number;
  /** Centre of that canvas, i.e. size / 2. */
  readonly centre: number;
  readonly lines: readonly MarkerLine[];
  /** Centre dot diameter, 0 for none. */
  readonly dot: number;
  /** Ring radius, 0 for none. */
  readonly ring: number;
  readonly thickness: number;
  readonly outline: number;
}

/** Half of root two, for the diagonal arms. */
const DIAGONAL = Math.SQRT1_2;

/** Breathing room at the edge, so an outline is never clipped by the canvas. */
const PADDING = 2;

export function markerGeometry(spec: MarkerSpec): MarkerGeometry {
  const { shape, thickness, outline } = spec;
  // Half the stroke plus the outline is how far past its own endpoint a line
  // actually paints; everything below is sized from the outside of that.
  const edge = thickness / 2 + outline + PADDING;

  if (shape === 'dot') {
    const dot = Math.max(spec.dot, 1);
    const size = Math.ceil(dot + 2 * (outline + PADDING));
    return { size, centre: size / 2, lines: [], dot, ring: 0, thickness, outline };
  }

  if (shape === 'circle') {
    const ring = Math.max(spec.length, 1);
    const size = Math.ceil(2 * (ring + edge));
    return { size, centre: size / 2, lines: [], dot: spec.dot, ring, thickness, outline };
  }

  const reach = spec.gap + spec.length;
  const size = Math.max(4, Math.ceil(2 * (reach + edge)));
  const c = size / 2;
  const lines: MarkerLine[] = [];

  if (shape === 'x') {
    // Both ends of both diagonals, so the gap is a gap in the middle rather
    // than a shorter arm on one side.
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        lines.push({
          x1: c + sx * spec.gap * DIAGONAL,
          y1: c + sy * spec.gap * DIAGONAL,
          x2: c + sx * reach * DIAGONAL,
          y2: c + sy * reach * DIAGONAL,
        });
      }
    }
  } else {
    // 't' is the cross without its top arm, which is what Krunker's own
    // "T Style" does: it is the one arm that sits in front of whatever you
    // are aiming at.
    if (shape !== 't') lines.push({ x1: c, y1: c - spec.gap, x2: c, y2: c - reach });
    lines.push({ x1: c, y1: c + spec.gap, x2: c, y2: c + reach });
    lines.push({ x1: c - spec.gap, y1: c, x2: c - reach, y2: c });
    lines.push({ x1: c + spec.gap, y1: c, x2: c + reach, y2: c });
  }

  // Zero-length arms would paint a stub of the stroke at each end, which
  // reads as a dotted box rather than as nothing.
  return {
    size,
    centre: c,
    lines: spec.length > 0 ? lines : [],
    dot: spec.dot,
    ring: 0,
    thickness,
    outline,
  };
}

/** Which controls a shape actually has. The editors hide the rest. */
export function markerUsesArms(shape: MarkerShape): boolean {
  return shape === 'cross' || shape === 't' || shape === 'x';
}
