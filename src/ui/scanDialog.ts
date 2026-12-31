import { runFileTask } from '../io/fileTasks';
import { scanResolution, type ScanOptions } from '../io/scanResolution';
import type { ScanFormat } from '../io/splatReader';
import type { ImportedScan } from '../io/splatImporter';
import { inspectScan } from '../io/splatReader';
import { SPLAT_STRIDE } from '../splats/layout';
import { byId, fillTrack, pressed } from './controls';
import { pointWarning, RECOMMENDED_POINTS } from './pointWarning';
import { scanPreview } from './scanPreview';

const fmt = (n: number) => n.toLocaleString('fr-FR');
const quantity = (n: number, unit: string) => fmt(n) + ' ' + unit + (n === 1 ? '' : 's');

/** Convert only the latest requested resolution. Accepting commits the exact
 * asset on display without reading or converting the file again. */
export async function prepareScan(
  file: File, format: ScanFormat, options: ScanOptions, parent: AbortSignal, sceneCount = 0,
): Promise<ImportedScan | undefined> {
  const info = format === 'obj' || format === 'stl'
    ? await runFileTask('inspect', { file, format }, parent)
    : await inspectScan(file, format);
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
  // A triangle surface has no intrinsic maximum. The slider is a shortcut,
  // while the numeric field accepts larger custom resolutions.
  const high = Number.isFinite(sizes.max) ? sizes.max : RECOMMENDED_POINTS;
  byId('scan-max').firstChild!.textContent = mesh ? 'Fin' : 'Original';
  const choices = ['light', 'balanced', 'max'].map((name, i) => ({
    button: byId('scan-' + name, 'button'), value: [sizes.light, sizes.balanced, high][i],
  }));
  const lifetime = new AbortController();
  const { signal } = lifetime;
  let timer = 0, pending: AbortController | undefined;
  let scan: ImportedScan | undefined;
  let selected = NaN;
  let preview: ReturnType<typeof scanPreview> | undefined;

  byId('scan-title').textContent = file.name;
  byId('scan-source').textContent = mesh
    ? 'Maillage ' + format.toUpperCase() + ' · ' + quantity(info.count, 'sommet') + ' · ' + quantity(info.faces, 'face')
    : info.kind === 'points' ? 'Nuage PLY · ' + quantity(info.count, 'point')
    : format.toUpperCase() + ' · ' + quantity(info.count, 'gaussienne');
  byId('scan-method').textContent = mesh
    ? format === 'obj' ? 'Couleurs des sommets uniquement. Les textures et fichiers MTL sont ignorés.'
    : format === 'stl' ? 'Maillage sans couleur. Utilisez Teinter après l’import.'
    : 'Les points couvrent le maillage. Augmentez la résolution pour affiner les contours.'
    : info.kind === 'points' ? 'La taille suit la densité du nuage. L’orientation est estimée si nécessaire.'
    : 'Les gaussiennes gardent leurs proportions et leur orientation.';
  slider.max = String(high);
  if (Number.isFinite(sizes.max)) field.max = String(sizes.max);
  else field.removeAttribute('max');
  field.disabled = slider.disabled = sizes.max === 1;
  dialog.querySelector<HTMLElement>('.scan-presets')!.hidden = sizes.max < 3;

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
    const valid = Number.isSafeInteger(count) && count >= 1 && count <= sizes.max;
    field.setAttribute('aria-invalid', String(!valid));
    for (const choice of choices) pressed(choice.button, choice.value === count);
    const warning = pointWarning(sceneCount + count);
    budget.classList.toggle('caution', !valid || !!warning);
    if (!valid) {
      budget.textContent = Number.isFinite(sizes.max) ? 'Entrez un nombre entier de 1 à ' + fmt(sizes.max) + '.'
        : 'Entrez un nombre entier positif.';
      status('Résolution hors limites', true);
      return;
    }
    if (field.valueAsNumber !== count) field.value = String(count);
    slider.max = String(Math.max(high, count));
    slider.value = String(count);
    if (sizes.max > 1) fillTrack(slider, quantity(count, 'point'));
    else slider.style.setProperty('--progress', '100%');
    const reduced = !mesh && count < info.count;
    accept.textContent = reduced ? 'Importer la version réduite' : 'Importer';
    budget.textContent = quantity(count, 'point') + ' · ' +
      (count * SPLAT_STRIDE * Float32Array.BYTES_PER_ELEMENT / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' Mo de données brutes' +
      (warning ? ' · ' + warning + ' après import (' + fmt(sceneCount + count) + ' pts)' : '');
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
