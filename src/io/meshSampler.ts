import { MathUtils, ShapeUtils, Vector2 } from 'three';
import { Field, scanData, SPLAT_STRIDE } from '../splats/layout.ts';
import type { Point3 } from '../types.ts';
import { buildScanAsset } from './scanCollision.ts';
import { jitter, writePatch } from './scanSurface.ts';
import type { ImportedScan } from './splatImporter.ts';
import type { SplatColumns } from './splatReader.ts';

type Triangle = (a: number, b: number, c: number) => void;

/** Drop the dominant normal axis for polygon triangulation. A triangle fan
 * would incorrectly cover the missing region in a concave face. */
function polygon(ids: readonly number[], pos: Float32Array, visit: Triangle): void {
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < ids.length; i++) {
    const a = 3 * ids[i], b = 3 * ids[(i + 1) % ids.length];
    x += (pos[a + 1] - pos[b + 1]) * (pos[a + 2] + pos[b + 2]);
    y += (pos[a + 2] - pos[b + 2]) * (pos[a] + pos[b]);
    z += (pos[a] - pos[b]) * (pos[a + 1] + pos[b + 1]);
  }
  const axis = Math.abs(x) > Math.abs(y) ? (Math.abs(x) > Math.abs(z) ? 0 : 2) : (Math.abs(y) > Math.abs(z) ? 1 : 2);
  const u = (axis + 1) % 3, v = (axis + 2) % 3;
  const contour = ids.map(i => new Vector2(pos[i * 3 + u], pos[i * 3 + v]));
  const reverse = ShapeUtils.isClockWise(contour);
  for (const [a, b, c] of ShapeUtils.triangulateShape(contour, [])) {
    visit(ids[a], ids[reverse ? c : b], ids[reverse ? b : c]);
  }
}

const linear = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
});

/** A mesh is a surface, not a set of disconnected vertices. Sampling passes
 * share packed vertex attributes. Even a mesh of several million faces never
 * needs a second copy of its connectivity in memory. */
export function sampleMesh(records: SplatColumns, name: string, count: number, fit: boolean): ImportedScan {
  const n = records.count;
  const pos = new Float32Array(n * 3);
  const rgba = new Uint8ClampedArray(n * 4);
  const normals = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    records.select(i);
    for (let k = 0; k < 3; k++) {
      const x = records.position[k](i), c = records.color[k](i);
      if (!Number.isFinite(x) || Math.abs(x) > 1e12 || !Number.isFinite(c)) throw new Error('Sommet du maillage invalide.');
      pos[3 * i + k] = x;
      rgba[4 * i + k] = c * 255;
      if (records.normal) {
        const value = records.normal[k](i);
        if (!Number.isFinite(value) || Math.abs(value) > 1e12) throw new Error('Normale du maillage invalide.');
        normals[3 * i + k] = value;
      }
    }
    rgba[4 * i + 3] = records.opacity(i) * 255;
  }
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let nx = 0, ny = 0, nz = 0;
  function area(a: number, b: number, c: number): number {
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    nx = uy * vz - uz * vy;
    ny = uz * vx - ux * vz;
    nz = ux * vy - uy * vx;
    return .5 * Math.sqrt(nx * nx + ny * ny + nz * nz);
  }
  function addVertex(a: number): void {
    if (!records.normal) {
      normals[a] += nx;
      normals[a + 1] += ny;
      normals[a + 2] += nz;
    }
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], pos[a + k]);
      max[k] = Math.max(max[k], pos[a + k]);
    }
  }
  function triangles(visit: Triangle): void {
    records.visitFaces!(face => {
      if (face.length === 3) visit(face[0], face[1], face[2]);
      else polygon(face, pos, visit);
    });
  }

  let total = 0;
  triangles((i, j, k) => {
    const a = 3 * i, b = 3 * j, c = 3 * k;
    const weight = area(a, b, c);
    if (!weight) return;
    total += weight;
    addVertex(a);
    addVertex(b);
    addVertex(c);
  });
  if (!(total > 0)) throw new Error('Les faces ne forment aucune surface.');
  for (let i = 0; i < normals.length; i += 3) {
    const length = Math.sqrt(normals[i] ** 2 + normals[i + 1] ** 2 + normals[i + 2] ** 2);
    if (!length) continue;
    normals[i] /= length;
    normals[i + 1] /= length;
    normals[i + 2] /= length;
  }

  const pivot = min.map((v, k) => (max[k] + v) / 2) as Point3;
  const extent = Math.max(...max.map((v, k) => v - min[k]));
  const factor = fit ? 2.4 / extent : 1;
  const data = scanData(count);
  // Use more, smaller patches on tight curves. A constant footprint
  // blurs slim railings and makes round window frames look like beads.
  // On planar meshes the original area distribution is unchanged.
  const spacing2 = total / count;
  function curvature(a: number, b: number) {
    const length2 = (pos[a] - pos[b]) ** 2 + (pos[a + 1] - pos[b + 1]) ** 2 + (pos[a + 2] - pos[b + 2]) ** 2;
    if (!length2) return 0;
    const change2 = (normals[a] - normals[b]) ** 2 + (normals[a + 1] - normals[b + 1]) ** 2 +
      (normals[a + 2] - normals[b + 2]) ** 2;
    return change2 / length2;
  }
  function density(a: number, b: number, c: number) {
    if (!records.normal) return 1;
    return 1 + Math.min(5, 3 * spacing2 * Math.max(curvature(a, b), curvature(b, c), curvature(c, a)));
  }
  if (records.normal) {
    total = 0;
    triangles((i, j, k) => {
      const a = 3 * i, b = 3 * j, c = 3 * k;
      total += area(a, b, c) * density(a, b, c);
    });
  }
  const interval = total / count;
  const footprint = Math.sqrt(interval) * factor * 1.78;
  let sum = 0, sample = 0, next = jitter(0) * interval;
  triangles((i, j, k) => {
    if (sample === count) return;
    const a = 3 * i, b = 3 * j, c = 3 * k;
    const weight = area(a, b, c);
    if (!weight) return;
    const refinement = density(a, b, c);
    sum += weight * refinement;
    if (sum < next) return;
    const radius = footprint / Math.sqrt(refinement);
    // Interpolate normals on curved surfaces but retain hard creases.
    nx /= weight * 2;
    ny /= weight * 2;
    nz /= weight * 2;
    while (sample < count && next <= sum) {
      const p = sample * SPLAT_STRIDE;
      // A low-discrepancy 2D sequence also distributes many points inside
      // one wide triangle, where independent random samples tend to clump.
      const r = Math.sqrt((.5 + sample * .7548776662466927) % 1);
      const u = 1 - r, v = r * ((.5 + sample * .5698402909980532) % 1), w = r - v;
      for (let d = 0; d < 3; d++) {
        data[p + d] = (u * pos[a + d] + v * pos[b + d] + w * pos[c + d] - pivot[d]) * factor;
        data[p + Field.red + d] = u * linear[rgba[i * 4 + d]] + v * linear[rgba[j * 4 + d]] + w * linear[rgba[k * 4 + d]];
      }
      data[p + Field.opacity] = (u * rgba[i * 4 + 3] + v * rgba[j * 4 + 3] + w * rgba[k * 4 + 3]) / 255;
      data[p + Field.seed] = jitter(sample);
      const x = u * normals[a] + v * normals[b] + w * normals[c];
      const y = u * normals[a + 1] + v * normals[b + 1] + w * normals[c + 1];
      const z = u * normals[a + 2] + v * normals[b + 2] + w * normals[c + 2];
      if (x * nx + y * ny + z * nz > .6) writePatch(data, p, x, y, z, radius);
      else writePatch(data, p, nx, ny, nz, radius);
      sample++;
      next = (sample + jitter(sample)) * interval;
    }
  });
  if (sample !== count) throw new Error('Échantillonnage du maillage incomplet.');
  const asset = buildScanAsset({
    id: `scan-${MathUtils.generateUUID()}`, name, sourceCount: records.sourceCount, sourceFaces: records.faceCount, data,
  });
  return { asset, position: fit ? [0, (pivot[1] - min[1]) * factor, 0] : pivot };
}
