export type PadState = Pick<Gamepad, 'axes' | 'buttons'> & Partial<Pick<Gamepad, 'mapping' | 'connected'>>;
export type PadList = readonly (PadState | null)[];

/** Poll every frame. Safari lists a pad only after its first button press and
 * may give it another slot when it reconnects. An embedding page can also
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
  return pad.buttons.some(button => button?.pressed) || pad.axes.some(value => Math.abs(value) > DEAD_ZONE);
}

/** On iPad, remotes and other accessories can sit in the first slot with an
 * unknown layout. A controller with the standard layout always goes first.
 * With several of them, follow the one in use rather than an idle first slot. */
export function standardPad(pads: PadList): PadState | undefined {
  const standard = pads.filter(pad => pad !== null && pad?.mapping === 'standard' && pad.connected !== false) as PadState[];
  return standard.find(inUse) ?? standard[0];
}

export function playPad(pads: PadList): PadState | undefined {
  return standardPad(pads) ?? pads.find(pad => pad && pad.connected !== false) ?? undefined;
}
