import type { DreamsEditorController } from '../editor/editorController';
import { PORTS, canConnect } from '../logic/logicTypes';
import { byId, describe, pressed, symbol } from './controls';
import { GADGETS } from './icons';
import type { LogicPanel } from './logicPanel';

/** The play HUD works immediately, including when Tab is the first interaction. */
export function bindLogic(editor: DreamsEditorController): () => void {
  const { logic } = editor;
  const root = byId('panel-logic');
  const score = byId('play-score');
  const checkpoint = byId('play-checkpoint');
  const mute = byId('play-mute-btn', 'button');
  const picker = byId('gadget-btn', 'button');
  const add = byId('logic-add', 'button');
  const select = byId('logic-select', 'button');
  const link = byId('logic-link', 'button');
  const test = byId('logic-test-btn', 'button');
  add.onclick = () => logic.beginAdding(logic.activeKind);
  select.onclick = () => logic.select(logic.selectedId);
  link.onclick = () => {
    const source = logic.selected;
    const compatible = source && logic.graph.gadgets.some(target => canConnect(logic.graph, source, target));
    if (!logic.graph.gadgets.some(from => logic.graph.gadgets.some(to => canConnect(logic.graph, from, to)))) {
      editor.onMessage?.('Ajoutez deux gadgets compatibles, par exemple une horloge et un moteur.');
      return;
    }
    logic.beginWiring(compatible ? source : undefined);
  };
  test.onclick = () => logic.toggleTest();

  function renderRail(): void {
    const { testing, activeKind, placing, wiring, choosingSource, recording } = logic;
    picker.disabled = add.disabled = select.disabled = link.disabled = testing || !!recording;
    test.disabled = !!recording;
    symbol(picker, GADGETS[activeKind]);
    describe(picker, 'Gadgets · ' + PORTS[activeKind].label);
    pressed(add, !!placing);
    pressed(select, !placing && !wiring && !choosingSource && !testing);
    pressed(link, !!wiring || choosingSource);
    pressed(test, testing);
    symbol(test, testing ? 'stop' : 'lecture');
    test.querySelector('span')!.textContent = testing ? 'Arrêter' : 'Tester';
  }

  let panel: LogicPanel | undefined;
  let loading = false;

  function updateSignals(): void {
    const { engine } = logic;
    if (!engine) return;
    if (logic.testing) {
      if (!byId('studio-sidebar').hidden) panel?.updateMeters(engine);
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
      renderRail();
      if (panel) panel.render();
      else if (!loading) void loadTools();
    }
    updateSignals();
  }

  logic.onSignals = updateSignals;
  mute.onclick = () => {
    logic.audio.toggleMute();
    editor.refreshUi();
  };
  return render;
}
