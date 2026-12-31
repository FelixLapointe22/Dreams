import * as THREE from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { PORTS, type LightGadget, type LogicGadget, type LogicGraph, type LogicWire, type Point3 } from './logicTypes';
import type { LogicEngine } from './logicEngine';

// Keep the 100 × 32 artwork compact, with transparent padding around it
// for a 44 px contact and enough room to aim beside the output dot.
const width = 122;
const height = 44;
const portX = 39 / width;
const segments = 32;

function badge(g: LogicGadget, index: number): THREE.Sprite {
  const info = PORTS[g.kind];
  const canvas = document.createElement('canvas');
  canvas.width = width * 3;
  canvas.height = height * 3;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(3, 3);
  ctx.fillStyle = '#192133';
  ctx.strokeStyle = info.color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(12, 7, 98, 30, 9);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = info.color;
  ctx.font = 'bold 11px system-ui';
  ctx.fillText(info.label + ' ' + (index + 1), width / 2, height / 2 + 4, 62);
  for (const side of [-1, 1]) {
    if (side === -1 && info.level === 0 || side === 1 && info.level === 3) continue;
    ctx.beginPath();
    ctx.arc(width * (0.5 + portX * side), height / 2, 4, 0, Math.PI * 2);
    if (side === 1) ctx.fill();
    else ctx.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.minFilter = THREE.LinearFilter;
  map.generateMipmaps = false;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false }));
  sprite.userData.gadget = g;
  sprite.renderOrder = 9;
  return sprite;
}

function makeWire(wire?: LogicWire) {
  const geometry = new LineGeometry();
  geometry.setPositions(new Float32Array((segments + 1) * 3));
  const line = new Line2(geometry, new LineMaterial({
    color: 0xffdc95, linewidth: 2, transparent: true, depthTest: false, depthWrite: false,
  }));
  line.frustumCulled = false;
  line.renderOrder = 7;
  const pulse = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xfff6ca, transparent: true, depthTest: false, depthWrite: false }));
  pulse.renderOrder = 8;
  return { wire, line, pulse, curve: new THREE.CubicBezierCurve3() };
}

/** A sparse wire guide only on the selected lamp, never in play. */
function beam(g: LightGadget) {
  const points: THREE.Vector3[] = [];
  const ring = (axis: number, radius: number, depth = 0) => {
    const at = (i: number) => {
      const a = i * Math.PI / 24;
      return new THREE.Vector3().setComponent((axis + 1) % 3, radius * Math.cos(a))
        .setComponent((axis + 2) % 3, radius * Math.sin(a)).setComponent(axis, depth);
    };
    for (let i = 0; i < 48; i++) {
      points.push(at(i), at(i + 1));
      if (depth && i % 12 === 0) points.push(new THREE.Vector3(), at(i));
    }
  };
  if (g.type === 'point') {
    for (let i = 0; i < 3; i++) ring(i, g.range);
  } else {
    const angle = g.angle * Math.PI / 360;
    ring(2, g.range * Math.sin(angle), -g.range * Math.cos(angle));
    points.push(new THREE.Vector3(), new THREE.Vector3(0, 0, -g.range));
  }
  const line = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color: g.color, opacity: .52, transparent: true, depthWrite: false }));
  line.rotation.set(THREE.MathUtils.degToRad(g.pitch), -THREE.MathUtils.degToRad(g.yaw), 0, 'YXZ');
  line.renderOrder = 5;
  return line;
}

function region(g: LogicGadget, extra: number) {
  const box = g.kind === 'trigger' && g.shape === 'box';
  const geo = box ? new THREE.BoxGeometry(2, 2, 2) : new THREE.SphereGeometry(1, 16, 10);
  const line = new THREE.LineSegments(
    box ? new THREE.EdgesGeometry(geo) : new THREE.WireframeGeometry(geo),
    new THREE.LineBasicMaterial({
      color: PORTS[g.kind].color, transparent: true,
      opacity: box ? 0.72 : extra ? 0.11 : 0.23, depthWrite: false,
    })
  );
  geo.dispose();
  line.renderOrder = 5;
  if (g.kind === 'trigger') {
    if (box) line.scale.set(...g.radii).addScalar(extra);
    else line.scale.setScalar(g.radii[0] + extra);
  } else if (g.kind === 'prize' || g.kind === 'checkpoint') line.scale.setScalar(g.radius);
  return line;
}

export class WireRenderer {
  readonly root = new THREE.Group();
  private readonly badges = new Map<string, THREE.Sprite>();
  private readonly cables: ReturnType<typeof makeWire>[] = [];
  private readonly regions: THREE.LineSegments[] = [];
  private readonly point = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly probe = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xd9fff8, transparent: true, depthWrite: false }));
  private readonly follow = new THREE.Line(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6),3)),
    new THREE.LineBasicMaterial({color:0xffc47b,depthTest:false,depthWrite:false,transparent:true,opacity:.85}),
  );
  private readonly pending = makeWire();

  constructor() {
    this.root.visible = false;
    this.follow.frustumCulled=false;
    this.follow.visible=false;
    this.follow.renderOrder=6;
    this.probe.renderOrder = 6;
    this.probe.visible = false;
    this.root.add(this.probe, this.pending.line, this.follow);
  }

  rebuild(graph: LogicGraph, selectedId: string | null): void {
    // Selection and inspector edits don't invalidate the text textures or cables.
    if (this.badges.size === graph.gadgets.length && this.cables.length === graph.wires.length &&
        graph.gadgets.every(g => this.badges.get(g.id)?.userData.gadget === g) &&
        graph.wires.every((w, i) => this.cables[i].wire === w)) {
      this.showRegion(graph.gadgets.find(g => g.id === selectedId));
      return;
    }
    this.root.remove(this.probe, this.pending.line, this.follow);
    this.root.traverse(obj => {
      if (obj instanceof THREE.Sprite) {
        obj.material.map?.dispose();
        obj.material.dispose();
      } else if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
        obj.geometry.dispose();
        obj.material.dispose();
      }
    });
    this.root.clear();
    this.root.add(this.probe, this.pending.line, this.follow);
    this.badges.clear();
    this.cables.length = this.regions.length = 0;
    graph.gadgets.forEach((g, i) => {
      const sprite = badge(g, i);
      this.badges.set(g.id, sprite);
      this.root.add(sprite);
    });
    this.showRegion(graph.gadgets.find(g => g.id === selectedId));
    for (const wire of graph.wires) {
      const cable = makeWire(wire);
      this.root.add(cable.line, cable.pulse);
      this.cables.push(cable);
    }
  }

  showRegion(g?: LogicGadget): void {
    for (const line of this.regions) {
      this.root.remove(line);
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
    }
    this.regions.length = 0;
    if (g?.kind === 'light') {
      this.regions.push(beam(g));
      this.root.add(...this.regions);
    } else if (g && (g.kind === 'trigger' || g.kind === 'checkpoint' || g.kind === 'prize')) {
      this.regions.push(region(g, 0));
      if (g.kind === 'trigger' && g.falloff > 0) this.regions.push(region(g, g.falloff));
      this.root.add(...this.regions);
    }
  }

  pick(raycaster: THREE.Raycaster, expanded: boolean): { gadget: LogicGadget; output: boolean }[] {
    const hits = [];
    for (const hit of raycaster.intersectObjects([...this.badges.values()], false)) {
      if (!hit.uv) continue;
      const x = (hit.uv.x - .5) * width;
      const y = (hit.uv.y - .5) * height;
      if (!expanded && (Math.abs(x) > 50 || Math.abs(y) > 16)) continue;
      const gadget: LogicGadget = hit.object.userData.gadget;
      hits.push({ gadget, output: PORTS[gadget.kind].level < 3 && x > (expanded ? 17 : 29) });
    }
    return hits;
  }

  private drawCable(
    cable: ReturnType<typeof makeWire>, a: THREE.Sprite, b: THREE.Sprite | undefined,
    cursor: THREE.Vector3, power: number, time: number
  ): void {
    const { curve, line, pulse } = cable;
    curve.v0.copy(a.position).addScaledVector(this.right, a.scale.x * portX);
    if (b) curve.v3.copy(b.position).addScaledVector(this.right, -b.scale.x * portX);
    else curve.v3.copy(cursor);
    const bend = Math.max(a.scale.x * 0.32, curve.v0.distanceTo(curve.v3) * 0.38);
    curve.v1.copy(curve.v0).addScaledVector(this.right, bend);
    curve.v2.copy(curve.v3).addScaledVector(this.right, -bend);
    curve.v1.y -= bend * 0.5;
    curve.v2.y -= bend * 0.5;
    const starts = line.geometry.getAttribute('instanceStart');
    const ends = line.geometry.getAttribute('instanceEnd');
    for (let i = 0; i <= segments; i++) {
      curve.getPoint(i / segments, this.point);
      const { x, y, z } = this.point;
      if (i < segments) starts.setXYZ(i, x, y, z);
      if (i > 0) ends.setXYZ(i - 1, x, y, z);
    }
    starts.needsUpdate = true; // both attributes share the same interleaved buffer
    line.material.opacity = b ? 0.65 + power * 0.35 : 1;
    line.material.color.set(power > 0 ? '#8cfff1' : '#ffda95');
    pulse.visible = power > 0;
    if (pulse.visible) {
      pulse.material.opacity = 0.4 + power * 0.6;
      pulse.scale.setScalar(a.scale.x * (0.023 + 0.032 * power));
      curve.getPoint(time % 1, pulse.position);
    }
  }

  update(
    camera: THREE.PerspectiveCamera, viewportHeight: number, time: number,
    engine: LogicEngine | null, showLogic: boolean, selectedId: string | null,
    wiring: string | null, cursor: THREE.Vector3, testing: boolean,
    lightPosition: (g: LightGadget) => Point3,
    pivot?: Point3
  ): void {
    this.root.visible = showLogic;
    if (!showLogic) return;
    this.probe.visible = testing;
    this.probe.position.copy(cursor).y += 0.45;
    this.right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    const unit = 2 * Math.tan(camera.fov * Math.PI / 360) / (camera.zoom * Math.max(1, viewportHeight));
    for (const [id, sprite] of this.badges) {
      const g: LogicGadget = sprite.userData.gadget;
      sprite.position.set(...(g.kind === 'light' ? lightPosition(g) : g.position));
      const depth = -this.point.copy(sprite.position).applyMatrix4(camera.matrixWorldInverse).z;
      if (g.kind === 'prize' || g.kind === 'checkpoint') {
        const side = g.kind === 'prize' ? 1 : -1;
        sprite.position.addScaledVector(this.right, side * (0.26 + unit * depth * 65));
      }
      const selected = id === selectedId || id === wiring;
      const zoom = unit * Math.max(0.1, depth) * (selected ? 1.1 : 1);
      sprite.scale.set(width * zoom, height * zoom, 1);
      sprite.material.opacity = selected || engine?.value(id) ? 1 : 0.82;
      sprite.renderOrder = selected ? 10 : 9;
    }
    const light = selectedId && this.badges.get(selectedId);
    this.follow.visible=!!(light && pivot);
    if (light && pivot) {
      const points=this.follow.geometry.getAttribute('position');
      points.setXYZ(0,...pivot);
      points.setXYZ(1,...light.position.toArray());
      points.needsUpdate=true;
    }
    for (const line of this.regions) {
      if (selectedId) line.position.copy(this.badges.get(selectedId)!.position);
    }
    for (const cable of this.cables) {
      const wire = cable.wire!;
      this.drawCable(cable, this.badges.get(wire.from)!, this.badges.get(wire.to)!,
        cursor, engine?.signal(wire) ?? 0, time);
    }
    this.pending.line.visible = !!wiring;
    if (this.pending.line.visible) {
      this.drawCable(this.pending, this.badges.get(wiring!)!, undefined, cursor, 0, time);
    }
  }
}
