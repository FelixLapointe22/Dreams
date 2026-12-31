import type { Point3 } from '../types.ts';
import { Field as F, SPLAT_STRIDE as stride, SURFACE_PROFILE } from './layout.ts';

export interface BounceInput {
  data: Float32Array;
  direction: Point3;
  sun: Point3;
  intensity: number;
  radius: number;
}
export interface BounceResult {
  rgba: Uint8Array;
  normals: Uint8Array;
  min: Point3;
  size: Point3;
  step: number;
  occupied: number;
}

const directions: Point3[] = Array.from({length:56},(_,i)=>{
  const a=i*2.39996323, y=(i+.5)/28-1, r=Math.sqrt(1-y*y);
  return [r*Math.cos(a),y,r*Math.sin(a)];
});

// An occupied cell represents one area element regardless of how many
// overlapping splats cover it. Thin double walls remain blockers even when
// their normals cancel and neither side can safely donate or receive.
export function buildBounce({data,direction,sun,intensity,radius}: BounceInput, minimum=.2): BounceResult | undefined {
  if (!intensity || !data.length) return;
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
  // Reflective copies pack their strength in the opacity sign and fractional effect ID.
  const usable = (i:number) => Math.abs(data[i+F.opacity])>.48 && (!Math.round(data[i+F.effect]) || !data[i+F.effectAmount]);
  for (let i=0;i<data.length;i+=stride) {
    if (!usable(i)) continue;
    const x=data[i],y=data[i+1],z=data[i+2];
    x0=Math.min(x0,x); y0=Math.min(y0,y); z0=Math.min(z0,z);
    x1=Math.max(x1,x); y1=Math.max(y1,y); z1=Math.max(z1,z);
  }
  if (!Number.isFinite(x0)) return;
  const step=Math.max(minimum,(x1-x0)/244,(y1-y0)/244,(z1-z0)/244,
    Math.cbrt((x1-x0)*(y1-y0)*(z1-z0)/2450000));
  if (step>.55) return;
  // Keep planes at zero near a voxel centre, including both disk faces.
  const min:Point3=[x0,y0,z0].map(n=>(Math.floor(n/step)-1.5)*step) as Point3;
  const [w,h,d]=[x1,y1,z1].map((n,i)=>Math.ceil((n-min[i])/step)+1);
  const total=w*h*d, wh=w*h;
  const index=new Uint32Array(total);
  const limit=130000;
  const cells=new Float32Array(Math.min(total+1,limit+2)*8);
  const occupied:number[]=[];
  const add=(x:number,y:number,z:number, nx:number,ny:number,nz:number, i:number,area:number)=>{
    const a=Math.floor((x-min[0])/step), b=Math.floor((y-min[1])/step), c=Math.floor((z-min[2])/step);
    if (a<0||a>=w||b<0||b>=h||c<0||c>=d) return;
    const pos=a+w*b+wh*c;
    const id=index[pos] || (index[pos]=occupied.push(pos)*8);
    const energy=area*(1-Math.max(0,data[i+F.waxMetal]));
    cells[id]+=nx*area; cells[id+1]+=ny*area; cells[id+2]+=nz*area;
    cells[id+3]+=data[i+F.red]*energy;
    cells[id+4]+=data[i+F.green]*energy;
    cells[id+5]+=data[i+F.blue]*energy;
    cells[id+6]+=area;
  };
  for(let i=0;i<data.length;i+=stride) {
    if (!usable(i)) continue;
    if (occupied.length>=limit-630) {
      if (step>=.54) return;
      return buildBounce({data,direction,sun,intensity,radius},Math.min(.54,step*1.5));
    }
    const ux=data[i+4], uy=data[i+5], uz=data[i+6], vx=data[i+8], vy=data[i+9], vz=data[i+10];
    const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
    const area=Math.hypot(nx,ny,nz);
    if (area<1e-10) continue;
    const x=data[i],y=data[i+1],z=data[i+2];
    if (data[i+F.profile]===SURFACE_PROFILE && area>step*step) {
      // Export samples of the analytic disk are much wider than the grid.
      const r=Math.min(12,Math.ceil(Math.sqrt(area)/step));
      for(let a=-r;a<=r;a++) for(let b=-r;b<=r;b++) {
        if (a*a+b*b>r*r) continue;
        const s=a*.59/r,t=b*.59/r;
        add(x+s*ux+t*vx,y+s*uy+t*vy,z+s*uz+t*vz,nx/area,ny/area,nz/area,i,step*step);
      }
    } else add(x,y,z,nx/area,ny/area,nz/area,i,Math.min(area,step*step));
  }
  const rgba=new Uint8Array(total*4), normals=new Uint8Array(total*4);
  // Exact traversal from cell centres. Stop at the first occupied cell,
  // including an unlit back face or an off-screen obstruction.
  function first(pos:number,dir:Point3,reach:number) {
    let a=pos%w, b=Math.floor(pos/w)%h, c=Math.floor(pos/wh);
    const sx=Math.sign(dir[0]), sy=Math.sign(dir[1]), sz=Math.sign(dir[2]);
    const dx=1/Math.abs(dir[0]),dy=1/Math.abs(dir[1]),dz=1/Math.abs(dir[2]);
    let tx=.5*dx,ty=.5*dy,tz=.5*dz;
    for (;;) {
      const t=Math.min(tx,ty,tz);
      if (t>reach) return -1;
      if (tx===t) { a+=sx; tx+=dx; if(a<0||a>=w) return -1; }
      if (ty===t) { b+=sy; ty+=dy; if(b<0||b>=h) return -1; }
      if (tz===t) { c+=sz; tz+=dz; if(c<0||c>=d) return -1; }
      const p=a+w*b+wh*c;
      if (index[p]) return p;
    }
  }
  const dot=(id:number,v:Point3)=>cells[id]*v[0]+cells[id+1]*v[1]+cells[id+2]*v[2];
  for (const pos of occupied) {
    const id=index[pos], n=Math.hypot(cells[id],cells[id+1],cells[id+2]);
    if (n<.46*cells[id+6]) continue;
    for (let i=0;i<3;i++) {
      cells[id+i]/=n;
      normals[pos*4+i]=Math.round((cells[id+i]+1)*127.5);
    }
    normals[pos*4+3]=255;
    const cosine=dot(id,direction);
    if (cosine>0 && first(pos,direction,w+h+d)<0) {
      cells[id+7]=cosine*intensity/cells[id+6];
    }
  }
  for (const pos of occupied) {
    if (!normals[pos*4+3]) continue;
    const id=index[pos], a=pos%w, b=Math.floor(pos/w)%h, c=Math.floor(pos/wh);
    let r=0,g=0,blue=0;
    for(const dir of directions) {
      const incidence=dot(id,dir);
      if (incidence<=0) continue;
      const p=first(pos,dir,radius/step);
      if(p<0) continue;
      const q=index[p], factor=cells[q+7];
      if (!factor) continue;
      const facing=-dot(q,dir);
      if (facing<=0) continue;
      const distance=step*Math.hypot(p%w-a, Math.floor(p/w)%h-b, Math.floor(p/wh)-c);
      if (distance>=radius) continue;
      const gain=incidence*facing*factor*(1-distance/radius)*4/directions.length;
      r+=gain*cells[q+3]; g+=gain*cells[q+4]; blue+=gain*cells[q+5];
    }
    const j=pos*4;
    rgba[j]=Math.min(255,Math.round(255*r*sun[0]));
    rgba[j+1]=Math.min(255,Math.round(255*g*sun[1]));
    rgba[j+2]=Math.min(255,Math.round(255*blue*sun[2]));
    rgba[j+3]=255;
  }
  return {rgba,normals,min,size:[w,h,d],step,occupied:occupied.length};
}
