import { ipcRenderer } from 'electron';
import { IPC, type KnifeAdd, type KnifeInfo, type KnivesResult } from '../../shared/ipc';
import { isKnifeSlot, KNIFE_MAX, sortKnifeDrop, type KnifePart } from '../../shared/swap-skins';
import { showToast } from '../toast';
import type { TabContext } from './context';
import { pendingStrip } from './row';

/**
 * The Knives tab: a library of knife skins.
 *
 * Every drop on the big box is a new knife, saved on its own, so adding one
 * never loses another. A knife is "in use" when its files are in the swap
 * folder on its knife number (the in-game knife it replaces); only one can
 * be on a number at a time, so using one puts the other away, still listed
 * here with a Use button.
 *
 * Each card takes a drop too, which replaces that knife's parts, and has a
 * button per part, its name and its knife number to edit in place.
 *
 * The game has its models by the time the menu is up, so anything changed
 * here lands on the next reload, and the strip at the bottom says so.
 */

/** Something has changed that only a page load can apply. */
let pending = false;

const PARTS: readonly { readonly part: KnifePart; readonly label: string; readonly accept: string }[] = [
  { part: 'model', label: 'Model', accept: '.obj' },
  { part: 'texture', label: 'Texture', accept: 'image/png,image/jpeg,image/webp' },
  { part: 'icon', label: 'Icon', accept: 'image/png,image/jpeg,image/webp' },
];

const ACCEPT = '.obj,image/png,image/jpeg,image/webp';

export function renderKnives(body: HTMLElement, ctx: TabContext): void {
  void fill(body, ctx);
}

async function fill(body: HTMLElement, ctx: TabContext): Promise<void> {
  let knives: readonly KnifeInfo[];
  try {
    knives = (await ipcRenderer.invoke(IPC.knivesList)) as KnifeInfo[];
  } catch {
    knives = [];
  }
  if (!ctx.live()) return;

  body.replaceChildren();
  if (!ctx.deps.getFeatures().resourceSwapper) body.append(swapperOff(ctx));
  body.append(dropZone(knives, ctx));

  const head = el('div', 'kn-head');
  const title = el('div', 'sect');
  const using = knives.filter((k) => k.active).length;
  title.textContent =
    knives.length === 0 ? 'Your knives' : `Your knives · ${knives.length} saved, ${using} in use`;
  const folder = document.createElement('button');
  folder.className = 'kn-folder';
  folder.textContent = 'Open swap folder';
  folder.addEventListener('click', () => {
    void ipcRenderer.invoke(IPC.openFolder, 'swap');
  });
  head.append(title, folder);
  body.append(head);

  if (knives.length === 0) {
    body.append(blank('No knives yet. Drop one in the box above.'));
  } else {
    const help = el('div', 'note kn-help');
    help.textContent =
      'Knife # is the in-game knife a skin goes on: equip that knife to see it. One skin per knife # at a time; using another puts the first away, and it stays here.';
    body.append(help);
    const grid = el('div', 'kn-cards');
    for (const knife of knives) grid.append(knifeCard(knife, knives, ctx));
    body.append(grid);
  }

  if (pending) {
    body.append(
      pendingStrip('The game loads knife models with the page, so this takes a reload.', () => {
        pending = false;
        ctx.deps.reload();
      }),
    );
  }
}

// ── top ──────────────────────────────────────────────────────────────────

/** Only when it matters: nothing on this tab is used while the swapper is off. */
function swapperOff(ctx: TabContext): HTMLElement {
  const strip = el('div', 'pend');
  const text = el('div', 'txt');
  text.textContent = 'The resource swapper is off, so these knives are not used.';
  const on = document.createElement('button');
  on.textContent = 'Turn it on';
  on.addEventListener('click', () => {
    ctx.deps.patchFeatures({ resourceSwapper: true });
    pending = true;
    ctx.refresh();
  });
  strip.append(text, on);
  return strip;
}

function dropZone(knives: readonly KnifeInfo[], ctx: TabContext): HTMLElement {
  const zone = el('div', 'drop kn-drop');

  const glyph = el('span', 'material-icons kn-drop-ico');
  glyph.textContent = 'add_circle_outline';
  const big = el('span', 'big');
  big.textContent = 'Add a knife';
  const small = el('span', 'small');
  small.textContent =
    'drop its .obj model, texture and icon together, or click to browse · each drop is saved as a new knife';

  const picker = filePicker(ACCEPT, true, (files) => void addKnife(files, knives, ctx));
  zone.append(glyph, big, small, picker);
  zone.addEventListener('click', () => picker.click());
  dropTarget(zone, (files) => void addKnife(files, knives, ctx));
  return zone;
}

/**
 * The knife number for a new knife: the one in its file names, else the
 * number of the knife used most recently, which is the one someone trying
 * out skins is wearing, else 0.
 */
function defaultSlot(fromFiles: number | null, knives: readonly KnifeInfo[]): number {
  if (fromFiles !== null) return fromFiles;
  const latest = knives.filter((k) => k.active).sort((a, b) => b.added - a.added)[0];
  return latest?.slot ?? 0;
}

async function addKnife(files: readonly File[], knives: readonly KnifeInfo[], ctx: TabContext): Promise<void> {
  const drop = sortKnifeDrop(files.map((f) => f.name));
  if (!drop.ok) {
    showToast(drop.problem, 3600);
    return;
  }
  const parts: { -readonly [K in KnifePart]?: Uint8Array } = {};
  for (const { index, part } of drop.parts) {
    const file = files[index];
    if (!file) continue;
    const data = await read(file);
    if (!data) return;
    parts[part] = data;
  }
  const input: KnifeAdd = { name: drop.name, slot: defaultSlot(drop.slot, knives), parts };
  await send(IPC.knivesAdd, [input], ctx);
}

// ── a knife ──────────────────────────────────────────────────────────────

function knifeCard(knife: KnifeInfo, knives: readonly KnifeInfo[], ctx: TabContext): HTMLElement {
  const card = el('div', knife.active ? 'kn-card on' : 'kn-card');
  card.title = 'Drop files here to replace this knife’s parts';
  dropTarget(card, (files) => void replaceParts(knife, files, ctx));

  card.append(thumb(knife.preview ?? ''));

  const text = el('div', 'kn-card-txt');

  const name = document.createElement('input');
  name.className = 'line kn-card-nm';
  name.value = knife.name;
  name.maxLength = 40;
  name.spellcheck = false;
  name.title = 'Click to rename';
  quiet(name);
  name.addEventListener('change', () => {
    const value = name.value.trim();
    if (value === '' || value === knife.name) {
      name.value = knife.name;
      return;
    }
    void send(IPC.knivesUpdate, [knife.id, { name: value }], ctx, false);
  });

  const meta = el('div', 'kn-meta');
  const badge = el('span', knife.active ? 'kn-badge on' : 'kn-badge');
  badge.textContent = knife.active ? 'In use' : 'Saved';
  const on = el('span', 'kn-on');
  on.textContent = 'on knife #';
  const slot = document.createElement('input');
  slot.type = 'number';
  slot.className = 'line kn-slot';
  slot.min = '0';
  slot.max = String(KNIFE_MAX);
  slot.step = '1';
  slot.value = String(knife.slot);
  slot.title = 'The in-game knife this skin replaces';
  quiet(slot);
  slot.addEventListener('change', () => {
    const n = Number.parseInt(slot.value, 10);
    if (!isKnifeSlot(n)) {
      slot.value = String(knife.slot);
      showToast('That is not a knife number');
      return;
    }
    if (n === knife.slot) return;
    void send(IPC.knivesUpdate, [knife.id, { slot: n }], ctx, knife.active);
  });
  meta.append(badge, on, slot);

  const clash = knife.active
    ? undefined
    : knives.find((k) => k.active && k.id !== knife.id && k.slot === knife.slot);
  if (clash) {
    const note = el('span', 'kn-clash');
    note.textContent = `· "${clash.name}" is on it`;
    meta.append(note);
  }

  const parts = el('div', 'kn-parts');
  for (const { part, label, accept } of PARTS) parts.append(partButton(knife, part, label, accept, ctx));

  text.append(name, meta, parts);

  const actions = el('div', 'kn-actions');
  const toggle = document.createElement('button');
  toggle.className = knife.active ? 'kn-use' : 'kn-use go';
  toggle.textContent = knife.active ? 'Put away' : 'Use';
  toggle.title = knife.active
    ? 'Back to the game’s own knife. The skin stays here.'
    : clash
      ? `Use this in place of "${clash.name}"`
      : `Use this on knife #${knife.slot}`;
  toggle.addEventListener('click', () => {
    void send(knife.active ? IPC.knivesStop : IPC.knivesUse, [knife.id], ctx);
  });
  actions.append(toggle, removeButton(knife, ctx));

  card.append(text, actions);
  return card;
}

/** One part of a knife: there (click to replace it) or missing (click to add it). */
function partButton(knife: KnifeInfo, part: KnifePart, label: string, accept: string, ctx: TabContext): HTMLElement {
  const have = knife[part];
  const button = document.createElement('button');
  button.className = have ? 'kn-part have' : 'kn-part';
  button.textContent = have ? `✓ ${label}` : `+ ${label}`;
  button.title = have ? `Click to replace the ${label.toLowerCase()}` : `No ${label.toLowerCase()} · click to add one`;

  const picker = filePicker(accept, false, ([file]) => {
    if (!file) return;
    if (part === 'model' && !file.name.toLowerCase().endsWith('.obj')) {
      showToast("Krunker's knives are .obj models");
      return;
    }
    void setPart(knife, part, file, ctx);
  });
  button.addEventListener('click', () => picker.click());

  const wrap = el('span', 'kn-part-wrap');
  wrap.append(button, picker);
  return wrap;
}

/** Files dropped on a card: each goes in as the part it looks like. */
async function replaceParts(knife: KnifeInfo, files: readonly File[], ctx: TabContext): Promise<void> {
  const drop = sortKnifeDrop(files.map((f) => f.name));
  if (!drop.ok) {
    showToast(drop.problem, 3600);
    return;
  }
  for (const { index, part } of drop.parts) {
    const file = files[index];
    if (file) await setPart(knife, part, file, ctx, false);
  }
  ctx.refresh();
}

async function setPart(knife: KnifeInfo, part: KnifePart, file: File, ctx: TabContext, redraw = true): Promise<void> {
  const data = await read(file);
  if (!data) return;
  await send(IPC.knivesPart, [knife.id, part, data], ctx, knife.active, redraw);
}

/** Two clicks, because this one deletes the files. */
function removeButton(knife: KnifeInfo, ctx: TabContext): HTMLElement {
  const remove = document.createElement('button');
  remove.className = 'del kn-del';
  remove.textContent = 'Delete';
  remove.title = `Delete "${knife.name}" from your library`;
  let armed = false;
  remove.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      remove.textContent = 'Sure?';
      remove.classList.add('armed');
      return;
    }
    void send(IPC.knivesRemove, [knife.id], ctx, knife.active);
  });
  return remove;
}

// ── talking to main ──────────────────────────────────────────────────────

/**
 * Ask main to make a change, say how it went, and redraw.
 *
 * `reload` is whether a success changes what the game loads, which is what
 * the reload strip is for.
 */
async function send(
  channel: string,
  args: readonly unknown[],
  ctx: TabContext,
  reload = true,
  redraw = true,
): Promise<void> {
  try {
    const result = (await ipcRenderer.invoke(channel, ...args)) as KnivesResult;
    if (result.ok && reload) pending = true;
    if (result.message !== '') showToast(result.message, result.ok ? 2600 : 3600);
  } catch {
    showToast('Could not save that');
  }
  if (redraw) ctx.refresh();
}

/** The page reads and main writes: a sandboxed page has no business touching the filesystem. */
async function read(file: File): Promise<Uint8Array | null> {
  try {
    return new Uint8Array(await file.arrayBuffer());
  } catch {
    showToast(`Could not read "${file.name}"`);
    return null;
  }
}

// ── bits ─────────────────────────────────────────────────────────────────

function filePicker(accept: string, multiple: boolean, onPick: (files: File[]) => void): HTMLInputElement {
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.multiple = multiple;
  picker.accept = accept;
  picker.hidden = true;
  picker.addEventListener('click', (event) => event.stopPropagation());
  picker.addEventListener('change', () => {
    // Copy before clearing: `files` is live and `value = ''` empties it.
    const chosen = [...(picker.files ?? [])];
    picker.value = '';
    if (chosen.length > 0) onPick(chosen);
  });
  return picker;
}

function dropTarget(node: HTMLElement, onDrop: (files: File[]) => void): void {
  const over = (event: DragEvent): void => {
    if (!event.dataTransfer?.types.includes('Files')) return;
    // Refusing the drag hands the file to Chromium, which navigates to it.
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'copy';
    node.classList.add('over');
  };
  node.addEventListener('dragenter', over);
  node.addEventListener('dragover', over);
  node.addEventListener('dragleave', (event) => {
    const to = event.relatedTarget;
    if (to instanceof Node && node.contains(to)) return;
    node.classList.remove('over');
  });
  node.addEventListener('drop', (event) => {
    event.preventDefault();
    event.stopPropagation();
    node.classList.remove('over');
    const chosen = [...(event.dataTransfer?.files ?? [])];
    if (chosen.length > 0) onDrop(chosen);
  });
}

/** Krunker listens on the window for its binds; typing a name is not a bind. */
function quiet(input: HTMLInputElement): void {
  for (const type of ['keydown', 'keyup', 'keypress'] as const) {
    input.addEventListener(type, (event) => {
      event.stopPropagation();
      if (type === 'keydown' && event.key === 'Enter') input.blur();
    });
  }
}

function el(tag: string, className: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

function blank(text: string): HTMLElement {
  const node = el('div', 'kn-blank');
  node.textContent = text;
  return node;
}

function thumb(src: string): HTMLElement {
  if (src === '') {
    const glyph = el('span', 'material-icons kn-thumb kn-thumb-ico');
    glyph.textContent = 'hardware';
    return glyph;
  }
  const img = document.createElement('img');
  img.className = 'kn-thumb';
  img.src = src;
  img.alt = '';
  return img;
}
