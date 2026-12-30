import { MathUtils, Vector3, type Ray } from 'three';
import { localScale } from './instanceScale.ts';
import type { ObjectSource, PlacedCloneInstance, Point3 } from '../types.ts';
import { validateObject } from '../io/sceneSchema.ts';
import type { DreamsEditorController } from './editorController.ts';
import { objectId, sameEdition, type ObjectRequest } from './objectDraft.ts';
import { compileObject, type CompiledObject } from './objectGeometry.ts';
import { partBounds, PartSelection } from './objectParts.ts';
import type { SceneProject } from './sceneProject.ts';
import type { EditorViewport } from './viewport/editorViewport.ts';
import { ObjectStage } from './viewport/objectStage.ts';

/** Look for room next to the selected object, favouring the centre of the
 * current view. Repeated duplication must not alternate between two spots. */
function nearbyPosition(
  selection: PlacedCloneInstance, clones: PlacedCloneInstance[], right: Vector3, target: Vector3, gap: number,
): Point3 {
  const origin = new Vector3(...selection.position);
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
    editor.signal.addEventListener('abort', () => this.stage.dispose(), { once: true });
  }

  get draft() { return this.project.objectDraft; }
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
      const { sdf, paintStrokes } = project;
      project.beginObject(request, editor.logic);
      const draft = project.objectDraft!;
      this.initialName = draft.name;
      this.selection = undefined;
      this.stage.select([]);
      const shelf = draft.kind === 'library';
      const instance = !shelf && draft.targets.length ? clone ?? undefined : undefined;
      this.stage.enter(shelf ? undefined : draft.remainder?.surface ?? sdf,
        shelf ? [] : draft.remainder?.paintStrokes ?? paintStrokes,
        draft.position, instance);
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

  duplicate(): void {
    const { assembly } = this.project;
    const original = assembly.getSelectedClone();
    if (!original || !this.editor.canManageFiles) return;
    const cost = assembly.splatCost(original.blueprintId, original.decorated);
    if (cost > this.editor.remainingSplats) {
      this.editor.onMessage?.('Espace insuffisant pour cette copie.');
      return;
    }
    const extent = assembly.object(original.blueprintId)?.bounds.getSize(new Vector3());
    const size = localScale(original);
    const width = extent ? Math.hypot(extent.x * size.x, extent.z * size.z) : 1.6 * Math.max(size.x, size.z);
    const right = new Vector3().setFromMatrixColumn(this.view.camera.matrixWorld, 0);
    right.y = 0;
    const gap = MathUtils.clamp(width * .85, .35, this.view.controls.getDistance() * .28);
    const copy = structuredClone(original);
    copy.position = nearbyPosition(original, assembly.getClones(), right.normalize(), this.view.controls.target, gap);
    copy.id = MathUtils.generateUUID();
    this.editor.pushUndoState();
    assembly.addClones([copy]);
    this.refresh();
    if (extent) this.editor.onMessage?.(this.copies + ' exemplaires liés. Faites glisser la copie pour la déplacer.');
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
