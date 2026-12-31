import * as THREE from 'three';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import type { FogVolume, SceneVisuals } from '../quality';
import { field, ImageSheet, note, uniqueName } from './imageSheet';
import { button, group, node, range, select, toggle } from './qualityControls';

const { clamp, radToDeg, degToRad, generateUUID } = THREE.MathUtils;

function cage(ui: ImageSheet, v: FogVolume) {
  const { editor } = ui;
  const surface = node('div','qv-pick fog-handles');
  editor.renderer.domElement.parentElement!.append(surface);
  const solid = v.shape === 'box' ? new THREE.BoxGeometry() : new THREE.SphereGeometry(.5,12,8);
  const wire = new THREE.LineSegments(new THREE.EdgesGeometry(solid,1),
    new THREE.LineBasicMaterial({ color:0x97dcff, transparent:true, opacity:.72, depthWrite:false }));
  solid.dispose();
  const transform = new TransformControls(editor.camera,surface);
  transform.attach(wire);
  transform.size = .72;
  const helper = transform.getHelper();
  editor.viewport.overlays.root.add(wire,helper);
  ui.onClear(() => {
    transform.detach();
    helper.removeFromParent();
    transform.dispose();
    surface.remove();
    wire.removeFromParent();
    wire.geometry.dispose();
    wire.material.dispose();
  });
  const update = () => {
    wire.position.fromArray(v.position);
    wire.rotation.set(...v.rotation);
    wire.scale.fromArray(v.size);
    wire.visible = !v.hidden;
    transform.enabled = !v.hidden;
    helper.visible = !v.hidden;
  };
  update();
  const controls = node('details');
  controls.append(node('summary','','Position, rotation et dimensions'));
  const fields: (()=>void)[] = [];
  for (const prop of ['position','rotation','size'] as const) {
    for (const [i,axis] of ['X','Y','Z'].entries()) {
      const label = node('label','qv-number',({position:'Position',rotation:'Rotation',size:'Dimension'})[prop]+
        ' '+axis+(prop === 'rotation' ? ' °' : ' m'));
      const input = node('input');
      const read = () => { input.value = (prop === 'rotation' ? radToDeg(v[prop][i]) : v[prop][i]).toFixed(2); };
      const [min,max] = prop === 'size' ? [.1,50] : [-1e6,1e6];
      Object.assign(input,{type:'number',step:.01,min,max});
      input.onchange = () => {
        const n = clamp(input.valueAsNumber,min,max);
        if (Number.isFinite(n)) v[prop][i] = prop === 'rotation' ? degToRad(n) : n;
        read();
        update();
      };
      read();
      fields.push(read);
      label.append(input);
      controls.append(label);
    }
  }
  transform.addEventListener('objectChange',() => {
    v.position = wire.position.toArray();
    v.rotation = [wire.rotation.x,wire.rotation.y,wire.rotation.z];
    v.size = wire.scale.clampScalar(.1,50).toArray();
    fields.forEach(read=>read());
  });
  surface.onpointercancel = () => { transform.reset(); transform.pointerUp(null); };
  ui.root.append(select('Poignées',[['translate','Déplacer'],['rotate','Tourner'],['scale','Dimensions']],'translate',
    mode=>transform.setMode(mode as 'translate'|'rotate'|'scale')),controls);
}

export function fogPanel(ui: ImageSheet) {
  const { editor } = ui;
  const volumes = structuredClone(editor.visuals.fog ?? []);
  const next = { ...editor.visuals,fog:volumes };
  editor.visualPreview = next;
  let shape: FogVolume['shape'] = 'box';
  function save() {
    const result: SceneVisuals = { ...next };
    if (!volumes.length) delete result.fog;
    ui.save(result);
  }
  function place(v?: FogVolume) {
    editor.pickSurface((ray,uv) => {
      const hit = editor.subjectAt(ray,uv);
      if (!hit) return false;
      const volume: FogVolume = v ?? {
        id:generateUUID(), name:uniqueName('Brume',volumes), shape, size:[4,.6,4], position:[0,0,0],
        rotation:[0,0,0], color:'#b9cad0', density:.2, fade:.3, scatter:.35,
      };
      if (!v) volumes.push(volume);
      volume.position = hit.point.toArray();
      volume.position[1] += volume.size[1]/2;
      render(volume);
      return true;
    });
  }

  function render(v?: FogVolume) {
    ui.show('Brumes locales · '+volumes.length+'/4');
    if (!v) {
      if (volumes.length < 4) ui.root.append(
        select('Forme',[['box','Boîte'],['ellipsoid','Ellipsoïde']],shape,s=>{ shape=s as typeof shape; }),
        button('Ajouter',()=>place(),'fog-add'),note('Touchez le support pour y déposer le volume.'));
      else ui.root.append(note('Quatre volumes en place. Sélectionnez une brume pour la modifier.'));
      for (const fog of volumes) ui.root.append(button(fog.name+(fog.hidden?' · masquée':''),()=>render(fog)));
      ui.root.append(ui.actions(save));
      return;
    }
    const name = field('Nom de la brume',v.name);
    name.oninput = () => { if (name.value.trim()) v.name = name.value.trim(); };
    ui.root.append(button('Toutes les brumes',()=>render()),name,
      group(toggle('Masquer',()=>!!v.hidden,on=>{ v.hidden=on; render(v); }),button('Replacer',()=>place(v))));
    cage(ui,v);
    const color = node('input');
    color.type='color';
    color.value=v.color;
    color.setAttribute('aria-label','Couleur de la brume');
    color.oninput=()=>{ v.color=color.value; };
    const rays: [string,string][] = [['','Sans rayons'],['sun','Soleil']];
    for (const [i,lamp] of editor.logic.lights.entries()) {
      if (lamp.type === 'spot' && (lamp.shadows || lamp.id === v.source)) rays.push([lamp.id,'Spot '+(i+1)]);
    }
    ui.root.append(color,range('Densité','fog-opacity',v.density,0,1,.01,n=>{v.density=n;}),
      note('Part du fond masquée après un mètre au cœur de la brume.'),
      range('Fondu des bords','fog-fade',v.fade,0,1,.01,n=>{v.fade=n;}),
      select('Rayons',rays,v.source??'',id=>{ v.source=id||undefined; render(v); }));
    if (v.source) {
      const lamp = editor.logic.lights.find(l=>l.id===v.source);
      if (lamp ? !lamp.enabled || !lamp.shadows : !editor.atmosphere.sunShadows) {
        ui.root.append(note('Activez la source et ses ombres pour voir les rayons.'));
      }
      ui.root.append(range('Diffusion','fog-scatter',v.scatter,0,1,.01,n=>{v.scatter=n;}));
    }
    const actions = group(button('Supprimer',()=>{ volumes.splice(volumes.indexOf(v),1); render(); }));
    if (volumes.length<4) actions.prepend(button('Dupliquer',()=>{
      const copy = { ...structuredClone(v),id:generateUUID(),name:uniqueName('Brume',volumes) };
      volumes.push(copy);
      render(copy);
    }));
    ui.root.append(actions,ui.actions(save));
  }
  render();
}
