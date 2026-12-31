import type { AssemblySystem } from '../editor/assemblySystem';
import { fillTrack, percent, pressed } from './controls';

/** Use the same human-readable group path in both the lamp and material
 * pickers. Resolve names once per list, including repeated models. */
export function cloneLabels(assembly: AssemblySystem) {
  const { groups, catalog } = assembly;
  const clones = assembly.getClones();
  const names = new Map(catalog.map(model => [model.id, model.name]));
  const counts = new Map<string, number>();
  const ranks = new Map<string, number>();
  const labels = new Map<string, string>();
  for (const { blueprintId: key } of clones) counts.set(key, (counts.get(key) ?? 0) + 1);
  for (const { id, blueprintId: key } of clones) {
    const rank = (ranks.get(key) ?? 0) + 1;
    ranks.set(key, rank);
    const total = counts.get(key)!;
    const path = [(names.get(key) ?? 'Objet') + (total > 1 ? ' ' + rank + '/' + total : '')];
    let parent = groups.parent.get(id);
    while (parent) {
      path.unshift(groups.byId.get(parent)!.name);
      parent = groups.parent.get(parent);
    }
    labels.set(id, path.join(' › '));
  }
  return labels;
}

export function node<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = '') {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

export function button(label: string, action: () => void, id = '') {
  const b = node('button', '', label);
  b.type = 'button';
  if (id) b.id = id;
  b.onclick = action;
  return b;
}

export function toggle(label: string, read: () => boolean, write: (enabled: boolean) => void, id = '') {
  const b = button(label, () => { write(!read()); pressed(b, read()); }, id);
  pressed(b, read());
  return b;
}

export function group(...children: HTMLElement[]) {
  const div = node('div', 'qv-row');
  div.append(...children);
  return div;
}

export function select(label: string, choices: [string,string][], value: string, change: (v: string) => void, id = '') {
  const field = node('label','field',label);
  const box = node('select');
  if (id) box.id = id;
  for (const [key, title] of choices) box.add(new Option(title,key));
  box.value = value;
  box.onchange = () => change(box.value);
  field.append(box);
  return field;
}

export function range(label: string, id: string, value: number, min: number, max: number, step: number,
  update: (n: number) => void, format = percent, commit?: (n: number) => void, reset?: number) {
  const field = node('label', 'slider-field');
  const title = node('span');
  const output = node('output');
  const input = node('input');
  input.type = 'range';
  input.id = 'slider-' + id;
  input.setAttribute('aria-label', label);
  field.htmlFor = input.id;
  Object.assign(input, { min, max, step, value });
  const draw = () => {
    output.textContent = format(input.valueAsNumber);
    fillTrack(input, output.textContent);
  };
  input.oninput = () => { draw(); update(input.valueAsNumber); };
  input.onchange = () => commit?.(input.valueAsNumber);
  input.onpointercancel = () => { input.valueAsNumber = value; draw(); update(value); };
  if (reset !== undefined) {
    const resetter = button(label, () => { input.valueAsNumber = reset; draw(); update(reset); });
    resetter.className = 'qv-reset';
    resetter.title = 'Réinitialiser ' + label.toLowerCase();
    title.append(resetter);
  } else title.textContent = label;
  title.append(output);
  field.append(title,input);
  draw();
  return field;
}
