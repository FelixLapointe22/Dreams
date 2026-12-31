import { Box2, MathUtils, Matrix4, Quaternion, Vector2, Vector3 } from 'three';
import { ROTATION_FIELDS, type PlacedCloneInstance, type ScaleField, type SculptForm } from '../../types.ts';
import { rotationQuaternion, sameRotation } from '../instanceRotation.ts';
import { sameScale } from '../instanceScale.ts';
import type { DreamsEditorController } from '../editorController.ts';
import { SelectionTransform, selectionCenter } from '../tools/selectionTransform.ts';
import { brushOrientation, MAX_RADIUS, MIN_RADIUS, sculptPose } from '../tools/brushGeometry.ts';
import { primitiveHalfSize } from '../objectParts.ts';
import { angleDegrees, CloneTransform, type TransformKind } from '../tools/cloneTransform.ts';

const { clamp } = MathUtils;
const margin = 28;

function position(element: HTMLElement, point: Vector2): void {
  element.style.left = point.x + 'px';
  element.style.top = point.y + 'px';
}

function arc(pivot: Vector2, radius: number, start: number, delta: number): string {
  const at = (a: number) => `${pivot.x + radius * Math.cos(a)} ${pivot.y + radius * Math.sin(a)}`;
  return `M${at(start)} A${radius} ${radius} 0 ${Math.abs(delta) > Math.PI ? 1 : 0} ${delta > 0 ? 1 : 0} ${at(start + delta)}`;
}

/** Draw the front halves of the three great circles on the virtual ball. */
function meridians(pivot: Vector2, radius: number, orientation: Quaternion): string {
  const p = new Vector3();
  let path = '';
  for (let i = 0; i < 3; i++) {
    let pen = false;
    for (let j = 0; j <= 64; j++) {
      const t = j * Math.PI / 32;
      p.set(0, 0, 0).setComponent(i, Math.cos(t)).setComponent((i + 1) % 3, Math.sin(t)).applyQuaternion(orientation);
      if (p.z < 0) { pen = false; continue; }
      path += (pen ? 'L' : 'M') + (pivot.x + p.x * radius).toFixed(1) + ' ' + (pivot.y - p.y * radius).toFixed(1);
      pen = true;
    }
  }
  return path;
}

/** Trace the two edges of each projected piece in horizontal strips.
 * The shared SVG mask removes seams between pieces of the same selection. */
function silhouette(points: number[], box: Box2, width: number, height: number): string {
  if (box.isEmpty() || box.min.x > 1 || box.max.x < -1 || box.min.y > 1 || box.max.y < -1) return '';
  const top = (1 - box.max.y) * height / 2;
  const step = Math.max(4, (box.max.y - box.min.y) * height / 80);
  const edges: { left: number; right: number; y: number }[] = [];
  for (let i = 0; i < points.length; i += 2) {
    const x = Math.round((1 + points[i]) * width / 2);
    const y = (1 - points[i + 1]) * height / 2;
    const k = Math.round((y - top) / step);
    const edge = edges[k] ??= { left: x, right: x, y: Math.round(top + k * step) };
    edge.left = Math.min(x, edge.left);
    edge.right = Math.max(x, edge.right);
  }
  let left = '', right = '';
  for (const e of edges) {
    if (!e) continue;
    left += e.left + ' ' + e.y + ' ';
    right = e.right + ' ' + e.y + ' ' + right;
  }
  return 'M' + left + right + 'Z';
}

/** The guides live in CSS pixels. They follow the projected object in the
 * viewport, never entering a project, a thumbnail or the game renderer. */
export class TransformHandles {
  readonly root = document.getElementById('object-handles')!;
  private readonly card = document.getElementById('object-card')!;
  private readonly outline = document.getElementById('selection-contour')!;
  private readonly shape = document.getElementById('selection-shape')!;
  private readonly marks = document.getElementById('selection-marks')!;
  private readonly dots = this.marks.querySelector('.selection-dots')!;
  private readonly ticks = this.marks.querySelector('.selection-ticks')!;
  private readonly sheet = document.getElementById('studio-sidebar')!;
  private readonly buttons = {
    rotate: document.getElementById('rotate-handle')!,
    scale: document.getElementById('scale-handle')!,
  };
  private readonly track = this.root.querySelector('.turn-track')!;
  private readonly turn = this.root.querySelector('.turn-value')!;
  private readonly line = this.root.querySelector('.size-track')!;
  private readonly value = document.getElementById('handle-value')!;
  private readonly pivot = new Vector2();
  private readonly grips = { rotate: new Vector2(), scale: new Vector2() };
  private readonly matrix = new Matrix4();
  private readonly projection = new Matrix4();
  private readonly motion = new Matrix4();
  private readonly bounds = new Box2();
  private readonly center = new Vector3();
  private groupDrag?: SelectionTransform;
  adjustment?: SelectionTransform;
  private readonly editor: DreamsEditorController;
  private last?: PlacedCloneInstance;
  private scaleLock?: { id: string; field: ScaleField };
  private dirty = true;
  private top = 0;
  private bottom = 0;
  private left = 0;
  private right = 0;
  formField: ScaleField = 'scale';
  private formDrag?: CloneTransform<SculptForm & { scale: number }>;
  private cloneDrag?: CloneTransform;
  get drag() { return this.formDrag ?? this.cloneDrag; }
  onAdjust?: (kind: TransformKind, opener: HTMLElement) => void;

  constructor(editor: DreamsEditorController) {
    this.editor = editor;
    for (const kind of ['rotate', 'scale'] as const) {
      this.buttons[kind].addEventListener('click', event => {
        if (event.detail === 0) this.adjust(kind); // keyboard or assistive technology
      }, { signal: editor.signal });
    }
    window.addEventListener('resize', () => this.invalidate(), { signal: editor.signal });
  }

  get preview(): PlacedCloneInstance | undefined {
    return !this.groupDrag && this.cloneDrag?.moved ? this.cloneDrag.preview : undefined;
  }

  get collectivePreview() {
    const change = this.groupDrag ?? this.adjustment;
    return change?.selection === this.editor.assembly.selection && change.changed ? change.preview : undefined;
  }

  invalidate(): void { this.dirty = true; }

  /** A grip constraint belongs to the selection, never to the saved model. */
  get scaleField(): ScaleField {
    if (this.editor.pendingPlacement?.kind === 'imprint') return this.formField;
    return this.scaleLock && this.scaleLock.id === this.editor.assembly.selectedCloneId ? this.scaleLock.field : 'scale';
  }

  setScaleField(field: ScaleField): void {
    const id = this.editor.assembly.selectedCloneId;
    this.scaleLock = id && field !== 'scale' ? { id, field } : undefined;
    this.invalidate();
  }

  adjust(kind: TransformKind): void {
    if (!this.root.hidden && this.sheet.hidden) this.onAdjust?.(kind, this.buttons[kind]);
  }

  start(kind: TransformKind, x: number, y: number): void {
    const { assembly } = this.editor;
    if (this.root.hidden) return;
    const { pendingPlacement: stamp, brush, guides, camera } = this.editor;
    if (stamp?.kind === 'imprint') {
      // Turn the virtual ball in the local tangent frame. No selection
      // member or undo entry is touched until the user presses Poser.
      const local = brushOrientation('sculpt', guides.surfaceSnap, stamp.point.normal).invert().multiply(camera.quaternion);
      const pose = { ...brush.form, scale: brush.radius };
      this.formDrag = new CloneTransform(kind, pose, this.pivot, this.grips[kind], x, y, local, this.formField,
        this.formField === 'scale' ? [MIN_RADIUS, MAX_RADIUS] : undefined);
    } else {
      if (assembly.selection.ids.size > 1) this.groupDrag = new SelectionTransform(assembly);
      const clone = this.groupDrag?.original ?? assembly.getSelectedClone();
      if (!clone) return;
      this.cloneDrag = new CloneTransform(kind, clone, this.pivot, this.grips[kind], x, y, camera.quaternion, this.scaleField);
    }
    this.root.dataset.drag = kind;
    this.invalidate();
  }

  move(x: number, y: number, snap: boolean): void {
    this.drag?.update(x, y, snap);
    if (!this.drag?.moved) return;
    if (this.formDrag) this.previewForm(this.formDrag.preview);
    else if (this.groupDrag && this.cloneDrag) this.cloneDrag.preview.scale = this.groupDrag.update(this.cloneDrag.preview);
    else this.editor.scheduleStrokePreview();
    this.invalidate();
  }

  private previewForm({ scale, ...form }: SculptForm & { scale: number }): void {
    Object.assign(this.editor.brush.form, form);
    this.editor.brush.radius = scale;
    this.editor.rebuildGhostMeshes();
  }

  finish(cancel: boolean): 'commit' | 'empty' {
    const { cloneDrag: drag, formDrag, editor, groupDrag } = this;
    this.cloneDrag = this.formDrag = undefined;
    this.groupDrag = undefined;
    delete this.root.dataset.drag;
    this.invalidate();
    if (formDrag) {
      if (cancel) this.previewForm(formDrag.original);
      return 'empty';
    }
    if (drag?.moved) editor.scheduleStrokePreview();
    if (cancel || !drag?.changed) return 'empty';
    if (groupDrag) return groupDrag.commit(editor.assembly, () => editor.pushUndoState()) ? 'commit' : 'empty';
    if (editor.assembly.getSelectedClone() !== drag.original) return 'empty';
    editor.pushUndoState();
    if (drag.kind === 'scale') drag.original[drag.scaleField] = drag.preview[drag.scaleField] ?? 1;
    else for (const axis of ROTATION_FIELDS) drag.original[axis] = drag.preview[axis] ?? 0;
    return 'commit';
  }

  sync(): void {
    const { editor, root, drag } = this;
    if (editor.interfaceHidden) return;
    const { brush, objects, assembly, camera } = editor;
    if (this.scaleLock && (assembly.selectedCloneId !== this.scaleLock.id || brush.assembly.subTool !== 'select')) {
      this.scaleLock = undefined;
    }
    const placement = editor.pendingPlacement;
    if (placement && !this.outline.hasAttribute('hidden')) this.outline.setAttribute('hidden', '');
    if (placement?.kind === 'imprint' && this.sheet.hidden && !editor.navigation.active) {
      this.marks.hidden = true;
      this.last = undefined;
      this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      if (!this.dirty && this.matrix.equals(this.projection) && !root.hidden) return;
      this.dirty = false;
      this.matrix.copy(this.projection);
      if (!drag) {
        const { copies, scale } = sculptPose(brush, editor.guides, placement.point, placement.pressure);
        const { position, quaternion } = copies[0];
        scale.multiply(new Vector3().fromArray(primitiveHalfSize[brush.primitive]));
        this.center.copy(position).applyMatrix4(this.matrix);
        this.motion.compose(position, quaternion, scale).premultiply(this.matrix);
        this.bounds.makeEmpty();
        const p = new Vector3();
        for (let i = 0; i < 8; i++) {
          p.set(i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1).applyMatrix4(this.motion);
          if (p.z < 1) this.bounds.expandByPoint(new Vector2(p.x, p.y));
        }
        root.hidden = !this.layout(this.bounds, this.center);
      }
      if (!root.hidden) this.draw();
      return;
    }
    const visible = brush.mode === 'assembly' && brush.assembly.subTool === 'select' &&
      !objects.draft && !objects.selection && !objects.busy &&
      !editor.puppet.isPossessed && !editor.navigation.active && !editor.logic.engine && !editor.pendingPlacement;
    if (visible && assembly.selection.ids.size) {
      this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const move = editor.selectionPreview;
      if (move) {
        if (move.linear) this.motion.setFromMatrix3(move.linear);
        else this.motion.identity();
        this.projection.multiply(this.motion.setPosition(move.delta));
      }
    }
    const unobstructed = this.sheet.hidden || this.sheet.dataset.page === 'tree' || this.sheet.dataset.page === 'move';
    const count = assembly.selection.ids.size;
    this.outline.toggleAttribute('hidden', !visible || !count || count > 48);
    if (visible && count && (assembly.selection.multiple || count > 1)) {
      const updated = this.syncMarks();
      this.last = undefined;
      if (updated && unobstructed) this.placeCard(this.bounds);
      if (count < 2 || !unobstructed) root.hidden = true;
      else if (updated || root.hidden || drag) {
        if (!drag) root.hidden = !this.layout(this.bounds, this.center);
        if (!root.hidden) this.draw();
      }
      return;
    }
    if (!this.marks.hidden) this.marks.hidden = true;
    const clone = visible && assembly.getSelectedClone();
    if (!clone) {
      if (!root.hidden) root.hidden = true;
      this.last = undefined;
      return;
    }
    if (!this.dirty && this.matrix.equals(this.projection) && this.last && this.last.id === clone.id &&
        sameRotation(this.last, clone) && sameScale(this.last, clone) &&
        this.last.position.every((value, i) => value === clone.position[i])) return;
    this.dirty = false;
    this.matrix.copy(this.projection);
    if (!drag) {
      this.last = { ...clone, position: [...clone.position] };
      const points: number[] = [];
      const box = assembly.screenBounds(clone, this.matrix, 1800, points);
      this.shape.setAttribute('d', silhouette(points, box, root.parentElement!.clientWidth, root.parentElement!.clientHeight));
      this.placeCard(box);
      root.hidden = !unobstructed || !this.layout(box);
    }
    if (!root.hidden) this.draw();
  }

  /** One pair of SVG paths for the whole selection. The marks follow the
   * silhouettes, including off-centre models, and never intercept a drag. */
  private syncMarks(): boolean {
    const { assembly } = this.editor;
    if (!this.dirty && !this.marks.hidden && this.matrix.equals(this.projection)) return false;
    this.dirty = false;
    this.matrix.copy(this.projection);
    if (this.marks.hidden) this.marks.hidden = false;
    const { clientWidth: width, clientHeight: height } = this.marks;
    const { ids } = assembly.selection;
    const dense = ids.size > 48;
    this.marks.classList.toggle('dense', dense);
    this.marks.classList.toggle('single', !dense && !assembly.selection.multiple);
    let dots = '', ticks = '', outline = '';
    const members = assembly.selectedClones;
    this.bounds.makeEmpty();
    this.center.copy(selectionCenter(members)).applyMatrix4(this.matrix);
    for (const clone of members) {
      const points = dense ? undefined : [];
      const box = assembly.screenBounds(clone, this.matrix, dense ? 96 : Math.min(1400, Math.ceil(6000 / ids.size)), points);
      if (points) outline += silhouette(points, box, width, height);
      if (box.isEmpty()) continue;
      this.bounds.union(box);
      const x = Math.round((2 + box.min.x + box.max.x) * width / 4);
      const y = Math.round((2 - box.min.y - box.max.y) * height / 4);
      if (x < 0 || y < 0 || x > width || y > height) continue;
      const size = Math.min((box.max.x - box.min.x) * width, (box.max.y - box.min.y) * height) / 2;
      const small = size < (dense ? 65 : 34);
      const r = small ? dense ? 3 : 4 : 10;
      dots += `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
      if (!small) ticks += `M${x - 4} ${y}l3 3 5-6`;
    }
    this.shape.setAttribute('d', outline);
    this.dots.setAttribute('d', dots);
    this.ticks.setAttribute('d', ticks);
    return true;
  }

  /** Reuse the projected bounds used by the grips, including during orbit. */
  private placeCard(box: Box2): void {
    const { card } = this;
    if (card.hidden || !card.offsetWidth) return;
    const { clientWidth: width, clientHeight: height } = card.parentElement!;
    const panel = this.sheet.getBoundingClientRect();
    const dock = document.getElementById('object-dock')!.getBoundingClientRect();
    const top = Math.max(document.getElementById('studio-topbar')!.getBoundingClientRect().bottom,
      document.getElementById('touch-mode')!.getBoundingClientRect().bottom,
      document.getElementById('scope-context')!.getBoundingClientRect().bottom) + 12;
    const bottom = dock.top - card.offsetHeight - 10;
    const left = panel.width && panel.x < width / 2 ? panel.right + 12 : 16;
    const right = (panel.width && panel.x >= width / 2 ? panel.left - 12 : width - 16) - card.offsetWidth;
    const x1 = (box.max.x + 1) * width / 2 + 49;
    const x0 = (box.min.x + 1) * width / 2 - card.offsetWidth - 28;
    const side = box.isEmpty() ? '' : x1 <= right && x1 >= left ? 'right' : x0 >= left && x0 <= right ? 'left' : '';
    const y = (2 - box.min.y - box.max.y) * height / 4 - card.offsetHeight / 2;
    card.dataset.side = side;
    card.style.left = Math.round(side === 'right' ? x1 : side === 'left' ? x0 : right) + 'px';
    card.style.top = Math.round(side ? clamp(y, Math.min(top, bottom), bottom) : bottom) + 'px';
  }

  private layout(box: Box2, center?: Vector3): boolean {
    if (box.isEmpty()) return false;
    const { clientWidth: width, clientHeight: height } = this.root.parentElement!;
    const { pivot, grips } = this;
    const x0 = (box.min.x + 1) * width / 2, x1 = (box.max.x + 1) * width / 2;
    const y0 = (1 - box.max.y) * height / 2, y1 = (1 - box.min.y) * height / 2;
    if (x0 >= width || x1 <= 0 || y0 >= height || y1 <= 0) return false;
    const rect = (id: string) => document.getElementById(id)!.getBoundingClientRect();
    const rail = !this.sheet.hidden ? rect('studio-sidebar') : rect('palette');
    this.left = margin + (rail.x < width / 2 ? rail.right : 0);
    this.right = (rail.x > width / 2 ? rail.left : width) - margin;
    this.top = Math.max(rect('studio-topbar').bottom, rect('touch-mode').bottom, rect('scope-context').bottom) + margin;
    this.bottom = (rect('object-dock').top || rect('action-banner').top || rect('editor-mode-nav').top || height) - margin;
    if (this.bottom - this.top < 65 || this.right - this.left < 65) return false;
    const cx = center ? (1 + center.x) * width / 2 : (x0 + x1) / 2;
    const cy = center ? (1 - center.y) * height / 2 : (y0 + y1) / 2;
    pivot.set(clamp(cx, this.left, this.right), clamp(cy, this.top, this.bottom));
    const toLeft = pivot.x > this.right - 42;
    this.buttons.scale.classList.toggle('left', toLeft);
    const sx = toLeft ? Math.min(x0 - 12, pivot.x - 44) : Math.max(x1 + 12, pivot.x + 44);
    grips.scale.set(clamp(sx, this.left, this.right), Math.max(this.top, Math.min(y0 - 12, pivot.y - 44)));
    const below = Math.min(this.bottom, Math.max(y1 + 24, pivot.y + 58));
    grips.rotate.set(pivot.x, below);
    if (below - pivot.y < 45) {
      const side = pivot.x > (this.left + this.right) / 2 ? -1 : 1;
      grips.rotate.x += side * Math.min(60, (this.right - this.left) / 2);
      if (grips.rotate.distanceTo(grips.scale) < 54) grips.scale.y = below - 56;
    }
    return true;
  }

  private draw(): void {
    const { drag, pivot, grips, value } = this;
    const turning = drag?.kind === 'rotate', sizing = drag?.kind === 'scale';
    const radius = grips.rotate.distanceTo(pivot);
    const start = Math.atan2(grips.rotate.y - pivot.y, grips.rotate.x - pivot.x);
    const extent = turning ? Math.PI - .001 : Math.min(.68, 65 / radius);
    this.track.setAttribute('d', arc(pivot, radius, start - extent, 2 * extent));
    this.turn.setAttribute('d', turning ? meridians(pivot, radius,
      this.editor.camera.quaternion.clone().invert().multiply(rotationQuaternion(drag.preview))) : '');
    const rotate = turning ? drag.cursor : grips.rotate;
    const scale = grips.scale.clone();
    const field = sizing ? drag.scaleField : this.scaleField;
    const axis = field === 'scale' ? '' : field.slice(-1);
    const imprint = this.editor.pendingPlacement?.kind === 'imprint';
    const collective = !imprint && this.editor.assembly.selection.ids.size > 1;
    if (this.buttons.scale.dataset.axisLock !== axis || this.root.classList.contains('collective') !== collective ||
        this.root.classList.contains('imprint') !== imprint) {
      this.root.classList.toggle('imprint', imprint);
      this.root.classList.toggle('collective', collective);
      document.getElementById('scale-help')!.textContent = collective ?
        'Glissez pour redimensionner toute la sélection. Touchez pour saisir un facteur de taille.' :
        'Glissez en diagonale pour changer la taille. Touchez pour choisir Tout, X, Y ou Z et régler les valeurs.';
      const target = imprint ? 'la forme' : collective ? 'la sélection' : 'l’objet';
      this.buttons.rotate.setAttribute('aria-label', 'Tourner ' + target);
      this.buttons.scale.dataset.axisLock = axis;
      this.buttons.scale.setAttribute('aria-label', axis ? 'Redimensionner sur ' + axis : 'Redimensionner ' + target);
      this.buttons.scale.title = collective ? 'Taille de la sélection · Touchez pour les valeurs précises' : (axis ? 'Axe ' + axis : 'Taille globale') + ' · Glissez pour ajuster ou touchez pour choisir un axe';
    }
    if (sizing) scale.sub(pivot).multiplyScalar((drag.preview[field] ?? 1) / (drag.original[field] ?? 1)).add(pivot);
    const tail = scale.clone().lerp(pivot, Math.min(.55, 54 / scale.distanceTo(pivot)));
    this.line.setAttribute('d', `M${scale.x} ${scale.y} L${tail.x} ${tail.y}`);
    position(this.buttons.rotate, rotate);
    position(this.buttons.scale, scale);
    value.hidden = !drag;
    if (drag) {
      value.textContent = turning ? ROTATION_FIELDS.map(key =>
        key.at(-1) + ' ' + angleDegrees(drag.preview[key] ?? 0, key !== 'rotationY').toLocaleString('fr-FR') + '°').join(' · ')
        : (axis ? axis + ' ' : '') + (drag.preview[field] ?? 1).toFixed(2).replace('.', ',') + (imprint && !axis ? ' m' : ' ×');
      const anchor = turning ? pivot : scale;
      const above = anchor.y - (turning ? radius + 33 : 54);
      const below = anchor.y + (turning ? radius + 40 : 54);
      const y = above >= this.top || turning && below > this.bottom ? above : below;
      const padding = turning ? Math.min(112, (this.right - this.left) / 2) : 16;
      position(value, new Vector2(clamp(anchor.x, this.left + padding, this.right - padding), clamp(y, this.top, this.bottom)));
    }
  }
}
