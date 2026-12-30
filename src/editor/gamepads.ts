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

/** On iPad, remotes and other accessories can sit in the first slot with an
 * unknown layout. A controller with the standard layout always goes first. */
export function standardPad(pads: PadList): PadState | undefined {
  return pads.find(pad => pad?.mapping === 'standard' && pad.connected !== false) ?? undefined;
}

export function playPad(pads: PadList): PadState | undefined {
  return standardPad(pads) ?? pads.find(pad => pad && pad.connected !== false) ?? undefined;
}
