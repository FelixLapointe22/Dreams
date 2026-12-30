import { Vector3 } from 'three';
import type { DreamsEditorController } from '../editor/editorController';
import { buttons, byId, describe, pressed, symbol } from './controls';
import { bindStick } from './playControls';

/** Keep the marker legible even when the start is behind scenery. */
function bindMarker(editor: DreamsEditorController): () => void {
  const marker = byId('spawn-marker');
  const projected = new Vector3();
  const { camera, controls, navigation, signal } = editor;
  function draw(): void {
    if (!navigation.spawn) return;
    const { clientWidth, clientHeight } = editor.renderer.domElement;
    camera.updateMatrixWorld();
    projected.copy(navigation.spawn).y += 1;
    projected.project(camera);
    marker.hidden = Math.abs(projected.z) > 1 || Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1;
    const x = (projected.x + 1) * clientWidth / 2;
    const y = (1 - projected.y) * clientHeight / 2;
    marker.style.transform = `translate(${x - 12}px, ${y - 24}px)`;
  }
  const resize = new ResizeObserver(draw);
  resize.observe(editor.renderer.domElement);
  controls.addEventListener('change', draw);
  signal.addEventListener('abort', () => {
    resize.disconnect();
    controls.removeEventListener('change', draw);
  }, { once: true });
  return draw;
}

function bindStart(editor: DreamsEditorController): () => void {
  const { navigation } = editor;
  const form = byId('spawn-form', 'form');
  const fields = ['x', 'y', 'z'].map(axis => byId('spawn-' + axis, 'input'));
  const modes = (['surface', 'free', 'view'] as const).map(mode => ({ mode, button: byId('spawn-' + mode) }));
  const hint = byId('spawn-hint');
  const apply = byId('spawn-apply', 'button');
  const marker = bindMarker(editor);

  function instructions(missed = false): void {
    for (const { mode, button } of modes) pressed(button, navigation.placement === mode);
    apply.disabled = fields.some(field => field.getAttribute('aria-invalid') === 'true');
    const message = apply.disabled ? 'Saisissez une coordonnée valide pour chaque axe.'
      : missed ? 'Aucune surface ici. Essayez le placement libre.'
      : navigation.placement === 'surface' ? 'Touchez le décor ou un objet pour y poser le personnage.'
      : navigation.placement === 'view' ? 'Glissez pour tourner la caméra. Pincez pour zoomer.'
      : 'Glissez dans le plan de la vue. Pour changer d’angle, choisissez Vue.';
    if (hint.textContent !== message) hint.textContent = message;
  }

  function draw(): void {
    const point = navigation.spawn;
    if (!point) return;
    fields.forEach((field, axis) => {
      field.value = String(Number(point.getComponent(axis).toFixed(3))).replace('.', ',');
      field.removeAttribute('aria-invalid');
    });
    instructions();
    marker();
  }

  fields.forEach((field, axis) => {
    field.onfocus = () => field.select();
    field.oninput = () => {
      const value = field.value.trim().replace(',', '.');
      const n = Number(value);
      const valid = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) && Math.abs(n) <= 1e12;
      field.setAttribute('aria-invalid', String(!valid));
      if (navigation.spawn && valid) {
        navigation.spawn.setComponent(axis, n);
        editor.syncPuppet();
        marker();
      }
      instructions();
    };
  });
  form.onkeydown = event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      navigation.finish();
    }
  };
  form.onsubmit = event => {
    event.preventDefault();
    if (!apply.disabled) navigation.finish(true);
  };
  for (const { mode, button } of modes) {
    button.onclick = () => {
      navigation.placement = mode;
      instructions();
    };
  }
  byId('spawn-center').onclick = () => navigation.center();
  byId('spawn-cancel').onclick = () => navigation.finish();
  navigation.onPoint = missed => missed ? instructions(true) : draw();
  return draw;
}

function bindFlight(editor: DreamsEditorController): () => void {
  const { navigation, signal } = editor;
  const center = bindStick(byId('flight-stick'), () => navigation.flight?.stick);
  const releases = [center];
  for (const [id, key] of [['flight-up', 'ascending'], ['flight-down', 'descending']] as const) {
    const button = byId(id);
    let pointer: number | undefined;
    const release = () => {
      if (navigation.flight) navigation.flight[key] = false;
      pointer = undefined;
    };
    releases.push(release);
    button.onpointerdown = event => {
      if (!navigation.flight || pointer !== undefined) return;
      pointer = event.pointerId;
      button.setPointerCapture(pointer);
      navigation.flight[key] = true;
    };
    button.onpointerup = button.onpointercancel = button.onlostpointercapture = event => {
      if (event.pointerId === pointer) release();
    };
    button.onclick = event => {
      if (event.detail === 0 && navigation.flight) {
        editor.camera.position.y += key === 'ascending' ? .25 : -.25;
        editor.camera.updateMatrixWorld();
      }
    };
  }
  const reset = () => releases.forEach(release => release());
  byId('flight-reset').onclick = () => { reset(); navigation.center(); };
  byId('flight-finish').onclick = () => navigation.finish();
  window.addEventListener('blur', reset, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); }, { signal });
  return reset;
}

export function bindNavigation(editor: DreamsEditorController): () => void {
  const { navigation } = editor;
  const app = byId('app');
  const triggers = buttons('[data-nav]');
  const actions = byId('frame-actions');
  const selection = actions.cloneNode(true) as HTMLElement;
  selection.id = 'assembly-frame-actions';
  byId('selection-options').append(selection);
  const frames = buttons('[data-frame]');
  for (const button of frames) {
    button.onclick = () => navigation.focus(button.dataset.frame === 'previous' ||
      button.dataset.frame === 'quick' && navigation.quickReturn);
  }
  const draw = bindStart(editor);
  const reset = bindFlight(editor);
  for (const button of triggers) {
    button.onclick = () => navigation.start(button.dataset.nav === 'flight' ? 'flight' : 'spawn');
  }
  return () => {
    const { spawn, flight } = navigation;
    app.classList.toggle('navigating', navigation.active);
    app.classList.toggle('placing-start', !!spawn);
    app.classList.toggle('flying', !!flight);
    byId('nav-quick').hidden = !!editor.objects.draft || editor.puppet.isPossessed;
    byId('nav-settings').hidden = !!editor.objects.draft;
    // A radius change during a Pencil stroke only refreshes the toolbar on release.
    if (!editor.drawing) {
      const { canFrame, canReturn, quickReturn } = navigation;
      actions.hidden = selection.hidden = !canFrame && !canReturn;
      for (const button of frames) {
        if (button.dataset.frame === 'quick') {
          button.hidden = !canReturn && !canFrame;
          describe(button, quickReturn ? 'Vue précédente' : 'Cadrer la sélection');
          symbol(button, quickReturn ? 'retour' : 'cadrer');
          button.querySelector('span')!.textContent = quickReturn ? 'Vue précédente' : 'Cadrer';
        } else button.disabled = button.dataset.frame === 'previous' ? !canReturn : !canFrame;
      }
      const disabled = !navigation.available;
      for (const button of triggers) button.disabled = disabled;
    }
    byId('spawn-panel').hidden = !spawn;
    byId('flight-panel').hidden = !flight;
    if (spawn) draw();
    if (!flight) reset();
  };
}
