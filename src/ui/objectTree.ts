import { Color } from 'three';
import type { AssemblySystem } from '../editor/assemblySystem';
import type { DreamsEditorController } from '../editor/editorController';
import type { PlacedCloneInstance } from '../types';
import { byId, describe, pressed } from './controls';
import { icon } from './icons';
import { objectThumbnail } from './objectThumbnail';

export function objectLabel(assembly: AssemblySystem, clone: PlacedCloneInstance): string {
  const name = assembly.catalog.find(item => item.id === clone.blueprintId)?.name ?? 'Objet';
  return clone.tag && clone.tag !== name ? name + ' · ' + clone.tag : name;
}

// A group uses the actual positions, scales and tints of its members. Sample
// the shared sources once per thumbnail, never the full scene or a WebGL frame.
function preview(assembly: AssemblySystem, members: PlacedCloneInstance[]): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 120;
  canvas.height = 88;
  canvas.setAttribute('aria-hidden', 'true');
  const c = canvas.getContext('2d')!;
  const source = members.length === 1 && assembly.object(members[0].blueprintId);
  if (source) {
    c.drawImage(objectThumbnail(source), 0, 0, 120, 88);
    return canvas;
  }
  const vertices: number[] = [], colors: number[] = [];
  const count = members.reduce((n, item) => n + assembly.splatCost(item.blueprintId, item.decorated), 0);
  assembly.sampleBackdrop(members, Math.max(1, Math.ceil(count / 2400)), 0, vertices, colors);
  const points = [];
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (let i = 0; i < vertices.length; i += 3) {
    const x = vertices[i] - .18 * vertices[i + 2], y = -vertices[i + 1] + .24 * vertices[i + 2];
    points.push({ x, y, z: vertices[i + 2], i });
    left = Math.min(x, left);
    top = Math.min(y, top);
    bottom = Math.max(y, bottom);
    right = Math.max(x, right);
  }
  const scale = Math.min(106 / (right - left || 1), 76 / (bottom - top || 1));
  const color = new Color();
  for (const { x, y, i } of points.sort((a, b) => a.z - b.z)) {
    c.fillStyle = color.fromArray(colors, i).getStyle();
    c.beginPath();
    c.arc(60 + (x - (right + left) / 2) * scale, 44 + (y - (bottom + top) / 2) * scale, 3, 0, 2 * Math.PI);
    c.fill();
  }
  return canvas;
}

export function bindObjectTree(editor: DreamsEditorController, changed: () => void): () => void {
  const { assembly } = editor;
  const sheet = byId('studio-sidebar');
  const body = byId('sheet-body');
  const list = byId('clone-list');
  const expanded = new Set<string>();
  const collapsed = new Set<string>();
  const branches = new Map<string, () => void>();
  const rows = new Map<string, HTMLElement>();
  let documentId = editor.genealogy.id;
  let index: typeof assembly.groups | undefined;
  let lastSelection: typeof assembly.selection | undefined;
  let multiple = false;
  let revision = -1;
  let scroll = 0;
  const open = () => !sheet.hidden && sheet.dataset.page === 'tree';
  body.addEventListener('scroll', () => { if (open()) scroll = body.scrollTop; }, { signal: editor.signal });

  function rebuild(): void {
    const { groups } = assembly;
    const clones = new Map(assembly.getClones().map(clone => [clone.id, clone]));
    const members = new Map<string, PlacedCloneInstance[]>();
    const children = new Map<string, Set<string>>();
    // Insertion order follows the first leaf in the scene, not the order
    // in which a group or one of its descendants was created.
    for (const clone of clones.values()) {
      let child = clone.id;
      while (true) {
        if (!members.has(child)) members.set(child, []);
        members.get(child)!.push(clone);
        const owner = groups.parent.get(child);
        if (!owner || owner === groups.scope?.id) break;
        if (!children.has(owner)) children.set(owner, new Set());
        children.get(owner)!.add(child);
        child = owner;
      }
    }
    const names = new Map([...clones.values()].map(c => [c.id, objectLabel(assembly, c)]));
    for (const group of groups.records) names.set(group.id, group.name);
    const labels = new Map<string, string>();
    for (const siblings of [groups.units.keys(), ...children.values()]) {
      const seen = new Map<string, number>();
      for (const id of siblings) {
        const name = names.get(id)!;
        const n = (seen.get(name) ?? 0) + 1;
        seen.set(name, n);
        labels.set(id, n > 1 ? name + ' · ' + n : name);
      }
    }
    rows.clear();
    branches.clear();
    list.replaceChildren();
    if (!groups.units.size) list.textContent = 'Aucun objet dans la scène';

    function append(parent: HTMLElement, id: string, depth: number): void {
      const group = groups.byId.get(id);
      const name = labels.get(id)!;
      const row = document.createElement('div');
      rows.set(id, row);
      row.className = 'tree-row';
      row.style.setProperty('--depth', String(Math.min(4, depth)));
      parent.append(row);
      if (group) {
        const arrow = document.createElement('button');
        arrow.dataset.subgroup = id;
        arrow.innerHTML = icon('chevron');
        const branch = document.createElement('div');
        branch.className = 'tree-branch';
        parent.append(branch);
        function disclose(): void {
          const show = expanded.has(id);
          arrow.setAttribute('aria-expanded', String(show));
          describe(arrow, (show ? 'Replier ' : 'Déplier ') + name);
          branch.hidden = !show;
          if (show && !branch.childElementCount) {
            for (const child of children.get(id) ?? []) append(branch, child, depth + 1);
          }
        }
        arrow.onclick = () => {
          if (expanded.delete(id)) collapsed.add(id);
          else { expanded.add(id); collapsed.delete(id); }
          disclose();
          syncRows();
        };
        branches.set(id, disclose);
        row.append(arrow);
        disclose();
      }
      const label = document.createElement('span');
      label.textContent = name;
      const target = document.createElement(multiple && !depth ? 'label' : 'button');
      target.className = 'tree-item';
      target.dataset.unit = id;
      target.title = name;
      if (target instanceof HTMLLabelElement) {
        const check = document.createElement('input');
        check.type = 'checkbox';
        check.value = id;
        check.onchange = () => { assembly.toggleClone(id); changed(); };
        target.append(check);
      } else {
        target.disabled = multiple;
        target.onclick = event => {
          if (event.shiftKey && depth === 0) assembly.toggleClone(id);
          else assembly.selectTreeItem(id);
          changed();
        };
      }
      target.append(preview(assembly, members.get(id)!), label);
      if (!multiple) target.insertAdjacentHTML('beforeend', icon('valider'));
      row.append(target);
    }
    for (const id of groups.units.keys()) append(list, id, 0);
  }

  function syncRows(): void {
    for (const [id, row] of rows) {
      const selected = assembly.selection.units.has(id);
      const tick = row.querySelector('input');
      if (tick) tick.checked = selected;
      else pressed(row.querySelector('.tree-item')!, selected);
      row.classList.toggle('chosen', selected);
    }
  }

  return () => {
    if (!open()) return;
    if (documentId !== editor.genealogy.id) {
      documentId = editor.genealogy.id;
      expanded.clear();
      collapsed.clear();
      scroll = 0;
      index = undefined;
    }
    const { groups, selection, selectedGroup } = assembly;
    const selectionChanged = selection !== lastSelection;
    const reveal = selectedGroup && !selection.multiple && !expanded.has(selectedGroup.id) && !collapsed.has(selectedGroup.id);
    if (reveal && selectedGroup) expanded.add(selectedGroup.id);
    if (index !== groups || multiple !== selection.multiple || revision !== editor.sceneRevision) {
      revision = editor.sceneRevision;
      if (index?.scope?.id !== groups.scope?.id) scroll = 0;
      index = groups;
      multiple = selection.multiple;
      rebuild();
    } else if (reveal && selectedGroup) branches.get(selectedGroup.id)?.();
    syncRows();
    body.scrollTop = scroll;
    if (selectionChanged) {
      const id = [...selection.units].find(key => !lastSelection?.units.has(key));
      if (id) rows.get(id)?.scrollIntoView({ block: 'nearest' });
      lastSelection = selection;
    }
    scroll = body.scrollTop;
  };
}
