import type { DreamsEditorController } from '../editor/editorController';
import type { LogicEngine } from '../logic/logicEngine';
import { ROTATION_FIELDS, SCALE_AXES } from '../types';
import {
  MAX_LIGHTS, PORTS, canConnect, type LogicGadget, type Point3,
} from '../logic/logicTypes';

import { pressed } from './controls';
import { GADGETS, icon } from './icons';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  return node;
}

function button(text: string, action: () => void, cls = 'mini-pill-btn') {
  const btn = el('button', cls, text);
  btn.type = 'button';
  btn.onclick = action;
  return btn;
}

function row(text: string, field: HTMLElement) {
  const label = el('label', 'logic-row', text);
  label.append(field);
  return label;
}

function menu<T extends string>(value: T, options: Record<T, string>, change: (key: T) => void) {
  const select = el('select');
  for (const key of Object.keys(options) as T[]) select.add(new Option(options[key], key));
  select.value = value;
  select.onchange = () => change(select.value as T);
  return select;
}

function numeric(value: number, change: (x: number) => void, min = -100, max = 100, step = 0.05) {
  const field = el('input');
  field.type = 'number';
  field.min = String(min);
  field.max = String(max);
  field.step = String(step);
  field.value = String(+value.toFixed(3));
  field.onchange = () => {
    if (!Number.isFinite(field.valueAsNumber)) {
      field.value = String(value);
      return;
    }
    const x = Math.min(max, Math.max(min, step === 1 ? Math.round(field.valueAsNumber) : field.valueAsNumber));
    field.value = String(x);
    change(x);
  };
  return field;
}

function vector(text: string, v: Point3, change: (i: number, x: number) => void, min = -100, max = 100, step = .05) {
  const box = el('div', 'logic-vector');
  box.append(el('span', '', text));
  ['X', 'Y', 'Z'].forEach((axis, i) => {
    const field = numeric(v[i], x => change(i, x), min, max, step);
    field.setAttribute('aria-label', text + ' ' + axis);
    box.append(row(axis, field));
  });
  return box;
}

function check(value: boolean, change: (checked: boolean) => void) {
  const field = el('input');
  field.type = 'checkbox';
  field.checked = value;
  field.onchange = () => change(field.checked);
  return field;
}

function hint(text: string) {
  return el('p', 'mode-helper', text);
}

export class LogicPanel {
  private readonly root: HTMLElement;
  private readonly mute: HTMLButtonElement;
  private readonly editor: DreamsEditorController;
  private updatingNumber = false;
  private meters: { meter: HTMLMeterElement; label: HTMLElement; id: string }[] = [];

  constructor(editor: DreamsEditorController, root: HTMLElement, mute: HTMLButtonElement) {
    this.editor = editor;
    this.root = root;
    this.mute = mute;
  }

  updateMeters(engine: LogicEngine): void {
    for (const { meter, label, id } of this.meters) {
      const power = engine.value(id);
      if (meter.value === power) continue;
      meter.value = power;
      label.textContent = Math.round(power * 100) + ' %';
    }
  }

  private name(g: LogicGadget): string {
    return PORTS[g.kind].label + ' ' + (this.editor.logic.graph.gadgets.indexOf(g) + 1);
  }

  private options(gadgets: LogicGadget[], placeholder: string) {
    return Object.fromEntries([['', placeholder], ...gadgets.map(g => [g.id, this.name(g)])]);
  }

  // A number commits on blur. Replacing the form in that event would swallow
  // the click or Tab that moved focus to the next control.
  private changeNumber(change: () => void): void {
    this.updatingNumber = true;
    try {
      this.editor.logic.edit(change);
    } finally {
      this.updatingNumber = false;
    }
  }

  render(): void {
    if (this.updatingNumber) return;
    const { logic } = this.editor;
    const { graph, testing, recording, selected } = logic;
    this.meters = [];
    this.root.replaceChildren();

    const header = el('div', 'section-header');
    this.root.append(header);
    if (recording) {
      header.append(el('h2', 'record-title', '● Enregistrement'), button('Annuler', () => logic.finishRecording(false)));
      this.recordControls();
      return;
    }

    const testBtn = button(testing ? 'Arrêter' : 'Tester', () => logic.toggleTest());
    testBtn.id = 'logic-panel-test';
    testBtn.disabled = !graph.gadgets.length;
    header.append(el('h2', '', 'Gadgets et fils'), testBtn);
    const { tablet, fingerMode } = this.editor.interaction;
    const pen = tablet && fingerMode === 'view';
    if (testing) {
      this.root.append(hint(tablet ? (fingerMode === 'view'
        ? 'Posez la sonde au Pencil. Levez la pointe pour la laisser en place et tournez la vue au doigt.'
        : 'Posez la sonde au Pencil ou au doigt. Passez en Naviguer pour tourner autour sans la déplacer.')
        : 'Touchez ou survolez le décor pour déplacer la sonde. Espace met le test en pause.'));
      for (const g of graph.gadgets) {
        const meter = el('meter');
        meter.max = 1;
        meter.setAttribute('aria-label', this.name(g));
        const label = el('output', '', '0 %');
        const line = el('div', 'logic-meter');
        line.append(el('span', '', this.name(g)), meter, label);
        this.root.append(line);
        this.meters.push({ meter, label, id: g.id });
      }
      this.root.append(button(this.mute.textContent!, () => this.mute.click()));
      return;
    }

    const palette = el('div', 'logic-palette');
    for (const kind of ['trigger', 'timer', 'mover', 'keyframe', 'checkpoint', 'prize', 'sound', 'light'] as const) {
      const { color, label } = PORTS[kind];
      const btn = button(label, () => {
        logic.beginAdding(kind);
      }, 'logic-tool');
      btn.dataset.gadget = kind;
      if (kind === 'light' && logic.lights.length >= MAX_LIGHTS) {
        btn.disabled = true;
        btn.title = 'Limite de ' + MAX_LIGHTS + ' lumières atteinte';
      }
      btn.style.setProperty('--gadget-color', color);
      btn.setAttribute('aria-pressed', String(logic.placing === kind));
      btn.insertAdjacentHTML('afterbegin', icon(GADGETS[kind]));
      palette.append(btn);
    }
    const mute = button(logic.audio.muted ? 'Son coupé' : 'Son actif', () => this.mute.click(), 'mini-pill-btn');
    mute.setAttribute('aria-pressed', String(!logic.audio.muted));
    mute.title = this.mute.textContent!;
    palette.append(mute);
    this.root.append(palette);
    if (logic.placing) {
      this.root.append(hint(pen ? 'Posez le gadget au Pencil ou passez en Créer pour le placer au doigt.' :
        tablet ? 'Touchez la scène pour placer le gadget.' : 'Touchez la scène pour placer le gadget. Échap annule le placement.'),
        button('Annuler le placement', () => logic.select(logic.selectedId)));
      return;
    }
    if (logic.choosingSource) {
      const sources = graph.gadgets.filter(from => graph.gadgets.some(to => canConnect(graph, from, to)));
      this.root.append(hint(pen ? 'Pointez le boîtier de départ au Pencil ou choisissez la source.' :
        'Touchez le boîtier de départ ou choisissez la source.'),
        row('Source', menu('', this.options(sources, 'Choisir une sortie…'), id => {
          const from = sources.find(g => g.id === id);
          if (from) logic.beginWiring(from);
        })), button('Annuler le fil', () => logic.select(null)));
      return;
    }
    if (logic.wiring && selected) {
      const targets = graph.gadgets.filter(g => canConnect(graph, selected, g));
      this.root.append(hint(pen ? 'Pointez le boîtier à relier au Pencil ou choisissez sa destination.' :
        'Touchez le boîtier à relier ou choisissez sa destination.'),
        row('Relier à', menu('', this.options(targets, 'Destination…'), id => {
          const to = targets.find(g => g.id === id);
          if (to) logic.connect(selected, to);
        })), button('Annuler le fil', () => logic.select(selected.id)));
      return;
    }

    this.root.append(hint(pen ? 'Placez et reliez les boîtiers au Pencil. Pour utiliser le doigt, choisissez Créer.' :
      graph.gadgets.length ? 'Glissez un boîtier pour le déplacer. Touchez sa sortie pleine, puis la destination.'
      : 'Choisissez un gadget puis touchez la scène. Commencez par une horloge et un moteur.'));
    if (!graph.gadgets.length) return;
    const selector = menu(selected?.id ?? '', this.options(graph.gadgets, 'Sélectionner…'), id => logic.select(id || null));
    selector.id = 'logic-selection';
    this.root.append(row('Gadget', selector), this.movementPlane());
    if (!selected) return;
    this.root.append(vector('Position', selected.position, (i, x) => this.changeNumber(() => selected.position[i] = x)));
    this.settings(selected);
    this.connections(selected);
    this.root.append(button('Supprimer le gadget', () => logic.removeSelected(), 'mini-pill-btn danger'));
  }

  private movementPlane(): HTMLElement {
    const { interaction } = this.editor;
    const field = el('div', 'stack tight');
    const options = el('div', 'segments');
    options.setAttribute('role', 'group');
    options.setAttribute('aria-label', 'Plan de déplacement');
    for (const plane of ['floor', 'view'] as const) {
      const choice = button(plane === 'floor' ? 'Horizontal' : 'Vue', () => {
        interaction.logicPlane = plane;
        options.querySelectorAll('button').forEach(child => pressed(child, child === choice));
      }, '');
      choice.dataset.logicPlane = plane;
      pressed(choice, interaction.logicPlane === plane);
      options.append(choice);
    }
    field.append(el('span', 'field', 'Plan de déplacement'), options);
    return field;
  }

  private settings(g: LogicGadget): void {
    const { logic, assembly } = this.editor;
    const add = (text: string, input: HTMLElement) => this.root.append(row(text, input));
    const edit = (fn: () => void) => logic.edit(fn);
    if (g.kind === 'keyframe' || g.kind === 'mover') {
      const targets: Record<string, string> = { '': g.kind === 'mover' ? 'Choisir un objet…' : 'Ciel seul' };
      assembly.getClones().forEach((c, i) => {
        const name = assembly.catalog.find(b => b.id === c.blueprintId)?.name;
        targets[c.id] = (i + 1) + ' · ' + name + (c.tag ? ' · ' + c.tag : '');
      });
      add('Cible', menu(g.cloneId, targets, id => edit(() => g.cloneId = id)));
    }
    switch (g.kind) {
      case 'light':
        this.root.append(button('Régler la lumière', () => logic.onEditLight?.()));
        break;
      case 'trigger': {
        add('Forme', menu(g.shape, { sphere: 'Sphère', box: 'Boîte' }, v => edit(() => g.shape = v)));
        if (g.shape === 'sphere') {
          add('Rayon du cœur (m)', numeric(g.radii[0], x => this.changeNumber(() => g.radii[0] = x), 0.05));
        } else {
          this.root.append(vector('Demi-axes du cœur (m)', g.radii, (i, x) => this.changeNumber(() => g.radii[i] = x), 0.05));
        }
        add('Atténuation (m)', numeric(g.falloff, x => this.changeNumber(() => g.falloff = x), 0));
        const tags: Record<string, string> = { '': 'Personnage' };
        for (const c of assembly.getClones()) if (c.tag) tags[c.tag] = 'Étiquette · ' + c.tag;
        if (g.tag && !Object.hasOwn(tags, g.tag)) tags[g.tag] = g.tag + ' (absent)';
        add('Détection', menu(g.tag, tags, tag => edit(() => g.tag = tag)));
        this.root.append(hint('Ajoutez une étiquette dans Objets pour le détecter.'));
        break;
      }
      case 'timer':
        add('Mode', menu(g.mode, { up: 'Croissant', down: 'Décompte', loop: 'Boucle', pingpong: 'Ping-pong' },
          v => edit(() => g.mode = v)));
        add('Durée (s)', numeric(g.seconds, x => this.changeNumber(() => g.seconds = x), 0.1, 600, 0.1));
        break;
      case 'mover': {
        const wired = logic.graph.wires.some(w => w.to === g.id);
        if (wired) add('Vitesse continue', check(g.continuous, v => edit(() => g.continuous = v)));
        const speed = g.continuous || !wired;
        this.root.append(vector(speed ? 'Vitesse (m/s)' : 'Déplacement (m)', g.offset, (i, x) => this.changeNumber(() => g.offset[i] = x)));
        add(speed ? 'Rotation (°/s)' : 'Rotation (°)', numeric(g.degrees, x => this.changeNumber(() => g.degrees = x), -1440, 1440, 5));
        if (!g.cloneId) this.root.append(hint('Placez un objet, puis choisissez-le ici.'));
        else if (!wired) this.root.append(hint('Sans fil, la cible avance en continu. Reliez une horloge pour un aller-retour.'));
        break;
      }
      case 'keyframe': {
        add('Transition douce', check(g.ease, v => edit(() => g.ease = v)));
        add('Garder les changements', check(g.keepChanges, v => edit(() => g.keepChanges = v)));
        const count = Object.keys(g.pose).length + Object.keys(g.sky).length;
        const btn = button(count ? 'Réenregistrer la pose (' + count + ')' : 'Enregistrer la pose', () => logic.beginRecording(g), 'chip-btn active');
        btn.id = 'logic-record-btn';
        this.root.append(btn);
        break;
      }
      case 'checkpoint':
      case 'prize':
        add('Rayon (m)', numeric(g.radius, x => this.changeNumber(() => g.radius = x), 0.1));
        this.root.append(hint(g.kind === 'checkpoint'
          ? 'Le relais définit le point de retour (R). Un fil remplace la détection de proximité.'
          : 'Le personnage collecte cet orbe en le touchant. Un fil peut conditionner sa collecte.'));
        break;
      case 'sound':
        add('Timbre', menu(g.preset, {
          chime: 'Carillon cristallin', pad: 'Nappe aérienne', bass: 'Basse chaude', jump: 'Saut',
          collect: 'Collecte', water: 'Eau', wind: 'Vent',
        }, v => edit(() => g.preset = v)));
        add('Gamme', menu(g.scale, { pentatonic: 'Pentatonique', major: 'Majeure', dorian: 'Dorienne' },
          v => edit(() => g.scale = v)));
        add('Degré', numeric(g.degree + 1, x => this.changeNumber(() => g.degree = x - 1), 1, 14, 1));
        add('Volume (%)', numeric(g.volume * 100, x => this.changeNumber(() => g.volume = x / 100), 0, 100, 5));
        this.root.append(button('Écouter', () => {
          if (logic.audio.muted) this.mute.click();
          logic.audio.unlock();
          logic.audio.follow(this.editor.camera);
          logic.audio.play(g.preset, g.position, g.volume, g.scale, g.degree);
        }));
        break;
    }
  }

  private connections(g: LogicGadget): void {
    const logic = this.editor.logic;
    const { graph } = logic;
    const incoming = graph.wires.filter(w => w.to === g.id);
    const wires = graph.wires.filter(w => w.from === g.id || w.to === g.id);
    const head = el('div', 'section-header logic-wires');
    head.append(el('h2', '', 'Fils · ' + wires.length));
    if (PORTS[g.kind].level < 3) {
      head.append(button('Relier la sortie', () => {
        logic.beginWiring(g);
      }));
    }
    this.root.append(head);
    if (PORTS[g.kind].level > 0) {
      const sources = graph.gadgets.filter(source => canConnect(graph, source, g));
      if (sources.length) {
        this.root.append(row('Entrée', menu('', this.options(sources, '+ Source…'), id => {
          const from = sources.find(item => item.id === id);
          if (from) logic.connect(from, g);
        })));
      } else if (!incoming.length && (g.kind === 'sound' || g.kind === 'keyframe')) {
        this.root.append(hint('Ajoutez une zone ou une horloge pour alimenter ce gadget.'));
      }
    }
    if (incoming.length > 1) {
      this.root.append(row('Combinaison', menu(g.combine,
        { overwrite: 'Maximum', modulate: 'Produit', blend: 'Moyenne pondérée' },
        v => logic.edit(() => g.combine = v))));
    }
    for (const wire of wires) {
      const input = wire.to === g.id;
      const other = graph.gadgets.find(item => item.id === (input ? wire.from : wire.to))!;
      const line = el('div', 'logic-wire');
      const cut = button('Retirer', () => logic.edit(() => graph.wires.splice(graph.wires.indexOf(wire), 1)));
      line.append(button((input ? '← ' : '→ ') + this.name(other), () => logic.select(other.id)), cut);
      this.root.append(line);
      if ((input ? other : g).kind === 'prize') {
        this.root.append(row('Signal', menu(wire.output, { signal: 'Cet orbe', all: 'Tous les orbes' },
          v => logic.edit(() => wire.output = v))));
      }
      if (input && incoming.length > 1 && g.combine === 'blend') {
        this.root.append(row('Poids', numeric(wire.weight, x => this.changeNumber(() => wire.weight = x), 0, 10, 0.1)));
      }
    }
  }

  private recordControls(): void {
    const logic = this.editor.logic;
    const c = logic.recording!.clone;
    this.root.append(hint(c
      ? 'Déplacez l’objet, ajustez sa pose ou ouvrez Tous les réglages → Ciel et lumière pour modifier la lumière.'
      : 'Ouvrez Tous les réglages → Ciel et lumière et modifiez la lumière, le brouillard ou le vent.'));
    if (c) {
      this.root.append(this.movementPlane());
      const preview = () => logic.previewRecording();
      const tint = el('input');
      tint.type = 'color';
      tint.value = c.tintHex;
      const amount = numeric(c.tintAmount * 100, x => { c.tintAmount = x / 100; preview(); }, 0, 100, 5);
      tint.oninput = () => {
        c.tintHex = tint.value;
        if (!c.tintAmount) {
          c.tintAmount = 0.65;
          amount.value = '65';
        }
        preview();
      };
      this.root.append(
        vector('Position enregistrée', c.position, (i, x) => { c.position[i] = x; preview(); }),
        vector('Orientation (°)', ROTATION_FIELDS.map(axis => (c[axis] ?? 0) * 180 / Math.PI) as Point3,
          (i, value) => { c[ROTATION_FIELDS[i]] = value * Math.PI / 180; preview(); }, -360, 360, .1),
        row('Taille globale', numeric(c.scale, x => { c.scale = x; preview(); }, 0.2, 3.5, .01)),
        vector('Proportions', SCALE_AXES.map(axis => c[axis] ?? 1) as Point3,
          (i, value) => { c[SCALE_AXES[i]] = value; preview(); }, .2, 3.5, .01),
        row('Couleur', tint), row('Teinte (%)', amount)
      );
    }
    this.root.append(button('Valider la pose', () => logic.finishRecording(true), 'chip-btn active'));
  }
}
