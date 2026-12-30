import { Color } from 'three';
import type { DreamsEditorController } from '../editor/editorController';
import type { ObjectPart, PartSelection } from '../editor/objectParts';
import { buttons, byId, describe } from './controls';
import { decide } from './decision';
import { bindLibrary } from './objectLibraryPanel';
import type { ToolSheet } from './toolSheet';

const button = (id: string) => byId(id, 'button');

export function bindObjectPanel(editor: DreamsEditorController, sheet: ToolSheet): () => void {
  const { objects, assembly, brush } = editor;
  const library = bindLibrary(editor, sheet);
  editor.handles.onAdjust = (kind, opener) => {
    sheet.open('transform', opener);
    const size = editor.handles.scaleField;
    const suffix = size === 'scale' ? '' : '-' + size.slice(-1).toLowerCase();
    const field = byId(kind === 'rotate' ? 'clone-rot-value' : 'clone-scale' + suffix + '-value', 'input');
    field.focus({ preventScroll: true });
    field.select();
    field.scrollIntoView({ block: 'nearest' });
  };
  const dock = byId('object-dock');
  const grouping = byId('group-dock');
  const list = byId('part-list');
  const confirm = button('confirm-group-btn');
  const finish = button('finish-object-btn');
  const cancel = button('cancel-object-btn');
  const name = byId('object-name', 'input');
  const edit = button('edit-object-btn');
  const copy = button('duplicate-object-btn');
  const start = button('new-object-btn');
  const group = button('group-shapes-btn');
  const partActions = buttons('[data-parts]');
  const shortcuts = buttons('.object-shortcuts button, #sheet-body [data-sheet=library]');
  let showing: PartSelection | undefined;
  const checks = new Map<ObjectPart, HTMLInputElement>();

  sheet.onOpen = page => {
    if (page === 'library' || page === 'parts') byId('studio-message').classList.add('hidden');
    if (page === 'library') void library.open();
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
  for (const b of [group, ...buttons('[data-start-group]')]) b.onclick = beginGroup;
  for (const b of [copy, button('copy-model-btn')]) b.onclick = () => {
    sheet.close();
    objects.duplicate();
  };
  for (const b of [edit, button('edit-model-btn')]) b.onclick = async () => {
    const clone = assembly.getSelectedClone();
    if (!clone) return;
    const personal = assembly.object(clone.blueprintId);
    let one = !personal;
    if (personal && objects.copies > 1) {
      const answer = await decide({
        title: 'Que souhaitez-vous modifier ?',
        description: 'Les ' + objects.copies + ' exemplaires de « ' + personal.source.name +
          ' » sont liés dans cette scène. Modifier un seul objet crée une variante indépendante.',
        accept: 'Cet objet seulement', alternate: 'Les ' + objects.copies + ' exemplaires',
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
    else if (result) void library.publish(result.compiled, result.previous);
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
    dock.hidden = !visible || !!selection;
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
    group.hidden = !!clone;
    edit.hidden = button('edit-model-btn').hidden = !clone || !!scan;
    start.classList.toggle('object-primary', edit.hidden);
    edit.classList.toggle('object-primary', !edit.hidden);
    copy.hidden = !clone;
    const n = objects.copies;
    const badge = byId('linked-count');
    badge.hidden = !personal || n < 2;
    badge.textContent = '×' + n;
    if (personal && n > 1) describe(edit, 'Modifier · ' + n + ' exemplaires liés');
    else describe(edit, clone && !personal ? 'Modifier · Créer une variante' : 'Modifier');
    describe(copy, personal ? 'Dupliquer · Créer une copie liée' : 'Dupliquer');
    byId('linked-object-info').textContent = !clone ? '' : personal ?
      n > 1 ? n + ' exemplaires liés dans la scène' : 'Modèle personnel' :
      scan ? 'Scan importé' : 'Une variante conserve le modèle du catalogue.';
    for (const b of [start, group, copy, edit, button('cancel-group-btn'), button('my-objects-btn')]) b.disabled = busy;
  };
}
