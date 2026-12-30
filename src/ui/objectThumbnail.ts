import { Color, Vector3 } from 'three';
import type { CompiledObject } from '../editor/objectGeometry';
import { Field, SPLAT_STRIDE, vectorLength } from '../splats/layout';

const images = new WeakMap<CompiledObject, HTMLCanvasElement>();

/** Small, deterministic orthographic view of the actual source. No scene
 * background, animation clock, selection outline or instance tint. */
export function objectThumbnail(object: CompiledObject): HTMLCanvasElement {
  const existing = images.get(object);
  if (existing) return existing;
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 120;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d')!;
  const data = object.localSplats, color = new Color();
  const forward = new Vector3(.56, .42, 1).normalize();
  const side = new Vector3(0, 1, 0).cross(forward).normalize();
  const up = forward.clone().cross(side);
  const point = new Vector3();
  let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity;
  const points = [];
  const stride = Math.max(1, Math.ceil(object.baseSplatCount / 14000));
  for (let i = 0; i < data.length; i += SPLAT_STRIDE * stride) {
    point.fromArray(data, i);
    const x = point.dot(side), y = point.dot(up), z = point.dot(forward);
    const radius = Math.max(.002, (vectorLength(data, i + Field.ux) + vectorLength(data, i + Field.vx)) * .5);
    points.push({ i, x, y, z, radius });
    left = Math.min(left, x - radius);
    right = Math.max(right, x + radius);
    bottom = Math.min(bottom, y - radius);
    top = Math.max(top, y + radius);
  }
  points.sort((a, b) => a.z - b.z);
  const u = Math.min(144 / (right - left), 107 / (top - bottom));
  const x0 = 80 - (right + left) * u / 2, y0 = 60 + (top + bottom) * u / 2;
  const size = Math.max(.1, object.blueprint.boundingRadius);
  for (const { i, x, y, z, radius } of points) {
    const light = Math.max(.24, .87 + (.4 * y - .31 * x + .34 * z) / size + data[i + Field.glow]);
    ctx.fillStyle = color.fromArray(data, i + Field.red).multiplyScalar(light).getStyle();
    ctx.globalAlpha = Math.min(1, data[i + Field.opacity] * 1.26);
    ctx.beginPath();
    ctx.arc(x0 + u * x, y0 - u * y, Math.max(1.9, u * radius * Math.sqrt(stride)), 0, 2 * Math.PI);
    ctx.fill();
  }
  images.set(object, canvas);
  return canvas;
}

export function thumbnailBlob(object: CompiledObject): Promise<Blob> {
  return new Promise((resolve, reject) => objectThumbnail(object).toBlob(
    blob => blob ? resolve(blob) : reject(new Error('Vignette indisponible.')), 'image/png'));
}
