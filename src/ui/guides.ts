import type { DreamsEditorController } from '../editor/editorController';
import type { SkyThemeId } from '../types';
import { bindSlider, buttons, byId, degrees, describe, percent, pressed, symbol } from './controls';

const guideButtons = [
  ['mirror', 'mirrorX'], ['kaleido', 'kaleidoscope'], ['snap', 'surfaceSnap'],
  ['grid', 'showGrid'], ['lighting', 'studioLighting'],
] as const;
const skySliders = [
  ['sun-azimuth', 'sunAzimuth', degrees],
  ['sun-elevation', 'sunElevation', degrees],
  ['sun-intensity', 'sunIntensity', percent],
  ['fog-density', 'fogDensity', percent],
  ['wind-strength', 'windStrength', percent],
] as const;

function bindCamera(editor: DreamsEditorController): () => void {
  const { interaction, controls } = editor;
  const sides = buttons('[data-side]');
  const fingers = buttons('[data-finger]');
  const profile = byId('touch-profile', 'select');
  const cursor = byId('toggle-cursor');
  const hints = byId('toggle-hints');
  const options = [
    ['tab-play', 'tabToPlay'], ['pan-finger', 'panWithFinger'], ['constant-radius', 'constantRadius'],
    ['confirm-placement', 'confirmPlacement'], ['offset-aim', 'offsetAim'],
  ] as const;
  for (const [id, key] of options) {
    const field = byId(id, 'input');
    field.checked = interaction[key];
    field.onchange = () => { interaction[key] = field.checked; };
  }
  const step = Math.PI / 12;
  byId('zoom-in').onclick = () => controls.dollyIn(.8);
  byId('zoom-out').onclick = () => controls.dollyOut(.8);
  byId('orbit-left').onclick = () => controls.rotateLeft(step);
  byId('orbit-right').onclick = () => controls.rotateLeft(-step);
  byId('orbit-up').onclick = () => controls.rotateUp(step);
  byId('orbit-down').onclick = () => controls.rotateUp(-step);
  for (const button of sides) {
    button.onclick = () => {
      interaction.paletteRight = button.dataset.side === 'right';
      editor.refreshUi();
    };
  }
  for (const button of fingers) {
    button.onclick = () => {
      interaction.touchProfile = button.dataset.finger === 'view' ? 'view' : 'draw';
      editor.refreshUi();
    };
  }
  profile.onchange = () => {
    interaction.touchProfile = profile.value as typeof interaction.touchProfile;
    editor.refreshUi();
  };
  cursor.onclick = () => {
    interaction.showCursor = !interaction.showCursor;
    editor.rebuildGhostMeshes();
    editor.refreshUi();
  };
  hints.onclick = () => {
    interaction.showHints = !interaction.showHints;
    editor.refreshUi();
  };
  // A first touch can also land on a tool or on Play. Only update the
  // profile here, so the control under the finger isn't remounted.
  byId('app').addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || interaction.hasTouch) return;
    interaction.hasTouch = true;
    byId('app').classList.add('touch');
    drawCamera();
  }, { capture: true, signal: editor.signal });

  function drawCamera(): void {
    byId('touch-mode').hidden = !interaction.hasTouch || editor.puppet.isPossessed ||
      (interaction.touchProfile === 'auto' && interaction.hasPen);
    profile.value = interaction.touchProfile;
    byId('app').classList.toggle('view-mode', interaction.hasTouch && interaction.fingerMode === 'view');
    for (const button of sides) pressed(button, interaction.paletteRight === (button.dataset.side === 'right'));
    for (const button of fingers) pressed(button, interaction.fingerMode === button.dataset.finger);
    cursor.querySelector('span')!.textContent = (interaction.showCursor ? 'Masquer' : 'Afficher') + ' l’empreinte';
    hints.querySelector('span')!.textContent = (interaction.showHints ? 'Masquer' : 'Afficher') + ' les conseils';
  }
  return drawCamera;
}

export function bindGuides(editor: DreamsEditorController): () => void {
  const camera = bindCamera(editor);
  const count = byId('kaleido-count-input', 'input');
  const guides = guideButtons.map(([name, key]) => {
    const button = byId('guide-' + name + '-btn', 'button');
    button.onclick = () => {
      editor.guides[key] = !editor.guides[key];
      editor.updateGuides();
      editor.refreshUi();
    };
    return { button, key };
  });
  count.onchange = () => {
    editor.guides.kaleidoscopeCount = Math.max(3, Math.min(12, Math.round(count.valueAsNumber || 5)));
    editor.updateGuides();
    editor.refreshUi();
  };
  const snap = buttons('[data-snap]');
  const pause = buttons('[data-pause]');
  for (const button of snap) {
    button.onclick = () => {
      editor.guides.surfaceSnap = button.dataset.snap === 'surface';
      editor.updateGuides();
      editor.refreshUi();
    };
  }
  for (const button of pause) {
    button.onclick = () => {
      editor.guides.pauseEffects = !editor.guides.pauseEffects;
      editor.refreshUi();
    };
  }

  // Preview the light while dragging. Only a release changes the document.
  // During a recording, all changes stay in the draft keyframe.
  const themes = buttons('.sky-theme-btn');
  for (const button of themes) {
    button.onclick = () => {
      const theme = button.dataset.theme as SkyThemeId;
      if (editor.editableSky.theme === theme || editor.logic.testing) return;
      if (!editor.logic.recording) editor.pushUndoState();
      editor.editableSky.theme = theme;
      editor.updateAtmosphere();
      editor.refreshUi();
    };
  }
  const sliders = skySliders.map(([name, key, format]) => bindSlider(
    name, () => editor.editableSky[key], value => {
      if (editor.logic.testing) return;
      if (editor.editableSky[key] !== value && !editor.logic.recording) editor.pushUndoState();
      editor.editableSky[key] = value;
      editor.updateAtmosphere();
      editor.refreshUi();
    }, format, 'change', value => {
      if (!editor.logic.testing) editor.splats.applyAtmosphere({ ...editor.editableSky, [key]: value });
    },
  ));

  return () => {
    camera();
    for (const { button, key } of guides) pressed(button, editor.guides[key]);
    count.value = String(editor.guides.kaleidoscopeCount);
    for (const button of snap) pressed(button, editor.guides.surfaceSnap === (button.dataset.snap === 'surface'));
    const paused = editor.guides.pauseEffects;
    for (const button of pause) {
      const action = paused ? 'Reprendre' : 'Mettre en pause';
      symbol(button, paused ? 'lecture' : 'pause');
      describe(button, action);
      button.querySelector('span')!.textContent = button.id === 'effects-pause'
        ? paused ? 'Reprise' : 'Pause' : action;
    }
    for (const button of themes) {
      pressed(button, button.dataset.theme === editor.editableSky.theme);
      button.disabled = editor.logic.testing;
    }
    for (const [name] of skySliders) byId('slider-' + name, 'input').disabled = editor.logic.testing;
    for (const draw of sliders) draw();
  };
}
