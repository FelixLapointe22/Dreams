import { runFileTask } from '../io/fileTasks';
import { scanResolution, type ScanOptions } from '../io/scanResolution';
import type { SplatFormat } from '../io/splatExporter';
import type { ImportedScan } from '../io/splatImporter';
import { inspectScan } from '../io/splatReader';
import { SCENE_SPLATS } from '../types';
import { byId, fillTrack, pressed } from './controls';
import { scanPreview } from './scanPreview';

const fmt = (n: number) => n.toLocaleString('fr-FR');
const quantity = (n: number, unit: string) => fmt(n) + ' ' + unit + (n === 1 ? '' : 's');

/** Convert only the latest requested resolution. Accepting commits the exact
 * asset on display without reading or converting the file again. */
export async function prepareScan(
  file: File, format: SplatFormat, options: ScanOptions, parent: AbortSignal,
): Promise<ImportedScan | undefined> {
  const info = await inspectScan(file, format);
  if (parent.aborted) return;
  const mesh = info.kind === 'mesh';
  const sizes = scanResolution(info.count, mesh, options);
  const dialog = byId('scan-dialog', 'dialog');
  const field = byId('scan-samples', 'input');
  const slider = byId('scan-slider', 'input');
  const accept = byId('scan-import', 'button');
  const budget = byId('scan-budget');
  const progress = byId('scan-progress');
  const view = dialog.querySelector<HTMLElement>('.scan-view')!;
  const choices = ['light', 'balanced', 'max'].map((name, i) => ({
    button: byId('scan-' + name, 'button'), value: [sizes.light, sizes.balanced, sizes.max][i],
  }));
  const capacity = dialog.querySelector<HTMLElement>('.scan-capacity')!;
  const lifetime = new AbortController();
  const { signal } = lifetime;
  let timer = 0, pending: AbortController | undefined;
  let scan: ImportedScan | undefined;
  let selected = NaN;
  let preview: ReturnType<typeof scanPreview> | undefined;

  byId('scan-title').textContent = file.name;
  byId('scan-source').textContent = mesh
    ? 'Maillage PLY · ' + quantity(info.count, 'sommet') + ' · ' + quantity(info.faces, 'face')
    : info.kind === 'points' ? 'Nuage PLY · ' + quantity(info.count, 'point')
    : format.toUpperCase() + ' · ' + quantity(info.count, 'gaussienne');
  byId('scan-method').textContent = mesh
    ? 'Les points couvrent le maillage. Augmentez la résolution pour affiner les contours.'
    : info.kind === 'points' ? 'La taille suit la densité du nuage. L’orientation est estimée si nécessaire.'
    : 'Les gaussiennes gardent leurs proportions et leur orientation.';
  field.max = slider.max = String(sizes.max);
  field.disabled = slider.disabled = sizes.max === 1;
  dialog.querySelector<HTMLElement>('.scan-presets')!.hidden = sizes.max < 3;
  capacity.querySelector('i')!.style.width = 100 * (1 - options.budget / SCENE_SPLATS) + '%';

  function status(message: string, error = false): void {
    view.setAttribute('aria-busy', String(!!message && !error));
    progress.hidden = !message;
    progress.classList.toggle('caution', error);
    progress.textContent = message;
    dialog.querySelector<HTMLElement>('.scan-camera')!.hidden = !!message;
  }

  async function convert(samples: number): Promise<void> {
    const job = pending = new AbortController();
    try {
      const result = await runFileTask('scan', { file, format, options: { ...options, samples } }, job.signal);
      if (job.signal.aborted) return;
      scan = result;
      try {
        preview ??= scanPreview(signal);
        preview.display(scan.asset);
        status('');
      } catch {
        // Devices with no spare WebGL context can still place the object.
        status('Aperçu indisponible. L’objet est prêt à importer.', true);
      }
      accept.disabled = false;
    } catch (e) {
      if (!job.signal.aborted) status(e instanceof Error ? e.message : 'Scan illisible.', true);
    }
  }

  function choose(count: number, delay = 0): void {
    if (selected === count && scan) return;
    selected = count;
    clearTimeout(timer);
    pending?.abort();
    preview?.clear();
    scan = undefined;
    accept.disabled = true;
    const valid = Number.isInteger(count) && count >= 1 && count <= sizes.max;
    field.setAttribute('aria-invalid', String(!valid));
    for (const choice of choices) pressed(choice.button, choice.value === count);
    const free = options.budget - count;
    capacity.querySelector('b')!.style.width = valid ? 100 * count / SCENE_SPLATS + '%' : '0';
    budget.classList.toggle('caution', !valid || free === 0);
    if (!valid) {
      budget.textContent = 'Entrez un nombre entier de 1 à ' + fmt(sizes.max) + '.';
      status('Résolution hors limites', true);
      return;
    }
    if (field.valueAsNumber !== count) field.value = String(count);
    slider.value = String(count);
    if (sizes.max > 1) fillTrack(slider, quantity(count, 'point'));
    else slider.style.setProperty('--progress', '100%');
    const reduced = !mesh && count < info.count;
    accept.textContent = reduced ? 'Importer la version réduite' : 'Importer';
    budget.textContent = free
      ? quantity(free, 'point') + (free === 1 ? ' disponible' : ' disponibles') + ' après import'
      : 'La scène sera pleine après import.';
    status('Calcul de l’aperçu…');
    timer = window.setTimeout(() => void convert(count), delay);
  }

  return new Promise(resolve => {
    function finish(result?: ImportedScan): void {
      clearTimeout(timer);
      pending?.abort();
      lifetime.abort();
      dialog.close();
      resolve(result);
    }
    const cancel = () => finish();
    parent.addEventListener('abort', cancel, { once: true, signal });
    dialog.addEventListener('close', () => { if (!dialog.open) cancel(); }, { signal });
    dialog.addEventListener('cancel', e => { e.preventDefault(); cancel(); }, { signal });
    byId('scan-close').addEventListener('click', cancel, { signal });
    byId('scan-cancel').addEventListener('click', cancel, { signal });
    accept.addEventListener('click', () => { if (scan) finish(scan); }, { signal });
    for (const { button, value } of choices) {
      button.querySelector('small')!.textContent = fmt(value);
      button.addEventListener('click', () => choose(value), { signal });
    }
    field.addEventListener('input', () => choose(field.valueAsNumber, 320), { signal });
    field.addEventListener('keydown', e => { if (e.key === 'Enter') field.blur(); }, { signal });
    slider.addEventListener('input', () => choose(slider.valueAsNumber, 180), { signal });
    choose(sizes.count);
    dialog.showModal();
    dialog.querySelector('.scan-body')!.scrollTop = 0;
  });
}
