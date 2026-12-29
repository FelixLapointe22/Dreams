import './style.css';
import { ELEMENT_CATALOG } from './editor/assemblySystem';
import { DreamsEditorController } from './editor/editorController';
import { SCENE_PRESETS } from './editor/presets';
import {
  SPLAT_EFFECTS,
  SPLAT_PROFILES,
  type EditorMode,
  type ElementCatalogId,
  type PrimitiveType,
  type SkyThemeId,
  type SplatEffectId,
  type SplatProfileId,
} from './types';

const ARTIST_SWATCHES = [
  { hex: '#d47c4b', name: 'Terracotta' },
  { hex: '#e2a857', name: 'Ocre Doré' },
  { hex: '#dfd3c3', name: 'Argile Ivoire' },
  { hex: '#4f9d59', name: 'Mousse Clairière' },
  { hex: '#388e84', name: 'Sauge Profonde' },
  { hex: '#4a86b8', name: 'Azur Céleste' },
  { hex: '#c8523b', name: 'Braise Corail' },
  { hex: '#6e5243', name: 'Écorce Brune' },
  { hex: '#8c96a0', name: 'Acier Poli' },
];

const PROFILE_SVGS: Record<SplatProfileId, string> = {
  0: `<svg viewBox="0 0 20 20"><defs><radialGradient id="g0"><stop offset="0%" stop-color="#f4a261"/><stop offset="100%" stop-color="#f4a261" stop-opacity="0"/></radialGradient></defs><circle cx="10" cy="10" r="8" fill="url(#g0)"/></svg>`,
  1: `<svg viewBox="0 0 20 20"><rect x="3" y="5" width="14" height="10" rx="4.5" fill="#e9c46a" opacity="0.9"/><path d="M5 8.5h10M5 11.5h10" stroke="#1b1917" stroke-width="1" opacity="0.35"/></svg>`,
  2: `<svg viewBox="0 0 20 20"><path d="M10 2C12.2 8 12.8 13 12.5 18H7.5C7.2 13 7.8 8 10 2Z" fill="#52b788"/></svg>`,
  3: `<svg viewBox="0 0 20 20"><rect x="4" y="4" width="12" height="12" rx="1.2" fill="#e5dcd0"/></svg>`,
  4: `<svg viewBox="0 0 20 20"><circle cx="8" cy="8.5" r="4.2" fill="#74c69d" opacity="0.85"/><circle cx="12.8" cy="9.5" r="3.6" fill="#95d5b2" opacity="0.85"/><circle cx="9.8" cy="13" r="3.4" fill="#52b788" opacity="0.85"/></svg>`,
};

const EFFECT_SVGS: Record<SplatEffectId, string> = {
  0: `<svg viewBox="0 0 20 20" fill="none" stroke="#9aa0a6" stroke-width="1.6"><circle cx="10" cy="10" r="5.5"/></svg>`,
  1: `<svg viewBox="0 0 20 20" fill="none" stroke="#72efdd" stroke-width="1.7"><path d="M3 12c2-3 4.5-3 7 0s5 3 7 0" stroke-linecap="round"/></svg>`,
  2: `<svg viewBox="0 0 20 20" fill="none" stroke="#f4a261" stroke-width="1.6"><path d="M5 10l2-4 3 8 3-6 2 2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  3: `<svg viewBox="0 0 20 20" fill="none" stroke="#56cfe1" stroke-width="1.7"><path d="M4 6h9m0 0-2.5-2.5M13 6l-2.5 2.5M4 13h11m0 0-2.5-2.5M15 13l-2.5 2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  4: `<svg viewBox="0 0 20 20" fill="none" stroke="#ff9f1c" stroke-width="1.7"><path d="M7 16c0-3 2-4 2-7m4 7c0-2.5 1.5-3.5 1.5-6" stroke-linecap="round"/><circle cx="9" cy="5" r="1" fill="#ff9f1c"/></svg>`,
  5: `<svg viewBox="0 0 20 20" fill="none" stroke="#e9c46a" stroke-width="1.6"><circle cx="10" cy="10" r="3.2"/><circle cx="10" cy="10" r="6.8" stroke-dasharray="2.5 2.5"/></svg>`,
};

const BLUEPRINT_SVGS: Record<ElementCatalogId, string> = {
  'floating-pad': `<svg viewBox="0 0 20 20" fill="none" stroke="#95d5b2" stroke-width="1.6"><ellipse cx="10" cy="8.5" rx="6.5" ry="2.8"/><path d="M4.5 9.5c1.5 3.5 3.5 5 5.5 5s4-1.5 5.5-5"/></svg>`,
  'stone-pillar': `<svg viewBox="0 0 20 20" fill="none" stroke="#dfd3c3" stroke-width="1.6"><rect x="5" y="3" width="10" height="2.5"/><rect x="6.8" y="5.5" width="6.4" height="9"/><rect x="5" y="14.5" width="10" height="2.5"/></svg>`,
  'moss-boulder': `<svg viewBox="0 0 20 20" fill="none" stroke="#74c69d" stroke-width="1.6"><path d="M4 13.5c0-4 2.5-7 6.5-7 3.2 0 5.5 2.5 5.5 6.5 0 1.5-1.2 2.5-3 2.5H6.5C5 15.5 4 14.7 4 13.5Z"/></svg>`,
  'crystal-lantern': `<svg viewBox="0 0 20 20" fill="none" stroke="#72efdd" stroke-width="1.6"><path d="M10 3l4 5.5-4 6.5-4-6.5L10 3Z"/><path d="M6.5 17h7"/></svg>`,
  'wind-bush': `<svg viewBox="0 0 20 20" fill="none" stroke="#52b788" stroke-width="1.6"><circle cx="8" cy="11" r="4"/><circle cx="12.2" cy="10.5" r="3.6"/><path d="M4 15h12"/></svg>`,
  'ancient-arch': `<svg viewBox="0 0 20 20" fill="none" stroke="#e9c46a" stroke-width="1.7"><path d="M4.5 16V10a5.5 5.5 0 0 1 11 0v6"/></svg>`,
};

function bootstrap(): void {
  const viewportEl = document.getElementById('viewport-container')!;
  const editor = new DreamsEditorController(viewportEl);

  const sidebarEl = document.getElementById('studio-sidebar')!;
  const toggleSidebarBtn = document.getElementById('toggle-sidebar-btn')!;
  const presetSelect = document.getElementById('preset-select') as HTMLSelectElement;

  const editorModeNav = document.getElementById('editor-mode-nav')!;
  const editToolbarControls = document.getElementById('edit-toolbar-controls')!;
  const possessPlayBtn = document.getElementById('possess-play-btn')!;
  const possessBtnLabel = document.getElementById('possess-btn-label')!;
  const playHudBanner = document.getElementById('play-hud-banner')!;
  const unpossessBtn = document.getElementById('unpossess-btn')!;
  const controlsHint = document.getElementById('controls-hint')!;

  const modeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.mode-tab'));
  const panelSculpt = document.getElementById('panel-sculpt')!;
  const panelPaint = document.getElementById('panel-paint')!;
  const panelCoat = document.getElementById('panel-coat')!;
  const panelEffects = document.getElementById('panel-effects')!;
  const panelAssembly = document.getElementById('panel-assembly')!;
  const sectionBrushRadius = document.getElementById('section-brush-radius')!;
  const sectionCoatMaterial = document.getElementById('section-coat-material')!;
  const sectionStyleFlecks = document.getElementById('section-style-flecks')!;
  const paintSnapBadge = document.getElementById('paint-snap-badge')!;

  const guideMirrorBtn = document.getElementById('guide-mirror-btn')!;
  const guideKaleidoBtn = document.getElementById('guide-kaleido-btn')!;
  const kaleidoCountInput = document.getElementById('kaleido-count-input') as HTMLInputElement;
  const guideSnapBtn = document.getElementById('guide-snap-btn')!;
  const guideGridBtn = document.getElementById('guide-grid-btn')!;
  const guidePauseBtn = document.getElementById('guide-pause-btn')!;
  const pauseLabel = document.getElementById('pause-label')!;
  const guideLightingBtn = document.getElementById('guide-lighting-btn')!;

  // Atmosphere Popover
  const toggleAtmoBtn = document.getElementById('toggle-atmo-btn')!;
  const atmoPopover = document.getElementById('atmosphere-popover')!;
  const skyThemeBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.sky-theme-btn'));
  const sliderSunAzimuth = document.getElementById('slider-sun-azimuth') as HTMLInputElement;
  const valSunAzimuth = document.getElementById('val-sun-azimuth')!;
  const sliderSunElevation = document.getElementById('slider-sun-elevation') as HTMLInputElement;
  const valSunElevation = document.getElementById('val-sun-elevation')!;
  const sliderSunIntensity = document.getElementById('slider-sun-intensity') as HTMLInputElement;
  const valSunIntensity = document.getElementById('val-sun-intensity')!;
  const sliderFogDensity = document.getElementById('slider-fog-density') as HTMLInputElement;
  const valFogDensity = document.getElementById('val-fog-density')!;
  const sliderWindStrength = document.getElementById('slider-wind-strength') as HTMLInputElement;
  const valWindStrength = document.getElementById('val-wind-strength')!;

  const undoBtn = document.getElementById('undo-btn') as HTMLButtonElement;
  const redoBtn = document.getElementById('redo-btn') as HTMLButtonElement;
  const resetViewBtn = document.getElementById('reset-view-btn')!;
  const exportJsonBtn = document.getElementById('export-json-btn')!;

  // Sculpt controls
  const opAddBtn = document.getElementById('op-add-btn')!;
  const opSubBtn = document.getElementById('op-sub-btn')!;
  const appSmearBtn = document.getElementById('app-smear-btn')!;
  const appStampBtn = document.getElementById('app-stamp-btn')!;
  const primButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.prim-btn'));

  // Coat channels
  const coatChTint = document.getElementById('coat-ch-tint')!;
  const coatChFinish = document.getElementById('coat-ch-finish')!;
  const coatChStyle = document.getElementById('coat-ch-style')!;

  // Effects controls
  const effectListEl = document.getElementById('effect-list')!;
  const sliderEffectAmt = document.getElementById('slider-effect-amt') as HTMLInputElement;
  const valEffectAmt = document.getElementById('val-effect-amt')!;
  const sliderHueCycle = document.getElementById('slider-hue-cycle') as HTMLInputElement;
  const valHueCycle = document.getElementById('val-hue-cycle')!;

  // Assembly & Multi-Clone controls
  const asmToolStamp = document.getElementById('asm-tool-stamp')!;
  const asmToolSelect = document.getElementById('asm-tool-select')!;
  const asmHelperText = document.getElementById('asm-helper-text')!;
  const blueprintListEl = document.getElementById('blueprint-list')!;
  const sliderMultiCloneCount = document.getElementById('slider-multiclone-count') as HTMLInputElement;
  const valMultiCloneCount = document.getElementById('val-multiclone-count')!;
  const sliderCloneArc = document.getElementById('slider-clone-arc') as HTMLInputElement;
  const valCloneArc = document.getElementById('val-clone-arc')!;
  const sliderCloneScale = document.getElementById('slider-clone-scale') as HTMLInputElement;
  const valCloneScale = document.getElementById('val-clone-scale')!;
  const sliderCloneRot = document.getElementById('slider-clone-rot') as HTMLInputElement;
  const valCloneRot = document.getElementById('val-clone-rot')!;
  const sliderCloneTint = document.getElementById('slider-clone-tint') as HTMLInputElement;
  const valCloneTint = document.getElementById('val-clone-tint')!;
  const selectedCloneBar = document.getElementById('selected-clone-bar')!;
  const selectedCloneLabel = document.getElementById('selected-clone-label')!;
  const deleteCloneBtn = document.getElementById('delete-clone-btn')!;

  // Sliders
  const sliderRadius = document.getElementById('slider-radius') as HTMLInputElement;
  const valRadius = document.getElementById('val-radius')!;
  const sliderBlend = document.getElementById('slider-blend') as HTMLInputElement;
  const valBlend = document.getElementById('val-blend')!;
  const sliderDetail = document.getElementById('slider-detail') as HTMLInputElement;
  const valDetail = document.getElementById('val-detail')!;

  const sliderAnisotropy = document.getElementById('slider-anisotropy') as HTMLInputElement;
  const valAnisotropy = document.getElementById('val-anisotropy')!;
  const sliderOpacity = document.getElementById('slider-opacity') as HTMLInputElement;
  const valOpacity = document.getElementById('val-opacity')!;

  const profileListEl = document.getElementById('profile-list')!;
  const sliderLooseness = document.getElementById('slider-looseness') as HTMLInputElement;
  const valLooseness = document.getElementById('val-looseness')!;
  const sliderRuffle = document.getElementById('slider-ruffle') as HTMLInputElement;
  const valRuffle = document.getElementById('val-ruffle')!;

  const sliderWaxMetal = document.getElementById('slider-wax-metal') as HTMLInputElement;
  const valWaxMetal = document.getElementById('val-wax-metal')!;
  const sliderRoughness = document.getElementById('slider-roughness') as HTMLInputElement;
  const valRoughness = document.getElementById('val-roughness')!;
  const sliderGlow = document.getElementById('slider-glow') as HTMLInputElement;
  const valGlow = document.getElementById('val-glow')!;

  // Swatches & Spinning Colour Mixer
  const swatchGridEl = document.getElementById('swatch-grid')!;
  const inputColorHex = document.getElementById('input-color-hex') as HTMLInputElement;
  const sliderJitter = document.getElementById('slider-jitter') as HTMLInputElement;
  const valJitter = document.getElementById('val-jitter')!;
  const mixerCanvas = document.getElementById('mixer-wheel') as HTMLCanvasElement;
  const mixerSpinBtn = document.getElementById('mixer-spin-btn')!;
  const mixerAddBtn = document.getElementById('mixer-add-btn')!;
  const mixerResetBtn = document.getElementById('mixer-reset-btn')!;
  const mixerStatus = document.getElementById('mixer-status')!;

  // Thermometer
  const ringSplats = document.getElementById('ring-splats')!;
  const ringEdits = document.getElementById('ring-edits')!;
  const statSplats = document.getElementById('stat-splats')!;
  const statSplatSplit = document.getElementById('stat-splat-split')!;
  const statEdits = document.getElementById('stat-edits')!;
  const statBricks = document.getElementById('stat-bricks')!;
  const statFps = document.getElementById('stat-fps')!;
  const statSort = document.getElementById('stat-sort')!;

  // Populate Presets
  for (const preset of SCENE_PRESETS) {
    const opt = document.createElement('option');
    opt.value = preset.id;
    opt.textContent = preset.name;
    presetSelect.appendChild(opt);
  }
  presetSelect.addEventListener('change', () => {
    const found = SCENE_PRESETS.find((p) => p.id === presetSelect.value);
    if (found) editor.loadPreset(found);
  });

  // Populate 5 Hybrid Splat Profiles
  const profileButtons: HTMLButtonElement[] = [];
  for (const meta of SPLAT_PROFILES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = `profile-${meta.key}-btn`;
    btn.className = 'profile-card';
    btn.dataset.profileId = String(meta.id);
    btn.innerHTML = `
      <span class="profile-swatch" aria-hidden="true">${PROFILE_SVGS[meta.id]}</span>
      <span class="profile-text">
        <span class="profile-title">${meta.label}</span>
        <span class="profile-sub">${meta.subtitle}</span>
      </span>
    `;
    btn.addEventListener('click', () => {
      editor.brush.profile = meta.id;
      syncUi();
    });
    profileListEl.appendChild(btn);
    profileButtons.push(btn);
  }

  // Populate 6 GPU Effects
  const effectButtons: HTMLButtonElement[] = [];
  for (const eff of SPLAT_EFFECTS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = `effect-${eff.key}-btn`;
    btn.className = 'profile-card effect-variant';
    btn.dataset.effectId = String(eff.id);
    btn.innerHTML = `
      <span class="profile-swatch" aria-hidden="true">${EFFECT_SVGS[eff.id]}</span>
      <span class="profile-text">
        <span class="profile-title">${eff.label}</span>
        <span class="profile-sub">${eff.subtitle}</span>
      </span>
    `;
    btn.addEventListener('click', () => {
      editor.brush.effect = eff.id;
      syncUi();
    });
    effectListEl.appendChild(btn);
    effectButtons.push(btn);
  }

  // Populate 6 Reusable Assembly Blueprints
  const blueprintButtons: HTMLButtonElement[] = [];
  for (const bp of ELEMENT_CATALOG) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = `bp-${bp.id}-btn`;
    btn.className = 'profile-card blueprint-variant';
    btn.dataset.bpId = bp.id;
    btn.innerHTML = `
      <span class="profile-swatch" aria-hidden="true">${BLUEPRINT_SVGS[bp.id]}</span>
      <span class="profile-text">
        <span class="profile-title">${bp.name}</span>
        <span class="profile-sub">${bp.subtitle}</span>
      </span>
    `;
    btn.addEventListener('click', () => {
      editor.brush.assembly.blueprintId = bp.id;
      editor.brush.assembly.subTool = 'stamp';
      syncUi();
    });
    blueprintListEl.appendChild(btn);
    blueprintButtons.push(btn);
  }

  // Populate Artist Swatches
  const swatchButtons: HTMLButtonElement[] = [];
  ARTIST_SWATCHES.forEach((sw, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = `swatch-btn-${i}`;
    btn.className = 'color-swatch';
    btn.style.backgroundColor = sw.hex;
    btn.title = sw.name;
    btn.setAttribute('aria-label', sw.name);
    btn.addEventListener('click', () => {
      editor.brush.colorHex = sw.hex;
      if (editor.brush.mode === 'assembly' && editor.assembly.selectedCloneId) {
        editor.updateSelectedCloneProps({
          tintHex: sw.hex,
          tintAmount: Math.max(0.35, editor.brush.assembly.tintAmount),
        });
      }
      syncUi();
    });
    swatchGridEl.appendChild(btn);
    swatchButtons.push(btn);
  });

  // Spinning Colour Mixer Canvas
  function drawMixerWheel(angle = editor.mixerAngle): void {
    const ctx = mixerCanvas.getContext('2d')!;
    const w = mixerCanvas.width;
    const h = mixerCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const r = cx - 2;
    ctx.clearRect(0, 0, w, h);

    const cols =
      editor.brush.mixerColors.length > 0 ? editor.brush.mixerColors : [editor.brush.colorHex];

    if (cols.length === 1) {
      ctx.fillStyle = cols[0];
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const slices = 36;
      for (let s = 0; s < slices; s++) {
        const a0 = (s / slices) * Math.PI * 2;
        const a1 = ((s + 1.3) / slices) * Math.PI * 2;
        const sampleCol = editor.evaluateMixerColorAtAngle(a0 - angle);
        ctx.fillStyle = `#${sampleCol.getHexString()}`;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, a0, a1);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  mixerSpinBtn.addEventListener('click', () => {
    editor.brush.mixerSpin = !editor.brush.mixerSpin;
    syncUi();
  });
  mixerAddBtn.addEventListener('click', () => {
    if (editor.brush.mixerColors.length < 7) {
      editor.brush.mixerColors.push(editor.brush.colorHex);
    } else {
      editor.brush.mixerColors.shift();
      editor.brush.mixerColors.push(editor.brush.colorHex);
    }
    editor.brush.mixerSpin = true;
    syncUi();
  });
  mixerResetBtn.addEventListener('click', () => {
    editor.brush.mixerColors = [editor.brush.colorHex];
    editor.brush.mixerSpin = false;
    syncUi();
  });
  editor.onMixerTick((angle) => drawMixerWheel(angle));

  toggleSidebarBtn.addEventListener('click', () => {
    sidebarEl.classList.toggle('collapsed');
  });

  // 1-Click Possess / Play Mode Toggle
  possessPlayBtn.addEventListener('click', () => {
    atmoPopover.classList.add('hidden');
    toggleAtmoBtn.classList.remove('active');
    editor.togglePlayPossess();
  });
  unpossessBtn.addEventListener('click', () => {
    editor.togglePlayPossess(false);
  });

  // 5 Mode Tabs
  for (const btn of modeButtons) {
    btn.addEventListener('click', () => {
      editor.brush.mode = btn.dataset.mode as EditorMode;
      editor.rebuildGhostMeshes();
      syncUi();
    });
  }

  // Assembly controls
  asmToolStamp.addEventListener('click', () => {
    editor.brush.assembly.subTool = 'stamp';
    syncUi();
  });
  asmToolSelect.addEventListener('click', () => {
    editor.brush.assembly.subTool = 'select';
    syncUi();
  });
  sliderMultiCloneCount.addEventListener('input', () => {
    editor.brush.assembly.multiCloneCount = Number(sliderMultiCloneCount.value);
    syncUi();
  });
  sliderCloneArc.addEventListener('input', () => {
    editor.brush.assembly.cloneArcHeight = Number(sliderCloneArc.value);
    syncUi();
  });
  sliderCloneScale.addEventListener('input', () => {
    const val = Number(sliderCloneScale.value);
    editor.brush.assembly.instanceScale = val;
    if (editor.assembly.selectedCloneId) {
      editor.updateSelectedCloneProps({ scale: val });
    }
    syncUi();
  });
  sliderCloneRot.addEventListener('input', () => {
    const deg = Number(sliderCloneRot.value);
    editor.brush.assembly.instanceRotationY = deg;
    if (editor.assembly.selectedCloneId) {
      editor.updateSelectedCloneProps({ rotationY: (deg * Math.PI) / 180 });
    }
    syncUi();
  });
  sliderCloneTint.addEventListener('input', () => {
    const amt = Number(sliderCloneTint.value);
    editor.brush.assembly.tintAmount = amt;
    if (editor.assembly.selectedCloneId) {
      editor.updateSelectedCloneProps({ tintHex: editor.brush.colorHex, tintAmount: amt });
    }
    syncUi();
  });
  deleteCloneBtn.addEventListener('click', () => {
    editor.deleteSelectedClone();
  });

  // Guides & Atmosphere Popover
  guideMirrorBtn.addEventListener('click', () => {
    editor.guides.mirrorX = !editor.guides.mirrorX;
    editor.updateGuides();
    syncUi();
  });
  guideKaleidoBtn.addEventListener('click', () => {
    editor.guides.kaleidoscope = !editor.guides.kaleidoscope;
    editor.updateGuides();
    syncUi();
  });
  kaleidoCountInput.addEventListener('change', () => {
    const val = Math.max(3, Math.min(12, Number(kaleidoCountInput.value) || 5));
    kaleidoCountInput.value = String(val);
    editor.guides.kaleidoscopeCount = val;
    editor.updateGuides();
    syncUi();
  });
  guideSnapBtn.addEventListener('click', () => {
    editor.guides.surfaceSnap = !editor.guides.surfaceSnap;
    editor.updateGuides();
    syncUi();
  });
  guideGridBtn.addEventListener('click', () => {
    editor.guides.showGrid = !editor.guides.showGrid;
    editor.updateGuides();
    syncUi();
  });
  guidePauseBtn.addEventListener('click', () => {
    editor.guides.pauseEffects = !editor.guides.pauseEffects;
    syncUi();
  });
  guideLightingBtn.addEventListener('click', () => {
    editor.guides.studioLighting = !editor.guides.studioLighting;
    editor.updateGuides();
    syncUi();
  });

  toggleAtmoBtn.addEventListener('click', () => {
    atmoPopover.classList.toggle('hidden');
    toggleAtmoBtn.classList.toggle('active', !atmoPopover.classList.contains('hidden'));
  });

  for (const btn of skyThemeBtns) {
    btn.addEventListener('click', () => {
      editor.atmosphere.theme = btn.dataset.theme as SkyThemeId;
      editor.updateAtmosphere();
      syncUi();
    });
  }

  sliderSunAzimuth.addEventListener('input', () => {
    editor.atmosphere.sunAzimuth = Number(sliderSunAzimuth.value);
    editor.updateAtmosphere();
    syncUi();
  });
  sliderSunElevation.addEventListener('input', () => {
    editor.atmosphere.sunElevation = Number(sliderSunElevation.value);
    editor.updateAtmosphere();
    syncUi();
  });
  sliderSunIntensity.addEventListener('input', () => {
    editor.atmosphere.sunIntensity = Number(sliderSunIntensity.value);
    editor.updateAtmosphere();
    syncUi();
  });
  sliderFogDensity.addEventListener('input', () => {
    editor.atmosphere.fogDensity = Number(sliderFogDensity.value);
    editor.updateAtmosphere();
    syncUi();
  });
  sliderWindStrength.addEventListener('input', () => {
    editor.atmosphere.windStrength = Number(sliderWindStrength.value);
    editor.updateAtmosphere();
    syncUi();
  });

  coatChTint.addEventListener('click', () => {
    editor.brush.coatChannels.applyTint = !editor.brush.coatChannels.applyTint;
    syncUi();
  });
  coatChFinish.addEventListener('click', () => {
    editor.brush.coatChannels.applyFinish = !editor.brush.coatChannels.applyFinish;
    syncUi();
  });
  coatChStyle.addEventListener('click', () => {
    editor.brush.coatChannels.applyStyle = !editor.brush.coatChannels.applyStyle;
    syncUi();
  });

  undoBtn.addEventListener('click', () => editor.undo());
  redoBtn.addEventListener('click', () => editor.redo());
  resetViewBtn.addEventListener('click', () => editor.resetCameraView());
  exportJsonBtn.addEventListener('click', () => {
    const json = editor.exportSceneJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dreams-splatshaper-phase3-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  opAddBtn.addEventListener('click', () => {
    editor.brush.op = 'add';
    editor.rebuildGhostMeshes();
    syncUi();
  });
  opSubBtn.addEventListener('click', () => {
    editor.brush.op = 'sub';
    editor.rebuildGhostMeshes();
    syncUi();
  });
  appSmearBtn.addEventListener('click', () => {
    editor.brush.application = 'smear';
    syncUi();
  });
  appStampBtn.addEventListener('click', () => {
    editor.brush.application = 'stamp';
    syncUi();
  });

  for (const btn of primButtons) {
    btn.addEventListener('click', () => {
      editor.brush.primitive = btn.dataset.prim as PrimitiveType;
      editor.rebuildGhostMeshes();
      syncUi();
    });
  }

  sliderRadius.addEventListener('input', () => {
    editor.brush.radius = Number(sliderRadius.value);
    syncUi();
  });
  sliderBlend.addEventListener('input', () => {
    editor.brush.blend = Number(sliderBlend.value);
    syncUi();
  });
  sliderDetail.addEventListener('change', () => {
    editor.setSculptureDetail(Number(sliderDetail.value));
    syncUi();
  });
  sliderDetail.addEventListener('input', () => {
    valDetail.textContent = `${Number(sliderDetail.value).toFixed(2)}×`;
  });

  sliderAnisotropy.addEventListener('input', () => {
    editor.brush.anisotropy = Number(sliderAnisotropy.value);
    syncUi();
  });
  sliderOpacity.addEventListener('input', () => {
    editor.brush.opacity = Number(sliderOpacity.value);
    syncUi();
  });

  sliderEffectAmt.addEventListener('input', () => {
    editor.brush.effectAmount = Number(sliderEffectAmt.value);
    syncUi();
  });
  sliderHueCycle.addEventListener('input', () => {
    editor.brush.hueCycle = Number(sliderHueCycle.value);
    syncUi();
  });

  sliderWaxMetal.addEventListener('input', () => {
    editor.brush.waxMetal = Number(sliderWaxMetal.value);
    syncUi();
  });
  sliderRoughness.addEventListener('input', () => {
    editor.brush.roughness = Number(sliderRoughness.value);
    syncUi();
  });
  sliderGlow.addEventListener('input', () => {
    editor.brush.glow = Number(sliderGlow.value);
    syncUi();
  });

  sliderLooseness.addEventListener('input', () => {
    editor.brush.looseness = Number(sliderLooseness.value);
    syncUi();
  });
  sliderRuffle.addEventListener('input', () => {
    editor.brush.ruffle = Number(sliderRuffle.value);
    syncUi();
  });

  inputColorHex.addEventListener('input', () => {
    editor.brush.colorHex = inputColorHex.value;
    if (editor.brush.mode === 'assembly' && editor.assembly.selectedCloneId) {
      editor.updateSelectedCloneProps({
        tintHex: inputColorHex.value,
        tintAmount: Math.max(0.35, editor.brush.assembly.tintAmount),
      });
    }
    syncUi();
  });
  sliderJitter.addEventListener('input', () => {
    editor.brush.colorJitter = Number(sliderJitter.value);
    syncUi();
  });

  function formatWaxMetal(wm: number): string {
    if (Math.abs(wm) < 0.04) return 'Argile 0%';
    if (wm < 0) return `Cire ${Math.round(-wm * 100)}%`;
    return `Métal ${Math.round(wm * 100)}%`;
  }

  function syncUi(): void {
    const b = editor.brush;
    const g = editor.guides;
    const atmo = editor.atmosphere;
    const asm = b.assembly;
    const playing = editor.puppet.isPossessed;

    possessPlayBtn.classList.toggle('playing', playing);
    possessBtnLabel.textContent = playing ? 'Éditer' : 'Jouer';
    playHudBanner.classList.toggle('hidden', !playing);
    sidebarEl.classList.toggle('hidden', playing);
    editorModeNav.classList.toggle('hidden', playing);
    editToolbarControls.classList.toggle('hidden', playing);
    controlsHint.classList.toggle('hidden', playing);

    for (const btn of modeButtons) {
      btn.classList.toggle('active', btn.dataset.mode === b.mode);
    }

    const isAsm = b.mode === 'assembly';
    panelSculpt.classList.toggle('hidden', b.mode !== 'sculpt');
    panelPaint.classList.toggle('hidden', b.mode !== 'paint');
    panelCoat.classList.toggle('hidden', b.mode !== 'coat');
    panelEffects.classList.toggle('hidden', b.mode !== 'effects');
    panelAssembly.classList.toggle('hidden', !isAsm);

    sectionBrushRadius.classList.toggle('hidden', isAsm);
    sectionCoatMaterial.classList.toggle('hidden', isAsm);
    sectionStyleFlecks.classList.toggle('hidden', isAsm);

    paintSnapBadge.textContent = g.surfaceSnap ? 'Plaqué SDF' : 'Libre 3D';

    // Assembly UI state
    asmToolStamp.classList.toggle('active', asm.subTool === 'stamp');
    asmToolSelect.classList.toggle('active', asm.subTool === 'select');
    asmHelperText.textContent =
      asm.subTool === 'stamp'
        ? 'Cliquez ou glissez pour déployer une passerelle interpolée d’Éléments :'
        : 'Cliquez sur un clone dans la scène pour le déplacer, le tourner ou le supprimer :';

    for (const btn of blueprintButtons) {
      btn.classList.toggle('active', btn.dataset.bpId === asm.blueprintId);
    }
    sliderMultiCloneCount.value = String(asm.multiCloneCount);
    valMultiCloneCount.textContent = `${asm.multiCloneCount}×`;
    sliderCloneArc.value = String(asm.cloneArcHeight);
    valCloneArc.textContent = `${asm.cloneArcHeight >= 0 ? '+' : ''}${asm.cloneArcHeight.toFixed(2)}m`;

    const selClone = editor.assembly.getSelectedClone();
    selectedCloneBar.classList.toggle('hidden', !selClone);
    if (selClone) {
      const bpMeta = ELEMENT_CATALOG.find((x) => x.id === selClone.blueprintId);
      selectedCloneLabel.textContent = `${bpMeta?.name ?? 'Clone'} sélectionné`;
      sliderCloneScale.value = String(selClone.scale);
      valCloneScale.textContent = `${selClone.scale.toFixed(2)}×`;
      const rotDeg = Math.round(((selClone.rotationY * 180) / Math.PI + 360) % 360);
      sliderCloneRot.value = String(rotDeg);
      valCloneRot.textContent = `${rotDeg}°`;
      sliderCloneTint.value = String(selClone.tintAmount);
      valCloneTint.textContent = `${Math.round(selClone.tintAmount * 100)}%`;
    } else {
      sliderCloneScale.value = String(asm.instanceScale);
      valCloneScale.textContent = `${asm.instanceScale.toFixed(2)}×`;
      sliderCloneRot.value = String(asm.instanceRotationY);
      valCloneRot.textContent = `${Math.round(asm.instanceRotationY)}°`;
      sliderCloneTint.value = String(asm.tintAmount);
      valCloneTint.textContent = `${Math.round(asm.tintAmount * 100)}%`;
    }

    guideMirrorBtn.classList.toggle('active', g.mirrorX);
    guideKaleidoBtn.classList.toggle('active', g.kaleidoscope);
    kaleidoCountInput.value = String(g.kaleidoscopeCount);
    guideSnapBtn.classList.toggle('active', g.surfaceSnap);
    guideGridBtn.classList.toggle('active', g.showGrid);
    guidePauseBtn.classList.toggle('active', g.pauseEffects);
    pauseLabel.textContent = g.pauseEffects ? 'Lecture' : 'Pause';
    guideLightingBtn.classList.toggle('active', g.studioLighting);

    for (const btn of skyThemeBtns) {
      btn.classList.toggle('active', btn.dataset.theme === atmo.theme);
    }
    sliderSunAzimuth.value = String(atmo.sunAzimuth);
    valSunAzimuth.textContent = `${Math.round(atmo.sunAzimuth)}°`;
    sliderSunElevation.value = String(atmo.sunElevation);
    valSunElevation.textContent = `${Math.round(atmo.sunElevation)}°`;
    sliderSunIntensity.value = String(atmo.sunIntensity);
    valSunIntensity.textContent = `${Math.round(atmo.sunIntensity * 100)}%`;
    sliderFogDensity.value = String(atmo.fogDensity);
    valFogDensity.textContent = `${Math.round(atmo.fogDensity * 100)}%`;
    sliderWindStrength.value = String(atmo.windStrength);
    valWindStrength.textContent = `${Math.round(atmo.windStrength * 100)}%`;

    coatChTint.classList.toggle('active', b.coatChannels.applyTint);
    coatChFinish.classList.toggle('active', b.coatChannels.applyFinish);
    coatChStyle.classList.toggle('active', b.coatChannels.applyStyle);

    undoBtn.disabled = !editor.canUndo();
    redoBtn.disabled = !editor.canRedo();

    opAddBtn.classList.toggle('active', b.op === 'add');
    opSubBtn.classList.toggle('active', b.op === 'sub');
    appSmearBtn.classList.toggle('active', b.application === 'smear');
    appStampBtn.classList.toggle('active', b.application === 'stamp');

    for (const btn of primButtons) {
      btn.classList.toggle('active', btn.dataset.prim === b.primitive);
    }
    for (const btn of profileButtons) {
      btn.classList.toggle('active', Number(btn.dataset.profileId) === b.profile);
    }
    for (const btn of effectButtons) {
      btn.classList.toggle('active', Number(btn.dataset.effectId) === b.effect);
    }
    for (const sw of swatchButtons) {
      sw.classList.toggle(
        'active',
        sw.style.backgroundColor !== '' &&
          b.colorHex.toLowerCase() === rgbToHex(sw.style.backgroundColor)
      );
    }

    mixerSpinBtn.classList.toggle('active', b.mixerSpin);
    mixerSpinBtn.textContent = b.mixerSpin ? 'Toupie Active' : 'Toupie Off';
    mixerStatus.textContent = `${b.mixerColors.length} goutte${b.mixerColors.length > 1 ? 's' : ''} dans le mélangeur`;
    drawMixerWheel();

    sliderRadius.value = String(b.radius);
    valRadius.textContent = b.radius.toFixed(2);

    sliderBlend.value = String(b.blend);
    valBlend.textContent = b.blend.toFixed(2);

    sliderDetail.value = String(b.sculptureDetail);
    valDetail.textContent = `${b.sculptureDetail.toFixed(2)}×`;

    sliderAnisotropy.value = String(b.anisotropy);
    valAnisotropy.textContent = `${b.anisotropy.toFixed(2)}×`;

    sliderOpacity.value = String(b.opacity);
    valOpacity.textContent = `${Math.round(b.opacity * 100)}%`;

    sliderEffectAmt.value = String(b.effectAmount);
    valEffectAmt.textContent = `${Math.round(b.effectAmount * 100)}%`;

    sliderHueCycle.value = String(b.hueCycle);
    valHueCycle.textContent = `${Math.round(b.hueCycle * 100)}%`;

    sliderWaxMetal.value = String(b.waxMetal);
    valWaxMetal.textContent = formatWaxMetal(b.waxMetal);

    sliderRoughness.value = String(b.roughness);
    valRoughness.textContent = `${Math.round(b.roughness * 100)}%`;

    sliderGlow.value = String(b.glow);
    valGlow.textContent = `${Math.round(b.glow * 100)}%`;

    sliderLooseness.value = String(b.looseness);
    valLooseness.textContent = `${b.looseness.toFixed(2)}×`;

    sliderRuffle.value = String(b.ruffle);
    valRuffle.textContent = `${Math.round(b.ruffle * 100)}%`;

    inputColorHex.value = b.colorHex;
    sliderJitter.value = String(b.colorJitter);
    valJitter.textContent = `${Math.round(b.colorJitter * 100)}%`;
  }

  editor.onUiSync(syncUi);

  const circumference = 2 * Math.PI * 14.5;
  editor.onStats((stats) => {
    const splatRatio = Math.min(1, stats.totalSplats / stats.maxSplats);
    const editRatio = Math.min(
      1,
      (stats.sculptCount + stats.strokeCount * 2 + stats.cloneCount) / 400
    );

    ringSplats.setAttribute('stroke-dashoffset', (circumference * (1 - splatRatio)).toFixed(1));
    ringEdits.setAttribute('stroke-dashoffset', (circumference * (1 - editRatio)).toFixed(1));

    const fmtTotal =
      stats.totalSplats >= 1000
        ? `${(stats.totalSplats / 1000).toFixed(1)}k`
        : String(stats.totalSplats);
    statSplats.textContent = `${fmtTotal} / 120k (${Math.round(splatRatio * 100)}%)`;
    statSplatSplit.textContent = `${stats.sculptSplats.toLocaleString('fr-FR')} sculpt · ${stats.cloneSplats.toLocaleString('fr-FR')} clones`;

    statEdits.textContent = `${stats.sculptCount} vol · ${stats.cloneCount} clones (${stats.uniqueBlueprintsUsed} src)`;
    statBricks.textContent = `${stats.activeBricks} briques SDF · ${stats.strokeCount} traits`;

    statFps.textContent = `${stats.fps} FPS`;
    statSort.textContent = `Tri ${stats.sortMs.toFixed(1)} ms`;
  });

  syncUi();
}

function rgbToHex(rgb: string): string {
  if (rgb.startsWith('#')) return rgb.toLowerCase();
  const match = rgb.match(/\d+/g);
  if (!match || match.length < 3) return '';
  const [r, g, b] = match.map(Number);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toLowerCase()}`;
}

bootstrap();
