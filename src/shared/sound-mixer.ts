/**
 * The sound mixer: one volume per kind of sound, split into yours, enemies',
 * your teammates' and everything else, plus any single sound by name.
 *
 * Based on Lombre_Blanche's soundMixer.js userscript, which needed their
 * lombreModules.js for its settings menu. Built in, it is a row in QoL
 * Features and its settings live in the client's config. This half is the
 * part with no page in it: which slider a sound belongs to, and what that
 * does to its volume. The hooks are in preload/look/sound-mixer.ts.
 *
 * HOW A SOUND IS SORTED. The game plays every sound through `window.SOUND`:
 * `play` for sounds with no place in the world (yours, hitmarkers, menus),
 * and `play3D` and friends for sounds that have one, which is other players.
 * So a gunshot through `play` is yours and through `play3D` is someone
 * else's. That is a "split" kind, with a slider in both. A positioned sound
 * from someone on your team uses the teammates slider instead.
 */

export type MixerGroup = 'mine' | 'enemy' | 'ally' | 'other';

export interface MixerKind {
  /** Stable: part of a slot id, and of the old script's storage key. */
  readonly id: string;
  readonly label: string;
  /** In both yours and enemies', by whether it was played with a position. */
  readonly split?: true;
  /** Where it goes when it is not split. */
  readonly group?: MixerGroup;
  readonly test: RegExp;
}

/** Display order. See MATCH_ORDER for the order they are tried in. */
export const MIXER_KINDS: readonly MixerKind[] = [
  { id: 'shots', label: 'Shots', split: true, test: /^(weapon_|explosion|case_|zap_)/ },
  { id: 'footsteps', label: 'Footsteps', split: true, test: /^step/ },
  { id: 'jumps', label: 'Jumps, landings', split: true, test: /^(jump_|land_|bounce_|shoe_)/ },
  { id: 'slides', label: 'Slides', split: true, test: /^slide_/ },
  /*
   * Air rushing past at speed, which is what a run of slide hops sounds like:
   * `earwind_` and `whoosh_` by their names, from the game's own sound list.
   * Once one slider with jumps and slides, so there was no turning down the
   * rush of a slide hop without losing every footstep-like cue with it.
   */
  { id: 'wind', label: 'Wind, whooshes', split: true, test: /^(earwind_|whoosh_)/ },
  { id: 'melee', label: 'Melee', split: true, test: /^(swsh_|melee_|punch_|swing_)/ },
  {
    id: 'reload_aim_equip',
    label: 'Reload, aim, equip',
    split: true,
    test: /^(reload_|aim_|melee_equip|pick_|gclick_|vcore|weapon_upgraded)|_(equip|inspect)$/,
  },
  { id: 'hitmarkers', label: 'Hitmarkers', group: 'mine', test: /^(hit_|crit_)/ },
  { id: 'kill_and_headshot', label: 'Kills, headshots', group: 'mine', test: /^(headshot_|medal_)/ },
  { id: 'damage_taken', label: 'Getting hit', group: 'enemy', test: /^takedmg_/ },
  { id: 'bullets_near_you', label: 'Bullets, impacts', group: 'enemy', test: /^(whizz_|rico_|impact_)/ },
  {
    id: 'game_mode_sounds',
    label: 'Game mode',
    group: 'other',
    test: /^(pop_|cntd_|woosh_|dom_zone_|bo_|gong_|siren_|nuke_|beep_|firesale_|instantkill_|bhop_|collect_|jug_|build_|break_|adrop_|pickup_|appear|ghost_|ring_|dial_|busy_)/,
  },
  {
    id: 'taunts_and_sprays',
    label: 'Taunts, voices',
    group: 'other',
    test: /^(taunt_|spray|cough_|fart_|egg_|scare_|dragon_|voice_|sigh_)/,
  },
  {
    id: 'menu_and_store',
    label: 'Menus, store',
    group: 'other',
    test: /^(hover_|select_|menu_|tick_|buy_|unwrap_|store|bundle_|limited_|reward|gift_|mystery_|cheer_|notif_|craft_|paper_|feed_)/,
  },
  { id: 'music_and_ambient', label: 'Music, ambient', group: 'other', test: /^(ambient_|eterno_lofi|inspect_idol|inspect_monte)/ },
  { id: 'everything_else', label: 'Everything else', group: 'other', test: /./ },
];

/**
 * The order kinds are tried in. Reload, aim and equip first, because names
 * like `weapon_upgraded` and `melee_equip` would otherwise land in shots or
 * melee. The first match wins.
 */
const MATCH_ORDER: readonly MixerKind[] = [
  ...MIXER_KINDS.filter((kind) => kind.id === 'reload_aim_equip'),
  ...MIXER_KINDS.filter((kind) => kind.id !== 'reload_aim_equip'),
];

/** The one slider teammates get: everything they make. */
export const ALLY_KIND = 'all';

/** A slider: `<group>.<kind>`, e.g. `mine.shots`, `enemy.footsteps`, `ally.all`. */
export type MixerSlot = string;

export function slotId(group: MixerGroup, kind: string): MixerSlot {
  return `${group}.${kind}`;
}

/** Every slider, by group, in the order the editor shows them. */
export const MIXER_SLOTS: Readonly<Record<MixerGroup, readonly { slot: MixerSlot; label: string }[]>> = {
  mine: MIXER_KINDS.filter((k) => k.split === true || k.group === 'mine').map((k) => ({
    slot: slotId('mine', k.id),
    label: k.label,
  })),
  enemy: MIXER_KINDS.filter((k) => k.split === true || k.group === 'enemy').map((k) => ({
    slot: slotId('enemy', k.id),
    label: k.label,
  })),
  ally: [{ slot: slotId('ally', ALLY_KIND), label: 'Everything' }],
  other: MIXER_KINDS.filter((k) => k.group === 'other').map((k) => ({
    slot: slotId('other', k.id),
    label: k.label,
  })),
};

const ALL_SLOTS: ReadonlySet<MixerSlot> = new Set(
  Object.values(MIXER_SLOTS).flatMap((slots) => slots.map((s) => s.slot)),
);

/** The movement slider that was split into MOVEMENT_KINDS. */
const RETIRED_MOVEMENT = 'jump_land_slide';
const MOVEMENT_KINDS = ['jumps', 'slides', 'wind'] as const;

/** One sound by name, or every sound whose name starts with it when it ends in `*`. */
export interface MixerRule {
  readonly name: string;
  /** 0 to MIXER_MAX. */
  readonly volume: number;
}

export interface SoundMixerConfig {
  readonly on: boolean;
  /**
   * 0 to MIXER_MAX per slot. A slot with no entry is at 1, as Krunker plays it. Kept sparse, so a
   * config only says what was actually moved, and a slider added later
   * starts at full rather than at whatever a missing number reads as.
   */
  readonly volumes: Readonly<Record<MixerSlot, number>>;
  /** Single sounds. These win over every slider. */
  readonly rules: readonly MixerRule[];
  /** List the sounds playing on screen, to find the name of one. */
  readonly showNames: boolean;
}

export const DEFAULT_SOUND_MIXER: SoundMixerConfig = {
  on: false,
  volumes: {},
  rules: [],
  showNames: false,
};

/**
 * How far a slider goes: 1000%.
 *
 * Up to 100% is the volume the game asks for, scaled. Past that is a boost,
 * which cannot go through the game: it hands the volume to Howler, whose
 * volume() quietly ignores anything over 1. So a boost is applied to the
 * sound's own Web Audio gain node once the game has started it, which takes
 * any value, and sits after the 3D panner, so a boosted enemy is louder and
 * still placed in the world. See preload/look/sound-mixer.ts.
 */
export const MIXER_MAX = 10;
/** What a slider with no entry is at: the sound as Krunker plays it. */
export const MIXER_FULL = 1;
/** Rules past this many are dropped. Plenty for any real use. */
export const MAX_RULES = 64;
/** A sound name, optionally ending in `*`. Krunker's are lowercase letters, digits and `_`. */
const RULE_NAME = /^[A-Za-z0-9_.-]{1,64}\*?$/;

export function isRuleName(value: unknown): value is string {
  return typeof value === 'string' && RULE_NAME.test(value);
}

function volume(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.min(MIXER_MAX, Math.max(0, value));
}

/** Clean a config that came off disk or out of the page. */
export function normaliseSoundMixer(value: unknown): SoundMixerConfig {
  const raw = (value !== null && typeof value === 'object' ? value : {}) as Partial<
    Record<keyof SoundMixerConfig, unknown>
  >;

  const volumes: Record<MixerSlot, number> = {};
  if (raw.volumes !== null && typeof raw.volumes === 'object' && !Array.isArray(raw.volumes)) {
    const given = { ...(raw.volumes as Record<string, unknown>) };
    // One slider became three: each starts where the one it came from was.
    for (const group of ['mine', 'enemy']) {
      const old = given[`${group}.${RETIRED_MOVEMENT}`];
      if (old === undefined) continue;
      for (const kind of MOVEMENT_KINDS) given[`${group}.${kind}`] ??= old;
    }
    for (const [slot, v] of Object.entries(given)) {
      const clean = volume(v);
      // Full is what a missing entry means already.
      if (ALL_SLOTS.has(slot) && clean !== null && clean !== MIXER_FULL) volumes[slot] = clean;
    }
  }

  const rules: MixerRule[] = [];
  const seen = new Set<string>();
  if (Array.isArray(raw.rules)) {
    for (const entry of raw.rules as unknown[]) {
      if (rules.length >= MAX_RULES) break;
      if (entry === null || typeof entry !== 'object') continue;
      const { name, volume: v } = entry as { name?: unknown; volume?: unknown };
      const clean = volume(v);
      if (!isRuleName(name) || clean === null || seen.has(name)) continue;
      seen.add(name);
      rules.push({ name, volume: clean });
    }
  }

  return {
    on: raw.on === true,
    volumes,
    rules,
    showNames: raw.showNames === true,
  };
}

/** Which slider a sound is under, ignoring teammates and rules. */
export function slotFor(name: string, positioned: boolean): MixerSlot {
  for (const kind of MATCH_ORDER) {
    if (!kind.test.test(name)) continue;
    if (kind.split === true) return slotId(positioned ? 'enemy' : 'mine', kind.id);
    return slotId(kind.group ?? 'other', kind.id);
  }
  return slotId('other', 'everything_else');
}

/** What decided a sound's volume: a rule, or a slider. */
export interface MixerAnswer {
  /** 1 leaves it alone. */
  readonly factor: number;
  /** The rule's name, or the slot. */
  readonly by: string;
  readonly rule: boolean;
}

/**
 * How loud one sound plays, as a factor of what the game asked for.
 *
 * A rule for the exact name wins, then the longest matching `*` rule, then
 * the teammates slider for a teammate's sound, then the sound's own slider.
 */
export function mixerAnswer(
  name: string,
  positioned: boolean,
  ally: boolean,
  config: SoundMixerConfig,
): MixerAnswer {
  let prefix: MixerRule | null = null;
  for (const rule of config.rules) {
    if (rule.name === name) return { factor: rule.volume, by: rule.name, rule: true };
    if (
      rule.name.endsWith('*') &&
      name.startsWith(rule.name.slice(0, -1)) &&
      (prefix === null || rule.name.length > prefix.name.length)
    ) {
      prefix = rule;
    }
  }
  if (prefix !== null) return { factor: prefix.volume, by: prefix.name, rule: true };

  const slot = ally && positioned ? slotId('ally', ALLY_KIND) : slotFor(name, positioned);
  return { factor: config.volumes[slot] ?? MIXER_FULL, by: slot, rule: false };
}

/**
 * A sound's own volume argument times the mixer's factor.
 *
 * The game reads that argument as `volume || 1`, so 0 is full rather than
 * silent: muted is a volume too small to hear instead.
 */
export const MIXER_MUTED = 0.0001;

export function mixedVolume(passed: unknown, factor: number): number {
  const base = typeof passed === 'number' && passed > 0 ? passed : 1;
  if (factor <= 0) return MIXER_MUTED;
  // A boost leaves the game's own volume alone and is added after; see MIXER_MAX.
  if (factor >= 1) return base;
  return Math.max(MIXER_MUTED, base * factor);
}

/** A slot's label for people: "Your shots", "Teammates", "Menus, store". */
export function slotLabel(slot: MixerSlot): string {
  const [group, kind] = slot.split('.');
  const entry = MIXER_SLOTS[group as MixerGroup]?.find((s) => s.slot === slot);
  const label = entry?.label ?? kind ?? slot;
  if (group === 'mine') return `Your ${label.toLowerCase()}`;
  if (group === 'enemy') return `Enemy ${label.toLowerCase()}`;
  if (group === 'ally') return 'Teammates';
  return label;
}

// ── the old userscript's settings ──

/** Where soundMixer.js kept its settings: `lombre_sound_mixer_<group>__<kind>`. */
export const LEGACY_PREFIX = 'lombre_sound_mixer_';

const LEGACY_GROUP: Readonly<Record<MixerGroup, string>> = {
  mine: 'my_sounds',
  enemy: 'enemy_sounds',
  ally: 'ally_sounds',
  other: 'other_sounds',
};

/**
 * Turn soundMixer.js's saved settings into a config. `read` is localStorage
 * by key, raw. Its volumes were percentages and went to 200; past 100 is
 * full here, which is what they sounded like anyway for most sounds.
 */
export function fromLegacy(read: (key: string) => string | null): SoundMixerConfig {
  const parse = (key: string): unknown => {
    const raw = read(LEGACY_PREFIX + key);
    if (raw === null) return undefined;
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      return undefined;
    }
  };
  const percent = (value: unknown): number | null => {
    const n = typeof value === 'string' ? Number.parseFloat(value) : value;
    return typeof n === 'number' && Number.isFinite(n) ? n / 100 : null;
  };

  const volumes: Record<MixerSlot, number> = {};
  for (const [group, slots] of Object.entries(MIXER_SLOTS) as [MixerGroup, typeof MIXER_SLOTS.mine][]) {
    for (const { slot } of slots) {
      const kind = slot.slice(group.length + 1);
      const legacyKind =
        group === 'ally'
          ? 'all_ally_sounds'
          : (MOVEMENT_KINDS as readonly string[]).includes(kind)
            ? RETIRED_MOVEMENT
            : kind;
      const v = percent(parse(`${LEGACY_GROUP[group]}__${legacyKind}`));
      if (v !== null) volumes[slot] = v;
    }
  }

  const rules: MixerRule[] = [];
  const custom = parse('other_sounds__custom_sounds');
  if (custom !== null && typeof custom === 'object' && !Array.isArray(custom)) {
    for (const [name, value] of Object.entries(custom as Record<string, unknown>)) {
      const v = percent(value);
      if (v !== null) rules.push({ name, volume: v });
    }
  }

  return normaliseSoundMixer({
    on: parse('status') !== false,
    volumes,
    rules,
    showNames: parse('other_sounds__show_sound_names') === true,
  });
}
