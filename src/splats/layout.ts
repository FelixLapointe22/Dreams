/**
 * Float offsets in a single CPU/GPU record. This is also the persisted scan
 * format in JSON v4. Changing it requires a new encoding and a migration.
 * External PLY and 32-byte SPLAT records have their own formats.
 */
export const SCAN_ENCODING = 'splatshaper-f32-v1';
// Flags belong only to transient draw indices. Even a 16,384² RGBA atlas
// fits in 26 index bits. Slot zero means that the record is already in world space.
export const INDEX_BITS = 26;
export const INDEX_MASK = (1 << INDEX_BITS) - 1;
// One five-bit field is shared by the selection preview and playback.
// Value 31 is the preview. Bit 31 remains independent for group isolation.
export const POSE_MASK = 31;
export const MOTION_SLOTS = POSE_MASK - 1;
export const PREVIEW_FLAG = POSE_MASK << INDEX_BITS;
export const MUTED_FLAG = 0x80000000;
// The editor reuses the playback field. 1–3 thin surfaces by powers
// of two. Ribbons have only a half-rate mode, along the stroke tangent.
export const FADING_DETAIL = 4;
export const RIBBON_DETAIL = 5;
export function detailShift(level: number) { return level === RIBBON_DETAIL ? 1 : level; }
// Imported surface patches have smooth shading, separate from paint styles.
export const SURFACE_PROFILE = 5;
export const Field = {
  // In the live clone layer only, negative opacity marks a reflection receiver
  // and the effect ID's fractional part stores a quarter of its intensity.
  x: 0, y: 1, z: 2, opacity: 3,
  ux: 4, uy: 5, uz: 6, profile: 7,
  // Only generated round, static sculpt patches may reuse their otherwise
  // unused seed for negative curvature. Stored scan seeds are unchanged.
  vx: 8, vy: 9, vz: 10, seed: 11,
  red: 12, green: 13, blue: 14, roughness: 15,
  glow: 16, thickness: 17, waxMetal: 18, hueCycle: 19,
  effect: 20, effectAmount: 21,
} as const;
export const SPLAT_STRIDE = Field.effectAmount + 1;

export function vectorLength(data: Float32Array, offset: number): number {
  return Math.hypot(data[offset], data[offset + 1], data[offset + 2]);
}

// Two records share 11 RGBA32F texels. Small scenes fit even a 2048²
// WebGL 2 texture. Widen the atlas as it grows to avoid a very tall texture.
export const SPLATS_PER_ROW = 256;
export function atlasRowSize(count: number): number {
  if (count <= 524_288) return SPLATS_PER_ROW;
  const multiple = Math.max(1, Math.ceil(Math.sqrt(count / (SPLAT_STRIDE / 4)) / SPLATS_PER_ROW));
  return SPLATS_PER_ROW * multiple;
}
/** Preview the exact worker result as a GPU texture. Pad only the backing
 * buffer to a whole row, and keep the logical view tight for JSON and edits. */
export function scanData(count: number): Float32Array {
  const row = atlasRowSize(count);
  const capacity = Math.ceil(count / row) * row;
  return new Float32Array(capacity * SPLAT_STRIDE).subarray(0, count * SPLAT_STRIDE);
}
