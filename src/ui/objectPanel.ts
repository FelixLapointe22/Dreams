import { Color } from 'three';
import type { DreamsEditorController } from '../editor/editorController';
import type { ObjectPart, PartSelection } from '../editor/objectParts';
import { buttons, byId, describe } from './controls';
import { decide } from './decision';
import { bindCollectivePanel } from './collectivePanel';
import { objectLabel } from './objectTree';
import { bindLibrary } from './objectLibraryPanel';
import type { ToolSheet } from './toolSheet';

const button = (id: string) => byId(id, 'button');

export function bindObjectPanel(editor: DreamsEditorController, sheet: ToolSheet): () => void {
  const { objects, assembly, brush } = editor;
  const library = bindLibrary(editor, sheet);
  const openCollective = bindCollectivePanel(editor, sheet);
  editor.handles.onAdjust = (kind, opener) => {
    const stamp = editor.pendingPlacement?.kind === 'imprint';
    const collective = !stamp && assembly.selection.ids.size > 1;
    sheet.open(stamp ? 'form' : collective ? 'collective' : 'transform', opener);
    const size = editor.handles.scaleField;
    const suffix = size === 'scale' ? '' : '-' + size.slice(-1).toLowerCase();
    if (stamp && kind === 'scale' && !suffix) {
      byId('form-all').focus({ preventScroll: true });
      return;
    }
    const field = byId(stamp ? (kind === 'rotate' ? 'form-rot-y-value' : 'form-scale' + suffix + '-value') : collective ? (kind === 'rotate' ? 'selection-rot-y' : 'selection-scale') :
      kind === 'rotate' ? 'clone-rot-value' : 'clone-scale' + suffix + '-value', 'input');
    field.focus({ preventScroll: true });
    field.select();
    field.scrollIntoView({ block: 'nearest' });
  };
  const dock = byId('object-dock');
  const card = byId('object-card');
  const grouping = byId('group-dock');
  const list = byId('part-list');
  const confirm = button('confirm-group-btn');
  const finish = button('finish-object-btn');
  const cancel = button('cancel-object-btn');
  const name = byId('object-name', 'input');
  const edit = button('edit-object-btn');
  const copy = button('duplicate-object-btn');
  const removeFloor = button('remove-floor-btn');
  removeFloor.onclick = () => void editor.deleteSelectedClone();
  const start = button('new-object-btn');
  const group = button('group-shapes-btn');
  const partActions = buttons('[data-parts]');
  const shortcuts = buttons('.object-shortcuts button, #sheet-body [data-sheet=library]');
  let showing: PartSelection | undefined;
  const checks = new Map<ObjectPart, HTMLInputElement>();

  sheet.onOpen = page => {
    if (page === 'tree' || page === 'library' || page === 'parts' || page === 'collective' || page === 'assembly') byId('studio-message').classList.add('hidden');
    if (page === 'library') void library.open();
    if (page === 'collective') openCollective();
  };
  function beginGroup() {
    sheet.close();
    editor.objects.beginSelection();
    if (objects.selection) editor.hint('Touchez les formes à réunir ou ouvrez la liste.');
  }
  function beginNew() {
    sheet.close();
    void objects.begin('new').then(() => {
      if (objects.draft) editor.hint('Modelez votre objet. Touchez son nom pour le modifier.');
    });
  }
  for (const b of [start, ...buttons('[data-create-object]')]) b.onclick = beginNew;
  group.onclick = beginGroup;
  for (const b of [copy, button('copy-model-btn'), ...buttons('[data-copy-selection]')]) b.onclick = () => {
    sheet.close();
    objects.duplicate();
  };
  for (const b of buttons('[data-group-action]')) {
    const action = b.dataset.groupAction as Parameters<typeof objects.groupAction>[0];
    b.onclick = () => {
      if (sheet.currentPage !== 'tree') sheet.close();
      objects.groupAction(action);
    };
  }
  button('delete-selection-btn').onclick = () => {
    sheet.close();
    void editor.deleteSelectedClone();
  };
  const groupName = byId('group-name', 'input');
  groupName.onchange = () => {
    objects.groupAction('rename', groupName.value);
    groupName.value = assembly.selectedGroup?.name ?? '';
  };
  groupName.onfocus = () => groupName.select();
  groupName.onkeydown = e => {
    if (e.isComposing || e.key !== 'Enter' && e.key !== 'Escape') return;
    e.preventDefault();
    if (e.key === 'Escape') groupName.value = assembly.selectedGroup?.name ?? '';
    groupName.blur();
  };
  for (const b of [edit, button('edit-model-btn')]) b.onclick = async () => {
    const clone = assembly.getSelectedClone();
    if (!clone) return;
    const personal = assembly.object(clone.blueprintId);
    const kit = clone.blueprintId.startsWith('object-oasis-');
    let one = !personal || kit;
    if (personal && objects.copies > 1) {
      const answer = await decide({
        title: 'Que souhaitez-vous modifier ?',
        description: 'Les ' + objects.copies + ' exemplaires de « ' + personal.source.name +
          ' » sont liés dans cette scène. Modifier un seul objet crée une variante indépendante.',
        accept: kit ? 'Créer une variante' : 'Cet objet seulement', alternate: 'Les ' + objects.copies + ' exemplaires',
      });
      if (answer === 'cancel' || clone !== assembly.getSelectedClone() || editor.signal.aborted) return;
      one = answer === 'accept';
    }
    sheet.close();
    await objects.begin(one ? 'one' : 'all');
  };
  button('cancel-group-btn').onclick = () => { sheet.close(); objects.cancelSelection(); };
  confirm.onclick = () => { sheet.close(); void objects.begin('group'); };
  for (const b of partActions) b.onclick = () => {
    const selection = objects.selection;
    if (!selection) return;
    selection.selected.clear();
    if (b.dataset.parts === 'all') for (const part of selection.parts) selection.selected.add(part);
    objects.updateSelection();
  };

  function renderParts(selection: PartSelection | undefined) {
    if (showing !== selection) {
      list.replaceChildren();
      checks.clear();
      showing = selection;
    }
    if (!selection) return;
    if (!checks.size && !byId('studio-sidebar').hidden && byId('studio-sidebar').dataset.page === 'parts') {
      // Keep keyboard focus and scroll position on selection changes.
      const add = (type: 'sculptEdits' | 'paintStrokes', title: string) => {
        const parts = selection.parts.filter(p => p[type].length);
        if (!parts.length) return;
        const heading = document.createElement('strong');
        heading.textContent = title;
        list.append(heading);
        for (const part of parts.reverse()) {
          const label = document.createElement('label');
          const tick = document.createElement('input');
          tick.type = 'checkbox';
          tick.onchange = () => { selection.toggle(part); objects.updateSelection(); };
          const chip = document.createElement('i');
          chip.style.background = new Color(...part.color).getStyle();
          label.append(tick, chip, part.label);
          list.append(label);
          checks.set(part, tick);
        }
      };
      add('sculptEdits', 'Volumes et creux');
      add('paintStrokes', 'Traits de peinture');
    }
    for (const [part, el] of checks) el.checked = selection.selected.has(part);
    const n = selection.selected.size;
    byId('part-count').textContent = n + ' sur ' + selection.parts.length + ' sélectionnés';
    confirm.textContent = 'Grouper' + (n ? ' (' + n + ')' : '');
    confirm.disabled = !n || objects.busy;
    for (const action of partActions) action.disabled = objects.busy ||
      (action.dataset.parts === 'all' ? n === selection.parts.length : n === 0);
  }

  name.onfocus = () => name.select();
  name.oninput = () => { if (objects.draft) objects.draft.name = name.value; };
  name.onkeydown = event => {
    if (event.key === 'Enter') { event.preventDefault(); name.blur(); }
  };
  finish.onclick = async () => {
    if (!name.value.trim()) { editor.onMessage?.('Donnez un nom à votre objet.'); name.focus(); return; }
    const draft = objects.draft;
    if (!draft) return;
    const shelf = draft.kind === 'library';
    let variant = false;
    if (shelf && objects.changed && draft.targets.length) {
      const n = draft.targets.length;
      const copies = n === 1 ? 'l’exemplaire de cette scène' : 'les ' + n + ' exemplaires de cette scène';
      const answer = await decide({
        title: 'Mettre à jour « ' + draft.original!.name + ' » ?',
        description: 'Le modèle dans Mes objets et ' + copies + ' seront modifiés. Une variante garde le modèle actuel et ses exemplaires intacts.',
        accept: n === 1 ? 'Mettre à jour le modèle et sa copie' : 'Mettre à jour le modèle et les ' + n + ' copies',
        alternate: 'Enregistrer une variante',
      });
      if (answer === 'cancel' || draft !== objects.draft || editor.signal.aborted) return;
      variant = answer === 'alternate';
      if (variant && draft.name.trim() === draft.original!.name) draft.name = draft.name.slice(0, 49) + ' · Variante';
    }
    sheet.close();
    const result = await objects.finish(true, library.save, variant);
    if (shelf && !objects.draft && !editor.signal.aborted) sheet.open('library', button('my-objects-btn'));
    else if (result) {
      if (draft.original?.id.startsWith('object-oasis-') && await decide({
        title: 'Garder « '+result.compiled.source.name+' » dans Mes objets ?',
        description: 'Votre modèle est déjà dans la scène. La copie locale peut servir dans vos autres créations.',
        accept: 'Garder une copie',
      }) !== 'accept') return;
      if (!editor.signal.aborted) void library.publish(result.compiled, result.previous);
    }
  };
  cancel.onclick = async () => {
    if (objects.changed) {
      const result = await decide({
        title: 'Quitter sans enregistrer cet objet ?',
        description: 'Les modifications faites dans l’atelier seront perdues. La scène restera intacte.',
        accept: 'Quitter sans enregistrer', destructive: true,
      });
      if (result !== 'accept' || editor.signal.aborted) return;
    }
    sheet.close();
    const shelf = objects.draft?.kind === 'library';
    await objects.finish(false);
    if (shelf && !objects.draft && !editor.signal.aborted) sheet.open('library', button('my-objects-btn'));
  };

  return () => {
    const { draft, selection, busy } = objects;
    const visible = brush.mode === 'assembly' && !editor.puppet.isPossessed && !editor.pendingPlacement;
    const placing = brush.assembly.subTool === 'stamp';
    dock.hidden = !visible || !!selection;
    byId('placement-dock').hidden = dock.hidden || !placing;
    byId('scope-context').hidden = dock.hidden || placing;
    card.hidden = dock.hidden || placing || !assembly.selection.multiple && !assembly.selection.units.size;
    button('scope-row').hidden = sheet.currentPage !== 'tree' || !assembly.groups.scope;
    const scope = assembly.groups.scope;
    const exit = button('scope-exit-btn');
    exit.hidden = dock.hidden || !scope || placing;
    if (scope) {
      describe(exit, 'Sortir de « ' + scope.name + ' »');
      exit.querySelector('span')!.textContent = scope.name;
      describe(button('scope-row'), 'Sortir de « ' + scope.name + ' »');
      byId('scope-name').textContent = scope.name;
    }
    grouping.hidden = !visible || !selection;
    byId('app').classList.toggle('object-workshop', !!draft);
    byId('app').classList.toggle('grouping', !!selection);
    byId('object-identity').hidden = finish.hidden = cancel.hidden = !draft;
    byId('atmosphere-popover').hidden = !!draft;
    byId('detail-settings').querySelector('summary')!.textContent = draft ? 'Précision de l’objet' : 'Précision de la scène';
    if (draft) {
      if (document.activeElement !== name && name.value !== draft.name) name.value = draft.name;
      cancel.disabled = finish.disabled = busy || !!editor.pendingPlacement;
      finish.querySelector('span')!.textContent = busy ? 'Calcul…' : 'Terminer';
      finish.setAttribute('aria-busy', String(busy));
      name.disabled = busy;
      finish.disabled ||= !objects.hasContent;
      finish.title = draft.targets.length > 1 ? 'Modifier les ' + draft.targets.length + ' exemplaires liés' : 'Enregistrer dans Mes objets';
    }
    renderParts(selection);
    if (brush.mode !== 'assembly') return;
    for (const b of shortcuts) b.disabled = busy || !!editor.pendingPlacement;
    const clone = brush.assembly.subTool === 'select' ? assembly.getSelectedClone() : null;
    const personal = clone && assembly.object(clone.blueprintId);
    const scan = clone?.blueprintId.startsWith('scan-');
    const { multiple, units, ids } = assembly.selection;
    const many = ids.size > 1;
    const selectedGroup = assembly.selectedGroup;
    const canGroup = assembly.groups.canGroup(assembly.selection);
    const count = units.size;
    const title = multiple ? count + (count > 1 ? ' objets' : ' objet') :
      selectedGroup?.name ?? (clone ? objectLabel(assembly, clone) : '');
    byId('object-title').textContent = title;
    byId('object-title').title = title;
    byId('object-caption').textContent = multiple ? 'Sélection multiple' : selectedGroup ?
      'Groupe de ' + ids.size + ' pièces' : scan ? 'Scan importé' : clone?.blueprintId === 'studio-floor' ?
      'Disque de sol' : personal ? 'Modèle personnel' : 'Objet du catalogue';
    byId('target-actions').hidden = !count;
    button('group-selection-btn').hidden = !multiple || !canGroup;
    button('enter-group-btn').hidden = !selectedGroup;
    const join = assembly.groups.joinTarget(assembly.selection);
    button('join-selection-btn').hidden = !join;
    const addButton = button('join-group-btn');
    addButton.hidden = !join;
    if (join) addButton.textContent = 'Ajouter à « ' + join.name + ' »';
    button('duplicate-selection-btn').hidden = !many && !multiple;
    describe(button('leave-multi-btn'), multiple ? 'Revenir à la sélection simple' : 'Désélectionner');
    byId('collective-actions').hidden = byId('remove-selection').hidden = !many;
    byId('group-name-field').hidden = !selectedGroup;
    byId('group-structure').hidden = !selectedGroup && !canGroup;
    byId('group-structure').querySelector<HTMLElement>('[data-group-action=group]')!.hidden = !canGroup;
    byId('group-structure').querySelector<HTMLElement>('[data-group-action=enter]')!.hidden = !selectedGroup;
    button('ungroup-selection-btn').hidden = !selectedGroup;
    button('release-members-btn').hidden = !scope || !assembly.selection.ids.size;
    byId('scope-tools').hidden = !scope;
    if (document.activeElement !== groupName) groupName.value = selectedGroup?.name ?? '';
    const resumeSeries = brush.assembly.subTool === 'stamp' && assembly.selection.ids.size > 1;
    byId('multi-actions').hidden = !multiple;
    button('select-series-btn').hidden = !resumeSeries;
    edit.hidden = button('edit-model-btn').hidden = !clone || !!scan || clone.blueprintId === 'studio-floor';
    removeFloor.hidden = clone?.blueprintId !== 'studio-floor' || multiple;
    copy.hidden = !clone;
    const n = objects.copies;
    const badge = byId('linked-count');
    badge.hidden = !personal || n < 2;
    badge.textContent = '×' + n;
    if (personal && n > 1) describe(edit, 'Modifier le modèle · ' + n + ' exemplaires liés');
    else describe(edit, clone && !personal ? 'Modifier le modèle · Créer une variante' : 'Modifier le modèle');
    describe(copy, personal ? 'Dupliquer · Créer une copie liée' : 'Dupliquer');
    byId('linked-object-info').textContent = !clone ? '' : personal ?
      n > 1 ? n + ' exemplaires liés dans la scène' : 'Modèle personnel' :
      scan ? 'Scan importé' : clone.blueprintId === 'studio-floor' ? 'Disque de sol' : 'Une variante conserve le modèle du catalogue.';
    for (const b of [start, group, copy, edit, button('cancel-group-btn'), button('my-objects-btn')]) b.disabled = busy;
  };
}
