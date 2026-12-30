import type { DreamsEditorController } from '../editor/editorController';
import { bindSlider, byId, describe, percent, pressed } from './controls';

const ARTIST_SWATCHES = [
  { hex: '#d47c4b', name: 'Terre cuite' },
  { hex: '#e2a857', name: 'Ocre doré' },
  { hex: '#dfd3c3', name: 'Argile ivoire' },
  { hex: '#4f9d59', name: 'Mousse clairière' },
  { hex: '#388e84', name: 'Sauge profonde' },
  { hex: '#4a86b8', name: 'Azur céleste' },
  { hex: '#c8523b', name: 'Braise corail' },
  { hex: '#6e5243', name: 'Écorce brune' },
  { hex: '#8c96a0', name: 'Acier poli' },
];

export function bindPalette(editor: DreamsEditorController): () => void {
  const trigger = byId('color-btn');
  const name = byId('pigment-name');
  const grid = byId('swatch-grid');
  const colorInput = byId('input-color-hex', 'input');
  const mixerCanvas = byId('mixer-wheel', 'canvas');
  const spin = byId('mixer-spin-btn');
  const status = byId('mixer-status');
  const drawJitter = bindSlider('jitter', () => editor.brush.colorJitter,
    value => { editor.brush.colorJitter = value; }, percent);

  const sheet = byId('studio-sidebar');
  const pigment = byId('section-pigment', 'details');
  const mixer = byId('mixer', 'details');
  function chooseColor(hex: string, preview = false): void {
    editor.brush.colorHex = hex;
    if (editor.brush.mode === 'assembly' && editor.brush.assembly.subTool === 'select' && editor.assembly.selectedCloneId) {
      const amount = editor.assembly.getSelectedClone()?.tintAmount || editor.brush.assembly.tintAmount || .35;
      const tint = { tintHex: hex, tintAmount: amount };
      if (preview) {
        editor.previewSelectedClone(tint);
        render(hex);
        return;
      }
      editor.updateSelectedCloneProps(tint);
    }
    editor.refreshUi();
  }

  colorInput.oninput = () => chooseColor(colorInput.value, true);
  colorInput.onchange = () => chooseColor(colorInput.value);
  const swatches = ARTIST_SWATCHES.map(({ hex, name }, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'swatch-btn-' + i;
    button.className = 'color-swatch';
    button.style.setProperty('--pigment', hex);
    button.append(document.createElement('i'));
    button.title = name;
    button.setAttribute('aria-label', name);
    button.onclick = () => chooseColor(hex);
    return { hex, button };
  });
  grid.prepend(...swatches.map(item => item.button));

  function drawMixerWheel(angle = editor.mixerAngle): void {
    if (sheet.hidden || pigment.hidden || !pigment.open || !mixer.open) return;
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

  spin.onclick = () => {
    editor.brush.mixerSpin = !editor.brush.mixerSpin;
    render();
  };
  byId('mixer-add-btn').onclick = () => {
    const brush = editor.brush;
    if (brush.mixerColors.length >= 7) brush.mixerColors.shift();
    brush.mixerColors.push(brush.colorHex);
    brush.mixerSpin = true;
    render();
  };
  byId('mixer-reset-btn').onclick = () => {
    editor.brush.mixerColors = [editor.brush.colorHex];
    editor.brush.mixerSpin = false;
    render();
  };
  editor.onMixerTick(drawMixerWheel);
  mixer.ontoggle = pigment.ontoggle = () => drawMixerWheel();

  function render(pendingTint?: string): void {
    const { mixerColors, mixerSpin, mode, assembly } = editor.brush;
    const clone = mode === 'assembly' && assembly.subTool === 'select' ? editor.assembly.getSelectedClone() : null;
    const colorHex = pendingTint ?? (clone?.tintAmount ? clone.tintHex : editor.brush.colorHex);
    colorInput.value = colorHex;
    for (const { hex, button } of swatches) {
      pressed(button, hex === colorHex.toLowerCase());
    }
    name.textContent = ARTIST_SWATCHES.find(entry => entry.hex === colorHex.toLowerCase())?.name ?? colorHex.toUpperCase();
    trigger.style.setProperty('--pigment', colorHex);
    describe(trigger, 'Couleur · ' + name.textContent);
    pressed(spin, mixerSpin);
    spin.textContent = mixerSpin ? 'Arrêter' : 'Mélanger';
    status.textContent = `${mixerColors.length} goutte${mixerColors.length > 1 ? 's' : ''}` +
      (mixerColors.length === 7 ? ' · La prochaine remplacera la plus ancienne.' : '');
    drawMixerWheel();
    drawJitter();
  }
  return render;
}
