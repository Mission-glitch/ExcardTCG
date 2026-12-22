// The first time a match opens, the graphics card has to learn how to draw everything on the table at once,
// which used to freeze the game for over a second. This draws the same things beforehand, invisibly and a few
// at a time, while the player is still in the menus.

import { warmCamera } from './impact';

let stop: (() => void) | null = null;

/** Call when a match opens: the real table is about to be drawn, so the rehearsal is over. */
export function stopWarmTable(): void {
  stop?.();
}

const nextFrame = (): Promise<number> => new Promise((r) => requestAnimationFrame(r));

/** Each page is the HTML of a screen that will be needed later. */
export async function warmTable(pages: (() => string)[]): Promise<void> {
  if (stop) return;
  let over = false;
  const host = document.createElement('div');
  stop = () => {
    over = true;
    host.remove();
  };
  host.inert = true;
  host.setAttribute('aria-hidden', 'true');
  // Not quite 0: a browser skips drawing anything that is fully see-through
  host.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;opacity:0.004;will-change:opacity;contain:strict;z-index:0';
  await document.fonts.ready;
  if (over) return;
  document.body.append(host);

  for (const page of pages) {
    const sheet = document.createElement('div');
    // The table's layout rules are written for #app. The real one comes first in the page, so it is still the one found by id.
    sheet.id = 'app';
    sheet.className = 'screen-game';
    sheet.style.visibility = 'hidden';
    sheet.innerHTML = page();
    // One of each kind is enough
    const kinds = new Set<string>();
    const waiting = [...sheet.querySelectorAll<HTMLElement>('*')].filter((el) => {
      const kind = `${el.tagName} ${el.getAttribute('class') ?? ''} ${el.parentElement?.className ?? ''}`;
      return !kinds.has(kind) && kinds.add(kind);
    });
    host.replaceChildren(sheet);
    let last = await nextFrame();
    let batch = 2;
    while (waiting.length > 0 && !over) {
      for (const el of waiting.splice(0, batch)) el.style.visibility = 'visible';
      await nextFrame();
      const now = await nextFrame();
      // Fewer at a time after a slow frame, more after a quick one
      batch = now - last > 60 ? 1 : Math.min(6, batch + 1);
      last = now;
    }
    if (over) return;
    await nextFrame();
    warmCamera();
    await new Promise((r) => setTimeout(r, 700));
    if (over) return;
  }
  host.remove();
}
