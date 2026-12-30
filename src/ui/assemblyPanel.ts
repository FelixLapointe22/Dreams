import type { DreamsEditorController } from '../editor/editorController';
import { angleDegrees, parseTransform } from '../editor/tools/cloneTransform';
import { objectThumbnail } from './objectThumbnail';
import { ROTATION_FIELDS, SCALE_AXES, type PlacedCloneInstance, type ScaleField } from '../types';
import { bindSlider, buttons, byId, createCard, decimal, describe, multiplier, percent, pressed, symbol } from './controls';
import { SCAN_SVG } from './icons';
import { drawThumbnail, thumbnail } from './thumbnails';

export function bindAssemblyPanel(editor: DreamsEditorController): () => void {
  const { assembly, interaction } = editor;
  const tool = editor.brush.assembly;
  const helper = byId('asm-helper-text');
  const list = byId('blueprint-list');
  const picker = byId('catalog-select', 'select');
  const catalog = byId('catalog-btn');
  const icon = catalog.querySelector('canvas')!;
  const scan = catalog.querySelector('span')!;
  scan.innerHTML = SCAN_SVG;
  const settings = byId('asm-settings');
  const selection = byId('clone-select', 'select');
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
      picker.add(new Option((scan ? 'Scan · ' : custom ? 'Mes objets · ' : '') + name, id));
      const button = createCard(`bp-${id}-btn`, custom ? objectThumbnail(custom) : scan ? SCAN_SVG : thumbnail('object', i),
        name, subtitle, () => choose(i));
      button.dataset.bpId = id;
      return button;
    });
    list.replaceChildren(...cards);
  }

  picker.onchange = () => choose(picker.selectedIndex);
  selection.onchange = () => {
    assembly.selectedCloneId = selection.value || null;
    editor.syncAllStaticSplats();
    editor.refreshUi();
  };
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
  for (const button of actions) {
    button.onclick = () => {
      tool.subTool = button.dataset.assembly === 'stamp' ? 'stamp' : 'select';
      interaction.selectAfterPlacement = false;
      editor.refreshUi();
    };
  }
  for (const button of planes) {
    button.onclick = () => {
      interaction.dragPlane = button.dataset.plane === 'view' ? 'view' : 'floor';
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
  ];

  function syncSelection(): void {
    const clones = assembly.getClones();
    const labels = assembly.catalog.reduce((map, item) => map.set(item.id, item.name), new Map<string, string>());
    const options = [new Option(clones.length ? 'Choisir un objet' : 'Aucun objet dans la scène', '')];
    clones.forEach((clone, i) => {
      const name = labels.get(clone.blueprintId) ?? 'Objet';
      options.push(new Option(`${i + 1} · ${name}${clone.tag ? ' · ' + clone.tag : ''}`, clone.id));
    });
    selection.replaceChildren(...options);
    selection.disabled = !clones.length;
    selection.value = assembly.selectedCloneId ?? '';
    const clone = selected();
    byId('panel-assembly').classList.toggle('editing-instance', !!clone);
    byId('object-position').hidden = reset.hidden = !clone;
    syncScaleLock();
    reset.disabled = !clone || clone.scale === 1 && SCALE_AXES.every(axis => (clone[axis] ?? 1) === 1) &&
      ROTATION_FIELDS.every(axis => angleDegrees(clone[axis] ?? 0) === 0);
    byId('selected-clone-bar').hidden = !clone;
    byId('transform-options').hidden = !clone && tool.subTool === 'select';
    const name = clone ? selection.selectedOptions[0]?.text ?? 'Objet' : 'Prochain objet';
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
    for (const button of actions) pressed(button, button.dataset.assembly === tool.subTool);
    for (const button of planes) pressed(button, button.dataset.plane === interaction.dragPlane);
    for (const button of series) pressed(button, button.dataset.series === interaction.series);
    helper.textContent = selected() ? 'Tournez avec la poignée orange. Touchez Tout, X, Y ou Z pour choisir ce que redimensionne la poignée verte.'
      : !placing ? 'Touchez un objet ou faites-le glisser pour le déplacer.'
      : interaction.series === 'points' ? 'Touchez le début puis la fin de la série.'
      : 'Touchez pour poser un objet ou glissez pour en répéter plusieurs.';
    byId('placement-options').hidden = !placing;
    byId('selection-options').hidden = placing;
    byId('slider-clone-arc', 'input').disabled = tool.multiCloneCount === 1;
    picker.value = tool.blueprintId;
    const i = picker.selectedIndex;
    const source = assembly.catalog[i];
    if (source) {
      icon.hidden = source.id.startsWith('scan-');
      scan.hidden = !icon.hidden;
      const custom = assembly.object(source.id);
      if (custom) {
        delete icon.dataset.preview;
        const ctx = icon.getContext('2d')!;
        ctx.clearRect(0, 0, icon.width, icon.height);
        ctx.drawImage(objectThumbnail(custom), 0, 0, icon.width, icon.height);
      } else if (!icon.hidden) drawThumbnail(icon, 'object', i);
      describe(catalog, 'Catalogue · ' + source.name);
      byId('catalog-cost').textContent = source.name + ' · ' + assembly.splatCost(source.id).toLocaleString('fr-FR') + ' splats';
    }
    settings.querySelector('span')!.textContent = placing ? 'Série' : 'Ajuster';
    symbol(settings, placing ? 'pile' : 'curseurs');
    for (const card of cards) pressed(card, card.dataset.bpId === tool.blueprintId);
    syncSelection();
    for (const draw of sliders) draw();
  };
}
