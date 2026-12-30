import { MathUtils, Matrix4, Quaternion, Vector2, Vector3 } from 'three';
import { ROTATION_FIELDS, type PlacedCloneInstance, type ScaleField } from '../../types.ts';
import { rotationQuaternion, sameRotation } from '../instanceRotation.ts';
import { sameScale } from '../instanceScale.ts';
import type { DreamsEditorController } from '../editorController.ts';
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

/** The guides live in CSS pixels. They follow the projected object in the
 * viewport, never entering a project, a thumbnail or the game renderer. */
export class TransformHandles {
  readonly root = document.getElementById('object-handles')!;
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
  private readonly editor: DreamsEditorController;
  private last?: PlacedCloneInstance;
  private scaleLock?: { id: string; field: ScaleField };
  private dirty = true;
  private top = 0;
  private bottom = 0;
  private left = 0;
  private right = 0;
  drag?: CloneTransform;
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
    return this.drag?.moved ? this.drag.preview : undefined;
  }

  invalidate(): void { this.dirty = true; }

  /** A grip constraint belongs to the selection, never to the saved model. */
  get scaleField(): ScaleField {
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
    const clone = this.editor.assembly.getSelectedClone();
    if (!clone || this.root.hidden) return;
    this.drag = new CloneTransform(kind, clone, this.pivot, this.grips[kind], x, y, this.editor.camera.quaternion, this.scaleField);
    this.root.dataset.drag = kind;
    this.invalidate();
  }

  move(x: number, y: number, snap: boolean): void {
    this.drag?.update(x, y, snap);
    if (!this.drag?.moved) return;
    this.editor.scheduleStrokePreview();
    this.invalidate();
  }

  finish(cancel: boolean): 'commit' | 'empty' {
    const { drag, editor } = this;
    this.drag = undefined;
    delete this.root.dataset.drag;
    this.invalidate();
    if (drag?.moved) editor.scheduleStrokePreview();
    if (cancel || !drag?.changed || editor.assembly.getSelectedClone() !== drag.original) return 'empty';
    editor.pushUndoState();
    if (drag.kind === 'scale') drag.original[drag.scaleField] = drag.preview[drag.scaleField] ?? 1;
    else for (const axis of ROTATION_FIELDS) drag.original[axis] = drag.preview[axis] ?? 0;
    return 'commit';
  }

  sync(): void {
    const { editor, root, drag } = this;
    const { brush, objects, assembly, camera } = editor;
    if (this.scaleLock && (assembly.selectedCloneId !== this.scaleLock.id || brush.assembly.subTool !== 'select')) {
      this.scaleLock = undefined;
    }
    const visible = brush.mode === 'assembly' && brush.assembly.subTool === 'select' &&
      !objects.draft && !objects.selection && !objects.busy && this.sheet.hidden &&
      !editor.puppet.isPossessed && !editor.logic.engine && !editor.pendingPlacement;
    const clone = visible && assembly.getSelectedClone();
    if (!clone) {
      if (!root.hidden) root.hidden = true;
      this.last = undefined;
      return;
    }
    this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!this.dirty && this.matrix.equals(this.projection) && this.last && this.last.id === clone.id &&
        sameRotation(this.last, clone) && sameScale(this.last, clone) &&
        this.last.position.every((value, i) => value === clone.position[i])) return;
    this.dirty = false;
    this.matrix.copy(this.projection);
    if (!drag) {
      this.last = { ...clone, position: [...clone.position] };
      root.hidden = !this.layout(clone);
    }
    if (!root.hidden) this.draw();
  }

  private layout(clone: PlacedCloneInstance): boolean {
    const box = this.editor.assembly.screenBounds(clone, this.matrix);
    if (box.isEmpty()) return false;
    const { clientWidth: width, clientHeight: height } = this.root.parentElement!;
    const { pivot, grips } = this;
    const x0 = (box.min.x + 1) * width / 2, x1 = (box.max.x + 1) * width / 2;
    const y0 = (1 - box.max.y) * height / 2, y1 = (1 - box.min.y) * height / 2;
    if (x0 >= width || x1 <= 0 || y0 >= height || y1 <= 0) return false;
    const rect = (id: string) => document.getElementById(id)!.getBoundingClientRect();
    const rail = rect('palette');
    this.left = margin + (rail.x < width / 2 ? rail.right : 0);
    this.right = (rail.x > width / 2 ? rail.left : width) - margin;
    this.top = Math.max(rect('studio-topbar').bottom, rect('touch-mode').bottom) + margin;
    this.bottom = (rect('object-dock').top || rect('editor-mode-nav').top || height) - margin;
    if (this.bottom - this.top < 65 || this.right - this.left < 65) return false;
    pivot.set(clamp((x0 + x1) / 2, this.left, this.right), clamp((y0 + y1) / 2, this.top, this.bottom));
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
    if (this.buttons.scale.dataset.axisLock !== axis) {
      this.buttons.scale.dataset.axisLock = axis;
      this.buttons.scale.setAttribute('aria-label', axis ? 'Redimensionner sur ' + axis : 'Redimensionner l’objet');
      this.buttons.scale.title = (axis ? 'Axe ' + axis : 'Taille globale') + ' · Glissez pour ajuster ou touchez pour choisir un axe';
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
        : (axis ? axis + ' ' : '') + (drag.preview[field] ?? 1).toFixed(2).replace('.', ',') + ' ×';
      const anchor = turning ? pivot : scale;
      const above = anchor.y - (turning ? radius + 33 : 54);
      const below = anchor.y + (turning ? radius + 40 : 54);
      const y = above >= this.top || turning && below > this.bottom ? above : below;
      const padding = turning ? Math.min(112, (this.right - this.left) / 2) : 16;
      position(value, new Vector2(clamp(anchor.x, this.left + padding, this.right - padding), clamp(y, this.top, this.bottom)));
    }
  }
}
