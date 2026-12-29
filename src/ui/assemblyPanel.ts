import type { DreamsEditorController } from '../editor/editorController';
import { bindSlider, byId, createCard, degrees, multiplier, percent } from './controls';
import { BLUEPRINT_SVGS, SCAN_SVG } from './icons';

export function bindAssemblyPanel(editor: DreamsEditorController): () => void {
  const { assembly } = editor;
  const stamp = byId('asm-tool-stamp');
  const select = byId('asm-tool-select');
  const helper = byId('asm-helper-text');
  const list = byId('blueprint-list');
  const selection = byId('selected-clone-bar');
  const label = byId('selected-clone-label');
  const tag = byId('clone-tag', 'input');
  const tagField = byId('clone-tag-field');

  // Assembly replaces its catalog on scan import, scene load and undo/redo.
  let shownCatalog: typeof assembly.catalog | undefined;
  let cards: HTMLButtonElement[] = [];
  function syncCatalog(): void {
    if (shownCatalog === assembly.catalog) return;
    shownCatalog = assembly.catalog;
    cards = shownCatalog.map(({ id, name, subtitle }) => {
      const button = createCard(`bp-${id}-btn`, BLUEPRINT_SVGS[id] ?? SCAN_SVG, name, subtitle, () => {
        editor.brush.assembly.blueprintId = id;
        editor.brush.assembly.subTool = 'stamp';
        assembly.selectedCloneId = null;
        editor.syncAllStaticSplats();
        render();
      });
      button.classList.add('blueprint-variant');
      button.dataset.bpId = id;
      button.title = name;
      return button;
    });
    list.replaceChildren(...cards);
  }

  tag.onchange = () => {
    const clone = assembly.getSelectedClone();
    const value = tag.value.trim();
    if (!clone || (clone.tag ?? '') === value) return;
    editor.pushUndoState();
    clone.tag = value || undefined;
    editor.refreshUi();
  };
  stamp.onclick = () => {
    editor.brush.assembly.subTool = 'stamp';
    render();
  };
  select.onclick = () => {
    editor.brush.assembly.subTool = 'select';
    render();
  };
  byId('delete-clone-btn').onclick = () => editor.deleteSelectedClone();

  // Brush angles are degrees, placed clones store radians.
  function readRotation(): number {
    const selected = assembly.getSelectedClone();
    if (!selected) return editor.brush.assembly.instanceRotationY;
    return Math.round(((selected.rotationY * 180) / Math.PI + 360) % 360);
  }

  const sliders = [
    bindSlider('multiclone-count', () => editor.brush.assembly.multiCloneCount, value => {
      editor.brush.assembly.multiCloneCount = value;
    }, value => value + '×'),
    bindSlider('clone-arc', () => editor.brush.assembly.cloneArcHeight, value => {
      editor.brush.assembly.cloneArcHeight = value;
    }, value => (value >= 0 ? '+' : '') + value.toFixed(2) + 'm'),
    bindSlider('clone-scale', () => assembly.getSelectedClone()?.scale ?? editor.brush.assembly.instanceScale, scale => {
      editor.brush.assembly.instanceScale = scale;
      editor.updateSelectedCloneProps({ scale });
    }, multiplier),
    bindSlider('clone-rot', readRotation, value => {
      editor.brush.assembly.instanceRotationY = value;
      editor.updateSelectedCloneProps({ rotationY: value * Math.PI / 180 });
    }, degrees),
    bindSlider('clone-tint', () => assembly.getSelectedClone()?.tintAmount ?? editor.brush.assembly.tintAmount, tintAmount => {
      editor.brush.assembly.tintAmount = tintAmount;
      editor.updateSelectedCloneProps({ tintHex: editor.brush.colorHex, tintAmount });
    }, percent),
  ];

  function render(): void {
    syncCatalog();
    const { subTool, blueprintId } = editor.brush.assembly;
    stamp.classList.toggle('active', subTool === 'stamp');
    select.classList.toggle('active', subTool === 'select');
    helper.textContent = subTool === 'stamp'
      ? 'Glissez pour créer plusieurs copies.'
      : 'Glissez un objet pour le déplacer.';
    for (const card of cards) card.classList.toggle('active', card.dataset.bpId === blueprintId);

    const selected = assembly.getSelectedClone();
    selection.classList.toggle('hidden', !selected);
    tagField.classList.toggle('hidden', !selected);
    if (document.activeElement !== tag) tag.value = selected?.tag ?? '';
    if (selected) {
      const source = assembly.catalog.find(bp => bp.id === selected.blueprintId);
      label.textContent = source?.name ?? 'Objet';
    }
    for (const draw of sliders) draw();
  }
  return render;
}
