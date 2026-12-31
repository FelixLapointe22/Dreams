import type { DreamsEditorController } from '../editor/editorController';
import { pointWarning } from './pointWarning';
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
  const used = counter('stat-count');
  const overlay = byId('live-stats');
  const warning = byId('density-alert');
  const label = byId('density-label');
  const advice = byId('density-advice');
  const values = byId('live-values');
  const show = byId('show-stats', 'input');
  let previous: string | null | undefined;
  const splats = byId('stat-splats');
  const split = byId('stat-splat-split');
  const edits = byId('stat-edits');
  const fps = counter('stat-fps');
  const sort = byId('stat-sort');
  const fmt = new Intl.NumberFormat('fr-FR').format;

  editor.onStats(stats => {
    const budget = editor.objects.budget;
    const total = budget ? budget.fixed + budget.copies * stats.totalSplats : stats.totalSplats;
    const key = editor.presetId;
    if (key !== previous) {
      previous = key;
      show.checked = key === 'horloge-des-marees' || key === 'port-des-nuages';
    }
    const message = pointWarning(total);
    // Only announce transitions. Reading FPS changes aloud would make
    // the warning unusable with VoiceOver.
    setText(label, message);
    advice.hidden = !message;
    const alert = !!message && !stats.isPlaying;
    overlay.hidden = !show.checked && !alert;
    warning.hidden = !alert;
    values.hidden = !show.checked;
    if (show.checked) setText(values, fmt(total) + ' pts  ·  ' + stats.fps + ' i/s');
    used(fmt(total));
    fps(stats.fps + ' i/s');
    setText(splats, fmt(total) + ' splats');
    setText(split, budget ? fmt(stats.totalSplats) + ' par exemplaire × ' + fmt(budget.copies)
      : fmt(stats.sculptSplats) + ' de sculpture · ' + fmt(stats.paintSplats) + ' de peinture');
    setText(edits, budget ? fmt(budget.fixed) + ' pour le reste de la scène' : fmt(stats.cloneSplats) + ' pour les objets');
    setText(sort, 'Tri en ' + stats.sortMs.toFixed(1).replace('.', ',') + ' ms');
  });
}
