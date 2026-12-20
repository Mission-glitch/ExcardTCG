import { Factor } from '../shared/types';

export type IconName =
  | 'sword'
  | 'shield'
  | 'heart'
  | 'soul'
  | 'crown'
  | 'flame'
  | 'falsion'
  | 'bolt'
  | 'spark'
  | 'book'
  | 'trophy'
  | 'mulligan'
  | 'eye'
  | 'copy'
  | 'exit'
  | 'home'
  | 'soundOn'
  | 'soundOff'
  | 'undo'
  | 'fast'
  | 'moon'
  | 'sun'
  | 'cards'
  | 'grave'
  | 'exile'
  | 'check'
  | 'close'
  | 'clock'
  | 'warning'
  | 'gear'
  | 'target'
  | 'swords'
  | 'flask';

export type StatusTone = 'online' | 'offline' | 'pending' | 'idle';

function svgWrap(cls: string, size: number, body: string): string {
  return `<span class="${cls}" style="--icon-size:${size}px" aria-hidden="true"><svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg></span>`;
}

/*
 * One drawing language for every symbol: solid silhouettes on a 24x24 grid, lit from the left.
 * The lit facet is fully opaque, the shaded facet is a translucent currentColor, so an icon
 * stays readable at 11px and still looks cut and polished at 32px.
 */
const solid = (d: string): string => `<path d="${d}" fill="currentColor" fill-rule="evenodd"/>`;
const shade = (d: string, opacity = 0.5): string =>
  `<path d="${d}" fill="currentColor" fill-opacity="${opacity}" fill-rule="evenodd"/>`;
const line = (d: string, width = 2, opacity = 1): string =>
  `<path d="${d}" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;

/** None: a colourless cut crystal seen from above, the only factor without its own artwork. */
const NONE_CREST =
  shade('M12 1.5L21.1 6.75L16.5 9.4L12 6.8Z', 0.55) +
  shade('M21.1 6.75V17.25L16.5 14.6V9.4Z', 0.3) +
  shade('M21.1 17.25L12 22.5V17.2L16.5 14.6Z', 0.2) +
  shade('M12 22.5L2.9 17.25L7.5 14.6L12 17.2Z', 0.35) +
  shade('M2.9 17.25V6.75L7.5 9.4V14.6Z', 0.65) +
  shade('M2.9 6.75L12 1.5V6.8L7.5 9.4Z', 0.85) +
  solid('M12 8L15.5 10V14L12 16L8.5 14V10Z');

const FACTOR_ART_ASSETS: Partial<Record<Factor, string>> = {
  Hex: '/assets/factors/hex.png',
  Lore: '/assets/factors/lore.png',
  Resonance: '/assets/factors/resonance.png',
  Aegis: '/assets/factors/aegis.png',
  Havoc: '/assets/factors/havoc.png',
  Venator: '/assets/factors/venator.png',
  Cascade: '/assets/factors/cascade.png',
  Solace: '/assets/factors/solace.png',
  Requiem: '/assets/factors/requiem.png',
  Entropy: '/assets/factors/entropy.png',
};

/**
 * Small flat emblem in the current text colour: the artwork's shape is used as a mask,
 * so it stays readable on dark panels without a backing plate.
 */
export function factorGlyph(factor: Factor, size = 14): string {
  const src = FACTOR_ART_ASSETS[factor];
  if (!src) return svgWrap('factor-glyph-none', size, NONE_CREST);
  return `<i class="factor-glyph" style="--icon-size:${size}px;--glyph:url('${src}')" aria-hidden="true"></i>`;
}

export function factorIcon(factor: Factor, size = 18): string {
  const src = FACTOR_ART_ASSETS[factor];
  if (src) {
    // Slightly scale up artwork emblems so intricate crests stay super crisp and readable
    const renderSize = size <= 16 ? Math.round(size * 1.25) : Math.round(size * 1.18);
    return `<span class="factor-crest factor-${factor.toLowerCase()} factor-crest-img" style="--icon-size:${renderSize}px" aria-hidden="true"><img src="${src}" width="${renderSize}" height="${renderSize}" alt="" decoding="async" /></span>`;
  }
  return svgWrap(`factor-crest factor-${factor.toLowerCase()}`, size, NONE_CREST);
}

/** Upright sword; rotated 45 degrees it fills the 24x24 box corner to corner. */
const SWORD_HILT =
  'M6.6 15.6C8.4 16.6 15.6 16.6 17.4 15.6L16.8 18.2C15.2 18.8 8.8 18.8 7.2 18.2ZM11 18H13V22H11ZM12 21.2L14 23.4L12 25.6L10 23.4Z';
const SWORD = solid('M12 -2.4L9.4 1.6V16H12Z') + shade('M12 -2.4L14.6 1.6V16H12Z') + solid(SWORD_HILT);
/** Crossed pair: the shaded sword has a gap in its blade, so it passes cleanly behind the lit one. */
const SWORD_BEHIND = shade('M12 -2.4L9.6 1.6V7.4H14.4V1.6Z', 0.6) + shade(SWORD_HILT, 0.6);
const SWORD_FRONT = solid('M12 -2.4L9.6 1.6V16H14.4V1.6Z') + solid(SWORD_HILT);

const SPEAKER_BOX = 'M2.5 8.6H6.8V15.4H2.5Z';
const SPEAKER_CONE = 'M7.8 8.2L13 3.6V20.4L7.8 15.8Z';

/**
 * UI icons for HUD, buttons, stats, banners, and VFX.
 */
const UI_ICON_PATHS: Record<IconName, string> = {
  sword: `<g transform="rotate(45 12 12)">${SWORD}</g>`,

  swords:
    `<g transform="rotate(-45 12 12)">${SWORD_BEHIND}</g>` +
    `<g transform="rotate(45 12 12)">${SWORD_FRONT}</g>`,

  shield:
    solid('M12 1.8C9.6 3.6 6.8 4.6 3.8 4.8V11C3.8 16.2 7 20.1 12 22.3Z') +
    shade('M12 1.8C14.4 3.6 17.2 4.6 20.2 4.8V11C20.2 16.2 17 20.1 12 22.3Z'),

  heart:
    solid('M12 21.4C5.4 16.6 2.2 13 2.2 8.8C2.2 5.5 4.6 3.2 7.5 3.2C9.4 3.2 11 4.2 12 5.8Z') +
    shade('M12 21.4C18.6 16.6 21.8 13 21.8 8.8C21.8 5.5 19.4 3.2 16.5 3.2C14.6 3.2 13 4.2 12 5.8Z', 0.68),

  soul:
    solid('M12 1L5.4 9.4L12 11.6Z') +
    shade('M12 1L18.6 9.4L12 11.6Z', 0.68) +
    shade('M5.4 9.4L12 11.6V23Z', 0.82) +
    shade('M18.6 9.4L12 11.6V23Z', 0.42),

  crown:
    solid('M2.6 8.2L7.6 11.8L12 5.2L16.4 11.8L21.4 8.2L19.6 17.4H4.4Z') +
    solid('M12 1.4L13.8 3.4L12 5.4L10.2 3.4ZM2.6 4.8L4.1 6.5L2.6 8.2L1.1 6.5ZM21.4 4.8L22.9 6.5L21.4 8.2L19.9 6.5Z') +
    shade('M4.4 18.8H19.6V21.4H4.4Z', 0.6),

  flame:
    solid(
      'M13 1.4C13.6 5.4 18 7.7 19.2 12.2C20.6 17.6 17 22.4 12 22.4C7 22.4 3.8 18.6 4.4 13.9C4.8 11.3 6.2 9.6 7 7.2C8.2 8.3 8.8 9.4 8.9 10.8C11.6 8.6 13.4 5.4 13 1.4ZM12.4 11.8C12.2 14.2 9 15 9 17.6C9 19.3 10.3 20.5 12 20.5C13.7 20.5 15 19.3 15 17.5C15 15 12.6 14.2 12.4 11.8Z'
    ) + shade('M12.4 11.8C12.2 14.2 9 15 9 17.6C9 19.3 10.3 20.5 12 20.5C13.7 20.5 15 19.3 15 17.5C15 15 12.6 14.2 12.4 11.8Z', 0.35),

  // Falsion keeps its own fire colours wherever it is shown
  falsion:
    `<path class="falsion-outer" d="M12.8 0.8C13.4 4.3 16 6 17.5 8.4C17.9 7.6 18 6.8 17.8 5.8C20.4 8.5 21.6 11.6 21.2 14.8C20.6 19.6 16.9 23 12 23C7 23 3.2 19.6 2.8 14.7C2.5 11.4 4 8.9 5.7 6.6C5.9 8.2 6.4 9.3 7.4 10.2C8.2 6.6 12.2 5 12.8 0.8Z" fill="#E5260B"/>` +
    `<path class="falsion-mid" d="M12.6 7.2C13 10 16.2 11.4 17.2 14.2C18.4 17.8 15.8 21.6 12 21.6C8.2 21.6 5.6 18.7 5.9 15.2C6 13.6 6.8 12.4 7.6 11.6C8 12.8 8.6 13.4 9.5 13.7C9.4 11 12.4 10.2 12.6 7.2Z" fill="#FF8A1A"/>` +
    `<path class="falsion-core" d="M12.2 13.2C12.5 15 14.8 15.8 14.8 18.2C14.8 20.1 13.6 21.4 12 21.4C10.3 21.4 9 20.1 9.1 18.3C9.2 16.3 11.9 15.4 12.2 13.2Z" fill="#FFE27A"/>`,

  bolt:
    solid('M14.6 1.2L4.2 13.6H11.4L13.2 9.8Z') + shade('M10 13.6L8.8 22.8L19.8 9.8H13.2L11.4 13.6Z', 0.65),

  spark:
    solid('M12 1L9.6 9.6L12 12ZM23 12L14.4 9.6L12 12ZM12 23L14.4 14.4L12 12ZM1 12L9.6 14.4L12 12Z') +
    shade('M12 1L14.4 9.6L12 12ZM23 12L14.4 14.4L12 12ZM12 23L9.6 14.4L12 12ZM1 12L9.6 9.6L12 12Z', 0.55),

  book:
    solid('M11.3 6.4C8.8 4.6 5.6 4 2 4.8V18.8C5.6 18 8.8 18.5 11.3 20.2Z') +
    shade('M12.7 6.4C15.2 4.6 18.4 4 22 4.8V18.8C18.4 18 15.2 18.5 12.7 20.2Z', 0.55),

  trophy:
    solid('M12 2.4H6.4V9C6.4 12.8 8.6 15.4 12 15.4Z') +
    shade('M12 2.4H17.6V9C17.6 12.8 15.4 15.4 12 15.4Z', 0.6) +
    line('M5.2 5H2.8V6.4C2.8 8.8 4.2 10.4 6.4 10.8M18.8 5H21.2V6.4C21.2 8.8 19.8 10.4 17.6 10.8', 1.6) +
    solid('M11 15.4H13L13.6 18.8H17V21.6H7V18.8H10.4Z'),

  mulligan:
    line('M4.3 10.8A7.8 7.8 0 0 1 17 6.2') +
    solid('M21 2.8V10.4H13.4Z') +
    line('M19.7 13.2A7.8 7.8 0 0 1 7 17.8') +
    solid('M3 21.2V13.6H10.6Z'),

  eye:
    shade('M1.6 12C4.6 7.4 8 5.2 12 5.2C16 5.2 19.4 7.4 22.4 12C19.4 16.6 16 18.8 12 18.8C8 18.8 4.6 16.6 1.6 12Z', 0.22) +
    line('M1.9 12C4.8 7.6 8.2 5.4 12 5.4C15.8 5.4 19.2 7.6 22.1 12C19.2 16.4 15.8 18.6 12 18.6C8.2 18.6 4.8 16.4 1.9 12Z', 1.7) +
    solid('M12 8.2L15.2 12L12 15.8L8.8 12Z'),

  copy:
    shade('M15.4 6.2V4.6A2 2 0 0 0 13.4 2.6H5.4A2 2 0 0 0 3.4 4.6V14.2A2 2 0 0 0 5.4 16.2H7.2V8.2A2 2 0 0 1 9.2 6.2Z', 0.5) +
    solid('M10.6 7.8H18.6A2 2 0 0 1 20.6 9.8V19.4A2 2 0 0 1 18.6 21.4H10.6A2 2 0 0 1 8.6 19.4V9.8A2 2 0 0 1 10.6 7.8Z'),

  exit:
    shade('M13 2.8H5.6A2 2 0 0 0 3.6 4.8V19.2A2 2 0 0 0 5.6 21.2H13V16.2H9.4V7.8H13Z', 0.5) +
    line('M12 12H17', 2.2) +
    solid('M16 6.6L22.2 12L16 17.4Z'),

  home:
    solid('M12 2L22.4 11.2L20.8 13L12 5.2L3.2 13L1.6 11.2Z') +
    shade('M12 7.2L19 13.4V21.4H14.4V15.2H9.6V21.4H5V13.4Z', 0.6),

  soundOn:
    shade(SPEAKER_BOX, 0.6) +
    solid(SPEAKER_CONE) +
    line('M16 8.8C17.8 10.6 17.8 13.4 16 15.2', 1.9) +
    line('M18.8 5.8C22.4 9.2 22.4 14.8 18.8 18.2', 1.9, 0.6),

  soundOff:
    shade(SPEAKER_BOX, 0.35) + shade(SPEAKER_CONE, 0.6) + line('M16.6 9.2L22 14.8M22 9.2L16.6 14.8'),

  undo: solid('M9.4 2.6V13L2 7.8Z') + line('M9 7.8H14.2A5.8 5.8 0 0 1 14.2 19.4H8', 2.2),

  fast: shade('M3 4.8L11.4 12L3 19.2Z', 0.5) + solid('M12.2 4.8L21.6 12L12.2 19.2Z'),

  moon:
    solid('M13.6 2.6A9.7 9.7 0 1 0 21.4 15.4A8.4 8.4 0 0 1 13.6 2.6Z') +
    shade('M18.4 3.4L19.4 6.4L22.4 7.4L19.4 8.4L18.4 11.4L17.4 8.4L14.4 7.4L17.4 6.4Z', 0.75),

  sun:
    solid('M12 7.2A4.8 4.8 0 1 1 12 16.8A4.8 4.8 0 1 1 12 7.2ZM12 0.8L13.5 5.4H10.5ZM23.2 12L18.6 13.5V10.5ZM12 23.2L10.5 18.6H13.5ZM0.8 12L5.4 10.5V13.5Z') +
    `<g transform="rotate(45 12 12)">${shade('M12 2L13.4 5.6H10.6ZM22 12L18.4 13.4V10.6ZM12 22L10.6 18.4H13.4ZM2 12L5.6 10.6V13.4Z', 0.6)}</g>`,

  cards:
    `<g transform="rotate(-14 8 12)">${shade('M4.6 4.4H12V19.2H4.6A1.8 1.8 0 0 1 2.8 17.4V6.2A1.8 1.8 0 0 1 4.6 4.4Z', 0.45)}</g>` +
    `<g transform="rotate(7 15 12)">${solid('M10.8 3.6H18.6A1.8 1.8 0 0 1 20.4 5.4V18.6A1.8 1.8 0 0 1 18.6 20.4H10.8A1.8 1.8 0 0 1 9 18.6V5.4A1.8 1.8 0 0 1 10.8 3.6ZM14.7 7.6L11.9 12L14.7 16.4L17.5 12Z')}</g>`,

  grave:
    solid('M5.4 18.6V9.2A6.6 6.6 0 0 1 18.6 9.2V18.6ZM10.9 6V8.6H8.4V10.8H10.9V15.8H13.1V10.8H15.6V8.6H13.1V6Z') +
    shade('M3 19.8H21V22.2H3Z', 0.55),

  exile:
    solid('M12.6 1.6C18.4 1.6 22.6 6 22.6 11.8C20.8 8.2 17.4 6 13.6 6.2C10 6.4 7.4 8.4 6.4 11.4C5 6.2 8 1.6 12.6 1.6Z') +
    shade('M11.4 22.4C5.6 22.4 1.4 18 1.4 12.2C3.2 15.8 6.6 18 10.4 17.8C14 17.6 16.6 15.6 17.6 12.6C19 17.8 16 22.4 11.4 22.4Z', 0.55) +
    solid('M12 8.8L14.4 12L12 15.2L9.6 12Z'),

  check: solid('M2.8 12.8L5.6 10L9.8 14.2L19.4 3.8L21.6 5.6L10 20.4Z'),

  close: solid('M5 3.4L12 9.6L19 3.4L20.6 5L14.4 12L20.6 19L19 20.6L12 14.4L5 20.6L3.4 19L9.6 12L3.4 5Z'),

  clock:
    shade('M12 2.6A9.4 9.4 0 1 1 12 21.4A9.4 9.4 0 1 1 12 2.6Z', 0.22) +
    line('M12 2.9A9.1 9.1 0 1 1 12 21.1A9.1 9.1 0 1 1 12 2.9Z', 1.8) +
    line('M12 7V12.4L15.6 14.6', 2),

  warning: solid(
    'M12 2C12.8 2 13.4 2.4 13.8 3.1L22.4 18.2C23.2 19.7 22.3 21.4 20.6 21.4H3.4C1.7 21.4 0.8 19.7 1.6 18.2L10.2 3.1C10.6 2.4 11.2 2 12 2ZM10.5 8.2L11.1 14.4H12.9L13.5 8.2ZM12 15.8L10.5 17.3L12 18.8L13.5 17.3Z'
  ),

  gear: solid('M10.1 4.2L10.4 0.9L13.6 0.9L13.9 4.2L16.1 5.1L18.7 3L21 5.3L18.9 7.9L19.8 10.1L23.1 10.4L23.1 13.6L19.8 13.9L18.9 16.1L21 18.7L18.7 21L16.1 18.9L13.9 19.8L13.6 23.1L10.4 23.1L10.1 19.8L7.9 18.9L5.3 21L3 18.7L5.1 16.1L4.2 13.9L0.9 13.6L0.9 10.4L4.2 10.1L5.1 7.9L3 5.3L5.3 3L7.9 5.1ZM12 7.6A4.4 4.4 0 1 0 12 16.4A4.4 4.4 0 1 0 12 7.6Z') + shade('M12 9.2A2.8 2.8 0 1 1 12 14.8A2.8 2.8 0 1 1 12 9.2Z', 0.45),

  target:
    line('M12 4.6A7.4 7.4 0 1 1 12 19.4A7.4 7.4 0 1 1 12 4.6Z', 2, 0.75) +
    solid('M12 0.6L13.6 3.4L12 8L10.4 3.4ZM23.4 12L20.6 13.6L16 12L20.6 10.4ZM12 23.4L10.4 20.6L12 16L13.6 20.6ZM0.6 12L3.4 10.4L8 12L3.4 13.6Z') +
    solid('M12 9.2L14.8 12L12 14.8L9.2 12Z'),

  flask:
    solid('M8.2 1.8H15.8V4H8.2Z') +
    line('M10 4.4V9L4.7 18.3A2 2 0 0 0 6.4 21.2H17.6A2 2 0 0 0 19.3 18.3L14 9V4.4', 1.7) +
    solid('M7.2 14H16.8L19.3 18.3A2 2 0 0 1 17.6 21.2H6.4A2 2 0 0 1 4.7 18.3Z') +
    shade('M12 8.4L13.4 10.2L12 12L10.6 10.2Z', 0.7),
};

export function uiIcon(name: IconName, size = 16): string {
  const path = UI_ICON_PATHS[name];
  return svgWrap(`ui-icon ui-icon-${name}`, size, path);
}

/**
 * Quiet engraved emblem on an empty board slot.
 * Front row: a round duelling seal with an upright sword. Back row: a lozenge ward with a star.
 */
const SLOT_CRESTS: Record<'front' | 'back', string> = {
  front: `
    <g stroke="currentColor">
      <path d="M44.2 8.5A40 40 0 0 0 8.5 44.2M8.5 51.8A40 40 0 0 0 44.2 87.5M51.8 87.5A40 40 0 0 0 87.5 51.8M87.5 44.2A40 40 0 0 0 51.8 8.5"/>
      <circle cx="48" cy="48" r="33" stroke-opacity="0.4"/>
      <path d="M22.5 22.5L27 27M73.5 22.5L69 27M22.5 73.5L27 69M73.5 73.5L69 69" stroke-opacity="0.7"/>
    </g>
    <path d="M48 2L50.6 8.5L48 15L45.4 8.5ZM48 81L50.6 87.5L48 94L45.4 87.5ZM2 48L8.5 45.4L15 48L8.5 50.6ZM81 48L87.5 45.4L94 48L87.5 50.6Z" fill="currentColor"/>
    <path d="M48 20.5L45.2 27V57H48Z" fill="currentColor"/>
    <path d="M48 20.5L50.8 27V57H48Z" fill="currentColor" fill-opacity="0.45"/>
    <path d="M39 57C42 58.4 54 58.4 57 57L56 59.6C53 60.6 43 60.6 40 59.6ZM46.8 61H49.2V67H46.8ZM48 66.5L50.4 69.2L48 72L45.6 69.2Z" fill="currentColor"/>`,
  back: `
    <g stroke="currentColor" stroke-linejoin="round">
      <path d="M43 9L9 43M9 53L43 87M53 87L87 53M87 43L53 9"/>
      <path d="M48 17L79 48L48 79L17 48Z" stroke-opacity="0.4"/>
      <circle cx="48" cy="48" r="21.5" stroke-opacity="0.55"/>
    </g>
    <path d="M48 1.5L50.4 4.6L48 7.7L45.6 4.6ZM48 88.3L50.4 91.4L48 94.5L45.6 91.4ZM1.5 48L4.6 45.6L7.7 48L4.6 50.4ZM88.3 48L91.4 45.6L94.5 48L91.4 50.4Z" fill="currentColor"/>
    <path d="M48 32L45 45L48 48ZM64 48L51 45L48 48ZM48 64L51 51L48 48ZM32 48L45 51L48 48Z" fill="currentColor"/>
    <path d="M48 32L51 45L48 48ZM64 48L51 51L48 48ZM48 64L45 51L48 48ZM32 48L45 45L48 48Z" fill="currentColor" fill-opacity="0.45"/>`,
};

export function slotCrest(row: 'front' | 'back'): string {
  return `<svg viewBox="0 0 96 96" fill="none" stroke-width="1.3" aria-hidden="true">${SLOT_CRESTS[row]}</svg>`;
}

/**
 * Clean glowing CSS indicator dot (replaces 🟢/🔴/🟡/⚪).
 */
export function statusDot(tone: StatusTone): string {
  return `<span class="status-dot status-dot-${tone}" aria-hidden="true"></span>`;
}

/**
 * Strip OS emojis from engine battle-log strings before displaying in the UI
 * (keeps shared/engine.ts untouched while keeping log & cut-in text crisp).
 */
export function stripLogEmojis(text: string): string {
  return text
    .replace(
      /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0E}\u{FE0F}]/gu,
      ''
    )
    .replace(/\s{2,}/g, ' ')
    .trim();
}
