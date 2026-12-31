import { Data3DTexture, LinearFilter } from 'three';
import type { DiffuseEffect } from '../quality.ts';
import type { BounceInput, BounceResult } from './bounceField.ts';
import type { FinishLighting } from './splatRenderer.ts';

/** Only the worker for the current static scene can publish a field. */
export class BounceLighting {
  private worker?: Worker;
  private key = '';
  private since = 0;
  private sent = false;
  private lighting: FinishLighting;
  bytes = 0;
  status = '';

  constructor(lighting: FinishLighting) { this.lighting=lighting; }

  invalidate() {
    this.worker?.terminate();
    this.worker=undefined;
    const u=this.lighting;
    for(const uniform of [u.uBounce,u.uBounceNormal]) {
      uniform.value?.dispose();
      uniform.value=null;
    }
    u.uBounceForce.value=0;
    this.key=this.status='';
    this.sent=false;
    this.bytes=0;
  }

  private sunKey(radius: number) {
    const u = this.lighting;
    return [...u.uSunDir.value.toArray(), ...u.uSunColor.value.toArray(), u.uSunIntensity.value, radius].join(',');
  }

  // Thumbnails and A/B previews may borrow the current field, but must not
  // cancel an in-flight update or publish energy belonging to another sky.
  forThumbnail(options?: DiffuseEffect) {
    const u = this.lighting;
    u.uBounceForce.value = 0;
    if (!options?.strength || !u.uSunIntensity.value) return true;
    if (!u.uBounce.value || this.key !== this.sunKey(options.radius)) return false;
    u.uBounceForce.value = options.strength;
    return true;
  }

  update(options: DiffuseEffect | undefined, suspended:boolean, capture:()=>Float32Array, compare = false) {
    const u=this.lighting;
    u.uBounceForce.value=0;
    if (compare) return;
    if (!options?.strength || !u.uSunIntensity.value) {
      if (this.key) this.invalidate();
      return;
    }
    const key = this.sunKey(options.radius);
    if (this.key!==key) {
      this.invalidate();
      this.key=key;
      this.since=performance.now();
      this.status='Calcul de la lumière';
    }
    if (suspended || u.uStudioLighting.value) return;
    if (u.uBounce.value) {
      u.uBounceForce.value=options.strength;
      return;
    }
    if (this.sent || performance.now()-this.since<180) return;
    this.sent=true;
    const finish = (result?: BounceResult)=>{
      this.worker?.terminate();
      this.worker=undefined;
      if (!result) {
        this.status='Rebond suspendu · scène vide ou budget dépassé';
        return;
      }
      this.status='';
      const {min,size,step,rgba,normals}=result;
      const texture=(data: Uint8Array)=>{
        const t=new Data3DTexture(data,...size);
        t.minFilter=t.magFilter=LinearFilter;
        t.needsUpdate=true;
        return t;
      };
      u.uBounce.value=texture(rgba);
      u.uBounceNormal.value=texture(normals);
      u.uBounceMin.value.fromArray(min);
      u.uBounceSize.value.set(1/(size[0]*step),1/(size[1]*step),1/(size[2]*step));
      this.bytes=rgba.byteLength+normals.byteLength;
    };
    try {
      const direction = u.uSunDir.value.toArray();
      const sun = u.uSunColor.value.toArray() as BounceInput['sun'];
      const intensity = u.uSunIntensity.value;
      const data=capture();
      const worker=this.worker=new Worker(new URL('./bounceWorker.ts',import.meta.url),{type:'module'});
      worker.onmessage=(event:MessageEvent<BounceResult>)=>{ if(this.worker===worker) finish(event.data); };
      worker.onerror=()=>{ if(this.worker===worker) finish(); };
      worker.postMessage({ data,direction,sun,intensity,radius:options.radius } satisfies BounceInput,[data.buffer]);
    } catch { finish(); }
  }
}
