import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, statSync } from 'node:fs';
import { Ray, Vector3 } from 'three';
import { oasis } from './fixtures/oasis.mjs';
import { PYRAMID } from '../src/catalog/scenes/pyramid.ts';
import { BLANK_STUDIO } from '../src/catalog/scenes/blankStudio.ts';
import { riverbank, bankKeys, bankMaterials } from '../src/catalog/riverbank.ts';
import { shape } from '../src/catalog/pyramid/kit.ts';
import { dot, stroke } from '../src/catalog/marks.ts';
import { SceneProject } from '../src/editor/sceneProject.ts';
import { linkHere, linkedPosition } from '../src/editor/lightLink.ts';
import { ZoneGesture, pickRibbon } from '../src/editor/tools/zone.ts';
import { compileObject } from '../src/editor/objectGeometry.ts';
import { SdfEngine } from '../src/sdf/sdfEngine.ts';
import { Field as F, SPLAT_STRIDE as stride } from '../src/splats/layout.ts';
import { patinaWeight, profileAt, resolveMaterial, surfaceWeight } from '../src/splats/surfaceMaterial.ts';
import { ribbonData } from '../src/splats/paintPose.ts';
import { parseScene, serializeScene } from '../src/io/sceneFile.ts';
import { validateObject } from '../src/io/sceneSchema.ts';
import { validateMarks, validateVisuals } from '../src/io/visualSchema.ts';
import { combineMood, presets, readMoods, writeMoods } from '../src/io/moods.ts';
import { buildBounce } from '../src/splats/bounceField.ts';
import { createGadget } from '../src/logic/logicTypes.ts';

const up = new Vector3(0,1,0), down = new Vector3(0,-1,0);
const path = PYRAMID.objects.find(o=>o.id==='object-sun-path');
const slab = path.sculptEdits.find(p=>p.id==='Calcaire');
const sample = { anchor:slab.id, position:[.72,.027,0], normal:up.toArray(), radius:.10, strength:1 };
const rough = { id:'finish',action:'apply',hardness:.6,values:{roughness:.23},samples:[sample] };
const chunks = sdf => Array.from(sdf.getBrickChunks(),b=>b.data.slice(0,b.count*stride));
const count = sdf => chunks(sdf).reduce((n,chunk)=>n+chunk.length/stride,0);
function studio(scene) {
  const project=new SceneProject();
  const logic={graph:structuredClone(scene.logic??{gadgets:[],wires:[]}),selectedId:null,
    load(graph){this.graph=graph;},select(id){this.selectedId=id;}};
  project.load(scene);
  project.markSaved(logic);
  project.brush.mode='coat';
  project.brush.radius=.1;
  project.brush.zone.active=true;
  project.brush.roughness=.23;
  project.brush.coatChannels.applyTint=false;
  return {project,logic,save:()=>serializeScene(project.document(logic))};
}

test('D · le fini ne change que sous le geste, la projection et le détail sont réversibles',t=>{
  const sdf=new SdfEngine();
  sdf.setPrimitives([slab],1);
  const base=chunks(sdf);
  assert.ok(sdf.setSurfaceStrokes([rough]));
  const local=chunks(sdf);
  let inside=0,changed=0,outside=0,core=0;
  const p=new Vector3(),hit=new Vector3(...sample.position);
  local.forEach((data,k)=>{
    for(let i=0;i<data.length;i+=stride) {
      const d=p.fromArray(data,i).distanceTo(hit);
      if (d<=sample.radius) inside++;
      if (Math.abs(data[i+F.roughness]-slab.roughness)>1e-5) {
        changed++;
        if (d>sample.radius) outside++;
        if (Math.abs(data[i+F.roughness]-.23)<.001) core++;
      }
      for(let j=0;j<stride;j++) if(j!==F.roughness) assert.equal(data[i+j],base[k][i+j]);
    }
  });
  t.diagnostic(JSON.stringify({total:count(sdf),inside,changed,outside,core}));
  assert.equal(count(sdf),3324);
  assert.equal(inside,20);
  assert.ok(core>0 && changed<=inside);
  assert.equal(outside,0);
  sdf.setDetail(1.55);
  sdf.setDetail(1);
  assert.deepEqual(chunks(sdf),local);
  const remove={...rough,id:'erase',action:'erase',hardness:1};
  sdf.setSurfaceStrokes([rough,remove]);
  assert.deepEqual(chunks(sdf),base);
  assert.equal(sdf.setSurfaceStrokes([...sdf.surfaceStrokes,{...remove,id:'nothing'}]),false);
  assert.equal(sdf.surfaceStrokes.length,2);
});

test('E · un seul exemplaire retouché à 1,35 m du pivot, même après import et annulation',()=>{
  const clones=PYRAMID.clones.filter(c=>c.blueprintId===path.id);
  const {project,logic,save}=studio({...BLANK_STUDIO,objects:[path],clones});
  const {assembly}=project;
  const original=save();
  const single=assembly.splatCost(path.id);
  function packed() {
    const data=new Float32Array(single*stride*clones.length);
    assembly.writeCloneSplatsToBuffer(data,0,single*clones.length,null,false,false);
    return data;
  }
  const before=packed();
  const target=assembly.getClones().find(c=>c.id==='parvis-0');
  const ray=new Ray(new Vector3(1.35,1,target.position[2]),down);
  const hit=assembly.surfaceContact(ray,4,.001);
  assert.equal(hit.clone,target);
  project.beginGesture();
  project.checkpoint(logic);
  assert.ok(new ZoneGesture(project,[.3,.4,.5]).move({...hit,zoneHit:hit,onSurface:true,onClone:true},1));
  project.endGesture('commit',logic);
  assert.equal(target.tintAmount,0);
  const after=packed();
  let changed=0;
  for(let i=0;i<before.length;i+=stride) if (before[i+F.roughness]!==after[i+F.roughness]) {
    changed++;
    assert.equal(clones[Math.floor(i/(single*stride))].id,target.id);
    assert.ok(new Vector3().fromArray(after,i).distanceTo(hit.position)<.101);
  }
  assert.ok(changed);
  const saved=save();
  const parsed=parseScene(saved);
  assert.equal(parsed.version,5);
  assert.equal(parsed.clones.filter(c=>c.surfaceStrokes).length,1);
  assert.equal(parsed.objects.length,1);
  project.stepHistory('undo',logic);
  assert.equal(save(),original);
  project.stepHistory('redo',logic);
  assert.deepEqual(packed(),after);
  project.load(parsed);
  assert.deepEqual(packed(),after);
});

test('une zone locale ne traverse ni les parois ni les ancrages et compense l’étirement',()=>{
  const mark={...rough,metric:[2,1,.5]};
  const p=new Vector3(...sample.position);
  const check=(dx,dy,dz,n=up,id=slab.id)=>surfaceWeight(mark,sample,p.clone().add(new Vector3(dx,dy,dz)),n,id);
  assert.equal(check(0,.02,0),0);
  assert.equal(check(0,0,0,down),0);
  assert.equal(check(0,0,0,up,'autre'),0);
  assert.equal(check(.06,0,0),0);
  assert.equal(check(.025,0,0),check(0,0,.1));
});

test('ruban · 101 points, premier plan, abscisse, un seul canal et gomme',()=>{
  const ribbon=stroke('feuille',{effect:1,effectAmount:.65});
  for(let i=0;i<=100;i++) dot(ribbon,[i*.01,0,0],.023,'#369756',up.toArray(),[1,0,0]);
  const rear=structuredClone(ribbon);
  for (const pt of rear.samples) pt.position[1]-=.09;
  const hit=pickRibbon(new Ray(new Vector3(.90,1,0),down),[rear,ribbon],2);
  assert.equal(hit.paint,1);
  assert.ok(Math.abs(hit.segment-90)<1);
  const s={...sample,anchor:ribbon.id,segment:90,position:[.9,0,0],radius:.05};
  const mark={...rough,samples:[s]};
  const glow={...mark,id:'fire',values:{glow:.7}};
  const before=ribbonData(ribbon,0);
  const after=ribbonData({...ribbon,surfaceStrokes:[mark,glow,{...glow,id:'off',action:'erase',hardness:1}]},0);
  for(let i=0;i<101;i++) for(let j=0;j<stride;j++) {
    if(i<85 || i>95 || j!==F.roughness) assert.equal(after[i*stride+j],before[i*stride+j]);
  }
  assert.ok(Math.abs(after[90*stride+F.roughness]-.23)<1e-6);
  assert.throws(()=>validateMarks({surfaceStrokes:[{...mark,samples:[{...s,segment:101}]}]},[ribbon],101));
});

test('patine · signe du relief, dessus et inversion',()=>{
  const mask={mode:'ridges',slope:35,width:.08,sensitivity:.5,up:[0,1,0],invert:false};
  const at=(mode,surface,n=up,invert=false)=>patinaWeight({...mask,mode,invert},new Vector3(),n,[1,1,1],surface);
  const ridge=(x,y)=>y+Math.abs(x), groove=(x,y)=>y-Math.abs(x);
  assert.equal(at('ridges',ridge),1);
  assert.equal(at('grooves',ridge),0);
  assert.equal(at('ridges',groove),0);
  assert.equal(at('grooves',groove),1);
  assert.equal(at('ridges',(_,y)=>y),0);
  assert.equal(at('top',ridge),1);
  assert.equal(at('top',ridge,down),0);
  assert.equal(at('top',ridge,down,true),1);
});

test('peigne tangent, gomme, mélange stable et profil réservé aux scans',()=>{
  const data=new Float32Array(stride);
  data.set(sample.position);
  data[F.ux]=1;
  data[F.vz]=-2;
  data[F.profile]=2;
  const comb={...rough,values:{comb:{alignment:1,spread:0}},samples:[{...sample,direction:[1,0,0]}]};
  const result=data.slice();
  resolveMaterial(result,0,slab.id,up,[comb],0);
  assert.ok(Math.abs(result[F.vx])>1.99);
  resolveMaterial(data,0,slab.id,up,[comb,{...comb,action:'erase'}],0);
  assert.ok(Math.abs(data[F.vz])>1.99);
  const round=data.slice();
  round[F.profile]=0;
  round[F.vz]=-1;
  resolveMaterial(round,0,slab.id,up,[comb,{...rough,values:{profile:2}}],0);
  assert.ok(Math.abs(round[F.vx])>1.5);
  const recipe={secondary:8,mix:.3,seed:1};
  let count=0;
  const none={...recipe,mix:0}, all={...recipe,mix:1}, more={...recipe,mix:.4};
  for(let i=0;i<10000;i++) {
    assert.equal(profileAt(1,none,i),1);
    assert.equal(profileAt(1,all,i),8);
    if (profileAt(1,recipe,i)===8) {
      count++;
      assert.equal(profileAt(1,more,i),8);
    }
  }
  assert.ok(count>2850 && count<3150);
  assert.throws(()=>validateObject({...riverbank('slab'),sculptEdits:[{...slab,profile:5}]}));
});

test('détail · les cinq marches restent sous 20 % de supplément à la force proposée',async t=>{
  const sdf=new SdfEngine();
  const stairs=Array.from({length:5},(_,i)=>shape('marche-'+i,'box',[0,.1*(i+1),.30*i],
    [1,.1*(i+1),.15],'#c89360',{blend:0,profile:1,looseness:1.5}));
  sdf.setPrimitives(stairs,1);
  const base=chunks(sdf), n=count(sdf);
  const settings={strength:.6,angle:40};
  const job=new AbortController();
  const stale=await sdf.prepareEdges(settings,job.signal);
  job.abort();
  stale();
  assert.deepEqual(chunks(sdf),base);
  (await sdf.prepareEdges(settings))();
  const fine=count(sdf);
  t.diagnostic(n+' → '+fine);
  assert.ok(fine>n && fine<n*1.2);
  assert.ok([...sdf.getBrickChunks()].some(b=>b.zones?.includes(1)));
  (await sdf.prepareEdges(undefined))();
  assert.deepEqual(chunks(sdf),base);
});

test('fichier · v4 neutre, plan et lampe en v5, références strictes',()=>{
  const {project,logic,save}=studio(BLANK_STUDIO);
  assert.equal(JSON.parse(save()).version,4);
  const c=project.assembly.getClones()[0];
  const g=createGadget('light',[.2,.4,.6],'');
  g.type='point';
  g.link=linkHere(c,g.position);
  g.shadowSoftness=.3;
  logic.graph.gadgets.push(g);
  c.rotationY=Math.PI/2;
  c.scaleX=2;
  assert.ok(new Vector3(...linkedPosition(c,g.link.offset)).distanceTo(new Vector3(-.6,.4,.4))<1e-6);
  const plan={id:'p',name:'Porte',position:[1,2,3],target:[0,0,0],fov:60,far:160,focus:{enabled:true,blur:.25,distance:3}};
  project.visuals={plans:[plan],opening:'p',contact:{strength:.5,radius:.3}};
  const file=JSON.parse(save());
  assert.equal(file.version,5);
  assert.deepEqual(parseScene(JSON.stringify(file)).visuals,project.visuals);
  assert.throws(()=>parseScene(JSON.stringify({...file,requiredCapabilities:['unavailable']})));
  assert.throws(()=>validateVisuals({plans:[plan,plan]},new Set()));
  assert.throws(()=>validateVisuals({plans:[{...plan,fov:91}]},new Set()));
  assert.throws(()=>validateVisuals({opening:'absent'},new Set()));
  file.logic.gadgets[0].link.cloneId='absent';
  assert.throws(()=>parseScene(JSON.stringify(file)));
});

test('ambiances · B et cuivrée restent autonomes, les groupes décochés sont préservés',()=>{
  const base={...BLANK_STUDIO.atmosphere,windStrength:.37};
  const grade={exposure:1};
  const a=combineMood(presets[0],new Set(['sky']),base,{grade});
  assert.equal(a.sky.fogDensity,.211);
  assert.equal(a.effects.grade,grade);
  assert.equal(a.sky.windStrength,.37);
  const b=combineMood(presets[2],new Set(['sky','image']),base,{});
  assert.equal(b.sky.sunAzimuth,264);
  assert.equal(b.effects.grade.temperature,12);
  assert.equal(base.sunAzimuth,45);
});

test('Rives · sources indépendantes, coût exact, aperçus et budget du parcours',t=>{
  assert.equal(bankMaterials.length,6);
  assert.equal(bankKeys.length,12);
  const kit='src/catalog/riverbank/';
  const metadata=JSON.parse(readFileSync(kit+'manifest.json'));
  let bytes=0, cost=0;
  for(const key of bankKeys) {
    const source=riverbank(key);
    validateObject(source);
    const {baseSplatCount}=compileObject(source);
    assert.equal(baseSplatCount,metadata[key].count,key);
    assert.ok(baseSplatCount<=(key==='palm'?25000:12000));
    assert.ok(source.id.startsWith('object-oasis-'));
    bytes+=statSync(kit+key+'.webp').size;
    cost+=baseSplatCount*({pool:1,slab:1,split:1,pebble:1,palm:2,reeds:2,pillar:1,glints:1}[key]??0);
  }
  assert.ok(cost<150000 && bytes<1024*1024);
  t.diagnostic(JSON.stringify({cost,bytes}));
});

test('rebond · un panneau hors champ change la teinte sans gain de densité ni fuite à travers un écran',t=>{
  function panel(blue=false,wall=false,twice=false,reflective=false) {
    const points=[];
    function add(x,y,z,normal,colour) {
      const p=new Float32Array(stride);
      p.set([x,y,z,1]);
      if (reflective && y===0) {
        p[F.opacity]=-1;
        p[F.effect]=.25;
        p[F.effectAmount]=.5;
      }
      p[F.ux]=.1;
      p[F.vz]=-.1*normal;
      p.set(colour,F.red);
      points.push(...p);
    }
    for(let i=-6;i<=6;i++) for(let j=-6;j<=6;j++) {
      const x=.2*i,z=.2*j;
      add(x,0,z,1,blue?[0,0,1]:[1,0,0]);
      if(twice) add(x,0,z,1,blue?[0,0,1]:[1,0,0]);
      if(wall) add(x,.4,z,-1,[0,0,0]);
    }
    add(0,.8,0,-1,[1,1,1]);
    const result=buildBounce({data:Float32Array.from(points),sun:[1,1,1],direction:[0,1,0],intensity:1,radius:2});
    const [x,y,z]=[0,.8,0].map((n,i)=>Math.floor((n-result.min[i])/result.step));
    const id=(x+result.size[0]*(y+result.size[1]*z))*4;
    return Array.from(result.rgba.subarray(id,id+3));
  }
  const red=panel(),blue=panel(true),closed=panel(false,true);
  t.diagnostic(JSON.stringify({red,blue,closed}));
  assert.ok(red[0]>red[2] && blue[2]>blue[0]);
  assert.deepEqual(red,panel(false,false,true));
  assert.deepEqual(red,panel(false,false,false,true));
  assert.ok(closed[0]<red[0]*.1);
});

test('un geste continu ne saute pas sur la branche voisine du même ruban',()=>{
  const ribbon=stroke('boucle',{});
  for(let i=0;i<=100;i++) dot(ribbon,[i*.01,0,0],.01,'#369756',up.toArray(),[1,0,0]);
  for(let i=100;i>=0;i--) dot(ribbon,[i*.01,0,.03],.01,'#369756',up.toArray(),[-1,0,0]);
  const {project,save}=studio({...BLANK_STUDIO,paintStrokes:[ribbon]});
  const gesture=new ZoneGesture(project,[1,0,0]);
  const move=segment=>gesture.move({position:new Vector3(...ribbon.samples[segment].position),normal:up,
    zoneHit:{paint:0,segment,label:'boucle'}},1);
  assert.ok(move(15));
  assert.equal(move(186),false);
  assert.ok(move(18));
  const marks=parseScene(save()).paintStrokes[0].surfaceStrokes;
  assert.deepEqual(marks.flatMap(m=>m.samples.map(s=>s.segment)),[15,18]);
});

test('un ancien doublon de forme reste ouvrable et ne reçoit aucune ancre ambiguë',()=>{
  const {project,save}=studio({...BLANK_STUDIO,sculptEdits:[slab,structuredClone(slab)]});
  const before=save();
  const gesture=new ZoneGesture(project,[1,0,0]);
  assert.equal(gesture.move({position:new Vector3(...sample.position),normal:up,onSurface:true},1),false);
  assert.equal(save(),before);
  assert.equal(parseScene(before).version,4);
});

test('la porte du couchant voyage avec les sources du kit, les cadrages et la lampe',()=>{
  const scene=oasis();
  const first=parseScene(studio(scene).save());
  const second=parseScene(studio(first).save());
  assert.equal(second.version,5);
  assert.equal(second.objects.length,scene.objects.length);
  assert.deepEqual(second.visuals,scene.visuals);
  assert.deepEqual(second.clones.find(c=>c.id==='dalle-polie').surfaceStrokes,
    scene.clones.find(c=>c.id==='dalle-polie').surfaceStrokes);
  assert.equal(second.logic.gadgets.find(g=>g.id==='lueur').link.cloneId,'frise');
});

test('une carte concurrente, une erreur de quota et un format inconnu préservent le stockage',t=>{
  const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  t.after(()=>{
    if (before) Object.defineProperty(globalThis,'localStorage',before);
    else delete globalThis.localStorage;
  });
  let raw,full=false;
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:()=>raw,
    setItem:(_key,value)=>{if (full) throw Error('quota'); raw=value;},
  }});
  const card={...presets[2],id:'ambre',name:'Ambre'};
  writeMoods([card],[]);
  assert.deepEqual(readMoods(),[card]);
  const original=raw;
  assert.throws(()=>writeMoods([],[]),/modifiée/);
  full=true;
  assert.throws(()=>writeMoods([],[card]),/quota/);
  assert.equal(raw,original);
  raw=JSON.stringify({version:2,items:[card]});
  assert.throws(()=>readMoods(),/incompatible/);
});

test('les profils locaux annoncent leurs dépendances en v5 et refusent un profil de scan',()=>{
  const recipe={secondary:9,seed:3,mix:.3,value:.1,size:.08,impasto:.6};
  const mark={...rough,values:{profile:6,recipe}};
  const {save}=studio({...BLANK_STUDIO,sculptEdits:[slab],surfaceStrokes:[mark]});
  const file=JSON.parse(save());
  assert.equal(file.version,5);
  assert.deepEqual(file.requiredCapabilities,['surface','textures']);
  const reopened=parseScene(JSON.stringify(file));
  assert.deepEqual(reopened.surfaceStrokes[0].values.recipe,recipe);
  assert.throws(()=>parseScene(JSON.stringify({...file,requiredCapabilities:['surface']})),/capacités/);
  file.surfaceStrokes[0].values.recipe.secondary=5;
  assert.throws(()=>parseScene(JSON.stringify(file)),/mélange/);
});

test('le masque de relief réutilise les sondages pour une nouvelle couleur et un autre seuil',()=>{
  const at=new Vector3(), mask={mode:'ridges',slope:45,width:.08,sensitivity:.4,up:[0,1,0],invert:false};
  let calls=0;
  const distance=(x,y)=>{calls++;return y+Math.abs(x);};
  patinaWeight(mask,at,up,[1,1,1],distance);
  const cost=calls;
  assert.ok(cost>0);
  patinaWeight({...mask,sensitivity:.7,mode:'grooves'},at,up,[1,1,1],distance);
  assert.equal(calls,cost);
  patinaWeight({...mask,width:.14},at,up,[1,1,1],distance);
  assert.equal(calls,2*cost);
});
