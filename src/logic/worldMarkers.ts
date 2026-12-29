import * as THREE from 'three';
import { PORTS, type LogicGadget, type LogicGraph } from './logicTypes';
import type { LogicEngine } from './logicEngine';

function marker(g: LogicGadget) {
  const group = new THREE.Group();
  const prize = g.kind === 'prize';
  const color = PORTS[g.kind].color;
  const material = (tint: string, opacity = 1) => new THREE.MeshBasicMaterial({
    color: tint, transparent: true, opacity, depthWrite: false,
  });
  const core = new THREE.Mesh(
    prize ? new THREE.OctahedronGeometry(0.155) : new THREE.CylinderGeometry(0.028, 0.04, 0.88, 8),
    material(prize ? '#fff3ba' : color)
  );
  const ring = new THREE.Mesh(new THREE.TorusGeometry(prize ? 0.215 : 0.35, 0.018, 8, 40), material(color));
  if (prize) {
    group.add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), material(color, 0.23)));
  } else {
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.39;
    const flag = new THREE.Mesh(new THREE.OctahedronGeometry(0.135), material('#edffe8'));
    flag.position.y = 0.45;
    group.add(flag);
  }
  group.add(core, ring);
  for (const child of group.children) child.renderOrder = 4;
  return { group, ring, core, g };
}

/** Prizes and checkpoints are visible even when the wiring tools haven't loaded. */
export class WorldMarkers {
  readonly root = new THREE.Group();
  private markers: ReturnType<typeof marker>[] = [];

  rebuild(graph: LogicGraph): void {
    const gadgets = graph.gadgets.filter(g => g.kind === 'prize' || g.kind === 'checkpoint');
    if (gadgets.length === this.markers.length && gadgets.every((g, i) => g === this.markers[i].g)) return;

    this.root.traverse(obj => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        obj.material.dispose();
      }
    });
    this.root.clear();
    this.markers = gadgets.map(marker);
    for (const { group } of this.markers) this.root.add(group);
  }

  update(time: number, engine: LogicEngine | null): void {
    for (const { g, group, core, ring } of this.markers) {
      group.position.set(...g.position);
      group.visible = !engine?.collected.has(g.id);
      if (g.kind === 'prize') {
        group.rotation.y = time * 1.6;
        group.position.y += Math.sin(time * 2.6) * 0.065;
      } else {
        const active = g.id === engine?.checkpoint;
        core.material.color.set(active ? '#fff9c4' : '#b5dd83');
        ring.scale.setScalar(active ? 1.18 + 0.13 * Math.sin(time * 6) : 1);
      }
    }
  }
}
