import { Matrix4, Quaternion, Vector3 } from 'three';
import { Field } from '../splats/layout.ts';
import { SPLAT_STRIDE, type Point3, type SplatBufferChunk } from '../types.ts';

export type SplatFormat = 'ply' | 'splat';
export const SH_C0 = 0.28209479177387814;
export const SPLAT_BYTES = 32;

export interface BakeLighting {
  direction: Point3;
  sun: Point3;
  sky: Point3;
  ground: Point3;
  intensity: number;
}

const fields = [
  'x', 'y', 'z', 'nx', 'ny', 'nz', 'f_dc_0', 'f_dc_1', 'f_dc_2', 'opacity',
  'scale_0', 'scale_1', 'scale_2', 'rot_0', 'rot_1', 'rot_2', 'rot_3',
];

function plyHeader(count: number): Uint8Array {
  return new TextEncoder().encode([
    'ply', 'format binary_little_endian 1.0', 'comment SplatShaper 3DGS SH0',
    'element vertex ' + count, ...fields.map(key => 'property float ' + key), 'end_header', '',
  ].join('\n'));
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const byte = (n: number) => Math.min(255, Math.max(0, Math.round(n)));

/** Encode the unsorted world-space splats. Only view-independent light belongs in SH0. */
export function encodeSplats(
  { count, data }: SplatBufferChunk, format: SplatFormat, light?: BakeLighting
): ArrayBuffer {
  if (!count || count * SPLAT_STRIDE !== data.length) throw new Error('Aucun splat à exporter.');
  const ply = format === 'ply';
  const header = ply ? plyHeader(count) : new Uint8Array();
  const stride = ply ? fields.length * 4 : SPLAT_BYTES;
  const buffer = new ArrayBuffer(header.length + count * stride);
  new Uint8Array(buffer).set(header);
  const out = new DataView(buffer, header.length);
  const u = new Vector3(), v = new Vector3(), n = new Vector3();
  const frame = new Matrix4(), q = new Quaternion();
  const rgb = [0, 0, 0];
  const sun = light && new Vector3(...light.direction);

  for (let i = 0; i < count; i++) {
    const src = i * SPLAT_STRIDE, dst = i * stride;
    u.fromArray(data, src + Field.ux);
    v.fromArray(data, src + Field.vx);
    // Stretch can skew a pair of tangents. PLY and SPLAT store an orthogonal
    // frame, so diagonalize its 2D Gram matrix without changing U Uᵀ + V Vᵀ.
    const uu = u.lengthSq(), vv = v.lengthSq(), uv = u.dot(v);
    if (uv * uv > 1e-12 * uu * vv && uv * uv < (1 - 1e-12) * uu * vv) {
      const angle = .5 * Math.atan2(2 * uv, uu - vv);
      const c = Math.cos(angle), s = Math.sin(angle);
      n.copy(u);
      u.multiplyScalar(c).addScaledVector(v, s);
      v.multiplyScalar(c).addScaledVector(n, -s);
    }
    const sx = Math.max(1e-8, u.length());
    const sy = Math.max(1e-8, v.length());
    const sz = Math.max(1e-8, data[src + Field.thickness] * Math.min(sx, sy));
    // Keep a finite basis even for malformed or parallel tangents.
    if (u.lengthSq() < 1e-20) u.set(1, 0, 0);
    u.normalize();
    v.addScaledVector(u, -v.dot(u));
    if (v.lengthSq() < 1e-20) {
      if (Math.abs(u.y) < 0.9) v.set(0, 1, 0);
      else v.set(1, 0, 0);
      v.addScaledVector(u, -v.dot(u));
    }
    v.normalize();
    n.crossVectors(u, v).normalize();
    q.setFromRotationMatrix(frame.makeBasis(u, v, n)).normalize();

    const alpha = clamp(data[src + Field.opacity]);
    const hemi = 0.5 + 0.5 * n.y;
    const wrap = 0.32 + 0.6 * clamp(-data[src + Field.waxMetal]);
    const diffuse = light && sun ? clamp((n.dot(sun) + wrap) / (1 + wrap)) * light.intensity * 0.88 : 0;
    for (let k = 0; k < 3; k++) {
      out.setFloat32(dst + k * 4, data[src + Field.x + k], true);
      let value = data[src + Field.red + k];
      if (light) {
        const ambient = (light.ground[k] * (1 - hemi) + light.sky[k] * hemi) * 0.55;
        value *= ambient + light.sun[k] * diffuse + 1.85 * data[src + Field.glow];
      }
      rgb[k] = clamp(value);
    }

    if (ply) {
      const a = Math.max(0.01, Math.min(0.99, alpha));
      out.setFloat32(dst + 12, n.x, true);
      out.setFloat32(dst + 16, n.y, true);
      out.setFloat32(dst + 20, n.z, true);
      for (let k = 0; k < 3; k++) out.setFloat32(dst + 24 + 4 * k, (rgb[k] - 0.5) / SH_C0, true);
      out.setFloat32(dst + 36, Math.log(a / (1 - a)), true);
      out.setFloat32(dst + 40, Math.log(sx), true);
      out.setFloat32(dst + 44, Math.log(sy), true);
      out.setFloat32(dst + 48, Math.log(sz), true);
      out.setFloat32(dst + 52, q.w, true);
      out.setFloat32(dst + 56, q.x, true);
      out.setFloat32(dst + 60, q.y, true);
      out.setFloat32(dst + 64, q.z, true);
    } else {
      out.setFloat32(dst + 12, sx, true);
      out.setFloat32(dst + 16, sy, true);
      out.setFloat32(dst + 20, sz, true);
      for (let k = 0; k < 3; k++) out.setUint8(dst + 24 + k, byte(rgb[k] * 255));
      out.setUint8(dst + 27, byte(alpha * 255));
      out.setUint8(dst + 28, byte(128 + 128 * q.w));
      out.setUint8(dst + 29, byte(128 + 128 * q.x));
      out.setUint8(dst + 30, byte(128 + 128 * q.y));
      out.setUint8(dst + 31, byte(128 + 128 * q.z));
    }
  }
  return buffer;
}
