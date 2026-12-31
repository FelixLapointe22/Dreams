import type { DreamsEditorController } from '../editor/editorController';
import { linkHere, linkedPosition } from '../editor/lightLink';
import { decide } from './decision';
import { button, cloneLabels, group, node, select } from './qualityControls';
import { createGadget, MAX_LIGHTS, type LightGadget, type LightKind, type LightPattern } from '../logic/logicTypes';
import { bindSlider, buttons, byId, decimal, degrees, percent, pressed } from './controls';
import type { ToolSheet } from './toolSheet';

const colors = [
  ['Blanc', '#ffffff'], ['Miel', '#ffdda2'], ['Corail', '#ff825e'],
  ['Rose', '#ff81d6'], ['Bleu', '#73acff'], ['Menthe', '#60ffcc'],
];

export function bindLights(editor: DreamsEditorController, sheet: ToolSheet): () => void {
  const { logic } = editor;
  const entry = byId('scene-lights', 'button');
  const picker = byId('light-select', 'select');
  const hint = byId('light-hint');
  const types = buttons('[data-lamp]');
  const power = byId('light-on');
  const shadows = byId('light-shadows');
  const invert = byId('light-invert');
  const aim = byId('aim-spot');
  const color = byId('light-color', 'input');
  const pattern = byId('light-pattern', 'select');
  const axes = Array.from(document.querySelectorAll<HTMLInputElement>('#light-pose input[type=number]'));
  const lamp = () => logic.selected?.kind === 'light' ? logic.selected : undefined;
  const add = [byId('add-spot', 'button'), byId('add-point', 'button')];
  for (const [i, button] of add.entries()) {
    button.onclick = () => {
      sheet.close();
      logic.beginAdding('light', i === 0 ? 'spot' : 'point');
    };
  }
  entry.onclick = () => {
    if (editor.brush.mode !== 'logic') editor.setMode('logic');
    if (editor.brush.mode !== 'logic') return;
    logic.select(lamp()?.id ?? logic.lights.at(-1)?.id ?? null);
    logic.onEditLight?.();
  };
  logic.onEditLight = () => sheet.open('lights', entry);
  picker.onchange = () => logic.select(picker.value);
  aim.onclick = () => {
    sheet.close();
    logic.beginAim();
  };
  byId('light-logic').onclick = () => {
    sheet.open('logic', entry);
    byId('logic-selection').scrollIntoView({ block: 'start' });
  };
  byId('remove-light').onclick = async () => {
    await logic.removeSelected();
    if (!logic.selected && logic.lights.length) logic.select(logic.lights.at(-1)!.id);
  };

  // The renderer reads this temporary copy. Undo, save and play see the
  // committed gadget, and a cancelled gesture never mutates the graph.
  const preview = (patch?: Partial<LightGadget>) => logic.previewLight(patch);
  const close = sheet.onClose;
  sheet.onClose = () => { close?.(); preview(); };
  const set = (patch: Partial<LightGadget>) => {
    const g = lamp();
    preview();
    if (g && Object.entries(patch).some(([key, value]) =>
      JSON.stringify(g[key as keyof LightGadget]) !== JSON.stringify(value))) {
      logic.edit(() => {
        Object.assign(g,patch);
        if (patch.type === 'point') {
          for (const volume of editor.visuals.fog ?? []) if (volume.source === g.id) delete volume.source;
        }
      });
    }
  };
  for (const b of types) b.onclick = async () => {
    const g = lamp(), type = b.dataset.lamp as LightKind;
    if (g?.link && type === 'spot') {
      if (await decide({ title: 'Délier cette lampe ?', description: 'Le spot restera à la position actuelle.',
        accept: 'Délier sur place' }) !== 'accept' || g !== lamp()) return;
      set({ type, link: undefined, position: logic.lightPosition(g) });
    } else set({ type });
  };
  const around = byId('light-around','button');
  let target = '';
  around.onclick = async () => {
    const clone = editor.assembly.getSelectedClone();
    if (!clone) return;
    const count = logic.lights.length, full = count >= MAX_LIGHTS;
    const answer = await decide({ title: 'Éclairer autour · ' + count + ' / 6',
      description: cloneLabels(editor.assembly).get(clone.id)!, accept: full ? 'Lier une lampe existante' : 'Créer une lampe',
      alternate: full || !count ? undefined : 'Lier une lampe existante' });
    if (answer === 'cancel' || editor.signal.aborted || editor.assembly.getSelectedClone() !== clone) return;
    target = clone.id;
    if (full || answer === 'alternate') {
      const point = logic.lights.find(lamp => lamp.type==='point' && !lamp.link) ?? logic.lights.find(lamp=>lamp.type==='point');
      if (point) logic.select(point.id);
      else editor.onMessage?.('Choisissez un spot à convertir en lampe ponctuelle.');
    }
    if (!full && answer === 'accept') {
      const { color, offset } = editor.assembly.lightOrigin(clone);
      const lamp = createGadget('light', linkedPosition(clone, offset), '');
      if (lamp.kind !== 'light') return;
      Object.assign(lamp, { type: 'point', color, intensity: 2, range: 3, shadows: false,
        link: { cloneId: clone.id, offset } });
      logic.edit(() => { logic.graph.gadgets.push(lamp); logic.selectedId = lamp.id; });
    }
    entry.click();
  };
  function drawLink(g: LightGadget) {
    const area = byId('light-link');
    area.hidden = g.type !== 'point';
    if (area.hidden) return;
    const clones = editor.assembly.getClones();
    const labels = cloneLabels(editor.assembly);
    if (g.link) target = g.link.cloneId;
    const bind = (center: boolean) => {
      const source = clones.find(c => c.id === target);
      if (!source) return;
      const position = center ? [...source.position] as LightGadget['position'] : logic.lightPosition(g);
      set({ link: linkHere(source, position), position });
    };
    area.replaceChildren(node('p','advice',g.link ? 'Décalage local · ' + labels.get(g.link.cloneId) : 'Position libre'),
      select('Suivre un objet', [['','Choisir un exemplaire'], ...labels], target, v => { target = v; }, 'lamp-follow'),
      group(button('Lier ici', () => bind(false), 'lamp-link'),button('Centrer', () => bind(true), 'lamp-center'),
        button('Viser', () => editor.pickSurface(ray => {
          const c = editor.assembly.pickClone(ray.origin, ray.direction);
          if (c) { target = c.id; bind(false); }
          return !!c;
        }))));
    if (g.link) area.append(node('p','','Monde · ' + logic.lightPosition(g).map(decimal).join(' / ') + ' m'),
      button('Délier', () => set({ position: logic.lightPosition(g), link: undefined }), 'lamp-unlink'));
  }
  power.onclick = () => set({ enabled: !lamp()?.enabled });
  shadows.onclick = () => set({ shadows: !lamp()?.shadows });
  invert.onclick = () => set({ invert: !lamp()?.invert });
  pattern.onchange = () => set({ pattern: pattern.value as LightPattern });
  color.oninput = () => preview({ color: color.value });
  color.onchange = () => set({ color: color.value });
  color.onblur = () => preview();
  const presets = colors.map(([label, hex]) => {
    const button = document.createElement('button');
    button.setAttribute('aria-label', label);
    button.style.setProperty('--swatch', hex);
    button.onclick = () => set({ color: hex });
    color.before(button);
    return button;
  });
  axes.forEach((input, i) => {
    input.onchange = () => {
      const g = lamp();
      if (!g) return;
      const value = input.valueAsNumber;
      if (isFinite(value) && Math.abs(value) <= 1e12 && value !== (g.link?.offset ?? g.position)[i]) {
        const position = [...(g.link?.offset ?? g.position)] as LightGadget['position'];
        position[i] = value;
        if (g.link) {
          const clone = editor.assembly.livePose(g.link.cloneId);
          if (clone) set({ position: linkedPosition(clone, position), link: { ...g.link, offset: position } });
        } else set({ position });
      }
      input.value = String(+(g.link?.offset ?? g.position)[i].toFixed(3));
    };
  });
  const fields = [
    ['shadowSoftness', percent], ['intensity', percent], ['range', (x: number) => decimal(x) + ' m'],
    ['angle', degrees], ['softness', percent], ['yaw', degrees], ['pitch', degrees],
  ] as const;
  const sliders = fields.map(([key, format]) => bindSlider(
    'lamp-' + key, () => lamp()?.[key] ?? 0, value => set({ [key]: value }),
    format, 'change', (value, cancel) => preview(cancel ? undefined : { [key]: value }),
  ));

  return () => {
    const { lights } = logic;
    around.hidden = !editor.assembly.getSelectedClone() || !editor.canManageFiles;
    entry.disabled = !!(editor.objects.draft || editor.objects.selection || editor.pendingPlacement ||
      logic.recording || logic.engine || logic.wiring || logic.choosingSource);
    byId('light-count').textContent = lights.length + ' / ' + MAX_LIGHTS;
    if (sheet.currentPage !== 'lights') return;
    const full = lights.length >= MAX_LIGHTS;
    for (const button of add) button.disabled = full;
    hint.hidden = !!lights.length && !full && !editor.guides.studioLighting;
    hint.textContent = editor.guides.studioLighting ? 'Éclairage de travail actif' :
      full ? 'Limite de ' + MAX_LIGHTS + ' lumières atteinte.' :
      'Le spot éclaire une cible. La lampe éclaire tout autour.';
    const g = lamp();
    picker.hidden = !lights.length;
    picker.replaceChildren(...lights.map(l => {
      const name = 'Lumière ' + (logic.graph.gadgets.indexOf(l) + 1) + ' · ' + (l.type === 'spot' ? 'Spot' : 'Lampe');
      return new Option(name + (l.enabled ? '' : ' · éteinte'), l.id);
    }));
    if (!g && lights.length) picker.prepend(new Option('Choisir une lumière', ''));
    picker.value = g?.id ?? '';
    byId('light-settings').hidden = !g;
    if (!g) return;
    for (const button of types) pressed(button, button.dataset.lamp === g.type);
    power.textContent = g.enabled ? 'Allumée' : 'Éteinte';
    pressed(power, g.enabled);
    pressed(shadows, g.shadows);
    const softness = byId('slider-lamp-shadowSoftness','input');
    softness.disabled = !g.shadows;
    softness.title = g.shadows ? '' : 'Activez les ombres de cette lumière';
    drawLink(g);
    invert.hidden = !logic.graph.wires.some(w => w.to === g.id);
    pressed(invert, g.invert);
    byId('spot-options').hidden = byId('spot-aim').hidden = g.type !== 'spot';
    pattern.value = g.pattern;
    color.value = g.color;
    presets.forEach((button, i) => pressed(button, colors[i][1] === g.color.toLowerCase()));
    for (const draw of sliders) draw();
    axes.forEach((input, i) => {
      if (document.activeElement !== input) input.value = String(+(g.link?.offset ?? g.position)[i].toFixed(3));
    });
  };
}
