import type { DreamsEditorController } from '../editor/editorController';
import { angleDegrees, parseTransform } from '../editor/tools/cloneTransform';
import { objectThumbnail } from './objectThumbnail';
import { ROTATION_FIELDS, SCALE_AXES, type PlacedCloneInstance, type ScaleField } from '../types';
import { bindSlider, buttons, byId, createCard, decimal, multiplier, percent, pressed } from './controls';
import { SCAN_SVG } from './icons';
import { thumbnail } from './thumbnails';
import { bindObjectTree, objectLabel } from './objectTree';

export function bindAssemblyPanel(editor: DreamsEditorController): () => void {
  const { assembly, interaction } = editor;
  const tool = editor.brush.assembly;
  const helper = byId('asm-helper-text');
  const list = byId('blueprint-list');
  const picker = byId('catalog-select', 'select');
  const multiActions = buttons('[data-clones]');
  const tree = bindObjectTree(editor, selectionChanged);
  const castShadow = byId('clone-cast-shadow');
  castShadow.onclick = () => editor.updateSelectedCloneProps({ castShadow: selected()?.castShadow === false ? undefined : false });
  const reflections = byId('clone-reflections', 'input');
  const reflectionField = byId('clone-reflection-intensity-field');
  reflections.onchange = () => {
    editor.updateSelectedCloneProps({ reflections: reflections.checked || undefined });
    if (reflections.checked) reflectionField.scrollIntoView({ block: 'nearest' });
  };
  const tag = byId('clone-tag', 'input');
  const axes = Array.from(document.querySelectorAll<HTMLInputElement>('[data-axis]'));
  const actions = buttons('[data-assembly]');
  const series = buttons('[data-series]');
  const planes = buttons('[data-plane]');
  const selected = () => tool.subTool === 'select' ? assembly.getSelectedClone() : null;
  const locks = buttons('[data-scale-field]');
  const scaleHint = byId('scale-hint');
  function syncScaleLock(): void {
    const clone = selected(), current = editor.handles.scaleField;
    for (const lock of locks) {
      lock.disabled = !clone;
      pressed(lock, !!clone && lock.dataset.scaleField === current);
    }
    scaleHint.textContent = !clone ? 'Axes locaux' : current === 'scale' ? 'Poignée · Tout' : 'Poignée · Axe ' + current.slice(-1);
  }
  for (const lock of locks) {
    lock.title = lock.getAttribute('aria-label')!;
    lock.onclick = () => {
      const key = lock.dataset.scaleField as ScaleField;
      editor.handles.setScaleField(editor.handles.scaleField === key ? 'scale' : key);
      syncScaleLock();
    };
  }

  function choose(index: number): void {
    const entry = assembly.catalog[index];
    if (!entry) return;
    const custom = assembly.object(entry.id);
    if (custom) {
      editor.objects.use(custom.source);
      return;
    }
    tool.blueprintId = entry.id;
    tool.subTool = 'stamp';
    interaction.selectAfterPlacement = true;
    assembly.selectedCloneId = null;
    editor.syncAllStaticSplats();
    editor.refreshUi();
  }

  // Catalog identity changes after import, scene load and undo/redo.
  let shownCatalog: typeof assembly.catalog | undefined;
  let cards: HTMLButtonElement[] = [];
  function syncCatalog(): void {
    if (shownCatalog === assembly.catalog) return;
    shownCatalog = assembly.catalog;
    picker.replaceChildren();
    cards = shownCatalog.map(({ id, name, subtitle }, i) => {
      const scan = id.startsWith('scan-'), custom = assembly.object(id);
      picker.add(new Option((scan ? 'Scan · ' : id.startsWith('object-oasis-') ? 'Oasis · ' : custom ? 'Mes objets · ' : '') + name, id));
      const button = createCard(`bp-${id}-btn`, custom ? objectThumbnail(custom) : scan ? SCAN_SVG : thumbnail('object', i),
        name, subtitle, () => choose(i));
      button.dataset.bpId = id;
      return button;
    });
    list.replaceChildren(...cards);
  }

  picker.onchange = () => choose(picker.selectedIndex);
  function selectionChanged(): void {
    editor.scheduleStrokePreview();
    editor.refreshUi();
  }
  for (const button of multiActions) {
    button.onclick = () => {
      if (button.dataset.clones === 'all') assembly.selectAllClones();
      else assembly.selectClones([]);
      selectionChanged();
    };
  }
  tag.onchange = () => {
    const clone = selected();
    const value = tag.value.trim();
    if (!clone || (clone.tag ?? '') === value) return;
    editor.updateSelectedCloneProps({ tag: value || undefined });
  };
  axes.forEach((input, index) => {
    input.onchange = () => {
      const clone = selected();
      if (!clone) return;
      const value = input.valueAsNumber;
      if (!Number.isFinite(value) || value === clone.position[index]) {
        input.value = String(clone.position[index]);
        return;
      }
      const position: PlacedCloneInstance['position'] = [...clone.position];
      position[index] = Math.max(-100, Math.min(100, value));
      input.value = String(position[index]);
      editor.updateSelectedCloneProps({ position });
    };
  });
  function chooseAction(action: string): void {
    if (editor.pendingPlacement || editor.drawing) return;
    const { ids, multiple } = assembly.selection;
    if (action === 'multi') {
      const leaving = tool.subTool === 'select' && multiple;
      assembly.selectClones(leaving && assembly.selection.units.size > 1 ? [] : ids, !leaving);
    } else if (action === 'select' && multiple) {
      assembly.selectClones(assembly.selection.units.size === 1 ? ids : [], false);
    } else if (action === 'stamp' && tool.subTool !== 'stamp') {
      assembly.selectedCloneId = null;
    }
    tool.subTool = action === 'stamp' ? 'stamp' : 'select';
    interaction.selectAfterPlacement = false;
    selectionChanged();
  }
  for (const button of actions) button.onclick = () => chooseAction(button.dataset.assembly!);
  byId('leave-multi-btn').onclick = () => {
    if (assembly.selection.multiple) chooseAction('select');
    else {
      assembly.selectedCloneId = null;
      selectionChanged();
    }
  };
  byId('select-series-btn').onclick = () => chooseAction('multi');
  for (const button of planes) {
    button.onclick = () => {
      interaction.dragPlane = button.dataset.plane as typeof interaction.dragPlane;
      editor.refreshUi();
    };
  }
  for (const button of series) {
    button.onclick = () => {
      interaction.series = button.dataset.series === 'points' ? 'points' : 'drag';
      editor.refreshUi();
    };
  }
  byId('delete-clone-btn').onclick = () => editor.deleteSelectedClone();
  const reset = byId('reset-transform-btn', 'button');
  reset.onclick = () => {
    const clone = selected();
    if (!clone) return;
    const patch: Partial<PlacedCloneInstance> = { scale: 1 };
    editor.handles.setScaleField('scale');
    for (const axis of SCALE_AXES) if (clone[axis] !== undefined) patch[axis] = 1;
    for (const axis of ROTATION_FIELDS) if (clone[axis] !== undefined) patch[axis] = 0;
    editor.updateSelectedCloneProps(patch);
  };

  // Changes to the next object are tool settings. For an existing object
  // a drag is one edit, even when it generates many intermediate previews.
  function transform(name: string, read: () => number, format: (value: number) => string,
    patch: (value: number) => Partial<PlacedCloneInstance>, configure: (value: number) => void) {
    function apply(value: number): void {
      if (selected()) editor.updateSelectedCloneProps(patch(value));
      else {
        configure(value);
        if (editor.pendingPlacement) editor.refreshPlacement();
      }
    }
    const input = name === 'clone-tint' ? null : byId(name + '-value', 'input');
    const kind = name.startsWith('clone-scale') ? 'scale' : 'rotate';
    function show(value: number): void {
      if (input) input.value = kind === 'scale' ? decimal(value) : String(value).replace('.', ',');
    }
    const render = bindSlider(name, read, apply, format, 'change', (value, cancelled) => {
      show(value);
      if (selected()) editor.previewSelectedClone(cancelled ? undefined : patch(value));
      else apply(value);
    });
    if (!input) return render;
    input.onfocus = () => input.select();
    input.onkeydown = event => {
      if (event.key !== 'Enter' && event.key !== 'Escape') return;
      event.preventDefault();
      if (event.key === 'Escape') show(read());
      input.blur();
    };
    input.onblur = () => {
      const value = parseTransform(input.value, kind, name === 'clone-rot-x' || name === 'clone-rot-z');
      if (value === undefined) {
        editor.onMessage?.(kind === 'scale' ? 'Saisissez une taille de 0,20 à 3,50 ×.' : 'Saisissez un angle en degrés.');
      } else if (value !== +read().toFixed(2)) apply(value);
      show(read());
      render();
    };
    return () => {
      render();
      if (document.activeElement !== input) show(read());
    };
  }

  const rotations = [
    ['clone-rot-x', 'rotationX', 'instanceRotationX'],
    ['clone-rot', 'rotationY', 'instanceRotationY'],
    ['clone-rot-z', 'rotationZ', 'instanceRotationZ'],
  ] as const;
  const sliders = [
    bindSlider('multiclone-count', () => tool.multiCloneCount, value => {
      tool.multiCloneCount = value;
      byId('slider-clone-arc', 'input').disabled = value === 1;
      if (editor.pendingPlacement) editor.refreshUi();
    }, String),
    bindSlider('clone-arc', () => tool.cloneArcHeight, value => {
      tool.cloneArcHeight = value;
      if (editor.pendingPlacement) editor.refreshPlacement();
    }, value => (value > 0 ? '+' : '') + decimal(value) + ' m'),
    transform('clone-scale', () => selected()?.scale ?? tool.instanceScale, multiplier,
      scale => ({ scale }), value => { tool.instanceScale = value; }),
    ...SCALE_AXES.map(axis => transform('clone-scale-' + axis.slice(-1).toLowerCase(),
      () => (selected() ?? tool.instanceStretch)[axis] ?? 1, multiplier,
      value => ({ [axis]: value }), value => { tool.instanceStretch[axis] = value; })),
    ...rotations.map(([name, axis, setting]) => transform(name, () => {
      const clone = selected();
      return clone ? angleDegrees(clone[axis] ?? 0, axis !== 'rotationY') : tool[setting];
    }, value => value.toLocaleString('fr-FR') + '°',
    value => ({ [axis]: value * Math.PI / 180 }), value => { tool[setting] = value; })),
    transform('clone-tint', () => selected()?.tintAmount ?? tool.tintAmount, percent,
      tintAmount => {
        const clone = selected();
        return { tintHex: clone?.tintAmount ? clone.tintHex : editor.brush.colorHex, tintAmount };
      }, value => { tool.tintAmount = value; }),
    bindSlider('clone-reflection-intensity', () => selected()?.reflectionIntensity ?? 1,
      reflectionIntensity => editor.updateSelectedCloneProps({ reflectionIntensity }), percent, 'change',
      (reflectionIntensity, cancelled) => editor.previewSelectedClone(cancelled ? undefined : { reflectionIntensity })),
  ];

  function syncSelection(): void {
    const { units, multiple } = assembly.selection;
    const total = assembly.groups.units.size;
    byId('multi-count').textContent = units.size + ' sur ' + total;
    for (const button of multiActions) button.disabled = button.dataset.clones === 'all' ? units.size === total : !units.size;
    byId('multi-options').hidden = !multiple;
    tree();
    if (tool.subTool === 'stamp' && assembly.selection.ids.size > 1) {
      byId('select-series-btn').querySelector('span')!.textContent = 'Sélectionner la série · ' + assembly.selection.ids.size;
    }
    const clone = selected();
    byId('object-position').hidden = reset.hidden = !clone;
    syncScaleLock();
    reset.disabled = !clone || clone.scale === 1 && SCALE_AXES.every(axis => (clone[axis] ?? 1) === 1) &&
      ROTATION_FIELDS.every(axis => angleDegrees(clone[axis] ?? 0) === 0);
    pressed(castShadow, clone?.castShadow !== false);
    reflections.checked = !!clone?.reflections;
    reflectionField.hidden = !reflections.checked;
    byId('selected-clone-bar').hidden = !clone;
    byId('transform-options').hidden = !clone && tool.subTool === 'select';
    const name = clone ? objectLabel(assembly, clone) : 'Prochain objet';
    byId('selected-clone-label').textContent = byId('transform-name').textContent = name;
    if (document.activeElement !== tag) tag.value = clone?.tag ?? '';
    axes.forEach((input, i) => {
      if (document.activeElement !== input) input.value = clone ? String(+clone.position[i].toFixed(3)) : '';
    });
  }

  return () => {
    if (editor.brush.mode !== 'assembly') return;
    syncCatalog();
    const placing = tool.subTool === 'stamp';
    const multiple = !placing && assembly.selection.multiple;
    for (const button of actions) pressed(button, button.dataset.assembly === (multiple ? 'multi' : tool.subTool));
    for (const button of planes) pressed(button, button.dataset.plane === interaction.dragPlane);
    for (const button of series) pressed(button, button.dataset.series === interaction.series);
    helper.textContent = multiple ? 'Cochez les objets, puis glissez une pièce ou une poignée pour les transformer.'
      : assembly.selectedGroup && !placing ? 'Entrez pour modifier une pièce. Dissocier conserve toutes les pièces à leur place.'
      : selected() ? 'Tournez avec la poignée orange. Touchez Tout, X, Y ou Z pour choisir ce que redimensionne la poignée verte.'
      : !placing ? 'Touchez un objet ou faites-le glisser pour le déplacer.'
      : interaction.series === 'points' ? 'Touchez le début puis la fin de la série.'
      : 'Touchez pour poser un objet ou glissez pour en répéter plusieurs.';
    byId('placement-options').hidden = !placing;
    byId('placement-surface').hidden = !placing;
    byId('assembly-guides').hidden = !placing && byId('studio-sidebar').dataset.page !== 'move';
    byId('movement-plane').hidden = placing;
    byId('selection-options').hidden = placing;
    byId('slider-clone-arc', 'input').disabled = tool.multiCloneCount === 1;
    picker.value = tool.blueprintId;
    const i = picker.selectedIndex;
    const source = assembly.catalog[i];
    if (source) {
      byId('asm-settings').querySelector('span')!.textContent = source.name + ' · Série';
      byId('catalog-cost').textContent = source.name + ' · ' + assembly.splatCost(source.id).toLocaleString('fr-FR') + ' splats';
    }
    for (const card of cards) pressed(card, card.dataset.bpId === tool.blueprintId);
    syncSelection();
    for (const draw of sliders) draw();
  };
}
