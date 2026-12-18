import { Factor } from '../shared/types';

export type IconName =
  | 'sword'
  | 'shield'
  | 'heart'
  | 'soul'
  | 'crown'
  | 'flame'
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

/**
 * Ornate geometric/arcane SVG emblems for all 10 Excard Factors.
 * Styled to read sharply at both 12px (inline badge) and 42px (card art/zoom).
 */
const FACTOR_PATHS: Record<Factor, string> = {
  // Hex: Arcane all-seeing eye inside a sharp diamond sigil
  Hex: `
    <path d="M12 2L22 12L12 22L2 12Z" stroke="currentColor" stroke-width="1.6" fill="currentColor" fill-opacity="0.14"/>
    <path d="M4.2 12C6.4 8.7 9 7.2 12 7.2C15 7.2 17.6 8.7 19.8 12C17.6 15.3 15 16.8 12 16.8C9 16.8 6.4 15.3 4.2 12Z" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.22"/>
    <ellipse cx="12" cy="12" rx="1.6" ry="3.4" fill="currentColor"/>
    <circle cx="12" cy="12" r="0.8" fill="#ffffff"/>
  `,

  // Lore: Open arcane grimoire with ascending rune beam
  Lore: `
    <path d="M12 7.5C9.8 5.9 6.6 5.4 3.5 6.3V18.2C6.6 17.3 9.8 17.8 12 19.5C14.2 17.8 17.4 17.3 20.5 18.2V6.3C17.4 5.4 14.2 5.9 12 7.5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" fill="currentColor" fill-opacity="0.18"/>
    <path d="M12 7.5V19.5" stroke="currentColor" stroke-width="1.6"/>
    <path d="M12 2L13.5 4.6L12 6.4L10.5 4.6Z" fill="currentColor"/>
    <path d="M6.2 10H9.4M6.2 13H9.4M14.6 10H17.8M14.6 13H17.8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
  `,

  // Resonance: Harmonic 4-point star with interlocking orbital ring
  Resonance: `
    <circle cx="12" cy="12" r="7.5" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 2.5" opacity="0.85"/>
    <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" fill="currentColor" fill-opacity="0.26"/>
    <circle cx="12" cy="12" r="2.2" fill="currentColor"/>
  `,

  // Aegis: Heraldic kite shield with sacred cross-crest
  Aegis: `
    <path d="M12 2.4L19.8 5.6V11.6C19.8 16.4 16.4 19.9 12 21.8C7.6 19.9 4.2 16.4 4.2 11.6V5.6L12 2.4Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.2"/>
    <path d="M12 6.2V17.4M7.8 10.6H16.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M12 8.2L14.2 10.6L12 13L9.8 10.6Z" fill="currentColor"/>
  `,

  // Havoc: Razor chaos flame crest
  Havoc: `
    <path d="M12.6 2.2C13.8 5.6 11.2 7.5 11.8 9.8C13.6 8.4 15.1 6.7 15.6 4.8C18.4 7.4 19.6 10.8 19.1 14.2C18.6 18.2 15.6 21.4 11.8 21.6C7.6 21.8 4.4 18.6 4.6 14.2C4.8 9.8 8.3 6.2 12.6 2.2Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" fill="currentColor" fill-opacity="0.24"/>
    <path d="M12 11.8C13.8 13.7 14.6 15.4 14.1 17.3C13.6 18.9 12.2 19.6 10.9 19.3C9.4 19 8.7 17.5 9.1 16C9.5 14.4 10.8 13.2 12 11.8Z" fill="currentColor"/>
  `,

  // Venator: Crossed hunter fang-blades / spearhead crest
  Venator: `
    <path d="M4 4L10.5 7.5L20 20L16.5 10.5L4 4Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" fill="currentColor" fill-opacity="0.22"/>
    <path d="M20 4L13.5 7.5L4 20L7.5 10.5L20 4Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" fill="currentColor" fill-opacity="0.16"/>
    <circle cx="12" cy="12" r="2" fill="currentColor"/>
  `,

  // Cascade: Stylized triple arcane tide / hydro crest
  Cascade: `
    <path d="M3 10.5C5.5 7.5 8.5 7.5 11 10.5C13.5 13.5 16.5 13.5 21 9.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <path d="M3 15.2C5.8 12.4 8.8 12.4 11.4 15.2C14 18 17 18 21 14.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <path d="M12 3L14.2 6.2L12 8.2L9.8 6.2Z" fill="currentColor"/>
    <path d="M7 19.2C9.5 20.6 14.5 20.6 17 19.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.8"/>
  `,

  // Solace: Radiant sacred lotus-cross crest
  Solace: `
    <circle cx="12" cy="12" r="8.6" stroke="currentColor" stroke-width="1.4" opacity="0.55"/>
    <path d="M12 3.4L14.2 9.8L20.6 12L14.2 14.2L12 20.6L9.8 14.2L3.4 12L9.8 9.8Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" fill="currentColor" fill-opacity="0.22"/>
    <path d="M12 7.4V16.6M7.4 12H16.6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  `,

  // Requiem: Gothic crescent & spectral sigil
  Requiem: `
    <path d="M16.8 4.4A8.6 8.6 0 1 0 19.4 17.6A6.8 6.8 0 1 1 16.8 4.4Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" fill="currentColor" fill-opacity="0.24"/>
    <path d="M16.2 7.2L17.4 10.2L20.4 11.4L17.4 12.6L16.2 15.6L15 12.6L12 11.4L15 10.2Z" fill="currentColor"/>
  `,

  // None: Faceted neutral crystal prism
  None: `
    <path d="M12 2.5L20 12L12 21.5L4 12Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.2"/>
    <path d="M12 6.8L16.2 12L12 17.2L7.8 12Z" fill="currentColor" fill-opacity="0.7"/>
  `,
};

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
};

export function factorIcon(factor: Factor, size = 18): string {
  const src = FACTOR_ART_ASSETS[factor];
  if (src) {
    // Slightly scale up artwork emblems so intricate crests stay super crisp and readable
    const renderSize = size <= 16 ? Math.round(size * 1.25) : Math.round(size * 1.18);
    return `<span class="factor-crest factor-${factor.toLowerCase()} factor-crest-img" style="--icon-size:${renderSize}px" aria-hidden="true"><img src="${src}" width="${renderSize}" height="${renderSize}" alt="" decoding="async" /></span>`;
  }
  const path = FACTOR_PATHS[factor] ?? FACTOR_PATHS.None;
  return svgWrap(`factor-crest factor-${factor.toLowerCase()}`, size, path);
}

/**
 * Crisp anime-TCG UI icons for HUD, buttons, stats, banners, and VFX.
 */
const UI_ICON_PATHS: Record<IconName, string> = {
  sword: `
    <path d="M19.5 4.5L13.2 10.8M19.5 4.5L19 9.5L11.8 16.7L7.3 12.2L14.5 5L19.5 4.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.22"/>
    <path d="M6.2 11.1L12.9 17.8M8.4 15.6L4.5 19.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  `,

  swords: `
    <path d="M19.5 4.5L19 9L11.5 16.5L7.5 12.5L15 5L19.5 4.5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" fill="currentColor" fill-opacity="0.2"/>
    <path d="M4.5 4.5L9 5L16.5 12.5L12.5 16.5L5 9L4.5 4.5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" fill="currentColor" fill-opacity="0.16"/>
    <path d="M5 19L9.5 14.5M19 19L14.5 14.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  `,

  shield: `
    <path d="M12 2.6L19.5 5.6V11.8C19.5 16.4 16.2 19.8 12 21.6C7.8 19.8 4.5 16.4 4.5 11.8V5.6L12 2.6Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.22"/>
    <path d="M12 6.2V17.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
  `,

  heart: `
    <path d="M12 20.6C12 20.6 4 15.5 4 9.4C4 6.6 6.2 4.5 8.8 4.5C10.4 4.5 11.4 5.3 12 6.3C12.6 5.3 13.6 4.5 15.2 4.5C17.8 4.5 20 6.6 20 9.4C20 15.5 12 20.6 12 20.6Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.32"/>
  `,

  soul: `
    <path d="M12 2.4L19.2 12L12 21.6L4.8 12Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.3"/>
    <path d="M12 7.2L15.4 12L12 16.8L8.6 12Z" fill="currentColor"/>
  `,

  crown: `
    <path d="M3.2 17.8L4.8 7.6L9.4 11.8L12 5.4L14.6 11.8L19.2 7.6L20.8 17.8H3.2Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.26"/>
    <path d="M4.2 20.2H19.8" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
  `,

  flame: `
    <path d="M12.6 2.4C13.8 5.8 11.4 7.8 12 10C13.7 8.8 15 7.2 15.6 5.2C18.2 7.8 19.4 11 19 14.3C18.5 18.2 15.6 21.3 11.9 21.5C7.8 21.7 4.7 18.6 4.9 14.4C5.1 10.1 8.4 6.4 12.6 2.4Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.28"/>
    <path d="M12 12.2C13.6 13.8 14.3 15.4 13.8 17.2C13.3 18.6 12.1 19.3 11 19C9.7 18.7 9.1 17.3 9.5 15.9C9.9 14.5 11 13.4 12 12.2Z" fill="currentColor"/>
  `,

  bolt: `
    <path d="M13.5 2.2L5.2 13.2H11.4L10.2 21.8L18.8 10.8H12.6L13.5 2.2Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.3"/>
  `,

  spark: `
    <path d="M12 2.2L14.4 9.6L21.8 12L14.4 14.4L12 21.8L9.6 14.4L2.2 12L9.6 9.6Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" fill="currentColor" fill-opacity="0.32"/>
  `,

  book: `
    <path d="M12 6.8C9.8 5.2 6.8 4.8 3.6 5.8V18.2C6.8 17.2 9.8 17.6 12 19.2C14.2 17.6 17.2 17.2 20.4 18.2V5.8C17.2 4.8 14.2 5.2 12 6.8Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.2"/>
    <path d="M12 6.8V19.2" stroke="currentColor" stroke-width="1.6"/>
  `,

  trophy: `
    <path d="M7.2 4.2H16.8V10.2C16.8 13.1 14.7 15.4 12 15.4C9.3 15.4 7.2 13.1 7.2 10.2V4.2Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.25"/>
    <path d="M7.2 6.2H4.2V8.8C4.2 10.7 5.5 12 7.2 12.2M16.8 6.2H19.8V8.8C19.8 10.7 18.5 12 16.8 12.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M12 15.4V19.6M8.2 19.8H15.8" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
  `,

  mulligan: `
    <path d="M19.2 8.2A7.8 7.8 0 0 0 6.2 6.6L4.2 8.6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M4.2 4.8V8.6H8" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M4.8 15.8A7.8 7.8 0 0 0 17.8 17.4L19.8 15.4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M19.8 19.2V15.4H16" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
  `,

  eye: `
    <path d="M2.6 12C5 7.8 8.2 5.8 12 5.8C15.8 5.8 19 7.8 21.4 12C19 16.2 15.8 18.2 12 18.2C8.2 18.2 5 16.2 2.6 12Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.16"/>
    <circle cx="12" cy="12" r="2.8" fill="currentColor"/>
  `,

  copy: `
    <rect x="9" y="8.5" width="11" height="12" rx="2" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.18"/>
    <path d="M15 8.5V5.5A2 2 0 0 0 13 3.5H6A2 2 0 0 0 4 5.5V14.5A2 2 0 0 0 6 16.5H9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  `,

  exit: `
    <path d="M10.5 4H5.5A1.5 1.5 0 0 0 4 5.5V18.5A1.5 1.5 0 0 0 5.5 20H10.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M14.5 7.8L19.2 12L14.5 16.2M9.5 12H18.8" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
  `,

  home: `
    <path d="M3.5 11.2L12 4L20.5 11.2V19.5A1 1 0 0 1 19.5 20.5H14.5V14.5H9.5V20.5H4.5A1 1 0 0 1 3.5 19.5V11.2Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.2"/>
  `,

  soundOn: `
    <path d="M4.5 9.2H8.4L13.5 4.8V19.2L8.4 14.8H4.5V9.2Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.24"/>
    <path d="M16.5 8.6C17.8 9.7 18.4 10.8 18.4 12C18.4 13.2 17.8 14.3 16.5 15.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M19 6.2C20.9 7.8 21.8 9.8 21.8 12C21.8 14.2 20.9 16.2 19 17.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.75"/>
  `,

  soundOff: `
    <path d="M4.5 9.2H8.4L13.5 4.8V19.2L8.4 14.8H4.5V9.2Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.16"/>
    <path d="M16.4 9.2L21 14.8M21 9.2L16.4 14.8" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
  `,

  undo: `
    <path d="M8.4 6.2L4.2 10.4L8.4 14.6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M4.8 10.4H14.2C17.4 10.4 19.8 12.6 19.8 15.4C19.8 17.8 17.9 19.4 15.2 19.4H12.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
  `,

  fast: `
    <path d="M4.5 6.5L11.5 12L4.5 17.5V6.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.28"/>
    <path d="M12.5 6.5L19.5 12L12.5 17.5V6.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.28"/>
  `,

  moon: `
    <path d="M17.6 15.2A7.6 7.6 0 0 1 9 4.6A8.2 8.2 0 1 0 19.4 15C18.8 15.1 18.2 15.2 17.6 15.2Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.26"/>
    <path d="M17.2 5.4L17.9 7.2L19.7 7.9L17.9 8.6L17.2 10.4L16.5 8.6L14.7 7.9L16.5 7.2Z" fill="currentColor"/>
  `,

  sun: `
    <circle cx="12" cy="12" r="4.4" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.28"/>
    <path d="M12 2.8V5.2M12 18.8V21.2M2.8 12H5.2M18.8 12H21.2M5.5 5.5L7.2 7.2M16.8 16.8L18.5 18.5M18.5 5.5L16.8 7.2M7.2 16.8L5.5 18.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  `,

  cards: `
    <rect x="8.2" y="4.2" width="11.2" height="14.8" rx="2" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.22"/>
    <path d="M8.2 7.5L5.2 8.5A1.8 1.8 0 0 0 4 10.7L6.5 19.2A1.8 1.8 0 0 0 8.8 20.4L15.4 18.9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
    <path d="M13.8 9L15.6 11.6L13.8 14.2L12 11.6Z" fill="currentColor"/>
  `,

  grave: `
    <path d="M6.5 20V10.5A5.5 5.5 0 0 1 17.5 10.5V20" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.2"/>
    <path d="M4 20H20M12 8.2V14.4M9.4 10.8H14.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  `,

  exile: `
    <ellipse cx="12" cy="12" rx="8.8" ry="4.4" transform="rotate(-28 12 12)" stroke="currentColor" stroke-width="1.7"/>
    <ellipse cx="12" cy="12" rx="8.8" ry="4.4" transform="rotate(28 12 12)" stroke="currentColor" stroke-width="1.7" opacity="0.72"/>
    <circle cx="12" cy="12" r="2.6" fill="currentColor"/>
  `,

  check: `
    <path d="M4.8 12.6L9.6 17.4L19.4 6.8" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
  `,

  close: `
    <path d="M6 6L18 18M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
  `,

  clock: `
    <circle cx="12" cy="12" r="8.6" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.14"/>
    <path d="M12 7.2V12.2L15.6 14.4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
  `,

  warning: `
    <path d="M12 3.2L21 19.4H3L12 3.2Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.22"/>
    <path d="M12 9.4V14.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <circle cx="12" cy="16.9" r="1.1" fill="currentColor"/>
  `,

  gear: `
    <path d="M12 2.6V5.4M12 18.6V21.4M2.6 12H5.4M18.6 12H21.4M5.4 5.4L7.4 7.4M16.6 16.6L18.6 18.6M18.6 5.4L16.6 7.4M7.4 16.6L5.4 18.6" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="12" cy="12" r="6.2" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.2"/>
    <circle cx="12" cy="12" r="2.3" stroke="currentColor" stroke-width="1.6"/>
  `,

  target: `
    <circle cx="12" cy="12" r="7.5" stroke="currentColor" stroke-width="1.7"/>
    <circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.7" fill="currentColor" fill-opacity="0.28"/>
    <path d="M12 2.4V5.6M12 18.4V21.6M2.4 12H5.6M18.4 12H21.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  `,

  flask: `
    <path d="M9.2 3.4H14.8M10.2 3.4V8.8L5.4 17.6A2 2 0 0 0 7.1 20.6H16.9A2 2 0 0 0 18.6 17.6L13.8 8.8V3.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="currentColor" fill-opacity="0.2"/>
    <path d="M7.6 15.2H16.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="10.8" cy="17.8" r="1" fill="currentColor"/>
    <circle cx="13.8" cy="16.9" r="0.8" fill="currentColor"/>
  `,
};

export function uiIcon(name: IconName, size = 16): string {
  const path = UI_ICON_PATHS[name];
  return svgWrap(`ui-icon ui-icon-${name}`, size, path);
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
