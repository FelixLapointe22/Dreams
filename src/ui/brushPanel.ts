import type { DreamsEditorController } from '../editor/editorController';
import { DEFAULT_RADIUS, MAX_RADIUS, MIN_RADIUS } from '../editor/tools/brushGeometry';
import { SPLAT_EFFECTS, SPLAT_PROFILES, type CoatChannels, type DetailLevel, type PrimitiveType } from '../types';
import { bindSlider, buttons, byId, createCard, decimal, describe, multiplier, percent, pressed, symbol } from './controls';
import { bindFinishes } from './finishes';
import { bindSculptForm } from './sculptForm';
import { icon, MOVEMENTS } from './icons';
import { drawRadiusSphere, drawThumbnail, thumbnail } from './thumbnails';

function formatWaxMetal(value: number): string {
  if (Math.abs(value) < 0.04) return 'Argile';
  return (value < 0 ? 'Cire ' : 'Métal ') + percent(Math.abs(value));
}

const brushSliders = [
  ['blend', 'blend', decimal],
  ['anisotropy', 'anisotropy', multiplier],
  ['opacity', 'opacity', percent],
  ['effect-amt', 'effectAmount', percent],
  ['hue-cycle', 'hueCycle', percent],
  ['wax-metal', 'waxMetal', formatWaxMetal],
  ['roughness', 'roughness', percent],
  ['glow', 'glow', percent],
  ['looseness', 'looseness', multiplier],
  ['ruffle', 'ruffle', percent],
] as const;

/** Native touch and mouse tracking. A touch need not set :active, and the
 * other hand may still be on the canvas when this finger lifts. */
function bindRail(rail: HTMLInputElement, signal: AbortSignal) {
  const min = Number(rail.min);
  const range = Number(rail.max) - min;
  let pointer: number | undefined;
  let dragPen: ((y: number) => void) | undefined;
  const dismiss = () => {
    pointer = undefined;
    dragPen = undefined;
    rail.removeAttribute('data-adjusting');
  };
  rail.onpointerdown = event => {
    if (event.button !== 0 || pointer !== undefined) return;
    pointer = event.pointerId;
    rail.setAttribute('data-adjusting', '');
    if (event.pointerType !== 'pen') return;

    // Pen compatibility mouse events can stop dragging as soon as the tip
    // leaves the 6px thumb. Capture the pen itself, using the native stops.
    event.preventDefault();
    rail.setPointerCapture(pointer);
    const style = getComputedStyle(rail);
    const top = rail.getBoundingClientRect().top;
    const start = top + parseFloat(style.getPropertyValue('--start'));
    const end = top + parseFloat(style.getPropertyValue('--end'));
    const center = end - (end - start) * (rail.valueAsNumber - min) / range;
    const offset = Math.abs(event.clientY - center) <= 3 ? event.clientY - center : 0;
    dragPen = y => {
      const previous = rail.valueAsNumber;
      rail.valueAsNumber = min + range * (end - y + offset) / (end - start);
      if (rail.valueAsNumber !== previous) rail.dispatchEvent(new Event('input', { bubbles: true }));
    };
    dragPen(event.clientY);
  };
  rail.onpointermove = event => {
    if (event.pointerId === pointer) dragPen?.(event.clientY);
  };
  const release = (event: PointerEvent) => {
    if (event.pointerId !== pointer) return;
    if (event.type === 'pointerup') dragPen?.(event.clientY);
    dismiss();
  };
  window.addEventListener('pointerup', release, { capture: true, signal });
  window.addEventListener('pointercancel', release, { capture: true, signal });
  rail.onlostpointercapture = release;
  window.addEventListener('blur', dismiss, { signal });
  window.addEventListener('resize', dismiss, { signal });
  document.addEventListener('visibilitychange', dismiss, { signal });

  return (text: string) => {
    const fraction = (rail.valueAsNumber - min) / range;
    rail.setAttribute('aria-valuetext', text);
    rail.parentElement!.style.setProperty('--fraction', String(fraction));
    return fraction;
  };
}

function bindRadius(editor: DreamsEditorController): () => void {
  const rail = byId('rail-radius', 'input');
  const updateRail = bindRail(rail, editor.signal);
  const label = byId('radius-btn');
  const level = byId('radius-level');
  const readout = byId('radius-readout');
  const feedback = byId('radius-feedback');
  const clay = feedback.querySelector('img')!;
  const sphere = feedback.querySelector('canvas')!;
  const field = byId('radius-input', 'input');
  const draw = bindSlider('radius', () => editor.brush.radius, value => editor.setRadius(value), decimal);
  // Give the seven finest steps a quarter of the thumb travel. The default
  // stays at the centre and the sheet remains linear in world units.
  const fine = .08;
  rail.oninput = () => {
    const t = rail.valueAsNumber / 25;
    editor.setRadius(t <= 1 ? MIN_RADIUS + t * (fine - MIN_RADIUS) :
      t <= 2 ? fine + (t - 1) * (DEFAULT_RADIUS - fine) :
      DEFAULT_RADIUS + (t - 2) / 2 * (MAX_RADIUS - DEFAULT_RADIUS));
  };
  // The rail uses a curved scale. Let keyboard users step in world units
  // without the slider rounding each small movement back to the same radius.
  rail.onkeydown = event => {
    const step = event.shiftKey ? .1 : .01;
    let value = editor.brush.radius;
    switch (event.key) {
      case 'ArrowUp': case 'ArrowRight': value += step; break;
      case 'ArrowDown': case 'ArrowLeft': value -= step; break;
      case 'PageUp': value += .1; break;
      case 'PageDown': value -= .1; break;
      case 'Home': value = MIN_RADIUS; break;
      case 'End': value = MAX_RADIUS; break;
      default: return;
    }
    event.preventDefault();
    editor.setRadius(value);
  };
  field.onchange = () => {
    const value = Number(field.value.trim().replace(',', '.'));
    if (field.value.trim() && Number.isFinite(value)) editor.setRadius(value);
    field.value = decimal(editor.brush.radius);
  };
  field.onkeydown = event => {
    if (event.key === 'Enter') field.blur();
  };
  byId('radius-minus').onclick = () => editor.setRadius(editor.brush.radius - .01);
  byId('radius-plus').onclick = () => editor.setRadius(editor.brush.radius + .01);
  byId('radius-reset').onclick = () => editor.setRadius(DEFAULT_RADIUS);

  return () => {
    draw();
    const { radius } = editor.brush;
    const text = decimal(radius);
    rail.value = String(radius <= fine ? (radius - MIN_RADIUS) * 25 / (fine - MIN_RADIUS) :
      radius <= DEFAULT_RADIUS ? 25 + (radius - fine) * 25 / (DEFAULT_RADIUS - fine) :
      50 + (radius - DEFAULT_RADIUS) * 50 / (MAX_RADIUS - DEFAULT_RADIUS));
    byId('radius-minus', 'button').disabled = radius <= MIN_RADIUS;
    byId('radius-plus', 'button').disabled = radius >= MAX_RADIUS;
    const fraction = updateRail(text);
    level.textContent = readout.textContent = text;
    // Leave visible room for fine radii and match the 52px reference at 0.46.
    const diameter = fraction <= .5 ? 8 + 88 * fraction : 52 + 16 * (fraction - .5);
    feedback.style.setProperty('--size', String(diameter / 52));
    const { colorHex } = editor.brush;
    clay.hidden = colorHex !== '#d47c4b';
    sphere.hidden = !clay.hidden;
    if (!sphere.hidden) drawRadiusSphere(sphere, colorHex);
    describe(label, 'Régler le rayon · ' + text);
    if (document.activeElement !== field) field.value = text;
  };
}

function bindPressure(editor: DreamsEditorController): () => void {
  const rail = byId('rail-pressure', 'input');
  const updateRail = bindRail(rail, editor.signal);
  const button = byId('pressure-btn');
  const level = byId('pressure-number');
  const readout = byId('pressure-readout');
  const segments = byId('pressure-feedback').querySelectorAll('i');
  const tip = byId('pressure-tip');
  const draw = bindSlider('pressure', () => editor.brush.sculptPressure, value => editor.setSculptPressure(value), percent);
  rail.oninput = () => editor.setSculptPressure(rail.valueAsNumber);
  byId('pressure-reset').onclick = () => editor.setSculptPressure(1);

  // Show the active force without moving the thumb away from its maximum
  // or refreshing the entire tool sheet for every Pencil sample.
  let shown = -1;
  const show = editor.onSculptPressure = value => {
    const current = Math.round(value * 100);
    if (shown === current) return;
    shown = current;
    level.textContent = String(current);
  };
  return () => {
    draw();
    const { sculptPressure } = editor.brush;
    const text = percent(sculptPressure);
    rail.value = String(sculptPressure);
    updateRail(text);
    describe(button, 'Régler la pression · ' + text);
    if (!editor.drawing && !editor.pendingPlacement) show(sculptPressure);
    if (readout.textContent !== text) {
      readout.textContent = text;
      const amount = Math.round(sculptPressure * 100);
      segments.forEach((segment, i) => {
        segment.style.setProperty('--fill', Math.max(0, Math.min(100, (amount - i * 10) * 10)) + '%');
      });
    }
    tip.textContent = 'Sur une surface, la pression règle le relief ou la profondeur à largeur constante. Dans le vide, elle règle la taille de la forme.' +
      (editor.interaction.constantRadius ? '' : ' Le curseur fixe le maximum au Pencil.');
  };
}

function brushAdvice({ brush, guides, interaction }: DreamsEditorController): string {
  const pen = interaction.tablet && interaction.fingerMode === 'view';
  switch (brush.mode) {
    case 'sculpt': {
      const action = brush.op === 'add' ? 'ajouter du volume' : 'creuser';
      return brush.application === 'stamp'
        ? (pen ? 'Posez le Pencil' : 'Touchez') + ' pour ' + action + ' en une empreinte.'
        : (pen ? 'Glissez le Pencil' : 'Glissez sur la scène') + ' pour ' + action + '.';
    }
    case 'paint': return guides.surfaceSnap
      ? 'Suivez la surface pour déposer un ruban texturé.'
      : 'Tracez un ruban suspendu dans les airs.';
    case 'coat': {
      const { applyTint, applyFinish, applyStyle } = brush.coatChannels;
      const properties = [applyTint && 'teinte', applyFinish && 'matière', applyStyle && 'texture'].filter(Boolean);
      if (!properties.length) return 'Choisissez au moins une propriété.';
      return 'Retouchez uniquement les propriétés choisies. Sur un objet, seule la teinte change.';
    }
    case 'effects':
      if (guides.pauseEffects) return 'Effets en pause. Touchez Reprendre pour les revoir.';
      if (!brush.effect && brush.hueCycle) return 'Seule la couleur varie. Le mouvement sera retiré.';
      return SPLAT_EFFECTS[brush.effect].subtitle + '.';
    default: return '';
  }
}

export function bindBrushPanel(editor: DreamsEditorController): () => void {
  const { brush } = editor;
  const drawFinishes = bindFinishes(editor);
  const sliders = brushSliders.map(([name, key, format]) => bindSlider(
    name, () => brush[key], value => {
      brush[key] = value;
      if (key === 'effectAmount' || key === 'hueCycle') drawEffect();
      if (key === 'waxMetal' || key === 'roughness' || key === 'glow') {
        drawFinishes();
        if (editor.pendingPlacement) editor.refreshPlacement();
      }
    }, format,
  ));
  sliders.push(bindRadius(editor), bindPressure(editor), bindSculptForm(editor));
  sliders.push(bindSlider('detail', () => brush.sculptureDetail,
    value => editor.setSculptureDetail(value), multiplier, 'change'));

  const density = buttons('[data-density]');
  for (const button of density) {
    const value = button.dataset.density;
    button.onclick = () => editor.setDetailBrush(value === 'off' ? undefined : Number(value) as DetailLevel);
  }
  const operations = buttons('[data-op]');
  for (const button of operations) {
    button.onclick = () => {
      brush.detailLevel = undefined;
      brush.op = button.dataset.op === 'sub' ? 'sub' : 'add';
      editor.rebuildGhostMeshes();
      editor.refreshUi();
    };
  }
  const applications = buttons('[data-application]');
  for (const button of applications) {
    button.onclick = () => {
      if (button.dataset.application !== brush.application) editor.toggleApplication();
    };
  }

  const shape = byId('shape-btn');
  const shapeSelect = byId('shape-select', 'select');
  const primitives = buttons('.prim-btn');
  function setShape(value: string): void {
    brush.primitive = value as PrimitiveType;
    editor.rebuildGhostMeshes();
    editor.refreshUi();
  }
  for (const button of primitives) {
    const type = button.dataset.prim!;
    shapeSelect.add(new Option(button.textContent!, type));
    button.onclick = () => setShape(type);
  }
  shapeSelect.onchange = () => setShape(shapeSelect.value);

  const channels = buttons('[data-channel]').map(button => {
    const key = button.dataset.channel as keyof CoatChannels;
    button.onclick = () => {
      brush.coatChannels[key] = !brush.coatChannels[key];
      if (!Object.values(brush.coatChannels).some(Boolean)) editor.onMessage?.('Choisissez au moins une propriété.');
      editor.refreshUi();
    };
    return { key, button };
  });

  const profile = byId('profile-btn');
  const selectors = [byId('paint-profile', 'select'), byId('style-profile', 'select')];
  for (const select of selectors) {
    for (const { id, label } of SPLAT_PROFILES) select.add(new Option(label, String(id)));
    select.onchange = () => {
      brush.profile = SPLAT_PROFILES[select.selectedIndex].id;
      editor.refreshUi();
    };
  }
  const profiles = SPLAT_PROFILES.map(({ id, key, label, subtitle }) => {
    const button = createCard(`profile-${key}-btn`, thumbnail('texture', id), label, subtitle, () => {
      brush.profile = id;
      editor.refreshUi();
    });
    button.dataset.profileId = String(id);
    return { id, button };
  });
  byId('profile-list').replaceChildren(...profiles.map(item => item.button));

  const movement = byId('movement-btn');
  const intensity = byId('intensity-btn');
  const effectSelect = byId('effect-select', 'select');
  const effects = [...SPLAT_EFFECTS.slice(1), SPLAT_EFFECTS[0]].map(({ id, key, label, subtitle }) => {
    effectSelect.add(new Option(label, String(id)));
    const button = createCard(`effect-${key}-btn`, icon(MOVEMENTS[id]), label, subtitle, () => {
      brush.effect = id;
      editor.refreshUi();
    });
    button.dataset.effectId = String(id);
    button.className = 'row';
    return { id, button };
  });
  effectSelect.onchange = () => {
    brush.effect = effects[effectSelect.selectedIndex].id;
    editor.refreshUi();
  };
  byId('effect-list').replaceChildren(...effects.map(item => item.button));
  byId('clear-effects').onclick = () => {
    brush.effect = 0;
    brush.hueCycle = 0;
    editor.refreshUi();
  };

  function drawEffect(): void {
    effectSelect.value = String(brush.effect);
    symbol(movement, MOVEMENTS[brush.effect]);
    describe(movement, 'Mouvement · ' + SPLAT_EFFECTS[brush.effect].label);
    const amount = percent(brush.effectAmount);
    intensity.querySelector('span')!.textContent = amount;
    describe(intensity, 'Intensité · ' + amount);
    for (const { id, button } of effects) pressed(button, brush.effect === id);
    byId('brush-hint').textContent = brushAdvice(editor);
  }

  return () => {
    for (const button of density) {
      button.disabled = editor.objects.busy || !!editor.pendingPlacement;
      if (button.dataset.density !== 'off' && button.id !== 'detail-brush' && button.id !== 'local-detail-btn') {
        pressed(button, brush.detailLevel === Number(button.dataset.density));
      }
    }
    for (const button of operations) pressed(button, brush.op === button.dataset.op);
    for (const button of applications) pressed(button, brush.application === button.dataset.application);
    for (const { key, button } of channels) pressed(button, brush.coatChannels[key]);
    shapeSelect.value = brush.primitive;
    primitives.forEach((button, i) => {
      pressed(button, button.dataset.prim === brush.primitive);
      drawThumbnail(button.querySelector('canvas')!, 'shape', i, brush.colorHex);
    });
    drawThumbnail(shape.querySelector('canvas')!, 'shape', shapeSelect.selectedIndex, brush.colorHex);
    describe(shape, 'Forme · ' + shapeSelect.selectedOptions[0].text);
    for (const { id, button } of profiles) pressed(button, brush.profile === id);
    for (const select of selectors) select.value = String(brush.profile);
    drawThumbnail(profile.querySelector('canvas')!, 'texture', brush.profile);
    describe(profile, 'Texture · ' + SPLAT_PROFILES.find(item => item.id === brush.profile)!.label);
    drawEffect();
    for (const draw of sliders) draw();
    drawFinishes();
  };
}
