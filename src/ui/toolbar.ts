import type { DreamsEditorController } from '../editor/editorController';
import { FilePanel } from './filePanel';
import { SCENE_PRESETS } from '../editor/presets';
import type { EditorMode } from '../types';
import { byId } from './controls';

export function bindToolbar(editor: DreamsEditorController): () => void {
  const files = new FilePanel(editor);
  const preset = byId('preset-select', 'select');
  const localScene = new Option('', '');
  localScene.disabled = true;
  preset.replaceChildren();
  for (const scene of SCENE_PRESETS) preset.add(new Option(scene.name, scene.id));
  preset.onchange = () => {
    const found = SCENE_PRESETS.find(scene => scene.id === preset.value);
    if (found && files.confirmReplace()) editor.loadPreset(found);
    else preset.value = editor.presetId ?? '';
    preset.blur();
  };

  const sidebar = byId('studio-sidebar');
  const toggleTools = byId('toggle-sidebar-btn');
  const compact = window.matchMedia('(max-width: 670px)');
  function showTools(visible: boolean): void {
    sidebar.classList.toggle('collapsed', !visible);
    toggleTools.setAttribute('aria-expanded', String(visible));
  }
  showTools(!compact.matches);
  compact.addEventListener('change', () => showTools(!compact.matches), { signal: editor.signal });

  // French labels, system fonts and browser zoom can wrap the toolbar at different widths.
  const toolbar = byId('studio-topbar');
  const app = byId('app');
  const resize = new ResizeObserver(() => {
    app.style.setProperty('--below-toolbar', (toolbar.getBoundingClientRect().bottom + 12) + 'px');
  });
  resize.observe(toolbar);
  editor.signal.addEventListener('abort', () => resize.disconnect(), { once: true });
  const play = byId('possess-play-btn', 'button');
  const playLabel = byId('possess-btn-label');
  const playBanner = byId('play-hud-banner');
  const undo = byId('undo-btn', 'button');
  const redo = byId('redo-btn', 'button');
  const editOnly = [sidebar, byId('editor-mode-nav'), byId('edit-toolbar-controls'), byId('controls-hint'), byId('thermometer-hud')];
  const toolHint = byId('tool-hint');
  const pigment = byId('section-pigment');
  const brushSections = [byId('section-brush-radius'), byId('section-coat-material'), byId('section-style-flecks')];

  toggleTools.onclick = () => showTools(sidebar.classList.contains('collapsed'));
  byId('reset-view-btn').onclick = () => editor.resetCameraView();
  play.onclick = () => editor.togglePlayPossess();
  byId('unpossess-btn').onclick = () => editor.togglePlayPossess(false);
  undo.onclick = () => editor.undo();
  redo.onclick = () => editor.redo();

  const modes = Array.from(document.querySelectorAll<HTMLButtonElement>('.mode-tab'), button => {
    const mode = button.dataset.mode as EditorMode;
    button.onclick = () => {
      editor.setMode(mode);
      showTools(true);
    };
    // The logic panel manages its own visibility in test and play sessions.
    const panel = mode === 'logic' ? null : byId('panel-' + mode);
    return { mode, button, panel };
  });

  function syncActions(): void {
    files.button.disabled = !editor.canManageFiles;
    undo.disabled = !!editor.logic.recording || !editor.canUndo();
    redo.disabled = !!editor.logic.recording || !editor.canRedo();
  }
  editor.onStrokeSync(syncActions);

  return () => {
    const { mode } = editor.brush;
    const playing = editor.puppet.isPossessed;
    const recording = !!editor.logic.recording;
    syncActions();
    if (editor.presetId === null) {
      localScene.text = editor.projectName;
      if (!localScene.isConnected) preset.prepend(localScene);
    } else {
      localScene.remove();
    }
    preset.value = editor.presetId ?? '';
    preset.disabled = recording;
    play.disabled = recording;
    play.classList.toggle('playing', playing);
    playLabel.textContent = playing ? 'Éditer' : 'Jouer';
    playBanner.classList.toggle('hidden', !playing);
    for (const node of editOnly) node.classList.toggle('hidden', playing);

    for (const tab of modes) {
      tab.button.classList.toggle('active', tab.mode === mode);
      tab.button.setAttribute('aria-pressed', String(tab.mode === mode));
      tab.button.disabled = recording;
      tab.panel?.classList.toggle('hidden', tab.mode !== mode);
    }
    toolHint.innerHTML = mode === 'logic' ? '<kbd>Maj + glisser</kbd> Hauteur' : '<kbd>Maj + molette</kbd> Taille';
    pigment.classList.toggle('hidden', mode === 'logic' || mode === 'effects');
    for (const section of brushSections) {
      const radius = section.id === 'section-brush-radius';
      section.classList.toggle('hidden', mode === 'assembly' || mode === 'logic' || (!radius && mode === 'effects'));
    }
  };
}
