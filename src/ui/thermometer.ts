import type { DreamsEditorController } from '../editor/editorController';
import { byId } from './controls';

/** Fixed-size readouts keep live updates out of the layout and hit-testing
 * paths while a pointer is drawing on the viewport. */
function counter(id: string): (value: string) => void {
  const canvas = byId(id, 'canvas');
  const { width, height } = canvas;
  const scale = Math.max(1, window.devicePixelRatio);
  canvas.style.width = width + 'px';
  canvas.style.height = height + 'px';
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d')!;
  const style = getComputedStyle(canvas);
  ctx.scale(scale, scale);
  ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
  ctx.fillStyle = style.color;
  ctx.textBaseline = 'middle';
  return value => {
    if (canvas.getAttribute('aria-label') === value) return;
    canvas.setAttribute('aria-label', value);
    ctx.clearRect(0, 0, width, height);
    ctx.fillText(value, 0, height / 2 + 1, width);
  };
}

function setText(element: HTMLElement, value: string): void {
  if (element.textContent !== value) element.textContent = value;
}

export function bindThermometer(editor: DreamsEditorController): void {
  const hud = byId('thermometer-hud', 'details');
  const warning = byId('capacity-warning');
  const ring = byId('ring-splats');
  const circumference = 2 * Math.PI * Number(ring.getAttribute('r'));
  ring.setAttribute('stroke-dasharray', String(circumference));
  const used = counter('stat-percent');
  const splats = byId('stat-splats');
  const split = byId('stat-splat-split');
  const edits = byId('stat-edits');
  const fps = counter('stat-fps');
  const sort = byId('stat-sort');
  const fmt = new Intl.NumberFormat('fr-FR').format;
  const percent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1 }).format;

  editor.onStats(stats => {
    const budget = editor.objects.budget;
    const total = budget ? budget.fixed + budget.copies * stats.totalSplats : stats.totalSplats;
    const ratio = Math.min(1, total / stats.maxSplats);
    const offset = String(circumference * (1 - ratio));
    if (ring.getAttribute('stroke-dashoffset') !== offset) ring.setAttribute('stroke-dashoffset', offset);
    hud.classList.toggle('near-limit', ratio >= 0.9);
    warning.hidden = ratio < 0.9 || stats.isPlaying;
    if (!warning.hidden) {
      const value = ratio === 1 ? 'Pleine' : percent(ratio);
      if (warning.dataset.compact !== value) warning.dataset.compact = value;
      setText(warning, ratio === 1 ? 'Scène pleine' : 'Capacité · ' + value);
    }
    used(ratio === 1 ? 'Pleine' : percent(ratio));
    fps(stats.fps + ' i/s');
    setText(splats, fmt(total) + ' / ' + fmt(stats.maxSplats) + ' splats');
    setText(split, budget ? fmt(stats.totalSplats) + ' par exemplaire × ' + fmt(budget.copies)
      : fmt(stats.sculptSplats) + ' de sculpture · ' + fmt(stats.paintSplats) + ' de peinture');
    setText(edits, budget ? fmt(budget.fixed) + ' pour le reste de la scène' : fmt(stats.cloneSplats) + ' pour les objets');
    setText(sort, 'Tri en ' + stats.sortMs.toFixed(1).replace('.', ',') + ' ms');
  });
}
