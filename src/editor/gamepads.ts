export type PadState = Pick<Gamepad, 'axes' | 'buttons'> & Partial<Pick<Gamepad, 'mapping' | 'connected'>>;
export type PadList = readonly (PadState | null)[];

/** A gamepad may only appear after the first interaction and may return
 * in a different slot on reconnection. An embedding page can also
 * forbid access, which must not stop the rendering. */
export function readGamepads(): PadList {
  try {
    return navigator.getGamepads?.() ?? [];
  } catch {
    return [];
  }
}

export const DEAD_ZONE = .14;

function inUse(pad: PadState): boolean {
  return pad.buttons.some(button => button?.pressed || button?.value > DEAD_ZONE) ||
    pad.axes.some(value => Math.abs(value) > DEAD_ZONE);
}

/** On iPad, remotes and other accessories can sit in the first slot with an
 * unknown layout. A controller with the standard layout always goes first.
 * With several of them, follow the one in use rather than an idle first slot. */
export function standardPad(pads: PadList): PadState | undefined {
  let first: PadState | undefined;
  for (const pad of pads) {
    if (pad?.mapping !== 'standard' || pad.connected === false) continue;
    if (inUse(pad)) return pad;
    first ??= pad;
  }
  return first;
}

export function playPad(pads: PadList): PadState | undefined {
  return standardPad(pads) ?? pads.find(pad => pad && pad.connected !== false) ?? undefined;
}
