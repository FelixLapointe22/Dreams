import * as THREE from 'three';
import { WebAudioEngine } from '../audio/webAudioEngine';
import { LogicEngine, TICK } from '../logic/logicEngine';
import {
  MAX_LIGHTS, canConnect, createGadget, type LightGadget, type LightKind, type GadgetKind, type Keyframe, type LogicGadget,
  type LogicGraph, type Point3, type Pose,
} from '../logic/logicTypes';
import { linkHere } from './lightLink';
import { WorldMarkers } from '../logic/worldMarkers';
import type { WireRenderer } from '../logic/wireRenderer';
import { ROTATION_FIELDS, SCALE_AXES, type AtmosphereSettings, type PlacedCloneInstance } from '../types';
import type { DreamsEditorController } from './editorController';

interface Recording {
  keyframe: Keyframe;
  clone?: PlacedCloneInstance;
  sky: AtmosphereSettings;
}

interface Drag {
  target: PlacedCloneInstance | LogicGadget;
  plane: THREE.Plane;
  offset: THREE.Vector3;
  moved: boolean;
  original: Point3;
}

/** Authoring and session transitions. Only committed edits enter the scene history. */
export class LogicEditor {
  readonly root = new THREE.Group();
  private readonly markers = new WorldMarkers();
  private wires?: WireRenderer;
  readonly audio = new WebAudioEngine();
  graph: LogicGraph = { gadgets: [], wires: [] };
  selectedId: string | null = null;
  activeKind: GadgetKind = 'trigger';
  placing: GadgetKind | null = null;
  overlaps: ReturnType<WireRenderer['pick']> = [];
  choosingSource = false;
  wiring: string | null = null;
  recording: Recording | null = null;
  engine: LogicEngine | null = null;
  onSignals?: () => void;
  onEditLight?: () => void;
  lights: LightGadget[] = [];
  lightPreview?: LightGadget;
  aiming = false;
  private newLight: LightKind = 'spot';
  private inspectOnRelease = false;

  private readonly editor: DreamsEditorController;
  private drag: Drag | null = null;
  private previousPause = false;
  private probe: THREE.Vector3 | null = null;

  constructor(editor: DreamsEditorController) {
    this.editor = editor;
    this.root.add(this.markers.root);
    editor.scene.add(this.root);
    editor.puppet.onSound = effect => {
      this.audio.play(effect, editor.puppet.position.toArray(), effect === 'step' ? 0.28 : 0.36);
    };
  }

  get hasWorldMarkers() { return this.markers.root.children.length > 0; }

  get selected() {
    return this.graph.gadgets.find(g => g.id === this.selectedId);
  }

  get testing() {
    return !!this.engine && !this.editor.puppet.isPossessed;
  }

  load(graph?: LogicGraph): void {
    this.cancelTool();
    this.audio.stop();
    this.selectedId = null;
    this.graph = graph ? structuredClone(graph) : { gadgets: [], wires: [] };
    this.rebuildView();
  }

  async prepareWires(): Promise<void> {
    if (this.wires) return;
    const { WireRenderer } = await import('../logic/wireRenderer');
    if (this.editor.signal.aborted || this.wires) return;
    const wires = new WireRenderer();
    // The active scene can change while the addon is downloading.
    wires.rebuild(this.graph, this.selectedId);
    this.root.add(wires.root);
    this.wires = wires;
  }

  /** A pinch can start after a tool already selected or placed a gadget.
   * Preserve the user's tool alongside the transactional scene data. */
  preserveTool(): () => void {
    const { selectedId, placing, wiring, choosingSource, aiming, newLight } = this;
    const probe = this.probe?.clone() ?? null;
    return () => {
      this.selectedId = selectedId;
      this.newLight = newLight;
      this.aiming = aiming;
      this.placing = placing;
      this.wiring = wiring;
      this.choosingSource = choosingSource;
      this.probe = probe;
      this.rebuildView();
    };
  }

  cancelTool(): void {
    this.lightPreview = undefined;
    this.aiming = this.inspectOnRelease = false;
    this.overlaps = [];
    this.choosingSource = false;
    this.placing = this.wiring = this.drag = null;
    if (this.recording) this.finishRecording(false);
    if (this.testing) this.stop();
  }

  lightPosition = (g: LightGadget): Point3 =>
    g.link ? this.editor.lightPosition(g.link.cloneId, g.link.offset) ?? g.position : g.position;

  private rebuildView(): void {
    this.lightPreview = undefined;
    this.lights = this.graph.gadgets.filter(g => g.kind === 'light');
    this.markers.rebuild(this.graph);
    this.wires?.rebuild(this.graph, this.selectedId);
  }

  private refresh(): void {
    this.rebuildView();
    this.editor.refreshUi();
  }

  beginAdding(kind: GadgetKind, type: LightKind = 'spot'): void {
    if (this.engine || this.recording) return;
    if (kind === 'light' && this.lights.length >= MAX_LIGHTS) {
      this.editor.onMessage?.('Limite de ' + MAX_LIGHTS + ' lumières atteinte.');
      return;
    }
    this.aiming = false;
    this.newLight = type;
    this.overlaps = [];
    this.choosingSource = false;
    this.wiring = null;
    this.placing = this.activeKind = kind;
    this.editor.refreshUi();
  }

  previewLight(patch?: Partial<LightGadget>): void {
    const g = this.selected;
    this.lightPreview = g?.kind === 'light' && patch ? { ...g, ...patch } : undefined;
    if (g?.kind === 'light') this.wires?.showRegion(this.lightPreview ?? g);
  }

  beginAim(): void {
    if (this.engine || this.recording || this.selected?.kind !== 'light') return;
    this.select(this.selectedId);
    this.aiming = true;
    this.editor.refreshUi();
  }

  beginWiring(from?: LogicGadget): void {
    this.aiming = false;
    if (this.engine || this.recording) return;
    if (from && !this.graph.gadgets.some(to => canConnect(this.graph, from, to))) {
      this.editor.onMessage?.('Aucune destination disponible pour cette sortie.');
      return;
    }
    this.overlaps = [];
    this.placing = null;
    this.choosingSource = !from;
    this.selectedId = this.wiring = from?.id ?? null;
    this.refresh();
  }

  toggleTest(): void {
    if (this.testing) this.stop();
    else if (!this.graph.gadgets.length) this.editor.onMessage?.('Ajoutez un gadget avant de tester.');
    else if (!this.recording && !this.editor.puppet.isPossessed) this.start();
  }

  select(id: string | null): void {
    this.aiming = false;
    this.overlaps = [];
    this.choosingSource = false;
    this.selectedId = id;
    this.placing = this.wiring = null;
    this.refresh();
  }

  edit(change: () => void): void {
    if (this.engine || this.recording) return;
    this.editor.pushUndoState();
    change();
    this.refresh();
  }

  async removeSelected(): Promise<void> {
    const gadget = this.selected;
    if (!gadget || this.engine || this.recording) return;
    const { id } = gadget;
    const count = this.graph.wires.filter(w => w.from === id || w.to === id).length;
    if (count && !await this.editor.confirmRemoval?.('gadget', count)) return;
    if (this.editor.signal.aborted || this.selected !== gadget) return;
    this.edit(() => {
      for (const volume of this.editor.visuals.fog ?? []) if (volume.source === id) delete volume.source;
      this.graph.gadgets = this.graph.gadgets.filter(g => g.id !== id);
      this.graph.wires = this.graph.wires.filter(w => w.from !== id && w.to !== id);
      this.wiring = this.placing = this.selectedId = null;
    });
  }

  detachClones(ids: ReadonlySet<string>): void {
    for (const g of this.graph.gadgets) {
      if (g.kind === 'light' && g.link && ids.has(g.link.cloneId)) {
        g.position = this.lightPosition(g);
        delete g.link;
      }
      if ((g.kind === 'mover' || g.kind === 'keyframe') && ids.has(g.cloneId)) {
        g.cloneId = '';
        if (g.kind === 'keyframe') g.pose = {};
      }
    }
  }

  connect(from: LogicGadget, to: LogicGadget): void {
    if (!canConnect(this.graph, from, to)) {
      const duplicate = this.graph.wires.some(w => w.from === from.id && w.to === to.id);
      this.editor.onMessage?.(duplicate ? 'Ces boîtiers sont déjà reliés.' : 'Choisissez une destination de niveau supérieur.');
      return;
    }
    this.edit(() => {
      this.graph.wires.push({ from: from.id, output: 'signal', to: to.id, input: 'power', weight: 1 });
      this.selectedId = to.id;
      this.wiring = this.placing = null;
    });
  }

  chooseOverlap(id?: string): void {
    const hit = this.overlaps.find(item => item.gadget.id === id);
    this.overlaps = [];
    if (hit) this.activate(hit);
    this.editor.refreshUi();
  }

  /** Returns a draggable gadget only for direct selection on its body. */
  private activate({ gadget, output }: { gadget: LogicGadget; output: boolean }): LogicGadget | undefined {
    const source = this.graph.gadgets.find(g => g.id === this.wiring);
    if (this.choosingSource) this.beginWiring(gadget);
    else if (source) {
      if (source === gadget) this.select(source.id);
      else this.connect(source, gadget);
    } else {
      this.select(gadget.id);
      if (!output) return gadget;
      this.beginWiring(gadget);
    }
    return undefined;
  }

  pointerDown(raycaster: THREE.Raycaster, cursor: THREE.Vector3, vertical: boolean, touch: boolean): void {
    this.overlaps = [];
    if (this.testing) {
      this.probe = cursor.clone();
      return;
    }
    const ray = raycaster.ray;
    let target: Drag['target'] | undefined;
    if (this.recording) {
      const clone = this.recording.clone;
      if (!clone || !this.editor.assembly.pickClone(ray.origin, ray.direction, clone.id)) return;
      target = clone;
    } else if (this.aiming) {
      const g = this.selected;
      if (g?.kind !== 'light') return;
      const d = cursor.clone().sub(new THREE.Vector3(...g.position));
      if (d.lengthSq() < .0001) return;
      this.edit(() => {
        if (d.x || d.z) g.yaw = THREE.MathUtils.radToDeg(Math.atan2(d.x, -d.z));
        g.pitch = THREE.MathUtils.radToDeg(Math.atan2(d.y, Math.hypot(d.x, d.z)));
        this.aiming = false;
        this.inspectOnRelease = true;
      });
      return;
    } else if (this.placing) {
      const { assembly } = this.editor;
      const pos: Point3 = [cursor.x, cursor.y + (this.placing === 'light' ? 2.2 : .45), cursor.z];
      const g = createGadget(this.placing, pos, assembly.selectedCloneId ?? assembly.getClones()[0]?.id ?? '');
      if (g.kind === 'light') {
        g.type = this.newLight;
        this.inspectOnRelease = true;
      }
      this.edit(() => {
        this.graph.gadgets.push(g);
        this.selectedId = g.id;
        this.placing = null;
      });
      return;
    } else {
      if (!this.wires || this.testing) return;
      const hits = this.wires.pick(raycaster, touch || !!this.wiring || this.choosingSource);
      if (!hits.length) {
        if (!this.wiring && !this.choosingSource) this.select(null);
        return;
      }
      const source = this.graph.gadgets.find(g => g.id === this.wiring);
      const valid = source ? hits.filter(h => canConnect(this.graph, source, h.gadget)) : hits;
      const choices = valid.length ? valid : hits;
      if (choices.length > 1) {
        this.overlaps = choices;
        return;
      }
      target = this.activate(choices[0]);
      if (!target) return;
    }

    const point = new THREE.Vector3(...('kind' in target && target.kind === 'light' ? this.lightPosition(target) : target.position));
    const normal = vertical ? this.editor.camera.getWorldDirection(new THREE.Vector3()) : new THREE.Vector3(0, 1, 0);
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, point);
    const original = point.toArray();
    const hit = ray.intersectPlane(plane, new THREE.Vector3());
    if (hit) this.drag = { target, plane, offset: point.sub(hit), moved: false, original };
  }

  pointerMove(ray: THREE.Ray, cursor?: THREE.Vector3): void {
    if (this.testing && cursor) this.probe?.copy(cursor);
    const drag = this.drag;
    if (!drag) return;
    const pos = ray.intersectPlane(drag.plane, new THREE.Vector3());
    if (!pos) return;
    pos.add(drag.offset);
    if (!drag.moved && pos.distanceTo(new THREE.Vector3(...drag.original)) < 0.01) return;
    if (!drag.moved && !this.recording) this.editor.pushUndoState();
    drag.moved = true;
    drag.target.position = pos.toArray();
    if ('kind' in drag.target && drag.target.kind === 'light' && drag.target.link) {
      const clone = this.editor.assembly.livePose(drag.target.link.cloneId);
      if (clone) drag.target.link = linkHere(clone, drag.target.position);
    }
    if (this.recording) this.previewRecording();
  }

  pointerUp(cancel = false): void {
    // A second touch can turn a placement into a pinch. Only open the
    // inspector once the gesture transaction has actually committed.
    if (!cancel && this.inspectOnRelease) {
      const lamp = this.selected;
      queueMicrotask(() => {
        if (this.editor.signal.aborted || !lamp || lamp !== this.selected || this.editor.brush.mode !== 'logic') return;
        if (this.editor.guides.studioLighting) {
          this.editor.guides.studioLighting = false;
          this.editor.updateGuides();
        }
        this.onEditLight?.();
      });
    }
    this.inspectOnRelease = false;
    if (cancel) this.overlaps = [];
    if (this.drag?.moved && cancel && this.recording) {
      this.drag.target.position = this.drag.original;
      this.previewRecording();
    }
    if (this.drag?.moved) this.editor.refreshUi();
    this.drag = null;
  }

  beginRecording(keyframe: Keyframe): void {
    this.cancelTool();
    const { assembly, atmosphere } = this.editor;
    const rest = assembly.getClones().find(c => c.id === keyframe.cloneId);
    const clone = rest ? structuredClone({ ...rest, ...keyframe.pose }) : undefined;
    this.recording = { keyframe, clone, sky: { ...atmosphere, ...keyframe.sky } };
    assembly.setMotionTargets(clone ? new Map([[clone.id, clone]]) : undefined);
    this.previewRecording();
    this.editor.refreshUi();
  }

  previewRecording(): void {
    const c = this.recording?.clone;
    if (c) {
      this.editor.assembly.advanceMotion(new Map([[c.id, c]]), 1);
      this.syncMotion();
    }
    this.editor.updateAtmosphere();
  }

  private syncMotion(): void {
    const { assembly, splats } = this.editor;
    assembly.motion?.update();
    const allOnGPU = !!assembly.motion && assembly.motion.ids.size === this.engine?.targets.size;
    splats.updateMovingClones(allOnGPU ? undefined : (buf, start, end, retained) =>
      assembly.writeCloneSplatsToBuffer(buf, start, end, null, true, false, retained),
      assembly.movingCasters);
  }

  finishRecording(save: boolean): void {
    if (!this.recording) return;
    const { clone, sky, keyframe } = this.recording;
    const { assembly, atmosphere } = this.editor;
    this.recording = this.drag = null;
    assembly.setMotionTargets();
    if (save) {
      const pose: Pose = {};
      const rest = assembly.getClones().find(c => c.id === keyframe.cloneId);
      if (rest && clone) {
        if (clone.position.some((n, i) => n !== rest.position[i])) pose.position = [...clone.position];
        if (clone.scale !== rest.scale) pose.scale = clone.scale;
        for (const axis of SCALE_AXES) {
          if ((clone[axis] ?? 1) !== (rest[axis] ?? 1)) pose[axis] = clone[axis] ?? 1;
        }
        for (const axis of ROTATION_FIELDS) {
          if ((clone[axis] ?? 0) !== (rest[axis] ?? 0)) pose[axis] = clone[axis] ?? 0;
        }
        if (clone.tintHex !== rest.tintHex) pose.tintHex = clone.tintHex;
        if (clone.tintAmount !== rest.tintAmount) pose.tintAmount = clone.tintAmount;
      }
      const changed = Object.entries(sky).filter(([key, value]) => value !== atmosphere[key as keyof AtmosphereSettings]);
      this.editor.pushUndoState();
      keyframe.pose = pose;
      keyframe.sky = Object.fromEntries(changed);
    }
    this.editor.syncAllStaticSplats();
    this.editor.updateAtmosphere();
    this.editor.refreshUi();
  }

  start(): void {
    this.cancelTool();
    const { assembly, atmosphere } = this.editor;
    this.previousPause = this.editor.guides.pauseEffects;
    this.editor.guides.pauseEffects = false;
    this.engine = new LogicEngine(this.graph, assembly.getClones(), atmosphere);
    assembly.setMotionTargets(this.engine.targets, this.graph);
    this.audio.unlock();
    this.editor.syncAllStaticSplats();
    this.editor.refreshUi();
  }

  stop(): void {
    this.audio.stop();
    if (!this.engine) return;
    this.engine = null;
    this.probe = null;
    this.editor.guides.pauseEffects = this.previousPause;
    this.editor.assembly.setMotionTargets();
    this.editor.syncAllStaticSplats();
    this.editor.updateAtmosphere();
    this.editor.refreshUi();
  }

  update(dt: number, cursor: THREE.Vector3, time: number, pointerInside: boolean): void {
    const { puppet, camera, assembly, splats, sdf, guides, renderer, brush } = this.editor;
    const engine = this.engine;
    if (engine && !puppet.paused && (!guides.pauseEffects || puppet.isPossessed)) {
      const playing = puppet.isPossessed;
      if (pointerInside && this.probe) this.probe.copy(cursor);
      const pos = playing ? puppet.position : pointerInside ? cursor : this.probe ?? puppet.spawnPoint;
      engine.clock.advance(dt, () => {
        if (engine !== this.engine) return;
        for (const event of engine.stepLogic([pos.x, pos.y + 0.45, pos.z])) {
          if (event.kind === 'sound') {
            const g = event.gadget;
            this.audio.play(g.preset, g.position, g.volume, g.scale, g.degree);
          } else {
            const point = event.position;
            const prize = event.kind === 'prize';
            this.audio.play(prize ? 'collect' : 'chime', point);
            if (playing) {
              if (!prize) puppet.setSpawnPoint(point[0], point[1] - 0.45, point[2]);
              puppet.spawnBurst(...point, prize ? [1, 0.7, 0.22] : [0.42, 1, 0.8], 14);
            }
          }
        }
        if (playing) {
          puppet.update(TICK, this.editor.evaluateWorldDistance, camera, (fraction, grounded) => {
            if (!engine.targets.size) return;
            const floor = grounded ? sdf.contactDistance(pos.x, pos.y + 0.21, pos.z) : Infinity;
            assembly.advanceMotion(engine.targets, fraction, grounded ? pos : undefined, floor);
          });
        } else {
          assembly.advanceMotion(engine.targets, 1);
        }
      });
      if (engine !== this.engine) return;
      if (engine.targets.size) this.syncMotion();
      splats.applyAtmosphere(engine.sky);
      this.onSignals?.();
    }
    const show = brush.mode === 'logic' && !this.editor.interfaceHidden && !puppet.isPossessed && !this.recording;
    this.markers.root.visible = !splats.isolated;
    if (this.markers.root.visible) this.markers.update(time, this.engine);
    const active = show && this.selected;
    const pivot = active && active.kind === 'light' && active.link ?
      this.editor.lightPosition(active.link.cloneId,[0,0,0]) : undefined;
    this.wires?.update(camera, renderer.domElement.clientHeight, time, this.engine, show,
      this.selectedId, this.wiring, this.probe ?? cursor, this.testing && (pointerInside || !!this.probe), this.lightPosition,pivot);
    if (engine) this.audio.follow(camera);
  }
}
