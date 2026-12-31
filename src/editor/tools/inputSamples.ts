import type { InteractionSettings } from '../interactionSettings.ts';

export const MIN_PEN_PRESSURE = .15;

/** Freeze the pressure response at contact. Zero means use the palette value.
 * A pen reporting a single 0.5 sample may still support pressure. */
export function pressureCurve(settings: InteractionSettings, pointer: string): number {
  return pointer === 'pen' && !settings.constantRadius ? 1 / settings.sensitivity : 0;
}

export function pressureAt(raw: number, curve: number, previous = 1): number {
  if (!curve) return 1;
  // Hover and lift report zero. Hover uses the nominal size, while release
  // keeps the previous in-contact value even when its position is new.
  return raw > 0 ? Math.max(MIN_PEN_PRESSURE, Math.min(1, raw) ** curve) : previous;
}

/** Some engines include the dispatching event in the coalesced list,
 * others stop a sample earlier. Never discard a reported bend or endpoint. */
export function motionSamples(event: PointerEvent): readonly PointerEvent[] {
  const samples = event.getCoalescedEvents?.();
  if (!samples?.length) return [event];
  const last = samples[samples.length - 1];
  if (last.clientX === event.clientX && last.clientY === event.clientY && last.pressure === event.pressure) return samples;
  return [...samples, event];
}
