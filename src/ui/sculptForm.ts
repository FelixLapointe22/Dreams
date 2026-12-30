import { MathUtils } from 'three';
import { SCALE_AXES, ROTATION_FIELDS, type ScaleField, type SculptForm, type PrimitiveType } from '../types';
import type { DreamsEditorController } from '../editor/editorController';
import { createSculptForm } from '../editor/editorSettings';
import { angleDegrees, MAX_SCALE, MIN_SCALE, parseTransform } from '../editor/tools/cloneTransform';
import { bindSlider, buttons, byId, decimal, describe, fillTrack, pressed, symbol } from './controls';

const examples: Record<string, { type: PrimitiveType; form: SculptForm }> = {
  dune: { type: 'sphere', form: { ...createSculptForm(), scaleX: 2.4, scaleY: .46, scaleZ: 1.35 } },
  board: { type: 'box', form: { ...createSculptForm(), scaleX: 2.5, scaleY: .25, scaleZ: .72 } },
  ribbon: { type: 'box', form: { ...createSculptForm(), scaleX: 1.35, scaleY: .21, scaleZ: .32,
    followStroke: true, twist: 90 } },
};
const formKeys = Object.keys(createSculptForm()) as (keyof SculptForm)[];

export function bindSculptForm(editor: DreamsEditorController): () => void {
  const { brush, handles } = editor;
  const { form } = brush;
  const app = byId('application-btn');
  const follow = byId('form-follow', 'input');
  const confirm = byId('form-confirm', 'input');
  const all = byId('form-all');
  const tip = byId('form-tip');
  const title = byId('form-btn').querySelector('span')!;
  const grip = byId('twist-grip');
  const refresh = () => {
    editor.rebuildGhostMeshes();
    editor.refreshUi();
  };
  const lock = (axis: ScaleField) => {
    handles.formField = axis;
    editor.refreshUi();
  };
  all.onclick = () => lock('scale');
  app.onclick = () => editor.toggleApplication();
  confirm.onchange = () => {
    editor.interaction.confirmPlacement = confirm.checked;
    editor.refreshUi();
  };
  follow.onchange = () => {
    form.followStroke = follow.checked;
    refresh();
  };
  const twistTip = byId('twist-tip');
  const presets = buttons('[data-form-preset]');
  const showPreset = () => {
    for (const button of presets) {
      const example = examples[button.dataset.formPreset!];
      pressed(button, brush.primitive === example.type &&
        (!example.form.followStroke || brush.application === 'smear') &&
        formKeys.every(key => form[key] === example.form[key]));
    }
  };
  const twist = bindSlider('twist', () => form.twist, value => {
    form.twist = value;
    showPreset();
  }, value => value + '°/m');

  const applyForm = (settings: SculptForm) => {
    Object.assign(form, settings);
    handles.formField = 'scale';
    refresh();
  };
  byId('reset-form').onclick = () => applyForm(createSculptForm());
  for (const button of presets) {
    button.onclick = () => {
      const example = examples[button.dataset.formPreset!];
      brush.primitive = example.type;
      if (example.form.followStroke) brush.application = 'smear';
      applyForm(example.form);
    };
  }

  function axisControl(field: typeof SCALE_AXES[number] | typeof ROTATION_FIELDS[number]) {
    const axis = field.slice(-1);
    const size = field.startsWith('scale');
    const signed = field !== 'rotationY';
    const id = 'form-' + (size ? 'scale-' : 'rot-') + axis.toLowerCase();
    const label = (size ? 'Proportion ' : 'Angle ') + axis;
    const row = document.createElement('div');
    row.className = size ? 'scale-axis' : 'rotation-axis';
    row.innerHTML = (size
      ? '<button data-form-axis="' + field + '" aria-label="Poignée de la forme sur ' + axis + '">' + axis + '</button>'
      : '<label for="slider-' + id + '">' + axis + '</label>') +
      '<input type="range" id="slider-' + id + '" aria-label="' + label + '" />' +
      '<label class="pose-value"><input id="' + id + '-value" type="text" autocomplete="off" inputmode="decimal"' +
      ' aria-label="' + label + ' de la forme" /><span aria-hidden="true">' + (size ? '×' : '°') + '</span></label>';
    byId(size ? 'form-size' : 'form-rotation').append(row);
    const button = row.querySelector('button');
    if (button) button.onclick = () => lock(field as ScaleField);
    const slider = byId('slider-' + id, 'input');
    const input = byId(id + '-value', 'input');
    slider.min = String(size ? MIN_SCALE : signed ? -180 : 0);
    slider.max = String(size ? MAX_SCALE : signed ? 180 : 360);
    slider.step = size ? '.01' : '.1';
    const value = () => size ? form[field] : angleDegrees(form[field], signed);
    const format = () => size ? decimal(value()) : value().toLocaleString('fr-FR');
    const apply = (n: number) => {
      form[field] = size ? n : MathUtils.degToRad(n);
      refresh();
    };
    slider.oninput = () => apply(slider.valueAsNumber);
    input.onkeydown = event => {
      if (event.key === 'Escape') input.value = format();
      if (event.key === 'Enter' || event.key === 'Escape') input.blur();
    };
    input.onchange = () => {
      const number = parseTransform(input.value, size ? 'scale' : 'rotate', signed);
      if (number !== undefined) apply(number);
      else editor.onMessage?.(size ? 'Entrez une proportion de 0,20 à 3,50.' : 'Entrez un angle en degrés.');
      input.value = format();
    };
    return () => {
      if (button) pressed(button, handles.formField === field);
      if (document.activeElement !== input) input.value = format();
      slider.value = String(value());
      fillTrack(slider, format() + (size ? ' ×' : '°'));
    };
  }
  const fields = [...SCALE_AXES, ...ROTATION_FIELDS].map(axisControl);
  // An explicit second contact on this control never joins the canvas
  // pointer map. A second contact on the scene still belongs to the camera.
  let drag: { id: number; y: number } | undefined;
  grip.onpointerdown = event => {
    if (drag || event.button !== 0) return;
    event.preventDefault();
    drag = { id: event.pointerId, y: event.clientY };
    grip.setPointerCapture(event.pointerId);
  };
  grip.onpointermove = event => {
    if (!drag || event.pointerId !== drag.id) return;
    const turn = editor.turnRibbon((drag.y - event.clientY) * 1.5);
    drag.y = event.clientY;
    if (turn !== undefined) grip.querySelector('span')!.textContent = Math.round(turn) + '°';
  };
  grip.onlostpointercapture = () => {
    drag = undefined;
    grip.querySelector('span')!.textContent = 'Tordre';
  };
  grip.onclick = () => { if (!editor.drawing) byId('form-btn').click(); };

  return () => {
    const stamp = brush.application === 'stamp';
    const flow = !stamp && form.followStroke;
    symbol(app, stamp ? 'tampon' : 'continu');
    app.querySelector('span')!.textContent = stamp ? 'Tampon' : 'Continu';
    describe(app, stamp ? 'Tampon · Passer en continu (T)' : 'En continu · Passer au tampon (T)');
    pressed(app, stamp);
    grip.hidden = !flow;
    title.textContent = stamp ? 'Proportions et rotation' : 'Proportions, rotation et torsion';
    follow.checked = form.followStroke;
    byId('form-flow').hidden = stamp;
    byId('twist-options').hidden = !flow;
    byId('form-review').hidden = !stamp || !!editor.pendingPlacement;
    confirm.checked = editor.interaction.confirmPlacement;
    showPreset();
    tip.hidden = flow;
    twistTip.textContent = editor.interaction.tablet ? 'En traçant, glissez sur Tordre.' :
      'Pendant le trait, glissez sur Tordre, tournez la molette ou utilisez R et Maj + R.';
    tip.textContent = stamp ? 'Glissez la flèche pour ajuster l’axe choisi ou le rayon avec Tout. La poignée orange tourne la forme.' :
      'Le rayon règle la taille globale. Les proportions restent identiques sous la pression du Pencil.';
    pressed(all, handles.formField === 'scale');
    for (const render of fields) render();
    twist();
  };
}
