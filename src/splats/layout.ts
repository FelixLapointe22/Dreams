/**
 * Float offsets in a single CPU/GPU record. This is also the persisted scan
 * format in JSON v4. Changing it requires a new encoding and a migration.
 * External PLY and 32-byte SPLAT records have their own formats.
 */
export const SCAN_ENCODING = 'splatshaper-f32-v1';
// Editor-only flag on a draw index. It never enters a stored splat record.
export const PREVIEW_FLAG = 1 << 30;
// Imported surface patches have smooth shading, separate from paint styles.
export const SURFACE_PROFILE = 5;
export const Field = {
  x: 0, y: 1, z: 2, opacity: 3,
  ux: 4, uy: 5, uz: 6, profile: 7,
  vx: 8, vy: 9, vz: 10, seed: 11,
  red: 12, green: 13, blue: 14, roughness: 15,
  glow: 16, thickness: 17, waxMetal: 18, hueCycle: 19,
  effect: 20, effectAmount: 21,
} as const;
export const SPLAT_STRIDE = Field.effectAmount + 1;

export function vectorLength(data: Float32Array, offset: number): number {
  return Math.hypot(data[offset], data[offset + 1], data[offset + 2]);
}

// Two records share 11 RGBA32F texels. Even the rounded capacity of 524288
// records fits in 1408 × 2048 texels, within the WebGL 2 minimum (2048²).
export const SPLATS_PER_ROW = 256;
/** Preview the exact worker result as a GPU texture. Pad only the backing
 * buffer to a whole row, and keep the logical view tight for JSON and edits. */
export function scanData(count: number): Float32Array {
  const capacity = Math.ceil(count / SPLATS_PER_ROW) * SPLATS_PER_ROW;
  return new Float32Array(capacity * SPLAT_STRIDE).subarray(0, count * SPLAT_STRIDE);
}
