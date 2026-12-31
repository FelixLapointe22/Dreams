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
  const checklist = byId('clone-list');
  const multiActions = buttons('[data-clones]');
  let checks: HTMLInputElement[] = [];
  const sheet = byId('studio-sidebar');
  const castShadow = byId('clone-cast-shadow');
  castShadow.onclick = () => editor.updateSelectedCloneProps({ castShadow: selected()?.castShadow === false ? undefined : false });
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
  function selectionChanged(): void {
    editor.scheduleStrokePreview();
    editor.refreshUi();
  }
  selection.onchange = () => {
    assembly.selectedCloneId = selection.value || null;
    selectionChanged();
  };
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
      if (!multiple) {
        assembly.selectClones(ids);
        editor.hint('Touchez pour choisir, glissez pour déplacer.');
      }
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
    if (!assembly.selection.multiple) assembly.selectedCloneId = null;
    chooseAction('select');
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
  ];

  function sceneRows(): { id: string; label: string }[] {
    const models = new Map(assembly.catalog.map(item => [item.id, item.name]));
    const clones = assembly.getClones();
    const { groups } = assembly;
    const rows: { id: string; label: string }[] = [];
    for (const { id, blueprintId, tag } of clones) {
      const unit = groups.unitOf(id);
      if (!unit || groups.units.get(unit)?.[0] !== id) continue;
      const group = groups.byId.get(unit);
      const label = group ? group.name + ' · ' + groups.units.get(unit)!.length + ' objets'
        : (models.get(blueprintId) ?? 'Objet') + (tag ? ' · ' + tag : '');
      rows.push({ id: unit, label: (rows.length + 1) + ' · ' + label });
    }
    return rows;
  }

  function syncChecklist(): void {
    const { ids, units } = assembly.selection;
    const total = assembly.groups.units.size;
    byId('multi-count').textContent = total ? units.size + ' sur ' + total : 'Aucun objet';
    for (const button of multiActions) {
      button.disabled = button.dataset.clones === 'all' ? units.size === total : !ids.size;
    }
    if (sheet.hidden || sheet.dataset.page !== 'assembly') return;
    const clones = sceneRows();
    // Reuse the labels while tapping. Replacing the focused checkbox would
    // reset keyboard navigation and scroll long lists back to the top.
    if (checks.length !== clones.length || checks.some((input, i) =>
      input.value !== clones[i].id || input.parentElement?.textContent !== clones[i].label)) {
      const rows = document.createDocumentFragment();
      checks = clones.map(({ id, label: name }) => {
        const label = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = id;
        input.onchange = () => {
          assembly.toggleClone(id);
          selectionChanged();
        };
        label.append(input, name);
        const group = assembly.groups.byId.get(id);
        if (group) {
          const row = document.createElement('div');
          row.className = 'group-row';
          const open = document.createElement('button');
          open.type = 'button';
          open.dataset.subgroup = id;
          open.innerHTML = '<svg aria-hidden="true"><use href="#chevron"/></svg>';
          describe(open, 'Ouvrir « ' + group.name + ' »');
          open.onclick = () => {
            editor.objects.groupAction('browse', id);
            const parent = byId('scope-row');
            parent.focus({ preventScroll: true });
            parent.scrollIntoView({ block: 'nearest' });
          };
          row.append(label, open);
          rows.append(row);
        } else rows.append(label);
        return input;
      });
      checklist.replaceChildren(rows);
    }
    for (const input of checks) input.checked = units.has(input.value);
  }

  function syncSelection(): void {
    const multiple = tool.subTool === 'select' && assembly.selection.multiple;
    const group = assembly.selectedGroup;
    const count = assembly.selection.ids.size;
    const label = group ? group.name + ' · ' + count : count + (count > 1 ? ' objets' : ' objet');
    const counter = byId('multi-list-btn');
    counter.querySelector('span')!.textContent = count ? label : 'Liste';
    counter.title = group ? 'Réglages de « ' + group.name + ' »' : 'Objets de la scène';
    byId('panel-assembly').classList.toggle('selecting-many', multiple || !!group);
    byId('multi-options').hidden = !multiple;
    byId('single-clone-field').hidden = multiple;
    if (multiple) syncChecklist();
    else {
      const clones = sceneRows();
      byId('single-clone-field').querySelector('span')!.textContent = assembly.groups.scope ? 'Contenu du groupe' : 'Objets de la scène';
      const empty = new Option(clones.length ? 'Choisir un objet' : 'Aucun objet dans la scène', '');
      selection.replaceChildren(empty, ...clones.map(row => new Option(row.label, row.id)));
      selection.disabled = !clones.length;
      selection.value = group?.id ?? assembly.selectedCloneId ?? '';
    }
    if (tool.subTool === 'stamp' && assembly.selection.ids.size > 1) {
      byId('select-series-btn').querySelector('span')!.textContent = 'Sélectionner la série · ' + assembly.selection.ids.size;
    }
    const clone = selected();
    byId('panel-assembly').classList.toggle('editing-instance', !!clone);
    byId('object-position').hidden = reset.hidden = !clone;
    syncScaleLock();
    reset.disabled = !clone || clone.scale === 1 && SCALE_AXES.every(axis => (clone[axis] ?? 1) === 1) &&
      ROTATION_FIELDS.every(axis => angleDegrees(clone[axis] ?? 0) === 0);
    pressed(castShadow, clone?.castShadow !== false);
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
    byId('movement-plane').hidden = placing;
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
    settings.querySelector('span')!.textContent = placing ? 'Série' : multiple ? 'Liste' : 'Ajuster';
    symbol(settings, placing ? 'pile' : multiple ? 'liste' : 'curseurs');
    for (const card of cards) pressed(card, card.dataset.bpId === tool.blueprintId);
    syncSelection();
    for (const draw of sliders) draw();
  };
}
