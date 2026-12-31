import * as THREE from 'three';
import { Field, SPLAT_STRIDE } from '../../splats/layout.ts';
import type { SdfEngine } from '../../sdf/sdfEngine.ts';
import type { GuideSettings, PaintStroke, PlacedCloneInstance, Point3 } from '../../types.ts';
import type { AssemblySystem } from '../assemblySystem.ts';
import { rotationQuaternion } from '../instanceRotation.ts';
import { localScale } from '../instanceScale.ts';
import type { ObjectPart } from '../objectParts.ts';

function softSpot(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(.55, '#ffffff64');
  fade.addColorStop(1, '#ffffff00');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

/** Editor-only marks. No guides, selection strokes or background points enter
 * the SDF, hit tests, splat budget, project files or exports. */
export class ObjectStage extends THREE.Group {
  private readonly pedestal = new THREE.Group();
  readonly backdrop = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({
    map: softSpot(), vertexColors: true, transparent: true, opacity: .105, depthWrite: false,
  }));
  private readonly corners = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({
    color: 0xfff5c2, transparent: true, depthTest: false, depthWrite: false,
  }));

  constructor() {
    super();
    this.backdrop.renderOrder = 0;
    this.corners.renderOrder = 6;
    this.pedestal.visible = this.backdrop.visible = this.corners.visible = false;
    this.add(this.pedestal, this.corners);
    const ring = (inner: number, outer: number, y: number, color: number, opacity: number) => {
      const band = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 120), new THREE.MeshBasicMaterial({
        color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      }));
      band.rotation.x = -Math.PI / 2;
      band.position.y = y;
      band.renderOrder = 1;
      this.pedestal.add(band);
    };
    ring(.001, 1, -.065, 0x37305e, .17);
    ring(.001, 1, -.015, 0x344463, .32);
    ring(.985, 1, -.014, 0xffc58a, .93);
    ring(.92, .925, -.013, 0xffebcd, .52);
    ring(.34, .346, -.012, 0xfff3c7, .65);
    ring(.01, .034, -.01, 0xffdf9c, .96);
    const ticks = [];
    for (let i = 0; i < 64; i++) {
      const t = i * Math.PI / 32, x = Math.cos(t), z = Math.sin(t);
      const r = i % 4 === 0 ? .85 : .892;
      ticks.push(x * r, -.012, z * r, x * .92, -.012, z * .92);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(ticks, 3));
    const marks = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
      color: 0xffe6be, opacity: .86, transparent: true, depthWrite: false,
    }));
    marks.renderOrder = 1;
    this.pedestal.add(marks);
  }

  /** Sample a bounded, dim reference from the actual scenery. Use a single
   * draw call, independent of the number of shapes in the original scene. */
  enter(
    sdf: SdfEngine | undefined, strokes: PaintStroke[], origin: Point3,
    assembly: AssemblySystem, scenery: PlacedCloneInstance[], instance?: PlacedCloneInstance,
  ): void {
    const scale = instance ? localScale(instance) : new THREE.Vector3(1, 1, 1);
    const vertices: number[] = [], colors: number[] = [];
    const chunks = sdf ? [...sdf.getBrickChunks()] : [];
    const count = chunks.reduce((n, c) => n + c.count, 0) + strokes.reduce((n, s) => n + s.samples.length, 0)
      + scenery.reduce((n, c) => n + assembly.splatCost(c.blueprintId, c.decorated), 0);
    const stride = Math.max(1, Math.ceil(count / 32000));
    let i = 0;
    for (const chunk of chunks) {
      for (let j = 0; j < chunk.count; j++) {
        if (i++ % stride !== 0) continue;
        const p = j * SPLAT_STRIDE, a = chunk.data;
        vertices.push(a[p + Field.x], a[p + Field.y], a[p + Field.z]);
        colors.push(a[p + Field.red], a[p + Field.green], a[p + Field.blue]);
      }
    }
    for (const stroke of strokes) for (const s of stroke.samples) {
      if (i++ % stride !== 0) continue;
      vertices.push(...s.position);
      colors.push(...s.color);
    }
    assembly.sampleBackdrop(scenery, stride, i, vertices, colors);
    for (let j = 0; j < colors.length; j += 3) {
      const grey = .2126 * colors[j] + .7152 * colors[j + 1] + .0722 * colors[j + 2];
      colors[j] = .08 * colors[j] + .81 * grey;
      colors[j + 1] = .08 * colors[j + 1] + .88 * grey;
      colors[j + 2] = .08 * colors[j + 2] + .98 * grey;
    }
    const mesh = this.backdrop;
    mesh.geometry.dispose();
    mesh.geometry = new THREE.BufferGeometry();
    mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    mesh.geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    // The inverse of rotation times a non-uniform scale cannot be decomposed
    // into the usual Object3D rotation and scale in the same order.
    mesh.matrixAutoUpdate = false;
    mesh.matrix.compose(new THREE.Vector3(...origin), instance ? rotationQuaternion(instance) : new THREE.Quaternion(), scale).invert();
    mesh.matrixWorldNeedsUpdate = true;
    mesh.material.size = Math.min(.48, .16 * Math.sqrt(stride) / Math.cbrt(scale.x * scale.y * scale.z));
    this.pedestal.visible = true;
  }

  get hasBackdrop(): boolean { return !!this.backdrop.geometry.getAttribute('position')?.count; }

  setBackdrop(level: GuideSettings['backdrop']): void {
    this.backdrop.visible = level !== 'hidden' && this.hasBackdrop;
    this.backdrop.material.opacity = level === 'visible' ? .3 : .105;
  }

  setRadius(radius: number): void { this.pedestal.scale.set(radius, 1, radius); }

  leave(): void {
    this.pedestal.visible = this.backdrop.visible = false;
    this.backdrop.geometry.dispose();
    this.backdrop.geometry = new THREE.BufferGeometry();
  }

  select(selected: Iterable<ObjectPart>): void {
    const positions: number[] = [];
    for (const { bounds } of selected) {
      const { min, max } = bounds.clone().expandByScalar(.032);
      const size = max.clone().sub(min);
      for (let i = 0; i < 8; i++) {
        const corner = [i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z];
        for (let k = 0; k < 3; k++) {
          positions.push(...corner);
          const end = [...corner];
          end[k] += (i & (1 << k) ? -1 : 1) * Math.min(.18, size.getComponent(k) * .26);
          positions.push(...end);
        }
      }
    }
    this.corners.geometry.dispose();
    this.corners.geometry = new THREE.BufferGeometry();
    this.corners.geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    this.corners.visible = !!positions.length;
  }

  override dispose(): void {
    this.backdrop.removeFromParent();
    this.backdrop.material.map?.dispose();
    this.backdrop.geometry.dispose();
    this.backdrop.material.dispose();
    this.traverse(child => {
      if (child instanceof THREE.Mesh || child instanceof THREE.Points || child instanceof THREE.LineSegments) {
        child.geometry.dispose();
        child.material.dispose();
      }
    });
    super.dispose();
  }
}
