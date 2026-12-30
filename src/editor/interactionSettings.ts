/** Device choices belong to this workspace and never enter an exported scene. */
export class InteractionSettings {
  paletteRight = false;
  showHints = true;
  showCursor = true;
  tabToPlay = true;
  hasTouch = false;
  hasPen = false;
  constantRadius = false;
  touchProfile: 'auto' | 'draw' | 'view' = 'auto';
  dragPlane: 'floor' | 'height' | 'surface' | 'view' = 'floor';
  series: 'drag' | 'points' = 'drag';
  selectAfterPlacement = false;
  confirmPlacement = false;
  offsetAim = true;
  panWithFinger = false;

  get fingerMode(): 'draw' | 'view' {
    return this.touchProfile === 'auto' ? this.hasPen ? 'view' : 'draw' : this.touchProfile;
  }
}
