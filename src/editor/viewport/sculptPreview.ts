import * as THREE from 'three';
import type { PrimitiveType, SculptPrimitive } from '../../types.ts';

/** Draw only the tail that has not reached the splat renderer. Each shape
 * shares one draw call across its dabs and all reflected/radial copies. */
export class SculptPreview extends THREE.Group {
  private readonly shapes: Record<PrimitiveType, THREE.BufferGeometry>;
  private readonly solid = new THREE.MeshMatcapMaterial();
  private readonly cut = new THREE.MeshBasicMaterial({
    color: 0xef7156, transparent: true, opacity: 0.22, depthWrite: false,
  });
  private readonly batches = new Map<string, THREE.InstancedMesh>();
  private readonly transform = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private first?: SculptPrimitive;
  private length = 0;

  constructor(shapes: Record<PrimitiveType, THREE.BufferGeometry>) {
    super();
    this.shapes = shapes;
    // compileAsync links the programs, but Three only resolves attributes
    // and uniforms on first use. Submit both empty batches on the first
    // frame so this work never waits behind a pointer event.
    for (const op of ['add', 'sub'] as const) {
      const batch = this.batch('sphere', op, 16);
      batch.visible = true;
      batch.onAfterRender = () => { batch.visible = batch.count > 0; };
    }
  }

  private batch(type: PrimitiveType, op: SculptPrimitive['op'], length: number): THREE.InstancedMesh {
    const key = op + type;
    const existing = this.batches.get(key);
    if (existing) {
      if (existing.instanceMatrix.count >= length) return existing;
      this.remove(existing);
      existing.dispose();
    }
    const capacity = Math.max(16, THREE.MathUtils.ceilPowerOfTwo(length));
    const batch = new THREE.InstancedMesh(this.shapes[type], op === 'add' ? this.solid : this.cut, capacity);
    if (op === 'add') batch.setColorAt(0, this.color);
    batch.count = 0;
    batch.visible = batch.frustumCulled = false;
    batch.renderOrder = 3;
    this.batches.set(key, batch);
    this.add(batch);
    return batch;
  }

  sync(edits: readonly SculptPrimitive[], from = edits.length): void {
    const length = edits.length - from;
    if (this.first === edits[from] && this.length === length) return;
    this.first = edits[from];
    this.length = length;

    for (const batch of this.batches.values()) batch.count = 0;
    const { transform } = this;
    for (let i = from; i < edits.length; i++) {
      const p = edits[i];
      const batch = this.batch(p.type, p.op, length);
      transform.position.fromArray(p.position);
      transform.quaternion.fromArray(p.quaternion);
      transform.scale.fromArray(p.scale);
      transform.updateMatrix();
      batch.setMatrixAt(batch.count, transform.matrix);
      if (p.op === 'add') batch.setColorAt(batch.count, this.color.fromArray(p.color));
      batch.count++;
    }
    for (const batch of this.batches.values()) {
      batch.visible = batch.count > 0;
      batch.instanceMatrix.needsUpdate = true;
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
    }
  }

  override dispose(): void {
    for (const batch of this.batches.values()) batch.dispose();
    this.solid.dispose();
    this.cut.dispose();
    super.dispose();
  }
}
