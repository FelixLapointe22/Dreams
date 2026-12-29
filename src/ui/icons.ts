import type { ElementCatalogId, SplatEffectId, SplatProfileId } from '../types';

export const PROFILE_SVGS: Record<SplatProfileId, string> = {
  0: `<svg viewBox="0 0 20 20"><defs><radialGradient id="g0"><stop offset="0%" stop-color="#f4a261"/><stop offset="100%" stop-color="#f4a261" stop-opacity="0"/></radialGradient></defs><circle cx="10" cy="10" r="8" fill="url(#g0)"/></svg>`,
  1: `<svg viewBox="0 0 20 20"><rect x="3" y="5" width="14" height="10" rx="4.5" fill="#e9c46a" opacity="0.9"/><path d="M5 8.5h10M5 11.5h10" stroke="#1b1917" stroke-width="1" opacity="0.35"/></svg>`,
  2: `<svg viewBox="0 0 20 20"><path d="M10 2C12.2 8 12.8 13 12.5 18H7.5C7.2 13 7.8 8 10 2Z" fill="#52b788"/></svg>`,
  3: `<svg viewBox="0 0 20 20"><rect x="4" y="4" width="12" height="12" rx="1.2" fill="#e5dcd0"/></svg>`,
  4: `<svg viewBox="0 0 20 20"><circle cx="8" cy="8.5" r="4.2" fill="#74c69d" opacity="0.85"/><circle cx="12.8" cy="9.5" r="3.6" fill="#95d5b2" opacity="0.85"/><circle cx="9.8" cy="13" r="3.4" fill="#52b788" opacity="0.85"/></svg>`,
};

export const EFFECT_SVGS: Record<SplatEffectId, string> = {
  0: `<svg viewBox="0 0 20 20" fill="none" stroke="#9aa0a6" stroke-width="1.6"><circle cx="10" cy="10" r="5.5"/></svg>`,
  1: `<svg viewBox="0 0 20 20" fill="none" stroke="#72efdd" stroke-width="1.7"><path d="M3 12c2-3 4.5-3 7 0s5 3 7 0" stroke-linecap="round"/></svg>`,
  2: `<svg viewBox="0 0 20 20" fill="none" stroke="#f4a261" stroke-width="1.6"><path d="M5 10l2-4 3 8 3-6 2 2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  3: `<svg viewBox="0 0 20 20" fill="none" stroke="#56cfe1" stroke-width="1.7"><path d="M4 6h9m0 0-2.5-2.5M13 6l-2.5 2.5M4 13h11m0 0-2.5-2.5M15 13l-2.5 2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  4: `<svg viewBox="0 0 20 20" fill="none" stroke="#ff9f1c" stroke-width="1.7"><path d="M7 16c0-3 2-4 2-7m4 7c0-2.5 1.5-3.5 1.5-6" stroke-linecap="round"/><circle cx="9" cy="5" r="1" fill="#ff9f1c"/></svg>`,
  5: `<svg viewBox="0 0 20 20" fill="none" stroke="#e9c46a" stroke-width="1.6"><circle cx="10" cy="10" r="3.2"/><circle cx="10" cy="10" r="6.8" stroke-dasharray="2.5 2.5"/></svg>`,
};

export const BLUEPRINT_SVGS: Record<ElementCatalogId, string> = {
  'floating-pad': `<svg viewBox="0 0 20 20" fill="none" stroke="#95d5b2" stroke-width="1.6"><ellipse cx="10" cy="8.5" rx="6.5" ry="2.8"/><path d="M4.5 9.5c1.5 3.5 3.5 5 5.5 5s4-1.5 5.5-5"/></svg>`,
  'stone-pillar': `<svg viewBox="0 0 20 20" fill="none" stroke="#dfd3c3" stroke-width="1.6"><rect x="5" y="3" width="10" height="2.5"/><rect x="6.8" y="5.5" width="6.4" height="9"/><rect x="5" y="14.5" width="10" height="2.5"/></svg>`,
  'moss-boulder': `<svg viewBox="0 0 20 20" fill="none" stroke="#74c69d" stroke-width="1.6"><path d="M4 13.5c0-4 2.5-7 6.5-7 3.2 0 5.5 2.5 5.5 6.5 0 1.5-1.2 2.5-3 2.5H6.5C5 15.5 4 14.7 4 13.5Z"/></svg>`,
  'crystal-lantern': `<svg viewBox="0 0 20 20" fill="none" stroke="#72efdd" stroke-width="1.6"><path d="M10 3l4 5.5-4 6.5-4-6.5L10 3Z"/><path d="M6.5 17h7"/></svg>`,
  'wind-bush': `<svg viewBox="0 0 20 20" fill="none" stroke="#52b788" stroke-width="1.6"><circle cx="8" cy="11" r="4"/><circle cx="12.2" cy="10.5" r="3.6"/><path d="M4 15h12"/></svg>`,
  'ancient-arch': `<svg viewBox="0 0 20 20" fill="none" stroke="#e9c46a" stroke-width="1.7"><path d="M4.5 16V10a5.5 5.5 0 0 1 11 0v6"/></svg>`,
};

export const SCAN_SVG = '<svg viewBox="0 0 20 20" fill="#7bcebe"><circle cx="6" cy="6" r="3"/><circle cx="14" cy="7" r="2.5"/><circle cx="10" cy="14" r="3.5"/></svg>';
