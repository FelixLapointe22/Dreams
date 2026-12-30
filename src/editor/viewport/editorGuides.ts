import * as THREE from 'three';
import { SculptPreview } from './sculptPreview.ts';
import type { BrushSettings, GuideSettings, PrimitiveType } from '../../types.ts';
import { createFootprint } from './footprint.ts';
import { brushOrientation, effectiveRadius, symmetryTransforms, type BrushPoint } from '../tools/brushGeometry.ts';

/** All editor-only meshes live under one root so play and thumbnail capture can hide them together. */
export class EditorGuides {
  readonly root = new THREE.Group();
  readonly sculpt: SculptPreview;
  private readonly grid = new THREE.Group();
  private lattice?: THREE.GridHelper;
  private step?: GuideSettings['gridStep'];
  private readonly mirror = this.createMirrorGuide();
  private readonly radial = new THREE.LineSegments(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: 0x62b6a5, transparent: true, opacity: 0.35 }),
  );
  private radialCount = 0;
  private readonly ghost = new THREE.Group();
  private readonly ghostGeometries: Record<PrimitiveType, THREE.BufferGeometry>;
  readonly footprint = createFootprint();
  private readonly wire = new THREE.MeshBasicMaterial({
    color: 0xffc58d, wireframe: true, transparent: true, opacity: .13, depthWrite: false,
  });
  private readonly brush: BrushSettings;
  private readonly guides: GuideSettings;

  constructor(brush: BrushSettings, guides: GuideSettings) {
    this.brush = brush;
    this.guides = guides;
    this.createFloorGrid();
    this.root.add(this.grid, this.mirror, this.radial, this.ghost);
    this.ghostGeometries = {
      sphere: new THREE.SphereGeometry(1, 20, 14),
      box: new THREE.BoxGeometry(1.64, 1.64, 1.64),
      cylinder: new THREE.CylinderGeometry(0.82, 0.82, 1.7, 20),
      capsule: new THREE.CapsuleGeometry(0.58, 1.1, 8, 16),
      torus: this.createTorusGhostGeometry(),
    };
    this.sculpt = new SculptPreview(this.ghostGeometries);
    this.root.add(this.sculpt);
  }

  private createFloorGrid(): void {
    const ringGeo = new THREE.RingGeometry(2.38, 2.42, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xd49b6a,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.004;
    this.grid.add(ring);
  }

  private createMirrorGuide(): THREE.Mesh {
    const geo = new THREE.PlaneGeometry(9, 6);
    geo.rotateY(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe2a86f,
      transparent: true,
      opacity: 0.07,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 1.8, 0);
    mesh.visible = false;
    return mesh;
  }

  update(): void {
    const { showGrid, mirrorX, kaleidoscope, kaleidoscopeCount } = this.guides;
    this.grid.visible = showGrid;
    if (showGrid && this.step !== this.guides.gridStep) {
      if (this.lattice) {
        this.grid.remove(this.lattice);
        this.lattice.dispose();
      }
      this.step = this.guides.gridStep;
      this.lattice = new THREE.GridHelper(16, 16 / this.step, 0x5c5346, 0x2c2925);
      this.lattice.material.transparent = true;
      this.lattice.material.opacity = this.step === .1 ? .25 : .42;
      this.lattice.material.depthWrite = false;
      this.grid.add(this.lattice);
    }
    this.mirror.visible = mirrorX;
    this.radial.visible = kaleidoscope;
    const count = Math.max(2, kaleidoscopeCount);
    if (!kaleidoscope || this.radialCount === count) return;
    this.radialCount = count;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      pts.push(new THREE.Vector3(0, 0.01, 0));
      pts.push(new THREE.Vector3(Math.cos(a) * 5.2, 0.01, Math.sin(a) * 5.2));
    }
    this.radial.geometry.dispose();
    this.radial.geometry = new THREE.BufferGeometry().setFromPoints(pts);
  }

  private createTorusGhostGeometry(): THREE.BufferGeometry {
    const geo = new THREE.TorusGeometry(0.72, 0.28, 12, 28);
    geo.rotateX(Math.PI / 2);
    return geo;
  }

  rebuild(): void {
    const { mode, op, primitive } = this.brush;
    this.ghost.clear();
    if (mode === 'logic') return;

    const sculpt = mode === 'sculpt';
    const marker = new THREE.Group();
    const contact = this.footprint.clone();
    contact.material.uniforms.square.value = sculpt && primitive === 'box';
    contact.material.uniforms.cut.value = sculpt && op === 'sub';
    if (sculpt || mode === 'assembly') contact.rotateX(-Math.PI / 2);
    if (sculpt) {
      if (primitive === 'box' || primitive === 'cylinder') contact.scale.setScalar(.82);
      if (primitive === 'capsule') contact.scale.setScalar(.58);
      // Volume is useful for tall and hollow primitives. A sphere only
      // needs its tangent footprint, as in the iPad reference.
      if (primitive !== 'sphere') {
        const hull = new THREE.Mesh(this.ghostGeometries[primitive], this.wire);
        hull.renderOrder = 4;
        marker.add(hull);
      }
    }
    marker.add(contact);
    const copies = mode === 'assembly' ? 1 : symmetryTransforms(this.guides, new THREE.Vector3()).length;
    for (let i = 0; i < copies; i++) this.ghost.add(i === 0 ? marker : marker.clone());
  }

  positionAt({ position, normal }: BrushPoint, visible: boolean, pressure: number): void {
    this.ghost.visible = visible;
    if (!visible || !this.ghost.children.length) return;
    if (this.brush.mode === 'assembly') {
      const ring = this.ghost.children[0];
      ring.position.copy(position);
      ring.scale.setScalar(0.72 * this.brush.assembly.instanceScale);
      return;
    }
    const mode = this.brush.mode;
    const rotation = brushOrientation(mode === 'sculpt' ? mode : 'paint', this.guides.surfaceSnap, normal);
    const radius = effectiveRadius(mode, this.brush.radius, pressure);
    const transforms = symmetryTransforms(this.guides, position, rotation);
    this.ghost.children.forEach((child, index) => {
      child.position.copy(transforms[index].position);
      child.quaternion.copy(transforms[index].quaternion);
      child.scale.setScalar(radius);
    });
  }
}
