import type { DreamsEditorController } from '../editor/editorController';
import { EDIT_QUALITY, SETTINGS_KEY, type WorkspaceProfile } from '../editor/interactionSettings';
import { iPadApp } from './platform';
import { gridLabel } from '../editor/tools/placementGrid';
import { GRID_STEPS, type SkyThemeId } from '../types';
import { bindSlider, buttons, byId, degrees, describe, percent, pressed, symbol } from './controls';

const guideButtons = [
  ['mirror', 'mirrorX'], ['kaleido', 'kaleidoscope'], ['lighting', 'studioLighting'],
] as const;
const skySliders = [
  ['sun-azimuth', 'sunAzimuth', degrees],
  ['sun-elevation', 'sunElevation', degrees],
  ['ambient', 'ambient', percent],
  ['sun-softness', 'shadowSoftness', percent],
  ['sun-intensity', 'sunIntensity', percent],
  ['fog-density', 'fogDensity', percent],
  ['wind-strength', 'windStrength', percent],
] as const;

function bindCamera(editor: DreamsEditorController): () => void {
  const { interaction, controls } = editor;
  // Some WebKit hosts expose a coarse pointer while reporting zero touch
  // points. Offer the switch without inferring a profile from the viewport.
  interaction.hasTouch = iPadApp || navigator.maxTouchPoints > 0 || matchMedia('(any-pointer: coarse)').matches;
  if (iPadApp) interaction.chooseProfile('tablet');
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    interaction.restore(saved);
    if (iPadApp && !saved) {
      byId('files-dialog').addEventListener('close', () => {
        editor.onMessage?.('Le Pencil dessine. Pour dessiner au doigt, touchez « Créer » en haut.', 5500);
      }, { once: true, signal: editor.signal });
      localStorage.setItem(SETTINGS_KEY, interaction.preferences());
    }
  } catch { /* Session-only settings. */ }
  let previous = interaction.preferences();
  function remember(): void {
    const next = interaction.preferences();
    if (next === previous) return;
    previous = next;
    try { localStorage.setItem(SETTINGS_KEY, next); } catch { /* Session-only settings. */ }
  }
  const profiles = buttons('[data-workspace]');
  const pen = buttons('[data-pen]');
  const quality = bindSlider('edit-quality', () => EDIT_QUALITY.indexOf(interaction.editQuality), value => {
    interaction.editQuality = EDIT_QUALITY[value];
    remember();
  }, value => ['Fluide', 'Auto', 'Intégral'][value]);
  const sensitivity = bindSlider('sensitivity', () => interaction.sensitivity, value => {
    interaction.sensitivity = value;
    remember();
  }, percent);
  const chooseProfile = (value: WorkspaceProfile) => {
    if (editor.drawing) return;
    interaction.chooseProfile(value);
    editor.refreshUi();
  };
  for (const button of profiles) {
    button.onclick = () => chooseProfile(button.dataset.workspace === 'tablet' ? 'tablet' : 'classic');
  }
  for (const button of pen) button.onclick = () => {
    interaction.constantRadius = button.dataset.pen === 'fixed';
    editor.refreshUi();
  };
  const sides = buttons('[data-side]');
  const fingers = buttons('[data-finger]');
  const profile = byId('touch-profile', 'select');
  const cursor = byId('toggle-cursor');
  const hints = byId('toggle-hints');
  const options = [
    ['tab-play', 'tabToPlay'], ['pan-finger', 'panWithFinger'],
    ['confirm-placement', 'confirmPlacement'], ['offset-aim', 'offsetAim'],
  ] as const;
  for (const [id, key] of options) {
    const field = byId(id, 'input');
    field.checked = interaction[key];
    field.onchange = () => { interaction[key] = field.checked; remember(); };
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
    const { tablet, constantRadius } = interaction;
    byId('app').classList.toggle('tablet', tablet);
    byId('touch-mode').hidden = editor.puppet.isPossessed || !tablet && (!interaction.hasTouch ||
      (interaction.touchProfile === 'auto' && interaction.hasPen));
    for (const button of profiles) pressed(button, button.dataset.workspace === interaction.profile);
    for (const button of pen) pressed(button, (button.dataset.pen === 'fixed') === constantRadius);
    byId('profile-hint').textContent = tablet
      ? 'Le Pencil crée. Choisissez Naviguer pour déplacer la caméra ou Créer pour dessiner au doigt.'
      : 'Souris, clavier et stylet. Les gestes tactiles restent disponibles.';
    byId('pen-sensitivity').hidden = constantRadius;
    byId('pen-tip').textContent = constantRadius
      ? 'Le Pencil conserve la pression de la palette dans Modeler et le rayon choisi dans les autres modes.'
      : 'Dans Modeler, l’appui règle le relief sur la surface et la taille dans le vide. Une sensibilité élevée demande moins de force.';
    sensitivity();
    quality();
    for (const [id, key] of options) byId(id, 'input').checked = interaction[key];
    remember();
    profile.value = interaction.touchProfile;
    byId('app').classList.toggle('view-mode', (interaction.hasTouch || tablet) && interaction.fingerMode === 'view');
    for (const button of sides) pressed(button, interaction.paletteRight === (button.dataset.side === 'right'));
    for (const button of fingers) pressed(button, interaction.fingerMode === button.dataset.finger);
    cursor.querySelector('span')!.textContent = (interaction.showCursor ? 'Masquer' : 'Afficher') + ' l’empreinte';
    hints.querySelector('span')!.textContent = (interaction.showHints ? 'Masquer' : 'Afficher') + ' les conseils';
  }
  return drawCamera;
}

function bindAlignment(editor: DreamsEditorController): () => void {
  const { guides } = editor;
  const settings = byId('guide-menu').querySelector<HTMLElement>('.grid-tools')!;
  const objects = settings.cloneNode(true) as HTMLElement;
  for (const button of objects.querySelectorAll('button')) button.id = button.id.replace('guide-', 'assembly-');
  byId('assembly-guides').append(objects);
  const toggles = buttons('[data-grid-toggle]').map(button => {
    const key = button.dataset.gridToggle as 'showGrid' | 'snapToGrid';
    button.onclick = () => {
      guides[key] = !guides[key];
      editor.updateGuides();
      editor.refreshUi();
    };
    return { button, key };
  });
  const choices = [settings, objects].flatMap(section => GRID_STEPS.map(step => {
    const button = document.createElement('button');
    button.dataset.step = String(step);
    button.textContent = gridLabel(step);
    button.onclick = () => {
      guides.gridStep = step;
      editor.updateGuides();
      editor.refreshUi();
    };
    section.querySelector('.grid-steps')!.append(button);
    return { button, step };
  }));
  const surfaces = buttons('#guide-snap-btn, #placement-surface');
  for (const button of surfaces) button.onclick = () => editor.toggleSurface();
  const levels = buttons('[data-backdrop]');
  const mask = byId('scope-hide');
  let unmasked: 'visible' | 'dim' = 'dim';
  function backdrop(value: typeof guides.backdrop): void {
    if (guides.backdrop !== 'hidden') unmasked = guides.backdrop;
    guides.backdrop = value;
    editor.objects.updateBackdrop();
    editor.refreshUi();
  }
  mask.onclick = () => backdrop(guides.backdrop === 'hidden' ? unmasked : 'hidden');
  for (const button of levels) button.onclick = () => backdrop(button.dataset.backdrop as typeof guides.backdrop);
  return () => {
    for (const { button, key } of toggles) pressed(button, guides[key]);
    for (const { button, step } of choices) pressed(button, guides.gridStep === step);
    for (const button of surfaces) pressed(button, editor.followingSurface);
    byId('workshop-backdrop').hidden = !editor.objects.hasBackdrop;
    pressed(mask, guides.backdrop === 'hidden');
    mask.title = guides.backdrop === 'hidden' ? 'Afficher le décor' : 'Masquer le décor';
    for (const button of levels) pressed(button, guides.backdrop === button.dataset.backdrop);
  };
}

export function bindGuides(editor: DreamsEditorController): () => void {
  const camera = bindCamera(editor);
  const alignment = bindAlignment(editor);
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
  const sunShadows = byId('sun-shadows', 'button');
  sunShadows.onclick = () => {
    if (editor.logic.testing) return;
    if (!editor.logic.recording) editor.pushUndoState();
    editor.editableSky.sunShadows = !editor.editableSky.sunShadows;
    editor.updateAtmosphere();
    editor.refreshUi();
  };
  const sliders = skySliders.map(([name, key, format]) => bindSlider(
    name, () => editor.editableSky[key] ?? (key === 'shadowSoftness' ? 0 : 1), value => {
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
    alignment();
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
    pressed(sunShadows, !!editor.editableSky.sunShadows);
    sunShadows.disabled = editor.logic.testing;
    byId('slider-sun-softness', 'input').disabled = !editor.editableSky.sunShadows || editor.logic.testing;
    byId('slider-sun-softness').title = editor.editableSky.sunShadows ? '' : 'Activez les ombres du soleil';
    for (const [name] of skySliders) byId('slider-' + name, 'input').disabled = editor.logic.testing;
    for (const draw of sliders) draw();
  };
}
