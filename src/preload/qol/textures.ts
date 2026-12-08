import { ipcRenderer } from 'electron';
import { KRUNKER_LOOK } from '../../krunker/constants';
import { IPC, type SwapEntry, type SwapSaveResult } from '../../shared/ipc';
import { groupSkins, isSkinDrop, planSkin, type SwapSkin } from '../../shared/swap-skins';
import { showToast } from '../toast';
import type { TabContext } from './context';
import { pendingStrip } from './row';

/**
 * The Textures tab: the resource swapper, on screen.
 *
 * Laid out around the one thing people come here to do, which is drop a
 * file in. One drop zone takes everything and works out what it was given:
 * a model or an item icon makes it a skin, filed into models/<item>/ and
 * textures/<item>/ the way the game asks for them (see shared/swap-skins.ts);
 * anything else keeps its own name at the swap root. The two overrides that
 * decision occasionally needs sit behind Advanced, out of the way.
 *
 * Below it, what is installed: skins as cards with their own icon, the
 * game's map textures as tiles you click to replace, and a short list of
 * whatever else is in the folder.
 *
 * The game has its textures by the time the menu is up, so anything changed
 * here lands on the next reload, and the strip at the bottom says so.
 */

/** Something has changed that only a page load can apply. */
let pending = false;
/** Kept open across redraws once somebody has opened it. */
let advancedOpen = false;

/** The path the swapper matches, from one of the game's asset URLs. */
function assetPath(url: string): string {
  return new URL(url).pathname.replace(/^\/+/, '').toLowerCase();
}

export function renderTextures(body: HTMLElement, ctx: TabContext): void {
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

  body.replaceChildren();
  body.append(header(ctx), dropArea(ctx));

  const { skins, loose } = groupSkins(files);
  const byPath = new Map(files.map((file) => [file.path, file]));

  body.append(section(`Skins · ${skins.length}`));
  if (skins.length === 0) {
    body.append(blank('Nothing yet. Drop a skin’s .obj and .png files above.'));
  } else {
    const grid = el('div', 'tx-cards');
    for (const skin of skins) grid.append(skinCard(skin, byPath, ctx));
    body.append(grid);
  }

  body.append(section('Map textures'));
  const tiles = el('div', 'tx-tiles');
  for (const texture of KRUNKER_LOOK.previewTextures) {
    tiles.append(mapTile(texture.name, texture.url, byPath, ctx));
  }
  body.append(tiles);

  const slots = new Set(KRUNKER_LOOK.previewTextures.map((t) => assetPath(t.url)));
  const rest = loose.filter((file) => !slots.has(file.path));
  if (rest.length > 0) {
    body.append(section(`Other files · ${rest.length}`));
    const list = el('div', 'tx-list');
    for (const file of rest) list.append(fileLine(file, ctx));
    body.append(list);
  }

  if (pending) {
    body.append(
      pendingStrip('The game loaded its textures with the page, so this takes a reload.', () => {
        pending = false;
        ctx.deps.reload();
      }),
    );
  }
}

// ── top ──────────────────────────────────────────────────────────────────

/** The swapper's own switch and the folder, on one line. */
function header(ctx: TabContext): HTMLElement {
  const on = ctx.deps.getFeatures().resourceSwapper;
  const bar = el('div', 'tx-head');

  const label = el('div', 'tx-head-txt');
  label.textContent = on ? 'Resource swapper' : 'Resource swapper is off, nothing here is used';
  label.classList.toggle('off', !on);

  const folder = document.createElement('button');
  folder.textContent = 'Open folder';
  folder.addEventListener('click', () => {
    void ipcRenderer.invoke(IPC.openFolder, 'swap');
  });

  const toggle = document.createElement('button');
  toggle.className = on ? 'sw on' : 'sw';
  toggle.textContent = on ? 'ON' : 'OFF';
  toggle.addEventListener('click', () => {
    ctx.deps.patchFeatures({ resourceSwapper: !ctx.deps.getFeatures().resourceSwapper });
    pending = true;
    ctx.refresh();
  });

  bar.append(label, folder, toggle);
  return bar;
}

/** The drop zone, with the rarely needed overrides tucked under it. */
function dropArea(ctx: TabContext): HTMLElement {
  const wrap = el('div', 'tx-drop-wrap');

  const folderBox = textBox('Item folder for a skin, e.g. melee');
  const nameBox = textBox('Save one file as, e.g. textures/wall_0.png');

  const zone = dropZone((picked) => {
    const names = picked.map((file) => file.name);

    if (isSkinDrop(names) || folderBox.value.trim() !== '') {
      const plan = planSkin(names, folderBox.value);
      if (!plan.ok) {
        showToast(plan.problem, 3400);
        advancedOpen = true;
        ctx.refresh();
        return;
      }
      void upload(
        picked.map((file, i) => ({ file, as: plan.targets[i]?.path ?? file.name })),
        ctx,
      );
      return;
    }

    const typed = nameBox.value.trim();
    if (typed !== '' && picked.length > 1) {
      showToast('A typed name can only go on one file at a time');
      return;
    }
    void upload(
      picked.map((file) => ({ file, as: typed !== '' ? typed : file.name })),
      ctx,
    );
  });

  const more = document.createElement('button');
  more.className = 'tx-more';
  const panel = el('div', 'tx-adv');
  const paint = (): void => {
    panel.hidden = !advancedOpen;
    more.textContent = advancedOpen ? 'Advanced ▴' : 'Advanced ▾';
  };
  panel.append(folderBox, nameBox);
  more.addEventListener('click', () => {
    advancedOpen = !advancedOpen;
    paint();
  });
  paint();

  wrap.append(zone, more, panel);
  return wrap;
}

function dropZone(onFiles: (files: File[]) => void): HTMLElement {
  const zone = el('div', 'drop tx-drop');

  const glyph = el('span', 'material-icons tx-drop-ico');
  glyph.textContent = 'upload_file';
  const big = el('span', 'big');
  big.textContent = 'Drop skins or textures';
  const small = el('span', 'small');
  small.textContent = 'a skin’s .obj + .png + icon, or any game file · or click to browse';

  const picker = document.createElement('input');
  picker.type = 'file';
  picker.multiple = true;
  picker.hidden = true;
  picker.addEventListener('change', () => {
    // Copy before clearing: `files` is live and `value = ''` empties it.
    const chosen = [...(picker.files ?? [])];
    picker.value = '';
    if (chosen.length > 0) onFiles(chosen);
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
    if (chosen.length > 0) onFiles(chosen);
  });

  return zone;
}

// ── what is installed ────────────────────────────────────────────────────

/** One skin: its icon, its name, which parts it has, and one delete. */
function skinCard(
  skin: SwapSkin,
  byPath: ReadonlyMap<string, SwapEntry>,
  ctx: TabContext,
): HTMLElement {
  const card = el('div', 'tx-card');

  const preview =
    (skin.icon !== undefined ? byPath.get(skin.icon)?.preview : undefined) ??
    (skin.texture !== undefined ? byPath.get(skin.texture)?.preview : undefined) ??
    '';
  card.append(thumb(preview, 'category'));

  const text = el('div', 'tx-card-txt');
  const name = el('div', 'tx-card-nm');
  const label = `${skin.folder.charAt(0).toUpperCase()}${skin.folder.slice(1)} ${skin.index}`;
  name.textContent = label;

  const parts = el('div', 'tx-parts');
  const pieces: [string, string | undefined][] = [
    ['model', skin.model],
    ['texture', skin.texture],
    ['icon', skin.icon],
  ];
  for (const [part, has] of pieces) {
    const chip = el('span', has !== undefined ? 'tx-chip have' : 'tx-chip');
    chip.textContent = part;
    chip.title = has ?? `No ${part}`;
    parts.append(chip);
  }
  text.append(name, parts);

  card.append(text, removeButton(skin.paths, ctx, label));
  return card;
}

/** One of the game's own textures: click to replace, ✕ to put it back. */
function mapTile(
  label: string,
  url: string,
  byPath: ReadonlyMap<string, SwapEntry>,
  ctx: TabContext,
): HTMLElement {
  const path = assetPath(url);
  const mine = byPath.get(path);

  const tile = el('div', mine ? 'tx-tile swapped' : 'tx-tile');
  tile.title = mine ? `${path} · yours, click to change` : `${path} · click to replace`;

  const face = document.createElement('img');
  face.className = 'tx-tile-img';
  face.src = mine?.preview ?? url;
  face.alt = '';

  const name = el('div', 'tx-tile-nm');
  name.textContent = label;

  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = 'image/png,image/jpeg,image/webp,image/gif';
  picker.hidden = true;
  picker.addEventListener('change', () => {
    const chosen = [...(picker.files ?? [])];
    picker.value = '';
    const file = chosen[0];
    if (file) void upload([{ file, as: path }], ctx);
  });
  picker.addEventListener('click', (event) => event.stopPropagation());

  tile.append(face, name, picker);
  tile.addEventListener('click', () => picker.click());

  if (mine) {
    const reset = removeButton(path, ctx, label);
    reset.classList.add('tx-tile-del');
    tile.append(reset);
  }
  return tile;
}

function fileLine(file: SwapEntry, ctx: TabContext): HTMLElement {
  const line = el('div', 'tx-line');

  const glyph = el('span', 'material-icons tx-line-ico');
  glyph.textContent = /\.(mp3|ogg|wav)$/.test(file.path)
    ? 'music_note'
    : /\.(obj|glb|gltf)$/.test(file.path)
      ? 'view_in_ar'
      : 'image';

  const name = el('div', 'tx-line-nm');
  name.textContent = file.path;
  const size = el('div', 'tx-line-sz');
  size.textContent = kilobytes(file.bytes);

  line.append(glyph, name, size, removeButton(file.path, ctx));
  return line;
}

/** Two clicks, because this one takes the files with it. */
function removeButton(
  path: string | readonly string[],
  ctx: TabContext,
  label?: string,
): HTMLElement {
  const paths = typeof path === 'string' ? [path] : path;
  const what = label ?? paths[0] ?? '';
  const remove = document.createElement('button');
  remove.className = 'del';
  remove.textContent = '✕';
  remove.title = `Delete ${what}`;
  let armed = false;
  remove.addEventListener('click', (event) => {
    // Tiles open a picker on click; deleting must not also do that.
    event.stopPropagation();
    if (!armed) {
      armed = true;
      remove.textContent = 'Delete?';
      remove.classList.add('armed');
      return;
    }
    void Promise.all(paths.map((p) => ipcRenderer.invoke(IPC.swapperRemove, p)))
      .then(() => {
        showToast(`Removed "${what}"`);
        pending = true;
        ctx.refresh();
      })
      .catch(() => showToast(`Could not remove "${what}"`));
  });
  return remove;
}

// ── writing ──────────────────────────────────────────────────────────────

/**
 * Send the bytes to main, which checks the path and writes the file.
 *
 * The page reads and main writes, the same split as userscripts: a sandboxed
 * page has no business touching the filesystem.
 */
async function upload(
  items: readonly { readonly file: File; readonly as: string }[],
  ctx: TabContext,
): Promise<void> {
  const saved: string[] = [];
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
      if (result.ok) saved.push(as);
      else showToast(result.problem, 3400);
    } catch {
      showToast(`Could not save "${file.name}"`);
    }
  }

  const first = saved[0];
  if (first !== undefined) {
    pending = true;
    showToast(saved.length === 1 ? `Swapped "${first}"` : `Swapped ${saved.length} files`);
  }
  ctx.refresh();
}

// ── bits ─────────────────────────────────────────────────────────────────

function el(tag: string, className: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

function section(text: string): HTMLElement {
  const node = el('div', 'sect');
  node.textContent = text;
  return node;
}

function blank(text: string): HTMLElement {
  const node = el('div', 'tx-blank');
  node.textContent = text;
  return node;
}

function thumb(src: string, fallbackIcon: string): HTMLElement {
  if (src === '') {
    const glyph = el('span', 'material-icons tx-thumb tx-thumb-ico');
    glyph.textContent = fallbackIcon;
    return glyph;
  }
  const img = document.createElement('img');
  img.className = 'tx-thumb';
  img.src = src;
  img.alt = '';
  return img;
}

function textBox(placeholder: string): HTMLInputElement {
  const box = document.createElement('input');
  box.type = 'text';
  box.className = 'drop-name';
  box.placeholder = placeholder;
  box.spellcheck = false;
  // Krunker listens for keys on the document; typing here must not walk the
  // player around behind the panel.
  box.addEventListener('keydown', (event) => event.stopPropagation());
  return box;
}

function kilobytes(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
