import * as THREE from 'three';
import { SculptPreview } from './sculptPreview.ts';
import type { BrushSettings, GuideSettings, PrimitiveType } from '../../types.ts';
import { brushOrientation, symmetryTransforms, type BrushPoint } from '../tools/brushGeometry.ts';

/** All editor-only meshes live under one root so play and thumbnail capture can hide them together. */
export class EditorGuides {
  readonly root = new THREE.Group();
  readonly sculpt: SculptPreview;
  private readonly grid = this.createFloorGrid();
  private readonly mirror = this.createMirrorGuide();
  private readonly radial = new THREE.LineSegments(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: 0x62b6a5, transparent: true, opacity: 0.35 }),
  );
  private radialCount = 0;
  private readonly ghost = new THREE.Group();
  private readonly ghostGeometries: Record<PrimitiveType, THREE.BufferGeometry>;
  private readonly ghostMatAdd: THREE.MeshBasicMaterial;
  private readonly ghostMatSub: THREE.MeshBasicMaterial;
  private readonly ghostRing: THREE.Line;
  private readonly ghostSphereWire: THREE.Mesh;
  private readonly brush: BrushSettings;
  private readonly guides: GuideSettings;

  constructor(brush: BrushSettings, guides: GuideSettings) {
    this.brush = brush;
    this.guides = guides;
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
    this.ghostMatAdd = new THREE.MeshBasicMaterial({
      color: 0xf4a261,
      wireframe: true,
      transparent: true,
      opacity: 0.34,
      depthTest: true,
    });
    this.ghostMatSub = new THREE.MeshBasicMaterial({
      color: 0xe76f51,
      wireframe: true,
      transparent: true,
      opacity: 0.48,
      depthTest: true,
    });

    const ringPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      ringPts.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0));
    }
    this.ghostRing = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(ringPts),
      new THREE.LineBasicMaterial({ color: 0xf8e9d2, transparent: true, opacity: 0.78 })
    );
    this.ghostSphereWire = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0x76c8b2,
        wireframe: true,
        transparent: true,
        opacity: 0.28,
      })
    );
  }

  private createFloorGrid(): THREE.Group {
    const group = new THREE.Group();
    const grid = new THREE.GridHelper(16, 32, 0x5c5346, 0x2c2925);
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.42;
    group.add(grid);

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
    group.add(ring);
    return group;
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

    // Assembly uses its own multi-clone preview independently of symmetry.
    if (mode === 'assembly') {
      this.ghost.add(this.ghostRing.clone().rotateX(-Math.PI / 2));
      return;
    }
    const copies = symmetryTransforms(this.guides, new THREE.Vector3()).length;
    for (let i = 0; i < copies; i++) {
      if (mode === 'sculpt') {
        const material = op === 'sub' ? this.ghostMatSub : this.ghostMatAdd;
        this.ghost.add(new THREE.Mesh(this.ghostGeometries[primitive], material));
      } else {
        this.ghost.add(mode === 'paint' ? this.ghostRing.clone() : this.ghostSphereWire.clone());
      }
    }
  }

  positionAt({ position, normal }: BrushPoint, visible: boolean): void {
    this.ghost.visible = visible;
    if (!visible || !this.ghost.children.length) return;
    if (this.brush.mode === 'assembly') {
      const ring = this.ghost.children[0];
      ring.position.copy(position);
      ring.scale.setScalar(0.72 * this.brush.assembly.instanceScale);
      return;
    }
    const rotation = brushOrientation(this.brush.mode, this.guides.surfaceSnap, normal);
    const transforms = symmetryTransforms(this.guides, position, rotation);
    this.ghost.children.forEach((child, index) => {
      child.position.copy(transforms[index].position);
      child.quaternion.copy(transforms[index].quaternion);
      child.scale.setScalar(this.brush.radius);
    });
  }
}
