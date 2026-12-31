import { MathUtils, Vector3, type Ray } from 'three';
import { localScale } from './instanceScale.ts';
import { SCENE_SPLAT_LIMIT, type DetailStroke, type ObjectSource, type PlacedCloneInstance, type Point3 } from '../types.ts';
import type { EdgeSettings } from '../quality.ts';
import { validateObject } from '../io/sceneSchema.ts';
import type { DreamsEditorController } from './editorController.ts';
import { objectId, sameEdition, type ObjectRequest } from './objectDraft.ts';
import { compileObject, geometryCount, type CompiledObject } from './objectGeometry.ts';
import { partBounds, PartSelection } from './objectParts.ts';
import type { SceneProject } from './sceneProject.ts';
import type { EditorViewport } from './viewport/editorViewport.ts';
import { selectionCenter } from './tools/selectionTransform.ts';
import { ObjectStage } from './viewport/objectStage.ts';

/** Look for room next to the selected object, favouring the centre of the
 * current view. Repeated duplication must not alternate between two spots. */
function nearbyPosition(
  origin: Vector3, clones: PlacedCloneInstance[], right: Vector3, target: Vector3, gap: number,
): Point3 {
  const forward = new Vector3(right.z, 0, -right.x);
  const occupied = new Set<string>();
  const offset = new Vector3();
  for (const clone of clones) {
    offset.fromArray(clone.position).sub(origin);
    if (Math.abs(offset.y) > gap) continue;
    const x = Math.round(offset.dot(right) / gap), z = Math.round(offset.dot(forward) / gap);
    occupied.add(x + ',' + z);
  }
  const best = new Vector3(), candidate = new Vector3();
  let distance = Infinity;
  for (let ring = 1; !Number.isFinite(distance); ring++) {
    for (let i = -ring; i <= ring; i++) {
      for (const [x, z] of [[ring, i], [-ring, i], [i, ring], [i, -ring]]) {
        if (occupied.has(x + ',' + z)) continue;
        candidate.copy(origin).addScaledVector(right, gap * x).addScaledVector(forward, gap * z);
        // Prefer a side-by-side pair to a copy directly in front of the original.
        const score = candidate.distanceToSquared(target) + gap * gap * (x * x + 2.5 * z * z + (x ? 0 : 4));
        if (score < distance) { distance = score; best.copy(candidate); }
      }
    }
  }
  return best.toArray();
}

/** Coordinates the scene selection and the isolated workshop. The document
 * owns the edit, while the viewport owns the temporary camera and markers. */
export class ObjectEditor {
  private readonly editor: DreamsEditorController;
  private readonly project: SceneProject;
  private readonly view: EditorViewport;
  private readonly stage = new ObjectStage();
  private readonly eye = new Vector3();
  private readonly target = new Vector3();
  private initialName = '';
  selection?: PartSelection;
  busy = false;

  constructor(editor: DreamsEditorController, project: SceneProject, view: EditorViewport) {
    this.editor = editor;
    this.project = project;
    this.view = view;
    view.overlays.root.add(this.stage);
    // Observation hides the pedestal and guides but keeps the chosen scenery.
    view.scene.add(this.stage.backdrop);
    editor.signal.addEventListener('abort', () => this.stage.dispose(), { once: true });
  }

  get draft() { return this.project.objectDraft; }
  get hasBackdrop() {
    return this.draft ? this.stage.hasBackdrop :
      this.project.brush.mode === 'assembly' && !!this.project.assembly.groups.scope;
  }

  updateBackdrop(): void {
    if (this.draft) this.stage.setBackdrop(this.project.guides.backdrop);
    else this.editor.syncAllStaticSplats();
  }
  get budget() { return this.project.objectBudget; }
  get changed(): boolean {
    return !!this.draft && (this.editor.canUndo() || this.draft.name.trim() !== this.initialName);
  }

  get hasContent(): boolean {
    return this.project.sdf.getPrimitives().some(shape => shape.op === 'add') ||
      this.project.paintStrokes.some(stroke => stroke.samples.length > 0);
  }

  get copies(): number {
    const assembly = this.project.assembly;
    const source = assembly.getSelectedClone()?.blueprintId;
    return assembly.getClones().filter(c => c.blueprintId === source).length;
  }

  private refresh(): void {
    const { editor, view } = this;
    view.cursor.inside = false;
    editor.syncAllStaticSplats();
    editor.updateAtmosphere();
    editor.updateGuides();
    editor.refreshUi();
  }

  beginSelection(): void {
    if (!this.editor.canManageFiles || this.project.brush.mode !== 'assembly') return;
    const selection = new PartSelection(this.project.sdf, this.project.paintStrokes);
    if (!selection.parts.length) {
      this.editor.onMessage?.('Modelez ou peignez des formes à regrouper.');
      return;
    }
    this.selection = selection;
    this.refresh();
  }

  pick(ray: Ray): void {
    const selection = this.selection;
    if (!selection) return;
    const part = selection.pick(ray);
    if (part) {
      selection.toggle(part);
      this.updateSelection();
    } else this.editor.onMessage?.('Touchez une forme ou choisissez-la dans la liste.');
  }

  updateSelection(): void {
    this.stage.select(this.selection?.selected ?? []);
    this.editor.refreshUi();
  }

  cancelSelection(): void {
    if (this.busy) return;
    this.selection = undefined;
    this.updateSelection();
  }

  private async settle<T>(action: () => T | Promise<T>): Promise<T | undefined> {
    const { editor } = this;
    if (this.busy || editor.pendingPlacement || editor.drawing || editor.puppet.isPossessed ||
        editor.logic.recording || editor.logic.testing) return;
    this.busy = true;
    editor.refreshUi();
    try {
      await editor.whenSurfaceReady();
      if (!editor.signal.aborted) return await action();
    } catch (error) {
      editor.onMessage?.(error instanceof Error ? error.message : 'Impossible de modifier cet objet.', 4000);
    } finally {
      this.busy = false;
      if (!editor.signal.aborted) editor.refreshUi();
    }
    return;
  }

  private edgeJob?: AbortController;
  get preparingEdges() { return !!this.edgeJob; }
  cancelEdges() { this.edgeJob?.abort(); }

  async applyEdges(settings?: EdgeSettings) {
    if (this.busy || this.edgeJob) return;
    const job = this.edgeJob = new AbortController();
    const { editor, project } = this;
    const abort = () => job.abort();
    editor.signal.addEventListener('abort', abort, { once: true });
    try {
      await this.settle(async () => {
        try {
          const publish = await project.sdf.prepareEdges(settings, job.signal);
          if (!publish || job.signal.aborted) return;
          editor.pushUndoState();
          publish();
          editor.splats.lighting.postpone();
          editor.syncAllStaticSplats();
        } catch (error) {
          if (!(error instanceof RangeError)) throw error;
          editor.onMessage?.('Mémoire insuffisante. Essayez une force plus faible.', 4500);
        }
      });
    } finally {
      editor.signal.removeEventListener('abort', abort);
      this.edgeJob = undefined;
      if (!editor.signal.aborted) editor.refreshUi();
    }
  }

  applyDetail(stroke: DetailStroke) {
    return this.settle(async () => {
      const { editor, project } = this;
      const proposal = await project.sdf.prepareDetail(stroke);
      if (editor.signal.aborted) return;
      if (!proposal) {
        editor.onMessage?.('Détail inchangé.');
        return;
      }
      const { delta } = proposal;
      const budget = project.objectBudget;
      if (delta > 0 && Number.isFinite(SCENE_SPLAT_LIMIT)) {
        const size = geometryCount(project.sdf, project.paintStrokes) + delta;
        const total = budget ? budget.fixed + budget.copies * size : size + project.assembly.totalSplatCost();
        if (total > SCENE_SPLAT_LIMIT) {
          editor.onMessage?.('Limite de la scène atteinte.');
          return;
        }
      }
      editor.pushUndoState();
      proposal.apply();
      editor.splats.lighting.postpone();
      editor.syncAllStaticSplats();
      const count = delta.toLocaleString('fr-FR', { signDisplay: 'exceptZero' });
      const copies = budget && budget.copies > 1 ? ' par exemplaire' : '';
      editor.onMessage?.(count + (Math.abs(delta) === 1 ? ' point' : ' points') + copies);
    });
  }

  begin(kind: Exclude<ObjectRequest['kind'], 'library'> | ObjectSource): Promise<void | undefined> {
    return this.settle(() => {
      const { editor, project, view } = this;
      if (this.draft || editor.brush.mode !== 'assembly') return;
      view.stopOrbit();
      this.eye.copy(view.camera.position);
      this.target.copy(view.controls.target);
      let request: ObjectRequest;
      if (typeof kind !== 'string') request = { kind: 'library', source: kind };
      else if (kind === 'new') request = { kind, position: view.cursor.scanAnchor(this.target).toArray() };
      else if (kind === 'group') {
        if (!this.selection) return;
        request = { kind, selection: this.selection };
      } else request = { kind };
      const clone = project.assembly.getSelectedClone();
      const sceneClones = project.assembly.getClones();
      const { sdf, paintStrokes } = project;
      project.beginObject(request, editor.logic);
      const draft = project.objectDraft!;
      this.initialName = draft.name;
      this.selection = undefined;
      this.stage.select([]);
      // A library model has a meaningful neighbourhood only when placed here.
      const instance = draft.kind === 'library'
        ? sceneClones.find(c => c.id === draft.targets[0]) : draft.targets.length ? clone ?? undefined : undefined;
      const isolated = draft.kind === 'library' && !instance;
      this.stage.enter(isolated ? undefined : draft.remainder?.surface ?? sdf,
        isolated ? [] : draft.remainder?.paintStrokes ?? paintStrokes,
        instance?.position ?? draft.position, project.assembly,
        isolated ? [] : sceneClones.filter(c => c !== instance), instance);
      this.updateBackdrop();
      editor.logic.root.visible = false;
      this.frameDraft();
      this.refresh();
    });
  }

  frameDraft(): void {
    const { view, project } = this;
    const bounds = partBounds({ sculptEdits: project.sdf.getPrimitives(), paintStrokes: project.paintStrokes });
    const size = bounds.getSize(new Vector3());
    const target = bounds.isEmpty() ? new Vector3(0, .48, 0) : bounds.getCenter(new Vector3());
    const radius = Math.max(1.35, Math.hypot(size.x, size.z) * .72);
    // Keep the near edge of the turntable above the dock, even for tall models.
    target.y -= size.y * .13;
    const distance = Math.max(4.5, radius * 2.75, size.y * 2.55, radius * 2.05 + target.y * 3.1);
    this.stage.setRadius(radius);
    view.stopOrbit();
    view.controls.target.copy(target);
    view.camera.position.set(.65, .37, 1).setLength(distance).add(target);
    view.controls.update();
    view.camera.updateMatrixWorld();
  }

  finish(apply: boolean, persist?: (model: CompiledObject, previous?: ObjectSource) => Promise<void>, variant = false) {
    const exit = async () => {
      if (!this.draft) return;
      const shelf = this.draft.kind === 'library';
      const save = apply && (this.changed || !shelf && this.draft.kind !== 'all');
      const ready = save ? this.project.prepareObject(variant) : undefined;
      if (ready?.lost && !await this.editor.confirmLostMarks?.(ready.lost)) return;
      if (shelf && ready) {
        if (!persist) throw new Error('Bibliothèque indisponible.');
        await persist(ready.compiled, ready.previous);
        if (this.editor.signal.aborted) return;
      }
      const saved = this.project.finishObject(ready ?? false);
      this.stage.leave();
      const { view } = this;
      view.stopOrbit();
      view.camera.position.copy(this.eye);
      view.controls.target.copy(this.target);
      view.controls.update();
      view.camera.updateMatrixWorld();
      this.editor.logic.root.visible = true;
      this.refresh();
      return saved;
    };
    if (apply) return this.settle(exit);
    // Cancelling does not need to wait for a discarded worker projection.
    if (!this.busy && !this.editor.pendingPlacement && !this.editor.drawing) return exit();
    return Promise.resolve(undefined);
  }

  /** Navigation affects the picker only. Every structural change is one edit. */
  groupAction(action: 'group' | 'join' | 'ungroup' | 'enter' | 'exit' | 'rename' | 'release', value = ''): void {
    const { assembly, brush } = this.project;
    if (!this.editor.canManageFiles || brush.mode !== 'assembly' || this.editor.logic.testing) return;
    const { selectedGroup, groups, selection } = assembly;
    if (action === 'exit') {
      if (!groups.scope) return;
      assembly.leaveGroup();
    } else if (action === 'enter') {
      if (!selectedGroup) return;
      assembly.enterGroup();
    } else {
      const name = value;
      if (action === 'group' && !groups.canGroup(selection) ||
          action === 'join' && !groups.joinTarget(selection) ||
          action === 'release' && (!groups.scope || !selection.ids.size) ||
          (action === 'ungroup' || action === 'rename') && !selectedGroup ||
          action === 'rename' && (!name.trim() || name.trim() === selectedGroup?.name)) return;
      this.editor.pushUndoState();
      if (action === 'group') assembly.groupSelection();
      if (action === 'join') assembly.joinSelection();
      if (action === 'ungroup') assembly.ungroupSelection();
      if (action === 'rename') assembly.renameGroup(name);
      if (action === 'release') assembly.releaseSelection();
    }
    brush.assembly.subTool = 'select';
    this.refresh();
  }

  duplicate(): void {
    const { assembly, brush } = this.project;
    if (!this.editor.canManageFiles || this.editor.logic.testing || brush.mode !== 'assembly' ||
        brush.assembly.subTool !== 'select') return;
    const members = assembly.selectedClones;
    if (!members.length) return;
    const cost = members.reduce((sum, c) => sum + assembly.splatCost(c.blueprintId, c.decorated), 0);
    if (cost > this.editor.remainingSplats) {
      this.editor.onMessage?.(members.length === 1 ? 'Espace insuffisant pour cette copie.' :
        'Espace insuffisant pour les ' + members.length + ' copies. Aucun objet ajouté.');
      return;
    }
    const origin = selectionCenter(members);
    const right = new Vector3().setFromMatrixColumn(this.view.camera.matrixWorld, 0);
    right.y = 0;
    right.normalize();
    const forward = new Vector3(right.z, 0, -right.x);
    const point = new Vector3();
    let width = 0, depth = 0;
    for (const clone of members) {
      const extent = assembly.object(clone.blueprintId)?.bounds.getSize(new Vector3());
      const size = localScale(clone);
      const diameter = extent ? Math.hypot(extent.x * size.x, extent.z * size.z) : 1.6 * Math.max(size.x, size.z);
      point.fromArray(clone.position).sub(origin);
      width = Math.max(width, Math.abs(point.dot(right)) * 2 + diameter);
      depth = Math.max(depth, Math.abs(point.dot(forward)) * 2 + diameter);
    }
    // A wide bridge is easier to pick up alongside its long edge. Constrain
    // the offset for very large selections so the copy stays within reach.
    const axis = width > depth * 1.25 ? forward : right;
    const gap = MathUtils.clamp(Math.min(width, depth) * .85, .35, this.view.controls.getDistance() * .28);
    const dest = nearbyPosition(origin, assembly.getClones(), axis, this.view.controls.target, gap);
    this.editor.pushUndoState();
    assembly.duplicateSelection(point.fromArray(dest).sub(origin));
    this.refresh();
    const linked = this.editor.logic.lights.some(lamp => lamp.link && members.some(c=>c.id===lamp.link!.cloneId));
    if (linked) this.editor.onMessage?.('Copie créée sans lampe · Éclairer autour dans Objets.');
    else if (members.length > 1) this.editor.hint(members.length + ' copies sélectionnées. Glissez pour les déplacer.');
    else if (assembly.object(members[0].blueprintId)) {
      this.editor.onMessage?.(this.copies + ' exemplaires liés. Faites glisser la copie pour la déplacer.');
    }
  }

  /** Bring in an immutable edition only when the user actually chooses it.
   * Merely opening the library never mutates the scene or history. */
  use(source: ObjectSource): boolean {
    const { assembly, brush } = this.project;
    if (!this.editor.canManageFiles || brush.mode !== 'assembly') return false;
    validateObject(source);
    const local = assembly.object(source.id);
    if (local && !sameEdition(local.source, source)) {
      source = { ...source, id: objectId() };
    }
    const compiled = assembly.object(source.id) ?? compileObject(source);
    if (compiled.baseSplatCount > this.editor.remainingSplats) {
      this.editor.onMessage?.('Espace insuffisant pour placer cet objet.');
      return false;
    }
    if (!assembly.object(source.id)) assembly.setObjects([...assembly.objects, source], compiled);
    Object.assign(brush.assembly, {
      blueprintId: source.id, subTool: 'stamp', multiCloneCount: 1,
      instanceScale: 1, instanceStretch: {}, instanceRotationX: 0, instanceRotationY: 0, instanceRotationZ: 0, tintAmount: 0,
    });
    this.project.interaction.series = 'drag';
    this.project.interaction.selectAfterPlacement = true;
    assembly.selectedCloneId = null;
    this.refresh();
    this.editor.hint('Touchez la scène pour poser « ' + source.name + ' ».');
    return true;
  }
}
