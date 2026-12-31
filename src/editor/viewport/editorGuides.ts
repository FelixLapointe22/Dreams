import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createFinishLighting } from '../../splats/splatRenderer.ts';
import { SculptPreview } from './sculptPreview.ts';
import type { BrushSettings, GuideSettings, PrimitiveType } from '../../types.ts';
import { createFootprint, createVolumeMaterial } from './footprint.ts';
import { brushOrientation, effectiveRadius, sculptPose, symmetryTransforms, type BrushPoint } from '../tools/brushGeometry.ts';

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
  private readonly solid: THREE.ShaderMaterial;
  private readonly pyramidEdges: THREE.LineSegments;
  private readonly wire = new THREE.MeshBasicMaterial({
    color: 0xffc58d, wireframe: true, transparent: true, opacity: .13, depthWrite: false,
  });
  private readonly brush: BrushSettings;
  private readonly guides: GuideSettings;

  constructor(brush: BrushSettings, guides: GuideSettings, lighting = createFinishLighting()) {
    this.solid = createVolumeMaterial(lighting, true);
    this.brush = brush;
    this.guides = guides;
    this.createFloorGrid();
    this.root.add(this.grid, this.mirror, this.radial, this.ghost);
    this.ghostGeometries = {
      sphere: new THREE.SphereGeometry(1, 20, 14),
      box: new RoundedBoxGeometry(1.64, 1.64, 1.64, 2, .14),
      cylinder: this.createCylinderGeometry(),
      cone: new THREE.ConeGeometry(.82, 1.7, 32),
      pyramid: new THREE.ConeGeometry(.82 * Math.SQRT2, 1.7, 4).rotateY(Math.PI / 4).toNonIndexed(),
      capsule: new THREE.CapsuleGeometry(0.58, 1.1, 8, 16),
      torus: this.createTorusGhostGeometry(),
    };
    this.ghostGeometries.pyramid.computeVertexNormals();
    this.pyramidEdges = new THREE.LineSegments(new THREE.EdgesGeometry(this.ghostGeometries.pyramid, 25),
      new THREE.LineBasicMaterial({ color: 0xfff1d5, transparent: true, opacity: .65, depthTest: false, depthWrite: false }));
    this.pyramidEdges.renderOrder = 5;
    this.sculpt = new SculptPreview(this.ghostGeometries, lighting);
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

  private createCylinderGeometry(): THREE.BufferGeometry {
    const profile = [new THREE.Vector2(0, -.85)];
    for (const side of [-1, 1]) {
      for (let i = 0; i <= 4; i++) {
        const angle = (i + (side < 0 ? -4 : 0)) * Math.PI / 8;
        profile.push(new THREE.Vector2(.74 + .08 * Math.cos(angle), side * .77 + .08 * Math.sin(angle)));
      }
    }
    profile.push(new THREE.Vector2(0, .85));
    return new THREE.LatheGeometry(profile, 24);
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

    const sculpt = mode === 'sculpt' && this.brush.detailLevel === undefined;
    const marker = new THREE.Group();
    const contact = this.footprint.clone();
    contact.material.uniforms.square.value = sculpt && (primitive === 'box' || primitive === 'pyramid');
    contact.material.uniforms.corner.value = sculpt && primitive === 'box' ? .14 / .82 : 0;
    contact.material.uniforms.cut.value = sculpt && op === 'sub' || this.brush.detailLevel === -1;
    if (sculpt || mode === 'assembly') contact.rotateX(-Math.PI / 2);
    if (sculpt) {
      if (primitive === 'box' || primitive === 'cylinder') contact.scale.setScalar(.82);
      if (primitive === 'capsule') contact.scale.setScalar(.58);
      if (primitive === 'cone' || primitive === 'pyramid') contact.scale.setScalar(.41);
      // Reveal the tilted volume, including the part below the surface.
      // A continuous round brush keeps just the small tangent footprint.
      const { scaleX, scaleY, scaleZ } = this.brush.form;
      const shaped = this.brush.application === 'stamp' || scaleX !== scaleY || scaleY !== scaleZ;
      if (primitive !== 'sphere' || shaped) {
        const hull = new THREE.Mesh(this.ghostGeometries[primitive], shaped ? this.solid : this.wire);
        hull.renderOrder = 4;
        marker.add(hull);
        if (shaped && primitive === 'pyramid') marker.add(this.pyramidEdges.clone());
      }
    }
    marker.add(contact);
    const copies = mode === 'assembly' ? 1 : symmetryTransforms(this.guides, new THREE.Vector3()).length;
    for (let i = 0; i < copies; i++) this.ghost.add(i === 0 ? marker : marker.clone());
  }

  positionAt(point: BrushPoint, visible: boolean, pressure: number, frame?: THREE.Quaternion): void {
    const { position, normal } = point;
    this.ghost.visible = visible;
    if (!visible || !this.ghost.children.length) return;
    if (this.brush.mode === 'assembly') {
      const ring = this.ghost.children[0];
      ring.position.copy(position);
      ring.scale.setScalar(0.72 * this.brush.assembly.instanceScale);
      return;
    }
    const mode = this.brush.mode;
    this.footprint.material.uniforms.core.value = mode === 'coat' && this.brush.zone.active ? this.brush.zone.hardness : -1;
    const detail = mode === 'sculpt' && this.brush.detailLevel !== undefined;
    if (mode === 'sculpt' && !detail) {
      const { op, colorHex, waxMetal, roughness, glow } = this.brush;
      const { pigment, settings } = this.solid.uniforms;
      pigment.value.set(op === 'sub' ? '#ff4d38' : colorHex);
      if (op === 'sub') settings.value.set(0, .58, 0);
      else settings.value.set(waxMetal, roughness, glow);
    }
    const { copies, scale } = mode === 'sculpt' && !detail ? sculptPose(this.brush, this.guides, point, pressure, frame) : {
      copies: symmetryTransforms(this.guides, position, brushOrientation('paint', this.guides.surfaceSnap, normal)),
      scale: new THREE.Vector3().setScalar(detail ? this.brush.radius : effectiveRadius(mode, this.brush.radius, pressure)),
    };
    this.ghost.children.forEach((child, index) => {
      child.position.copy(copies[index].position);
      child.quaternion.copy(copies[index].quaternion);
      child.scale.copy(scale);
    });
  }
}
