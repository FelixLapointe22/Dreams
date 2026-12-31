import * as THREE from 'three';
import type { DreamsEditorController } from '../editorController.ts';
import type { SceneProject } from '../sceneProject.ts';
import { Field, SPLAT_STRIDE } from '../../splats/layout.ts';
import { patinaWeight } from '../../splats/surfaceMaterial.ts';
import { poseAt, ribbonData } from '../../splats/paintPose.ts';
import { rotationMatrix, rotationQuaternion } from '../instanceRotation.ts';
import { localScale } from '../instanceScale.ts';
import type { Patina } from '../../quality.ts';

/** Bound the number of guide vertices independently of project complexity.
 * They never become splats, colliders or shadow casters. */
export class SurfacePreview {
  private positions=new THREE.BufferAttribute(new Float32Array(18000*3),3);
  private colors=new THREE.BufferAttribute(new Float32Array(18000*3),3);
  private lines=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({
    vertexColors:true,transparent:true,opacity:.88,depthWrite:false,
  }));
  private last='';
  private next=0;
  private vertices=0;
  private version=0;

  constructor() {
    this.lines.geometry.setAttribute('position',this.positions);
    this.lines.geometry.setAttribute('color',this.colors);
    this.lines.frustumCulled=false;
    this.lines.renderOrder=4;
    this.lines.visible=false;
  }

  invalidate() { this.version++; }

  update(editor:DreamsEditorController,project:SceneProject) {
    const {brush,assembly,sdf,camera,viewport}=editor;
    const {cursor,overlays}=viewport;
    const z=brush.zone;
    const edges=editor.showEdges && sdf.edges && brush.mode==='sculpt';
    const zone=brush.mode==='coat' && z.active && cursor.inside && cursor.zoneHit && !cursor.zoneHit.blocked;
    const mask=zone && editor.showMask && z.mask!=='all';
    const arrows=zone && z.comb && editor.showDirections;
    if (!overlays.root.visible || !(edges || mask || arrows)) {
      this.lines.visible=false;
      return;
    }
    if (!this.lines.parent) overlays.root.add(this.lines);
    this.lines.visible=true;
    const now=performance.now();
    if (now<this.next) return;
    this.next=now+75;
    const clone=zone && cursor.zoneHit?.clone || undefined;
    const paint=zone ? cursor.zoneHit?.paint : undefined;
    const key=[this.version,arrows,mask,!!edges,...camera.position.toArray(),...cursor.position.toArray(),
      JSON.stringify(z),brush.radius,clone?.id,paint].join(',');
    if (key===this.last) return;
    this.last=key;
    this.vertices=0;
    const model=clone && assembly.object(clone.blueprintId);
    const transform=clone && rotationMatrix(clone).scale(localScale(clone)).setPosition(...clone.position);
    const metric=clone ? localScale(clone) : new THREE.Vector3(1,1,1);
    const up=new THREE.Vector3(0,1,0);
    if (clone) up.applyQuaternion(rotationQuaternion(clone).invert());
    const filter:Patina={...z,mode:z.mask==='all'?'top':z.mask,up:up.toArray()};
    const field=model?.sdf ?? sdf;
    const local=new THREE.Vector3(), point=new THREE.Vector3(), normal=new THREE.Vector3();
    const a=new THREE.Vector3(),b=new THREE.Vector3(),side=new THREE.Vector3(),axis=new THREE.Vector3();
    let arrowCount=0;
    const line=(offset:number,along:number,end:number,across:number,manual=false,weight=1)=>{
      if (this.vertices>=this.positions.count) return;
      for (let k=0;k<2;k++) {
        a.copy(point).addScaledVector(axis,k?end:offset).addScaledVector(side,k?across:along);
        const i=this.vertices++;
        this.positions.setXYZ(i,a.x,a.y,a.z);
        this.colors.setXYZ(i,manual ? 1 : .07,manual ? .45 : weight, manual ? .05 : .91 * weight);
      }
    };
    const sample=(data:Float32Array,i:number,type=0)=>{
      if (edges && !type) return;
      local.fromArray(data,i);
      point.copy(local);
      if (transform) point.applyMatrix4(transform);
      if (paint!==undefined) poseAt(data,i/SPLAT_STRIDE,cursor.effectClock,editor.atmosphere.windStrength,point);
      if (zone && point.distanceToSquared(cursor.position)>brush.radius**2) return;
      b.fromArray(data,i+Field.ux);
      a.fromArray(data,i+Field.vx);
      if (mask && paint===undefined) field.evaluateNormal(local.x,local.y,local.z,normal);
      else normal.crossVectors(b,a).normalize();
      let weight=1;
      if (mask && paint===undefined) weight=patinaWeight(filter,local,normal,metric.toArray(),field.distanceAt);
      if (weight<.025 || mask && paint!==undefined) return;
      const extent=Math.min(.075,Math.max(.009,Math.max(a.length(),b.length())*.54));
      axis.copy(b.lengthSq()>a.lengthSq()?b:a).normalize();
      if (transform) {
        axis.transformDirection(transform);
        normal.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(transform));
      }
      if (b.copy(camera.position).sub(point).dot(normal)<0 && paint===undefined) return;
      point.addScaledVector(normal,.006);
      side.crossVectors(normal,axis).normalize();
      if (arrows) {
        if (++arrowCount>256) return;
        line(-extent,0,extent,0);
        line(extent,0,.52*extent,.32*extent);
        line(extent,0,.52*extent,-.32*extent);
      } else {
        line(-extent*.48,-extent*.48,extent*.48,extent*.48,type===2,weight);
        if (type===2) line(0,-extent*.48,extent*.66,extent*.18,true);
      }
    };
    const count=model?.sculptCount ?? editor.splats.getCounts().sculpt;
    const step=Math.max(1,Math.floor(count/32000));
    if (paint!==undefined) {
      const stroke=project.paintStrokes[paint];
      if(stroke) {
        const data=ribbonData(stroke,paint);
        for(let i=0;i<data.length;i+=SPLAT_STRIDE) sample(data,i);
      }
    } else if (model && clone) {
      const record=new Float32Array(SPLAT_STRIDE);
      for(let i=0;i<model.sculptCount;i+=step) {
        assembly.previewRecord(model,clone,i,record);
        sample(record,0);
      }
    } else {
      for (const brick of sdf.getBrickChunks()) {
        if (edges && !brick.zones) continue;
        for(let i=0;i<brick.count;i+=step) sample(brick.data,i*SPLAT_STRIDE,brick.zones?.[i]);
      }
    }
    this.positions.needsUpdate=this.colors.needsUpdate=true;
    this.lines.geometry.setDrawRange(0,this.vertices);
  }

  dispose() {
    this.lines.geometry.dispose();
    this.lines.material.dispose();
  }
}
