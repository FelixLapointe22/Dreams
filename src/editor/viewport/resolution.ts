// Calibration point for pixel cost, independent of any authoring budget.
const DENSE_REFERENCE = 500_000;

// Separately budget the dense scene and the area of overlapping quads.
// These are pixel costs, independent of the number of authored splats.
const DENSE_PIXELS = 2_700_000;
const COVERED_PIXELS = 610_000_000;
const MIN_PIXELS = 640_000;

export function drawingRatio(
  width: number, height: number, deviceRatio: number, count: number, coverage: number, current = 0,
): number {
  const area = width * height;
  const byCount = Math.max(MIN_PIXELS, DENSE_PIXELS * DENSE_REFERENCE / Math.max(1, count));
  // Small 1x viewports have headroom for smoother guide lines without MSAA.
  const guides = Math.min(1.5, Math.sqrt(DENSE_PIXELS / area), Math.sqrt(120_000 / Math.max(1, count)));
  const preferred = Math.min(Math.max(deviceRatio, guides), 2, Math.sqrt(byCount / area));
  const byFill = Math.max(MIN_PIXELS, COVERED_PIXELS / Math.max(1, coverage));
  const available = Math.sqrt(byFill / area);

  // Buffer allocation is expensive during a zoom. Leave headroom after
  // stepping down and wait for a clear gain before stepping back up.
  if (current > 0 && current <= preferred * 1.05 && current <= available * 1.12 &&
      (current >= preferred * 0.97 || current >= available * 0.78)) return current;
  return preferred <= available ? preferred : Math.max(Math.sqrt(MIN_PIXELS / area), available * 0.9);
}
