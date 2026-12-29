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

export const decimal = (value: number) => value.toFixed(2);
export const multiplier = (value: number) => decimal(value) + '×';
export const percent = (value: number) => Math.round(value * 100) + '%';
export const degrees = (value: number) => Math.round(value) + '°';

/** Pair a range input with its output. Expensive changes may commit only on release. */
export function bindSlider(
  name: string,
  read: () => number,
  write: (value: number) => void,
  format: (value: number) => string,
  commit: 'input' | 'change' = 'input',
): () => void {
  const slider = byId('slider-' + name, 'input');
  const label = byId('val-' + name, 'output');

  function render(): void {
    const value = read();
    slider.value = String(value);
    label.textContent = format(value);
  }

  if (commit === 'change') {
    slider.oninput = () => { label.textContent = format(slider.valueAsNumber); };
  }
  const apply = () => {
    write(slider.valueAsNumber);
    render();
  };
  if (commit === 'change') slider.onchange = apply;
  else slider.oninput = apply;
  return render;
}

export function createCard(
  id: string, icon: string, name: string, subtitle: string, onClick: () => void,
): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.id = id;
  button.className = 'profile-card';
  // Only local SVGs are markup. A scan's filename can contain arbitrary text.
  button.innerHTML = `<span class="profile-swatch" aria-hidden="true">${icon}</span>
    <span class="profile-text"><span class="profile-title"></span></span>`;
  button.querySelector('.profile-title')!.textContent = name;
  button.title = subtitle;
  button.onclick = onClick;
  return button;
}
