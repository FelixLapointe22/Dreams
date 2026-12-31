import { BLANK_STUDIO, GALLERY_PRESETS } from '../editor/presets';
import type { CreationEntry, CreationLibrary } from '../io/creationLibrary';
import type { PresetChoice } from '../editor/presets';
import { byId } from './controls';

const covers = import.meta.glob<string>('../assets/gallery/*.webp', { eager: true, query: '?url', import: 'default' });
const collator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });
const date = new Intl.DateTimeFormat('fr-CA', { year: 'numeric', month: 'short', day: 'numeric' });
const time = new Intl.DateTimeFormat('fr-CA', { hour: '2-digit', minute: '2-digit' });
const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

function updated(timestamp: number): string {
  if (!Number.isFinite(timestamp)) return 'Date inconnue';
  const day = new Date(timestamp);
  const today = new Date();
  if (day.toDateString() === today.toDateString()) return 'Aujourd’hui · ' + time.format(day);
  today.setDate(today.getDate() - 1);
  if (day.toDateString() === today.toDateString()) return 'Hier · ' + time.format(day);
  return date.format(day);
}

interface Actions {
  preset(scene: PresetChoice): void;
  open(entry: CreationEntry): void;
  more(entry: CreationEntry): void;
}

/** Only the covers are listed. A project file is read on demand, even for
 * a library containing large scans. Search and sorting reuse the same images. */
export class Gallery {
  private readonly list = byId('creation-list');
  private readonly demos = byId('demo-list');
  private readonly template = byId('gallery-card', 'template');
  private readonly query = byId('gallery-query', 'input');
  private readonly order = byId('gallery-order', 'select');
  private readonly loading = byId('gallery-loading');
  private readonly urls: string[] = [];
  private generation = 0;
  private readonly actions: Actions;

  constructor(actions: Actions) {
    this.actions = actions;
    byId('gallery-new').onclick = () => actions.preset(BLANK_STUDIO);
    this.query.oninput = () => this.filter();
    this.query.onkeydown = e => {
      if (e.key === 'Enter') this.query.blur();
    };
    byId('gallery-reset').onclick = () => this.reset();
    this.order.onchange = () => this.sort();
    for (const scene of GALLERY_PRESETS) {
      if (scene === BLANK_STUDIO) continue;
      const card = this.card(scene.name, covers['../assets/gallery/' + scene.id + '.webp'], () => actions.preset(scene));
      card.dataset.scene = scene.id;
      const button = card.querySelector('button')!;
      button.title = scene.description;
      button.setAttribute('aria-label', 'Ouvrir la démo ' + scene.name);
      card.querySelector('small')!.remove();
      card.querySelector('.more-card')!.remove();
      this.demos.append(card);
    }
  }

  private card(name: string, url: string | undefined, open: () => void): HTMLElement {
    const card = this.template.content.firstElementChild!.cloneNode(true) as HTMLElement;
    const button = card.querySelector('button')!;
    button.setAttribute('aria-label', 'Ouvrir ' + name);
    button.onclick = open;
    card.dataset.key = normalize(name);
    const title = card.querySelector('strong')!;
    title.title = title.textContent = name;
    const image = card.querySelector('img')!;
    image.onerror = () => image.remove();
    if (url) image.src = url;
    else image.remove();
    return card;
  }

  private creation(entry: CreationEntry, active: boolean): HTMLElement {
    const url = entry.thumbnail.size ? URL.createObjectURL(entry.thumbnail) : undefined;
    if (url) this.urls.push(url);
    const card = this.card(entry.name, url, () => this.actions.open(entry));
    card.classList.add('creation-row');
    card.dataset.key += ' ' + normalize(entry.author);
    card.dataset.updated = String(entry.updated);
    const meta = card.querySelector('small')!;
    meta.textContent = updated(entry.updated);
    if (active) {
      const badge = document.createElement('b');
      badge.textContent = 'Ouvert';
      card.querySelector('.cover')!.append(badge);
      card.querySelector('.open-card')!.setAttribute('aria-label', 'Reprendre ' + entry.name);
    }
    const more = card.querySelector<HTMLButtonElement>('.more-card')!;
    more.setAttribute('aria-label', 'Options de ' + entry.name);
    more.onclick = () => this.actions.more(entry);
    return card;
  }

  private filter(): void {
    const words = normalize(this.query.value).split(/\s+/);
    const match = (list: HTMLElement): number => {
      let count = 0;
      for (const card of list.querySelectorAll<HTMLElement>('.project-card')) {
        card.hidden = !words.every(word => card.dataset.key!.includes(word));
        if (!card.hidden) count++;
      }
      return count;
    };
    const personal = match(this.list);
    const demos = match(this.demos);
    const searching = !!words[0];
    const ready = !this.loading.textContent;
    const count = byId('library-count');
    count.textContent = String(personal);
    count.hidden = !personal;
    byId('gallery-empty').hidden = !ready || searching || !!personal;
    byId('gallery-sort').hidden = personal < 2;
    byId('personal-gallery').hidden = ready && searching && !personal;
    byId('demo-gallery').hidden = !demos;
    byId('gallery-no-results').hidden = !ready || !!(personal || demos);
  }

  reset(): void {
    this.query.value = '';
    this.filter();
  }

  private sort(): void {
    const cards = Array.from(this.list.querySelectorAll<HTMLElement>('.project-card'));
    const recent = (a: HTMLElement, b: HTMLElement) => Number(b.dataset.updated) - Number(a.dataset.updated);
    cards.sort(this.order.value === 'name'
      ? (a, b) => collator.compare(a.querySelector('strong')!.textContent, b.querySelector('strong')!.textContent) || recent(a, b)
      : recent);
    this.list.replaceChildren(...cards);
  }

  clear(): void {
    this.generation++;
    this.releaseImages();
  }

  private releaseImages(): void {
    for (const url of this.urls) URL.revokeObjectURL(url);
    this.urls.length = 0;
    this.list.replaceChildren();
  }

  async refresh(library: CreationLibrary, activeId: string | null): Promise<void> {
    const token = ++this.generation;
    this.loading.textContent = 'Chargement des créations…';
    this.filter();
    try {
      const entries = await library.list();
      if (token !== this.generation) return;
      this.releaseImages();
      this.loading.textContent = '';
      for (const entry of entries) this.list.append(this.creation(entry, entry.id === activeId));
      if (this.order.value !== 'recent') this.sort();
    } catch {
      if (token !== this.generation) return;
      this.loading.textContent = 'Stockage local indisponible.';
    }
    this.filter();
  }
}
