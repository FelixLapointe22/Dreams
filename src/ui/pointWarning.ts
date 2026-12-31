/** A performance guide, independent of the capacity of the atlas and of
 * the import budget. Do not include the marker or transient particles. */
export const RECOMMENDED_POINTS = 1_000_000;

export function pointWarning(total: number): string {
  if (total > RECOMMENDED_POINTS) return 'Au-delà de 1 M';
  return total >= 800_000 ? 'Scène dense' : '';
}
