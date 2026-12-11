import { KRUNKER_CHAT, KRUNKER_DOM_IDS } from '../krunker/constants';
import {
  decideChatTag,
  isChatNoise,
  isNearBottom,
  isTeamMode,
  judgeScroll,
  overflowCount,
  restoreAnchor,
  USER_SCROLL_MS,
} from '../shared/chat';
import { SHEETS, STYLE_IDS } from '../shared/ui';
import { defineStyle, toggleStyle } from './style';

/**
 * Chat: both channels at once, and history that survives Krunker's pruning.
 *
 * Three things the game's own chat does make this awkward, and each one shapes
 * the code below.
 *
 *  1. Only the active channel shows; the globe toggle swaps between team and
 *     all. CSS reveals both, and a [T]/[M] prefix carries the information the
 *     toggle used to.
 *  2. Krunker deletes old messages out of the DOM. We put them back as they
 *     go, then trim to our own larger limit so the list stays bounded.
 *  3. Krunker force-scrolls to the bottom on a new message, which yanks you
 *     down mid-read. If you've scrolled up, that scroll gets undone and your
 *     position held. It only does that during a round, though, so following
 *     along is ours to do everywhere else. Only your own wheel or mouse can
 *     stop it following (see judgeScroll), and going back into the game
 *     always starts it again.
 */

export interface ChatOptions {
  /** Show both channels with [T]/[M] prefixes. */
  readonly merged: boolean;
  /** Max messages to retain. 0 leaves Krunker's own pruning alone. */
  readonly historyLimit: number;
}

interface GameActivity {
  mode?: string;
}

let chatList: HTMLElement | null = null;
let observer: MutationObserver | null = null;
let options: ChatOptions = { merged: false, historyLimit: 0 };

/** Messages we removed ourselves, so the re-inserter doesn't bring them back. */
const selfRemoved = new WeakSet<Node>();
/** Guards against reacting to our own DOM writes. */
let reinserting = false;

let scrollPaused = false;
let savedScrollTop = 0;
/** Where the last scroll event left the list, to tell up from down. */
let lastScrollTop = 0;
let resizeObserver: ResizeObserver | null = null;

/** Until when a scroll event is put down to you; see USER_SCROLL_MS. */
let userScrollUntil = 0;
/** A button held on the list: dragging its scrollbar, or selecting text. */
let pointerHeld = false;

function isMessage(node: Node): node is HTMLElement {
  return (
    node.nodeType === Node.ELEMENT_NODE &&
    (node as HTMLElement).id.startsWith(KRUNKER_CHAT.messageIdPrefix)
  );
}

function currentMode(): string | undefined {
  try {
    const getActivity = (window as unknown as { getGameActivity?: () => GameActivity })
      .getGameActivity;
    return getActivity?.().mode;
  } catch {
    // Game API isn't up yet, or the shape moved. Not worth throwing over.
    return undefined;
  }
}

function syncMergeStyle(): void {
  toggleStyle(STYLE_IDS.chatMerge, SHEETS.chatMerge, options.merged);
}

function tagMessage(node: HTMLElement, teamMode: boolean): void {
  const body = node.querySelector(`.${KRUNKER_CHAT.messageBodyClass}`);
  if (!body) return;

  if (isChatNoise(body.textContent ?? '')) {
    selfRemoved.add(node);
    node.remove();
    return;
  }

  const item = node.querySelector(`.${KRUNKER_CHAT.itemClass}`);
  const tag = decideChatTag({
    teamMode,
    dataTab: node.dataset['tab'],
    itemText: item?.textContent ?? node.textContent ?? '',
  });
  if (!tag) return;

  const label = document.createElement('span');
  label.className = `kc-chat-tag ${tag.cssClass}`;
  label.textContent = tag.label;
  body.insertBefore(label, body.firstChild);
}

function reinsertRemoved(mutations: MutationRecord[]): void {
  if (options.historyLimit <= 0 || !chatList || !observer || reinserting) return;

  const list = chatList;
  const isRemoval = (mutation: MutationRecord) =>
    Array.from(mutation.removedNodes).some((node) => isMessage(node) && !selfRemoved.has(node));
  if (!mutations.some(isRemoval)) return;

  reinserting = true;
  // Detach first. Re-inserting fires the observer again and we'd loop.
  observer.disconnect();

  try {
    // Newest record first, so each removal finds the neighbour it was recorded
    // against already back in place. See restoreAnchor.
    for (const mutation of [...mutations].reverse()) {
      const anchor = restoreAnchor<Node>(
        mutation.previousSibling,
        mutation.nextSibling,
        (node) => node.parentNode === list,
        (node) => node.nextSibling,
        list.firstChild,
      );
      for (const node of mutation.removedNodes) {
        if (isMessage(node) && !selfRemoved.has(node)) list.insertBefore(node, anchor);
      }
    }

    // Reading scrollHeight forces layout, so only when we actually need it to
    // fix up the scroll anchor.
    const heightBeforeTrim = scrollPaused ? list.scrollHeight : 0;

    let toTrim = overflowCount(list.children.length, options.historyLimit);
    while (toTrim > 0 && list.firstChild) {
      selfRemoved.add(list.firstChild);
      list.removeChild(list.firstChild);
      toTrim -= 1;
    }

    if (scrollPaused) {
      // Trimming from the top shifts everything up by exactly the height lost.
      savedScrollTop = Math.max(0, savedScrollTop - (heightBeforeTrim - list.scrollHeight));
    }
  } finally {
    // Whatever happened above, watch again. Left detached with `reinserting`
    // still set, history and following would both stop for the rest of the
    // session, and nothing would say why.
    observer.observe(list, { childList: true });
    reinserting = false;
  }
}

function handleMutations(mutations: MutationRecord[]): void {
  reinsertRemoved(mutations);

  if (options.merged) {
    const teamMode = isTeamMode(currentMode());
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (isMessage(node)) tagMessage(node, teamMode);
      }
    }
  }

  if (!chatList) return;

  if (scrollPaused) {
    // Undo Krunker's force-scroll and hold your place.
    chatList.scrollTop = savedScrollTop;
  } else {
    // Following along, on every change. Krunker's own scroll can't be relied
    // on for this: it only scrolls while you are alive in a round, so on the
    // menu, spectating or dead a new message landed below the fold and chat
    // looked frozen. And when it does scroll it measures before history is
    // put back.
    chatList.scrollTop = chatList.scrollHeight;
  }
}

/**
 * Keep following when chat changes size underneath you.
 *
 * A scroll box that gets shorter keeps its scrollTop, so it ends up sitting
 * above the bottom by however much it lost -- and no scroll event fires,
 * because scrollTop never moved, so handleScroll never hears about it and this
 * still believes you are following. It stayed short of the bottom until the
 * next message made Krunker scroll.
 *
 * Chat gets shorter at exactly the moments you look at it: click-to-play puts
 * #uiBase on the menu, where chat-place.ts fits the list between the nav and
 * the buttons, and Krunker's own death screen cuts it to 165px.
 *
 * An image in a message that finishes loading after Krunker has scrolled is
 * the same problem from the other side, taller content under the same
 * scrollTop, so a load re-pins too.
 *
 * Only while following. Scrolled up, the browser keeping scrollTop is what
 * holds your place, and that is left alone.
 */
function followToBottom(): void {
  if (!chatList || scrollPaused || reinserting) return;
  chatList.scrollTop = chatList.scrollHeight;
}

function handleScroll(): void {
  if (!chatList || reinserting) return;

  const top = chatList.scrollTop;
  // Only a move upward can be you leaving the bottom. A press on the list
  // (clicking a name, selecting text) marks the next second as yours, and if
  // chat was resized in that second (the menu list growing, the death screen)
  // the browser's own clamp used to read as you scrolling away: following
  // stopped and chat sat above the newest message from then on.
  const movedUp = top < lastScrollTop;
  lastScrollTop = top;
  const atBottom = isNearBottom(top, chatList.scrollHeight, chatList.clientHeight);
  switch (judgeScroll(atBottom, scrolledByUser() && movedUp, scrollPaused)) {
    case 'follow':
      scrollPaused = false;
      break;
    case 'hold':
      scrollPaused = true;
      // Recorded on every scroll, so the next forced scroll-to-bottom can be
      // put back exactly where you were.
      savedScrollTop = chatList.scrollTop;
      break;
    case 'repin':
      chatList.scrollTop = chatList.scrollHeight;
      break;
  }
}

function scrolledByUser(): boolean {
  return pointerHeld || performance.now() <= userScrollUntil;
}

function noteUserScroll(): void {
  userScrollUntil = performance.now() + USER_SCROLL_MS;
}

function pressList(): void {
  pointerHeld = true;
  noteUserScroll();
}

function releasePointer(): void {
  if (!pointerHeld) return;
  pointerHeld = false;
  // The drag's last scroll event comes after the button is let go.
  noteUserScroll();
}

/**
 * Back in the game, follow again.
 *
 * With the pointer locked chat cannot be scrolled at all, so a pause carried
 * in from the menu or the death screen would otherwise hold it for the whole
 * of the next life, with messages arriving out of sight below it.
 */
function resumeOnPlay(): void {
  if (!document.pointerLockElement) return;
  pointerHeld = false;
  scrollPaused = false;
  followToBottom();
}

let pageListenersInstalled = false;

/** The listeners that are not on the list itself, once for the page. */
function installPageListeners(): void {
  if (pageListenersInstalled) return;
  pageListenersInstalled = true;

  // On window and in the capture phase, so a release anywhere is heard, even
  // off the list and even if the game stops the event on its way down.
  window.addEventListener('pointerup', releasePointer, { capture: true });
  window.addEventListener('pointercancel', releasePointer, { capture: true });
  document.addEventListener('pointerlockchange', resumeOnPlay);
}

/** Flip the outgoing channel, as if the globe button were clicked. */
export function toggleChatChannel(): void {
  const chatSwitch = document.getElementById(KRUNKER_CHAT.switchId);
  if (!chatSwitch) return;
  const switchChat = (window as unknown as { switchChat?: (el: HTMLElement) => void }).switchChat;
  // Use the game's own function where possible so whatever state it keeps
  // stays in step. Failing that, click the element, same thing.
  if (typeof switchChat === 'function') switchChat(chatSwitch);
  else chatSwitch.click();
}

let channelKeyInstalled = false;

/**
 * Tab switches the outgoing channel, but only while the chat box has focus.
 *
 * Krunker binds Tab to the scoreboard, so taking it globally would break that.
 * Scoped to the input it's free, since Tab does nothing useful in a one-field
 * chat box.
 *
 * Capture phase plus stopImmediatePropagation, or the game's handler still
 * sees the key and opens the scoreboard behind us.
 */
function installChannelKey(): void {
  if (channelKeyInstalled) return;
  channelKeyInstalled = true;

  document.addEventListener(
    'keydown',
    (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const input = document.getElementById(KRUNKER_CHAT.inputId);
      if (!input || document.activeElement !== input) return;

      event.preventDefault();
      event.stopImmediatePropagation();
      toggleChatChannel();
    },
    { capture: true },
  );
}

/** Apply new settings. Safe to call before the chat element exists. */
export function setChatOptions(next: ChatOptions): void {
  options = next;
  syncMergeStyle();
}

/**
 * Attach to Krunker's chat list. False means the element isn't in the DOM yet,
 * which is why the caller polls: chat is built long after preload runs.
 */
export function attachChat(): boolean {
  const element = document.getElementById(KRUNKER_DOM_IDS.chatList);
  if (!element || element === chatList) return element !== null;

  observer?.disconnect();
  chatList = element;
  observer = new MutationObserver(handleMutations);
  observer.observe(chatList, { childList: true });
  chatList.addEventListener('scroll', handleScroll, { passive: true });
  // What makes a scroll yours. A press covers the scrollbar, which takes no
  // wheel; the list is not focusable, so there is no keyboard scrolling.
  chatList.addEventListener('wheel', noteUserScroll, { passive: true });
  chatList.addEventListener('pointerdown', pressList, { passive: true });
  installPageListeners();
  resizeObserver?.disconnect();
  resizeObserver = new ResizeObserver(followToBottom);
  resizeObserver.observe(chatList);
  // load does not bubble, so it is caught on the way down.
  chatList.addEventListener('load', followToBottom, true);

  syncMergeStyle();
  installChannelKey();
  return true;
}

/** Poll for the chat element, then attach. Gives up instead of spinning forever. */
export function initChat(initial: ChatOptions): void {
  defineStyle(STYLE_IDS.chatTags, SHEETS.chatTags);
  setChatOptions(initial);

  if (attachChat()) return;
  let attempts = 0;
  const timer = setInterval(() => {
    attempts += 1;
    if (attachChat() || attempts > 150) clearInterval(timer);
  }, 200);
}
