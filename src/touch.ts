/**
 * Phones and tablets have no mouse to point with, so a card is read by tapping it (or holding it, where a tap
 * already means something). Keep this query in step with the phone layout at the end of styles.css.
 */
const TOUCH_QUERY = window.matchMedia('(max-width: 860px), (hover: none) and (pointer: coarse)');

export const isTouchUi = (): boolean => TOUCH_QUERY.matches;

const HOLD_MS = 420;
const MOVE_LIMIT = 12;

/** Runs `onHold` when a finger rests on something, and swallows the tap that would follow. */
export function initLongPress(onHold: (el: HTMLElement) => boolean): void {
  let timer: number | null = null;
  let startX = 0;
  let startY = 0;
  let held = false;
  const cancel = () => {
    if (timer !== null) window.clearTimeout(timer);
    timer = null;
  };
  document.addEventListener('pointerdown', (e) => {
    cancel();
    held = false;
    if (!isTouchUi() || !e.isPrimary) return;
    startX = e.clientX;
    startY = e.clientY;
    const el = e.target as HTMLElement;
    timer = window.setTimeout(() => {
      timer = null;
      held = onHold(el);
    }, HOLD_MS);
  });
  document.addEventListener('pointermove', (e) => {
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > MOVE_LIMIT) cancel();
  });
  document.addEventListener('pointerup', cancel);
  document.addEventListener('pointercancel', cancel);
  document.addEventListener(
    'click',
    (e) => {
      if (!held) return;
      held = false;
      e.stopPropagation();
      e.preventDefault();
    },
    true
  );
}
