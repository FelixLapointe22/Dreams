import { MathUtils, Vector3 } from 'three';
import type { PaintStroke } from '../types.ts';
import { Field, SPLAT_STRIDE } from './layout.ts';
import { writePaintSplats } from './paintSplats.ts';

const packed = new WeakMap<PaintStroke,{ index: number; data:Float32Array }>();
export function ribbonData(stroke: PaintStroke,index: number) {
  const cached=packed.get(stroke);
  if (cached && cached.index===index && cached.data.length===stroke.samples.length*SPLAT_STRIDE) return cached.data;
  const data=new Float32Array(stroke.samples.length*SPLAT_STRIDE);
  writePaintSplats(data,0,stroke.samples.length,[stroke],null,undefined,index);
  packed.set(stroke,{index,data});
  return data;
}

const fract = (x:number) => x-Math.floor(x);
const u=new Vector3(), v=new Vector3(), delta=new Vector3();

/** Evaluate the centre at the last displayed instant. Keep the authoring
 * position and arc length on the undeformed ribbon for future playback. */
export function poseAt(data:Float32Array, i:number,time:number,wind:number,point:Vector3) {
  const offset=i*SPLAT_STRIDE;
  point.fromArray(data,offset);
  u.fromArray(data,offset+Field.ux);
  v.fromArray(data,offset+Field.vx);
  const ru=u.length(), rv=v.length();
  let opacity=data[offset+Field.opacity];
  const amount=data[offset+Field.effectAmount], seed=data[offset+Field.seed];
  if (amount>.001) {
    u.normalize(); v.normalize();
    switch(data[offset+Field.effect]) {
      case 1: {
        const phase=time*(2+.9*wind)+point.x*1.45+point.z*1.15+seed*3.8;
        const gust=(Math.sin(phase)+.45*Math.sin(phase*2.1+1.3))*amount*(.45+.65*wind);
        point.addScaledVector(delta.set(.82,.14*Math.sin(phase*1.5),.55),gust*rv*.55*.45);
        break;
      }
      case 2: {
        const tick=Math.floor(time*11+seed*23);
        const a=fract(Math.sin(tick*12.9898+seed*78.233)*43758.5453)-.5;
        const b=fract(Math.sin(tick*39.346+seed*19.17)*24634.6345)-.5;
        point.addScaledVector(u,a*ru*.42*amount).addScaledVector(v,b*ru*.42*amount);
        break;
      }
      case 3: {
        const life=fract(time*(.55+.75*amount)+seed);
        point.addScaledVector(v.y>.15?v.negate():u,(life-.45)*rv*2.8*(.5+.7*amount));
        opacity*=MathUtils.smoothstep(life,0,.22)*(1-MathUtils.smoothstep(life,.76,1));
        break;
      }
      case 4: {
        const life=fract(time*(.42+.58*amount)+seed), a=life*5.2+seed*6.2831;
        point.addScaledVector(delta.set(Math.sin(a)*.16*(.5+wind*.5),life*.92,Math.cos(a*.9)*.16),amount*(.6+rv*2.2));
        opacity*=Math.sin(life*Math.PI)*(1-life*.32);
        break;
      }
      case 5:
        point.addScaledVector(delta.crossVectors(u,v).normalize(),Math.sin(time*3.1+seed*6.2831)*ru*.36*amount);
    }
  }
  return opacity>.04 ? Math.max(ru,rv) : 0;
}
