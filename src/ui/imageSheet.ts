import type { DreamsEditorController } from '../editor/editorController';
import type { SceneVisuals } from '../quality';
import type { ToolSheet } from './toolSheet';
import { byId, pressed } from './controls';
import { button, group, node } from './qualityControls';
import type { GalleryView } from '../types';

export const note = (message: string) => node('p','qv-note',message);
export const metre = (value: number) => value.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' m';

export function field(label: string, text: string) {
  const input = node('input');
  input.type = 'text';
  input.maxLength = 60;
  input.value = text;
  input.setAttribute('aria-label',label);
  input.placeholder = label;
  return input;
}

export function uniqueName(base: string, names: { name: string }[]) {
  let n = 1;
  while (names.some(p => p.name.toLowerCase() === (base+' '+n).toLowerCase())) n++;
  return base+' '+n;
}

/** Each visit owns a preview. No shared values change before Apply. */
export class ImageSheet {
  readonly editor: DreamsEditorController;
  readonly sheet: ToolSheet;
  readonly root = byId('quality-panel');
  private readonly status = note('');
  private original?: SceneVisuals;
  private queue: Promise<void> = Promise.resolve();
  private urls = new Set<string>();
  private cleanup?: () => void;
  private leave?: () => void;
  private comparing?: (value: boolean) => void;

  constructor(editor: DreamsEditorController, sheet: ToolSheet) {
    this.editor = editor;
    this.sheet = sheet;
    this.status.setAttribute('role', 'status');
    editor.onImageStatus = message => {
      this.status.hidden = !message;
      this.status.textContent = message;
    };
    editor.onImageStatus(editor.imageStatus);
    const close = sheet.onClose;
    sheet.onClose = () => { close?.(); editor.cancelPick?.(); this.stop(); };
    window.addEventListener('blur', () => this.comparing?.(false), { signal: editor.signal });
    editor.signal.addEventListener('abort', () => this.stop(), { once: true });
  }

  sync() {
    if (this.original && this.original !== this.editor.visuals) this.close();
  }

  open(id: string, content: () => void) {
    const { editor, sheet } = this;
    const opener = byId(id);
    sheet.open('quality',opener);
    this.original = editor.visuals;
    editor.viewport.stopOrbit();
    if (!editor.canManageFiles || editor.pendingPlacement || editor.logic.engine) {
      this.show(opener.textContent!, note('Terminez le geste, la pose, le test ou l’édition du modèle pour modifier la scène.'));
      return;
    }
    content();
  }

  private clear() {
    this.editor.cancelPick?.();
    this.comparing?.(false);
    this.comparing = undefined;
    this.cleanup?.();
    this.cleanup = undefined;
    this.editor.diagnostic = undefined;
    this.root.replaceChildren();
    this.urls.forEach(url => URL.revokeObjectURL(url));
    this.urls.clear();
  }

  onClear(fn: () => void) { this.cleanup = fn; }
  onLeave(fn?: () => void) { this.leave = fn; }

  private stop() {
    if (!this.original) return;
    this.original = undefined;
    this.clear();
    this.leave?.();
    this.leave = undefined;
    const { editor } = this;
    editor.visualPreview = editor.skyPreview = undefined;
    editor.compareBounce = editor.freezePreview = false;
    editor.updateAtmosphere();
    editor.splats.setStudioLighting(editor.guides.studioLighting && !editor.puppet.isPossessed);
  }

  close = () => this.sheet.close(true);

  show(title: string,...children: HTMLElement[]) {
    this.clear();
    byId('sheet-title').textContent = title;
    byId('sheet-body').scrollTop = 0;
    if (this.editor.guides.studioLighting) this.root.append(note('Éclairage de travail actif. Les effets sont suspendus dans la vue de travail.'));
    this.root.append(this.status, ...children);
  }

  save(next: SceneVisuals, sky = this.editor.atmosphere) {
    if (!this.original || this.original !== this.editor.visuals) return;
    this.close();
    this.editor.applyVisuals(next,sky);
  }

  actions(commit: () => void, cancel = this.close) {
    const save = button('Appliquer',commit,'image-apply');
    save.className = 'primary';
    const row = group(button('Annuler',cancel,'image-cancel'),save);
    row.classList.add('qv-actions');
    return row;
  }

  compare(change: (active: boolean) => void) {
    let active = false;
    const set = (value: boolean) => {
      if (active === value) return;
      active = value;
      pressed(b,value);
      change(value);
    };
    this.comparing = set;
    const b = button('Comparer',()=>{},'image-compare');
    pressed(b,false);
    b.onclick = e => { if (!e.detail) set(!active); };
    b.onpointerdown = e => { if (e.button === 0) set(true); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = b.onblur = () => set(false);
    b.oncontextmenu = e => e.preventDefault();
    return b;
  }

  thumbnail(view: GalleryView, sky = this.editor.atmosphere, effects = this.editor.visuals) {
    const img = node('img','qv-thumbnail');
    img.alt = 'Aperçu au format Galerie';
    this.queue = this.queue.then(async () => {
      if (!img.isConnected || !this.original || this.editor.signal.aborted) return;
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      if (!img.isConnected || !this.original) return;
      const blob = await this.editor.captureThumbnail(view,sky,effects);
      if (img.isConnected) {
        const url = URL.createObjectURL(blob);
        this.urls.add(url);
        img.src = url;
      }
    }).catch(() => { img.alt = 'Aperçu indisponible'; });
    return img;
  }
}
