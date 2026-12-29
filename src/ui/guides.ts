import type { DreamsEditorController } from '../editor/editorController';
import type { SkyThemeId } from '../types';
import { bindSlider, byId, degrees, percent } from './controls';

const guideButtons = [
  ['mirror', 'mirrorX'],
  ['kaleido', 'kaleidoscope'],
  ['snap', 'surfaceSnap'],
  ['grid', 'showGrid'],
  ['pause', 'pauseEffects'],
  ['lighting', 'studioLighting'],
] as const;

const skySliders = [
  ['sun-azimuth', 'sunAzimuth', degrees],
  ['sun-elevation', 'sunElevation', degrees],
  ['sun-intensity', 'sunIntensity', percent],
  ['fog-density', 'fogDensity', percent],
  ['wind-strength', 'windStrength', percent],
] as const;

export function bindGuides(editor: DreamsEditorController): () => void {
  const pauseLabel = byId('pause-label');
  const snapBadge = byId('paint-snap-badge');
  const count = byId('kaleido-count-input', 'input');
  const guides = guideButtons.map(([name, key]) => {
    const button = byId('guide-' + name + '-btn', 'button');
    button.onclick = () => {
      editor.guides[key] = !editor.guides[key];
      if (key !== 'pauseEffects') editor.updateGuides();
      render();
    };
    return { button, key };
  });
  count.onchange = () => {
    editor.guides.kaleidoscopeCount = Math.max(3, Math.min(12, count.valueAsNumber || 5));
    editor.updateGuides();
    render();
  };

  const toggle = byId('toggle-atmo-btn', 'button');
  const popover = byId('atmosphere-popover');
  toggle.onclick = () => {
    const hidden = popover.classList.toggle('hidden');
    toggle.classList.toggle('active', !hidden);
  };
  const themes = document.querySelectorAll<HTMLButtonElement>('.sky-theme-btn');
  for (const button of themes) {
    button.onclick = () => {
      editor.editableSky.theme = button.dataset.theme as SkyThemeId;
      editor.updateAtmosphere();
      render();
    };
  }

  // Read on each event because recording a keyframe redirects edits to its own sky.
  const sliders = skySliders.map(([name, key, format]) => bindSlider(
    name, () => editor.editableSky[key], value => {
      editor.editableSky[key] = value;
      editor.updateAtmosphere();
    }, format,
  ));

  function render(): void {
    for (const { button, key } of guides) {
      button.classList.toggle('active', editor.guides[key]);
      button.setAttribute('aria-pressed', String(editor.guides[key]));
    }
    count.value = String(editor.guides.kaleidoscopeCount);
    pauseLabel.textContent = editor.guides.pauseEffects ? 'Lecture' : 'Pause';
    snapBadge.textContent = editor.guides.surfaceSnap ? 'Sur la surface' : 'Dans l’air';

    toggle.disabled = editor.logic.testing;
    if (editor.puppet.isPossessed || editor.logic.testing) {
      popover.classList.add('hidden');
      toggle.classList.remove('active');
    }
    for (const button of themes) button.classList.toggle('active', button.dataset.theme === editor.editableSky.theme);
    for (const draw of sliders) draw();
  }
  return render;
}
