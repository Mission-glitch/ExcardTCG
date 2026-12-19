import { playSfx } from './sfx';
import { isFastMode, shakeArena } from './vfx';

let activeFinisher: { layer: HTMLElement; timers: number[]; onDone: () => void } | null = null;

function endFinisher(): void {
  if (!activeFinisher) return;
  const { layer, timers, onDone } = activeFinisher;
  activeFinisher = null;
  timers.forEach((t) => clearTimeout(t));
  layer.remove();
  document.querySelector('.arena-wrapper')?.classList.remove('finisher-zoom');
  onDone();
}

/** Removes a running finisher without calling onDone (restart, leaving the game). */
export function cancelFinisher(): void {
  if (!activeFinisher) return;
  activeFinisher.onDone = () => {};
  endFinisher();
}

/** Returns true when there was a finisher to skip. */
export function skipFinisher(): boolean {
  if (!activeFinisher) return false;
  endFinisher();
  return true;
}

/** Slow-motion blow that ends the match. Click or Space skips it; onDone always runs once. */
export function playFinisher(opts: {
  title: string;
  name: string;
  art?: string;
  color: string;
  tone: 'win' | 'lose';
  /** Real milliseconds to wait for the last attack animation to land first. */
  leadInMs: number;
  onDone: () => void;
}): void {
  cancelFinisher();
  const scale = isFastMode() ? 0.6 : 1;
  const layer = document.createElement('div');
  layer.className = `finisher finisher-${opts.tone}`;
  layer.style.setProperty('--fin-color', opts.color);
  layer.style.setProperty('--fin-scale', String(scale));
  layer.addEventListener('click', (e) => {
    e.stopPropagation();
    skipFinisher();
  });
  const finisher = { layer, timers: [] as number[], onDone: opts.onDone };
  activeFinisher = finisher;
  document.body.appendChild(layer);

  const at = (ms: number, fn: () => void) => finisher.timers.push(window.setTimeout(fn, ms));
  at(opts.leadInMs, () => {
    if (opts.art) {
      const img = document.createElement('img');
      img.className = 'finisher-art';
      img.src = opts.art;
      img.alt = '';
      layer.appendChild(img);
    }
    for (const cls of ['finisher-slash', 'finisher-flash']) {
      const el = document.createElement('div');
      el.className = cls;
      layer.appendChild(el);
    }
    const text = document.createElement('div');
    text.className = 'finisher-text';
    const title = document.createElement('div');
    title.className = 'finisher-title';
    title.textContent = opts.title;
    const name = document.createElement('div');
    name.className = 'finisher-name';
    name.textContent = opts.name;
    text.append(title, name);
    layer.appendChild(text);
    layer.classList.add('on');
    document.querySelector('.arena-wrapper')?.classList.add('finisher-zoom');
    shakeArena(3);
  });
  // The sound pulls in for 0.21s before its own impact, and the result follows when it has faded
  at(Math.max(0, opts.leadInMs - 210), () => playSfx('finisher'));
  at(opts.leadInMs + 1400 * scale, () => playSfx(opts.tone === 'win' ? 'victory' : 'defeat'));
  at(opts.leadInMs + 2900 * scale, endFinisher);
}
