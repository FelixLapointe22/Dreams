import type { DreamsEditorController } from '../editor/editorController';
import { parseTransform } from '../editor/tools/cloneTransform';
import { SelectionTransform } from '../editor/tools/selectionTransform';
import type { Point3 } from '../types';
import { byId, decimal, fillTrack, multiplier } from './controls';
import type { ToolSheet } from './toolSheet';

const number = (value: number) => String(value).replace('.', ',');

/** The numeric controls edit a single relative transform. The user can
 * compare a rotation, a translation and a scale before accepting them all. */
export function bindCollectivePanel(editor: DreamsEditorController, sheet: ToolSheet) {
  const { handles, assembly } = editor;
  const angles = byId('collective-angles');
  const caption = byId('collective-caption');
  const help = byId('collective-help');
  const accept = byId('apply-collective', 'button');
  const reset = byId('reset-collective', 'button');
  const center = Array.from(document.querySelectorAll<HTMLInputElement>('[data-center]'));
  const scale = byId('selection-scale', 'input');
  const size = byId('selection-scale-slider', 'input');
  const rotations = ['X', 'Y', 'Z'].map(axis => {
    const id = 'selection-rot-' + axis.toLowerCase();
    const row = document.createElement('div');
    row.className = 'rotation-axis';
    row.innerHTML = '<label for="' + id + '-slider">' + axis + '</label>' +
      '<input type="range" min="-180" max="180" step="0.1" id="' + id + '-slider" aria-label="Rotation ' + axis + '" />' +
      '<label class="pose-value"><input type="text" inputmode="decimal" autocomplete="off" id="' + id +
      '" aria-label="Angle ' + axis + ' en degrés" /><span aria-hidden="true">°</span></label>';
    angles.append(row);
    return { input: byId(id, 'input'), slider: byId(id + '-slider', 'input') };
  });
  const fields = [{ input: scale, slider: size }, ...rotations];

  function preview(): void {
    const edit = handles.adjustment;
    if (!edit) return;
    let error = '';
    const position = center.map((input, i) => {
      const raw = input.value.trim().replace(',', '.');
      const value = Number(raw);
      const invalid = !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw) || Math.abs(value) > 1e12;
      input.setAttribute('aria-invalid', String(invalid));
      if (invalid) error = 'Vérifiez la position du centre.';
      // Merely opening a sheet must not round an existing position.
      const start = edit.original.position[i];
      return value === +start.toFixed(3) ? start : value;
    }) as Point3;
    const [factor, x, y, z] = fields.map(({ input, slider }) => {
      const scaling = input === scale;
      const value = parseTransform(input.value, scaling ? 'scale' : 'rotate', true);
      const invalid = value === undefined || scaling && (value < edit.min || value > edit.max);
      input.setAttribute('aria-invalid', String(invalid));
      if (invalid) {
        error = scaling ? 'Taille possible de ' + multiplier(edit.min) + ' à ' + multiplier(edit.max) + '.' :
          'Vérifiez les angles en degrés.';
        return 0;
      }
      slider.value = String(value);
      if (!slider.disabled) fillTrack(slider, scaling ? multiplier(value) : number(value) + '°');
      return value;
    });
    if (!error) {
      const d = Math.PI / 180;
      edit.update({ position, scale: factor, rotationX: x * d, rotationY: y * d, rotationZ: z * d });
      handles.invalidate();
    }
    help.textContent = error || (size.disabled ? 'Les pièces ont déjà atteint les deux limites de taille.' :
      'Taille et angles relatifs à la pose actuelle. Fermez pour annuler l’aperçu.');
    accept.disabled = !!error || !edit.changed;
    reset.disabled = !error && !edit.changed;
  }

  function initialize() {
    const edit = handles.adjustment;
    if (!edit) return;
    size.min = String(edit.min);
    size.max = String(edit.max);
    size.disabled = scale.disabled = edit.min === edit.max;
    scale.value = decimal(1);
    for (const { input } of rotations) input.value = '0';
    center.forEach((input, i) => { input.value = number(+edit.original.position[i].toFixed(3)); });
    preview();
  }

  for (const { input, slider } of fields) {
    slider.oninput = () => {
      input.value = input === scale ? decimal(slider.valueAsNumber) : number(slider.valueAsNumber);
      preview();
    };
  }
  for (const input of [...fields.map(f => f.input), ...center]) {
    input.oninput = preview;
    input.onfocus = () => input.select();
    input.onkeydown = event => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      input.blur();
    };
  }
  reset.onclick = initialize;
  accept.onclick = () => {
    const edit = handles.adjustment;
    if (!edit || !editor.canManageFiles || !edit.commit(assembly, () => editor.pushUndoState())) return;
    sheet.close();
    editor.scheduleStrokePreview();
    editor.refreshUi();
  };

  return () => {
    handles.adjustment = new SelectionTransform(assembly);
    const name = assembly.selectedGroup?.name;
    caption.textContent = (name ? name + ' · ' : '') + assembly.selection.ids.size + ' objets';
    initialize();
  };
}
