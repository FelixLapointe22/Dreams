import type { DreamsEditorController } from '../editor/editorController';
import { SPLAT_EFFECTS, SPLAT_PROFILES, type PrimitiveType } from '../types';
import { bindSlider, byId, createCard, decimal, multiplier, percent } from './controls';
import { EFFECT_SVGS, PROFILE_SVGS } from './icons';

function formatWaxMetal(value: number): string {
  if (Math.abs(value) < 0.04) return 'Argile';
  return (value < 0 ? 'Cire ' : 'Métal ') + percent(Math.abs(value));
}

const brushSliders = [
  ['radius', 'radius', decimal],
  ['blend', 'blend', decimal],
  ['anisotropy', 'anisotropy', multiplier],
  ['opacity', 'opacity', percent],
  ['effect-amt', 'effectAmount', percent],
  ['hue-cycle', 'hueCycle', percent],
  ['wax-metal', 'waxMetal', formatWaxMetal],
  ['roughness', 'roughness', percent],
  ['glow', 'glow', percent],
  ['looseness', 'looseness', multiplier],
  ['ruffle', 'ruffle', percent],
] as const;

export function bindBrushPanel(editor: DreamsEditorController): () => void {
  const sliders = brushSliders.map(([name, key, format]) => bindSlider(
    name, () => editor.brush[key], value => { editor.brush[key] = value; }, format,
  ));
  sliders.push(bindSlider('detail', () => editor.brush.sculptureDetail,
    value => editor.setSculptureDetail(value), multiplier, 'change'));

  const operations = (['add', 'sub'] as const).map(op => {
    const button = byId('op-' + op + '-btn', 'button');
    button.onclick = () => {
      editor.brush.op = op;
      editor.rebuildGhostMeshes();
      render();
    };
    return { op, button };
  });

  const applications = (['smear', 'stamp'] as const).map(application => {
    const button = byId('app-' + application + '-btn', 'button');
    button.onclick = () => {
      editor.brush.application = application;
      render();
    };
    return { application, button };
  });

  const primitives = document.querySelectorAll<HTMLButtonElement>('.prim-btn');
  for (const button of primitives) {
    button.onclick = () => {
      editor.brush.primitive = button.dataset.prim as PrimitiveType;
      editor.rebuildGhostMeshes();
      render();
    };
  }

  const channels = [
    ['coat-ch-tint', 'applyTint'],
    ['coat-ch-finish', 'applyFinish'],
    ['coat-ch-style', 'applyStyle'],
  ] as const;
  const channelButtons = channels.map(([id, key]) => {
    const button = byId(id, 'button');
    button.onclick = () => {
      const settings = editor.brush.coatChannels;
      settings[key] = !settings[key];
      if (key === 'applyFinish') byId('section-coat-material', 'details').open = settings[key];
      if (key === 'applyStyle') byId('section-style-flecks', 'details').open = settings[key];
      render();
    };
    return { key, button };
  });

  const profiles = SPLAT_PROFILES.map(({ id, key, label, subtitle }) => {
    const button = createCard(`profile-${key}-btn`, PROFILE_SVGS[id], label, subtitle, () => {
      editor.brush.profile = id;
      render();
    });
    button.dataset.profileId = String(id);
    return { id, button };
  });
  byId('profile-list').replaceChildren(...profiles.map(item => item.button));

  const effects = SPLAT_EFFECTS.map(({ id, key, label, subtitle }) => {
    const button = createCard(`effect-${key}-btn`, EFFECT_SVGS[id], label, subtitle, () => {
      editor.brush.effect = id;
      render();
    });
    button.dataset.effectId = String(id);
    button.classList.add('effect-variant');
    return { id, button };
  });
  byId('effect-list').replaceChildren(...effects.map(item => item.button));

  function render(): void {
    const brush = editor.brush;
    for (const { op, button } of operations) button.classList.toggle('active', brush.op === op);
    for (const { application, button } of applications) button.classList.toggle('active', brush.application === application);
    for (const button of primitives) button.classList.toggle('active', button.dataset.prim === brush.primitive);
    for (const { key, button } of channelButtons) button.classList.toggle('active', brush.coatChannels[key]);
    for (const { id, button } of profiles) button.classList.toggle('active', brush.profile === id);
    for (const { id, button } of effects) button.classList.toggle('active', brush.effect === id);
    for (const draw of sliders) draw();
  }
  return render;
}
