import { ipcRenderer } from 'electron';
import { IPC, type SwapEntry, type SwapSaveResult } from '../../shared/ipc';
import { groupSkins, KNIFE_FOLDER, KNIFE_MAX, planKnife, type SwapSkin } from '../../shared/swap-skins';
import { showToast } from '../toast';
import type { TabContext } from './context';
import { pendingStrip } from './row';

/**
 * The Knives tab: knife skins through the resource swapper, and nothing else.
 *
 * Drop a knife's model, texture and icon, together or one at a time, and
 * each is renamed and filed where the game asks for it (see `planKnife`).
 * Below, one card per knife, with a button for each of its three parts:
 * green when it is there, click to replace it, and a dashed one to add a
 * part it is missing.
 *
 * It used to be every texture and any game file. Map textures and the rest
 * are still swapped if they are in the folder; this tab just does not show
 * them, which is what Open folder is for.
 *
 * The game has its models by the time the menu is up, so anything changed
 * here lands on the next reload, and the strip at the bottom says so.
 */

/** Something has changed that only a page load can apply. */
let pending = false;
/** The knife number for files that do not carry one. Kept across redraws. */
let slot = 0;

type Part = 'model' | 'texture' | 'icon';

const PARTS: readonly { readonly part: Part; readonly label: string; readonly accept: string }[] = [
  { part: 'model', label: 'Model', accept: '.obj' },
  { part: 'texture', label: 'Texture', accept: 'image/png,image/jpeg,image/webp' },
  { part: 'icon', label: 'Icon', accept: 'image/png,image/jpeg,image/webp' },
];

export function renderKnives(body: HTMLElement, ctx: TabContext): void {
  void fill(body, ctx);
}

async function fill(body: HTMLElement, ctx: TabContext): Promise<void> {
  let files: readonly SwapEntry[];
  try {
    files = (await ipcRenderer.invoke(IPC.swapperList)) as SwapEntry[];
  } catch {
    files = [];
  }
  if (!ctx.live()) return;

  const { skins } = groupSkins(files);
  const knives = skins.filter((skin) => skin.folder === KNIFE_FOLDER);
  const others = files.length - knives.reduce((n, knife) => n + knife.paths.length, 0);
  const byPath = new Map(files.map((file) => [file.path, file]));

  body.replaceChildren();
  if (!ctx.deps.getFeatures().resourceSwapper) body.append(swapperOff(ctx));
  body.append(dropZone(ctx), numberRow());

  const head = el('div', 'kn-head');
  const title = el('div', 'sect');
  title.textContent = knives.length === 0 ? 'Your knives' : `Your knives · ${knives.length}`;
  const folder = document.createElement('button');
  folder.className = 'kn-folder';
  folder.textContent = 'Open folder';
  folder.addEventListener('click', () => {
    void ipcRenderer.invoke(IPC.openFolder, 'swap');
  });
  head.append(title, folder);
  body.append(head);

  if (knives.length === 0) {
    body.append(blank('No knife skins yet. Drop one in the box above.'));
  } else {
    const grid = el('div', 'kn-cards');
    for (const knife of knives) grid.append(knifeCard(knife, byPath, ctx));
    body.append(grid);
  }

  if (others > 0) {
    const more = el('div', 'note');
    more.textContent = `${others} other swapped file${others === 1 ? '' : 's'} in your folder still appl${others === 1 ? 'ies' : 'y'}. This tab only shows knives.`;
    body.append(more);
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

function dropZone(ctx: TabContext): HTMLElement {
  const zone = el('div', 'drop kn-drop');

  const glyph = el('span', 'material-icons kn-drop-ico');
  glyph.textContent = 'upload_file';
  const big = el('span', 'big');
  big.textContent = 'Drop a knife skin';
  const small = el('span', 'small');
  small.textContent = 'its .obj model, texture and icon, all at once or one at a time · or click to browse';

  const picker = document.createElement('input');
  picker.type = 'file';
  picker.multiple = true;
  picker.accept = '.obj,image/png,image/jpeg,image/webp';
  picker.hidden = true;
  picker.addEventListener('change', () => {
    // Copy before clearing: `files` is live and `value = ''` empties it.
    const chosen = [...(picker.files ?? [])];
    picker.value = '';
    if (chosen.length > 0) dropped(chosen, ctx);
  });

  zone.append(glyph, big, small, picker);
  zone.addEventListener('click', () => picker.click());

  const over = (event: DragEvent): void => {
    if (!event.dataTransfer?.types.includes('Files')) return;
    // Refusing the drag hands the file to Chromium, which navigates to it.
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    zone.classList.add('over');
  };
  zone.addEventListener('dragenter', over);
  zone.addEventListener('dragover', over);
  zone.addEventListener('dragleave', (event) => {
    const to = event.relatedTarget;
    if (to instanceof Node && zone.contains(to)) return;
    zone.classList.remove('over');
  });
  zone.addEventListener('drop', (event) => {
    event.preventDefault();
    zone.classList.remove('over');
    const chosen = [...(event.dataTransfer?.files ?? [])];
    if (chosen.length > 0) dropped(chosen, ctx);
  });

  return zone;
}

/** The number for files named without one. */
function numberRow(): HTMLElement {
  const row = el('div', 'ctl kn-num');
  const label = el('span', 'lbl');
  label.textContent = 'Knife number';
  const input = document.createElement('input');
  input.type = 'number';
  input.className = 'line';
  input.min = '0';
  input.max = String(KNIFE_MAX);
  input.step = '1';
  input.value = String(slot);
  for (const type of ['keydown', 'keyup', 'keypress'] as const) {
    // Krunker listens on the window for its binds.
    input.addEventListener(type, (event) => event.stopPropagation());
  }
  input.addEventListener('input', () => {
    const n = Number.parseInt(input.value, 10);
    slot = Number.isInteger(n) && n >= 0 && n <= KNIFE_MAX ? n : 0;
  });
  const help = el('span', 'kn-num-help');
  help.textContent = 'Used when the files have no number in their name, like melee_0.obj does.';
  row.append(label, input, help);
  return row;
}

function dropped(files: readonly File[], ctx: TabContext): void {
  const plan = planKnife(
    files.map((file) => file.name),
    slot,
  );
  if (!plan.ok) {
    showToast(plan.problem, 3600);
    return;
  }
  void upload(
    files.map((file, i) => ({ file, as: plan.targets[i]?.path ?? file.name })),
    `Knife ${plan.slot}`,
    ctx,
  );
}

// ── what is installed ────────────────────────────────────────────────────

function knifeCard(
  knife: SwapSkin,
  byPath: ReadonlyMap<string, SwapEntry>,
  ctx: TabContext,
): HTMLElement {
  const card = el('div', 'kn-card');
  const label = `Knife ${knife.index}`;

  const preview =
    (knife.icon !== undefined ? byPath.get(knife.icon)?.preview : undefined) ??
    (knife.texture !== undefined ? byPath.get(knife.texture)?.preview : undefined) ??
    '';
  card.append(thumb(preview));

  const text = el('div', 'kn-card-txt');
  const name = el('div', 'kn-card-nm');
  name.textContent = label;
  const parts = el('div', 'kn-parts');
  for (const { part, label: partLabel, accept } of PARTS) {
    const have = knife[part];
    parts.append(partButton(part, partLabel, accept, have, knife.index, ctx));
  }
  text.append(name, parts);

  card.append(text, removeButton(knife.paths, label, ctx));
  return card;
}

/** One part of a knife: there (click to replace it) or missing (click to add it). */
function partButton(
  part: Part,
  label: string,
  accept: string,
  have: string | undefined,
  index: number,
  ctx: TabContext,
): HTMLElement {
  const button = document.createElement('button');
  button.className = have !== undefined ? 'kn-part have' : 'kn-part';
  button.textContent = have !== undefined ? `✓ ${label}` : `+ ${label}`;
  button.title = have !== undefined ? `${have} · click to replace` : `No ${label.toLowerCase()} · click to add one`;

  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = accept;
  picker.hidden = true;
  picker.addEventListener('change', () => {
    const file = picker.files?.[0];
    picker.value = '';
    if (!file) return;
    // Named for the part the button is, whatever the file is called.
    const path =
      part === 'model'
        ? `models/${KNIFE_FOLDER}/${KNIFE_FOLDER}_${index}.obj`
        : part === 'icon'
          ? `textures/${KNIFE_FOLDER}/icon_${index}.png`
          : `textures/${KNIFE_FOLDER}/${KNIFE_FOLDER}_${index}.png`;
    if (part === 'model' && !file.name.toLowerCase().endsWith('.obj')) {
      showToast("Krunker's knives are .obj models");
      return;
    }
    void upload([{ file, as: path }], `Knife ${index}`, ctx);
  });
  button.addEventListener('click', () => picker.click());

  const wrap = el('span', 'kn-part-wrap');
  wrap.append(button, picker);
  return wrap;
}

/** Two clicks, because this one takes the files with it. */
function removeButton(paths: readonly string[], label: string, ctx: TabContext): HTMLElement {
  const remove = document.createElement('button');
  remove.className = 'del kn-del';
  remove.textContent = 'Remove';
  remove.title = `Remove ${label}`;
  let armed = false;
  remove.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      remove.textContent = 'Sure?';
      remove.classList.add('armed');
      return;
    }
    void Promise.all(paths.map((p) => ipcRenderer.invoke(IPC.swapperRemove, p)))
      .then(() => {
        showToast(`Removed ${label}`);
        pending = true;
        ctx.refresh();
      })
      .catch(() => showToast(`Could not remove ${label}`));
  });
  return remove;
}

// ── writing ──────────────────────────────────────────────────────────────

/**
 * Send the bytes to main, which checks the path and writes the file.
 *
 * The page reads and main writes: a sandboxed page has no business touching
 * the filesystem.
 */
async function upload(
  items: readonly { readonly file: File; readonly as: string }[],
  what: string,
  ctx: TabContext,
): Promise<void> {
  let saved = 0;
  for (const { file, as } of items) {
    let data: Uint8Array;
    try {
      data = new Uint8Array(await file.arrayBuffer());
    } catch {
      showToast(`Could not read "${file.name}"`);
      continue;
    }
    try {
      const result = (await ipcRenderer.invoke(IPC.swapperAdd, as, data)) as SwapSaveResult;
      if (result.ok) saved++;
      else showToast(result.problem, 3400);
    } catch {
      showToast(`Could not save "${file.name}"`);
    }
  }

  if (saved > 0) {
    pending = true;
    showToast(`${what}: ${saved === 1 ? '1 file' : `${saved} files`} saved. Reload to see it.`);
  }
  ctx.refresh();
}

// ── bits ─────────────────────────────────────────────────────────────────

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
