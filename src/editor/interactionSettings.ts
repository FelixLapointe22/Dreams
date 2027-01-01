export const EDIT_QUALITY = ['fast', 'auto', 'full'] as const;
export type EditQuality = typeof EDIT_QUALITY[number];
export type WorkspaceProfile = 'classic' | 'tablet';
export const SETTINGS_KEY = 'splatshaper.controls.v1';
const switches = [
  'paletteRight', 'paletteFolded', 'showHints', 'showCursor', 'tabToPlay', 'constantRadius',
  'confirmPlacement', 'offsetAim', 'panWithFinger',
] as const;

/** Device choices belong to this workspace and never enter an exported scene. */
export class InteractionSettings {
  profile: WorkspaceProfile = 'classic';
  paletteRight = false;
  paletteFolded = false;
  sensitivity = 1;
  editQuality: EditQuality = 'auto';
  showHints = true;
  showCursor = true;
  tabToPlay = true;
  hasTouch = false;
  hasPen = false;
  constantRadius = false;
  touchProfile: 'auto' | 'draw' | 'view' = 'auto';
  dragPlane: 'floor' | 'height' | 'surface' | 'view' = 'floor';
  logicPlane: 'floor' | 'view' = 'floor';
  series: 'drag' | 'points' = 'drag';
  selectAfterPlacement = false;
  confirmPlacement = false;
  offsetAim = true;
  panWithFinger = false;

  get tablet(): boolean { return this.profile === 'tablet'; }

  get fingerMode(): 'draw' | 'view' {
    if (this.touchProfile !== 'auto') return this.touchProfile;
    return this.tablet || this.hasPen ? 'view' : 'draw';
  }

  chooseProfile(profile: WorkspaceProfile): void {
    if (profile === this.profile) return;
    this.profile = profile;
    this.touchProfile = 'auto';
  }

  /** Whitelist local choices. Contacts, detected hardware and placement
   * tools are transient. A corrupt or unavailable store is non-fatal. */
  restore(raw: string | null): void {
    if (!raw) return;
    try {
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      if (data.profile === 'tablet' || data.profile === 'classic') this.profile = data.profile;
      if (['draw', 'view', 'auto'].includes(data.touchProfile)) this.touchProfile = data.touchProfile;
      if (EDIT_QUALITY.includes(data.editQuality)) this.editQuality = data.editQuality;
      if (Number.isFinite(data.sensitivity) && data.sensitivity >= .5 && data.sensitivity <= 2) {
        this.sensitivity = data.sensitivity;
      }
      for (const key of switches) if (typeof data[key] === 'boolean') this[key] = data[key];
    } catch { /* Leave defaults available when local storage is malformed. */ }
  }

  preferences(): string {
    const { profile, touchProfile, sensitivity, editQuality } = this;
    return JSON.stringify({ profile, touchProfile, sensitivity, editQuality,
      ...Object.fromEntries(switches.map(key => [key, this[key]])),
    });
  }
}
