export const SCAN_SVG = '<svg viewBox="0 0 20 20" fill="#7bcebe"><circle cx="6" cy="6" r="3"/><circle cx="14" cy="7" r="2.5"/><circle cx="10" cy="14" r="3.5"/></svg>';

// Symbols shared with the fields in index.html. Use local art only.
export const MOVEMENTS = ['stop', 'air', 'texture', 'moteur', 'goutte', 'zone'] as const;
export const GADGETS = {
  trigger: 'zone', timer: 'horloge', mover: 'moteur', keyframe: 'pose',
  checkpoint: 'relais', prize: 'orbe', sound: 'son', light: 'lampe',
} as const;

export function icon(name: string): string {
  return `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
}
