import { MathUtils } from 'three';
import type { CloneGroup, PlacedCloneInstance } from '../types.ts';

/** The renderer needs leaf IDs. The picker and the inspector work one level
 * at a time, where a whole subgroup is one selectable item. */
export interface CloneSelection {
  readonly ids: ReadonlySet<string>;
  readonly units: ReadonlySet<string>;
  readonly multiple: boolean;
  readonly scope?: string;
}

export function insertMembers(groups: readonly CloneGroup[], owner: string | undefined, ids: string[]) {
  if (!owner) return groups;
  return groups.map(g => g.id === owner ? { ...g, members: [...g.members, ...ids] } : g);
}

/** Only membership and names live in the document. Moving into a group never
 * reparents a 3D transform, rebuilds a model or changes a gadget target. */
export class CloneGroups {
  readonly records: readonly CloneGroup[];
  readonly scope?: CloneGroup;
  readonly byId = new Map<string, CloneGroup>();
  readonly parent = new Map<string, string>();
  readonly units = new Map<string, string[]>();
  private readonly owner = new Map<string, string>();

  constructor(clones: readonly PlacedCloneInstance[], records: readonly CloneGroup[] = [], scope?: string) {
    this.records = records;
    for (const group of records) {
      this.byId.set(group.id, group);
      for (const member of group.members) this.parent.set(member, group.id);
    }
    this.scope = scope ? this.byId.get(scope) : undefined;
    // Walk the visible subtrees once. The display order always follows the
    // scene, even after undo, grouping non-adjacent items or importing JSON.
    for (const group of records) {
      if (this.parent.get(group.id) !== this.scope?.id) continue;
      const stack = [...group.members];
      while (stack.length) {
        const member = stack.pop()!;
        const child = this.byId.get(member);
        if (child) {
          for (const id of child.members) stack.push(id);
        } else this.owner.set(member, group.id);
      }
    }
    for (const { id } of clones) {
      if (this.parent.get(id) === this.scope?.id) this.owner.set(id, id);
      const unit = this.owner.get(id);
      if (!unit) continue;
      if (!this.units.has(unit)) this.units.set(unit, []);
      this.units.get(unit)!.push(id);
    }
  }

  unitOf(id: string): string | undefined {
    return this.units.has(id) ? id : this.owner.get(id);
  }

  select(requested: Iterable<string>, multiple: boolean): CloneSelection {
    const ids = new Set<string>(), units = new Set<string>();
    for (const id of requested) {
      const unit = this.unitOf(id);
      if (unit) units.add(unit);
    }
    for (const [unit, leaves] of this.units) {
      if (units.has(unit)) for (const leaf of leaves) ids.add(leaf);
    }
    return { units, ids, multiple: multiple || units.size > 1, scope: this.scope?.id };
  }

  canGroup({ units }: CloneSelection): boolean {
    return units.size >= 2 && (!this.scope || units.size < this.units.size);
  }

  joinTarget(selection: CloneSelection): CloneGroup | undefined {
    if (!this.canGroup(selection)) return;
    let target: CloneGroup | undefined;
    for (const unit of selection.units) {
      const group = this.byId.get(unit);
      if (!group) continue;
      if (target) return;
      target = group;
    }
    return target;
  }

  join(selection: CloneSelection, group: CloneGroup) {
    const added = new Set(selection.units);
    added.delete(group.id);
    return insertMembers(this.replace(added, []), group.id, [...added]);
  }

  /** Replace siblings in situ, without changing their world-space poses. */
  private replace(units: ReadonlySet<string>, items: readonly string[]): readonly CloneGroup[] {
    if (!this.scope) return this.records;
    const members: string[] = [];
    let inserted = false;
    for (const id of this.scope.members) {
      if (!units.has(id)) members.push(id);
      else if (!inserted) {
        for (const item of items) members.push(item);
        inserted = true;
      }
    }
    return this.records.map(g => g === this.scope ? { ...g, members } : g);
  }

  group(selection: CloneSelection) {
    const names = new Set(this.records.map(g => g.name));
    let n = 1;
    while (names.has('Groupe ' + n)) n++;
    const id = 'group-' + MathUtils.generateUUID();
    const members = [...this.units.keys()].filter(key => selection.units.has(key));
    const records = [...this.replace(selection.units, [id]), { id, name: 'Groupe ' + n, members }];
    return { id, records };
  }

  dissolve(group: CloneGroup): readonly CloneGroup[] {
    return this.replace(new Set([group.id]), group.members).filter(g => g !== group);
  }

  /** Releasing or deleting may leave zero or one child. Promote a surviving
   * child automatically and return to the nearest intact parent. */
  remove({ units }: CloneSelection, release: boolean) {
    const deleted = new Set<string>();
    if (!release) {
      const stack = [...units];
      while (stack.length) {
        const group = this.byId.get(stack.pop()!);
        if (!group) continue;
        deleted.add(group.id);
        for (const member of group.members) stack.push(member);
      }
    }
    let scope = this.scope;
    let changed = scope?.members.filter(id => !units.has(id)) ?? [];
    const lifted = release ? [...units] : [];
    // Only the open group and, when emptied, its ancestors can collapse.
    while (scope && changed.length < 2) {
      deleted.add(scope.id);
      const parent = this.byId.get(this.parent.get(scope.id) ?? '');
      const removed = scope.id;
      if (parent) changed = parent.members.flatMap(id => id === removed ? [...changed, ...lifted] : [id]);
      lifted.length = 0;
      scope = parent;
    }
    let records = this.records.filter(g => !deleted.has(g.id)).map(g => g === scope ? { ...g, members: changed } : g);
    if (release && scope === this.scope && scope) {
      records = [...insertMembers(records, this.parent.get(scope.id), lifted)];
      scope = this.byId.get(this.parent.get(scope.id) ?? '');
    }
    return { records, scope: scope?.id };
  }

  /** Copy subtrees with fresh IDs. Shared model/scan sources stay shared. */
  duplicate(selection: CloneSelection, ids: Map<string, string>) {
    const subtrees: CloneGroup[] = [];
    const stack = [...selection.units];
    while (stack.length) {
      const group = this.byId.get(stack.pop()!);
      if (!group) continue;
      ids.set(group.id, 'group-' + MathUtils.generateUUID());
      subtrees.push(group);
      for (const child of group.members) stack.push(child);
    }
    const names = new Set(this.records.map(g => g.name));
    const groups = subtrees.map(group => {
      let name = group.name.slice(0, 52) + ' · copie';
      let n = 2;
      while (names.has(name)) name = group.name.slice(0, 42) + ' · copie ' + n++;
      names.add(name);
      return { id: ids.get(group.id)!, name, members: group.members.map(id => ids.get(id)!) };
    });
    const units = [...selection.units].map(id => ids.get(id)!);
    return { records: [...insertMembers(this.records, this.scope?.id, units), ...groups], units };
  }
}
