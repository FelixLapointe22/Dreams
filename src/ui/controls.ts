/** Resolve static markup when a panel mounts and identify missing controls early. */
export function byId(id: string): HTMLElement;
export function byId<K extends keyof HTMLElementTagNameMap>(id: string, tag: K): HTMLElementTagNameMap[K];
export function byId(id: string, tag?: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node || (tag && node.localName !== tag)) {
    throw new Error(`Expected ${tag ?? 'element'} #${id} in index.html`);
  }
  return node;
}

export const buttons = (selector: string) => Array.from(document.querySelectorAll<HTMLButtonElement>(selector));
export const decimal = (value: number) => value.toFixed(2).replace('.', ',');
export const multiplier = (value: number) => decimal(value) + ' ×';
export const percent = (value: number) => Math.round(value * 100) + ' %';
export const degrees = (value: number) => Math.round(value) + '°';

export function pressed(button: HTMLElement, active: boolean): void {
  button.setAttribute('aria-pressed', String(active));
}

export function describe(button: HTMLElement, text: string): void {
  button.title = text;
  button.setAttribute('aria-label', text);
}

export function symbol(button: HTMLElement, name: string): void {
  button.querySelector('use')!.setAttribute('href', '#' + name);
}

export function fillTrack(slider: HTMLInputElement, label: string): void {
  const fraction = (slider.valueAsNumber - Number(slider.min)) / (Number(slider.max) - Number(slider.min));
  slider.style.setProperty('--progress', 100 * fraction + '%');
  slider.setAttribute('aria-valuetext', label);
}

/** Pair a range input with its output. Expensive changes may commit only on release. */
export function bindSlider(
  name: string,
  read: () => number,
  write: (value: number) => void,
  format: (value: number) => string,
  commit: 'input' | 'change' = 'input',
  preview?: (value: number, cancelled?: boolean) => void,
): () => void {
  const slider = byId('slider-' + name, 'input');
  const label = byId('val-' + name, 'output');

  function show(value: number): void {
    label.textContent = format(value);
    fillTrack(slider, label.textContent);
  }
  function render(): void {
    const value = read();
    slider.value = String(value);
    show(value);
  }
  const apply = () => {
    write(slider.valueAsNumber);
    render();
  };
  slider.oninput = commit === 'input' ? apply : () => {
    show(slider.valueAsNumber);
    preview?.(slider.valueAsNumber);
  };
  if (commit === 'change') {
    slider.onchange = apply;
    if (preview) {
      slider.onpointercancel = () => {
        render();
        preview(read(), true);
      };
    }
  }
  return render;
}

export function createCard(
  id: string, icon: HTMLElement | string, name: string, subtitle: string, onClick: () => void,
): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.id = id;
  // Only static icons are markup. Scan names are user text.
  if (typeof icon === 'string') button.innerHTML = icon;
  else button.append(icon);
  const label = document.createElement('span');
  label.className = 'profile-title';
  label.textContent = name;
  button.append(label);
  button.title = subtitle;
  button.onclick = onClick;
  return button;
}
