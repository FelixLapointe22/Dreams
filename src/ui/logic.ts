import type { DreamsEditorController } from '../editor/editorController';
import { byId } from './controls';
import type { LogicPanel } from './logicPanel';

/** The play HUD works immediately, including when Tab is the first interaction. */
export function bindLogic(editor: DreamsEditorController): () => void {
  const { logic } = editor;
  const root = byId('panel-logic');
  const score = byId('play-score');
  const checkpoint = byId('play-checkpoint');
  const mute = byId('play-mute-btn', 'button');
  let panel: LogicPanel | undefined;
  let loading = false;

  function updateSignals(): void {
    const { engine } = logic;
    if (!engine) return;
    if (logic.testing) {
      panel?.updateMeters(engine);
      return;
    }
    const text = engine.total ? 'Orbes ' + engine.collected.size + ' / ' + engine.total : 'En jeu';
    if (score.textContent !== text) score.textContent = text;
    checkpoint.classList.toggle('hidden', !engine.checkpoint);
  }

  async function loadTools(): Promise<void> {
    loading = true;
    root.setAttribute('aria-busy', 'true');
    root.textContent = 'Chargement des outils de logique…';
    try {
      const [{ LogicPanel }] = await Promise.all([import('./logicPanel'), logic.prepareWires()]);
      if (editor.signal.aborted) return;
      panel = new LogicPanel(editor, root, mute);
    } catch {
      if (!editor.signal.aborted) root.textContent = 'Chargement impossible. Rouvrez le mode Logique pour réessayer.';
      return;
    } finally {
      loading = false;
      if (!editor.signal.aborted) root.removeAttribute('aria-busy');
    }
    render();
  }

  function render(): void {
    mute.textContent = logic.audio.muted ? 'Activer le son' : 'Couper le son';
    const show = editor.brush.mode === 'logic' && !editor.puppet.isPossessed;
    root.classList.toggle('hidden', !show);
    if (show) {
      if (panel) panel.render();
      else if (!loading) void loadTools();
    }
    updateSignals();
  }

  logic.onSignals = updateSignals;
  mute.onclick = () => {
    logic.audio.toggleMute();
    render();
  };
  return render;
}
