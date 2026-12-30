import { CreationLibrary, type CreationEntry } from '../io/creationLibrary';
import { runFileTask } from '../io/fileTasks';
import { remix, type SceneDocument } from '../io/sceneFile';
import type { SplatFormat } from '../io/splatExporter';
import { SPLAT_STRIDE, type ScenePreset } from '../types';
import type { DreamsEditorController } from '../editor/editorController';
import { byId } from './controls';
import { decide } from './decision';
import { prepareScan } from './scanDialog';

const input = (id: string) => byId(id, 'input');
const fmt = (count: number) => count.toLocaleString('fr-FR');

export function download(blob: Blob, name: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name.replace(/[\\/:*?"<>|]/g, '-');
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export class FilePanel {
  readonly button = byId('files-btn', 'button');
  private readonly editor: DreamsEditorController;
  private readonly dialog = byId('files-dialog', 'dialog');
  private readonly library = new CreationLibrary();
  private readonly list = byId('creation-list');
  private readonly name = input('project-name');
  private readonly author = input('project-author');
  private readonly status = byId('file-status');
  private readonly urls: string[] = [];
  private busy = false;
  private toastTimer = 0;
  private readonly beforeOpen: () => void;
  private localId: string | null = null;

  constructor(editor: DreamsEditorController, beforeOpen: () => void) {
    this.editor = editor;
    this.beforeOpen = beforeOpen;
    const { signal } = editor;
    signal.addEventListener('abort', () => {
      clearTimeout(this.toastTimer);
      this.clearList();
      this.dialog.close();
    }, { once: true });
    editor.onMessage = (message, duration) => this.toast(message, duration);
    this.button.onclick = () => this.open();
    for (const [id, target] of [
      ['save', 'project-name'], ['remix', 'remix-scene'], ['import', 'choose-file'], ['export', 'export-json-btn'],
    ]) {
      byId('project-' + id).onclick = () => {
        this.open();
        if (!this.dialog.open) return;
        if (id === 'save' && this.localId === editor.genealogy.id) {
          void this.run('Enregistrement…', async () => {
            if (await this.save(false)) {
              this.dialog.close();
              this.toast('Création enregistrée dans ce navigateur.');
            }
          });
          return;
        }
        byId(target).focus();
        byId(target).scrollIntoView({ block: 'nearest' });
      };
    }
    byId('close-files').onclick = () => this.dialog.close();
    this.dialog.oncancel = e => { if (this.busy) e.preventDefault(); };
    this.dialog.onclose = () => {
      if (this.dialog.open) return;
      this.clearList();
      if (!this.editor.signal.aborted) byId('project-btn').focus({ preventScroll: true });
    };
    byId('save-scene').onclick = () => this.run('Enregistrement…', () => this.save(false));
    byId('remix-scene').onclick = () => this.run('Création du remix…', () => this.save(true));
    for (const format of ['json', 'splat', 'ply'] as const) {
      byId('export-' + format + '-btn').onclick = () => this.run('Préparation du fichier…', () => this.export(format));
    }
    const file = input('scene-file');
    const formats = file.accept;
    byId('choose-file').onclick = () => { file.accept = formats; file.click(); };
    // Files can gray out a usable document when an extension is not
    // registered on the device. Both paths still run the same validators.
    byId('choose-unfiltered').onclick = () => { file.removeAttribute('accept'); file.click(); };
    file.onchange = () => {
      const source = file.files?.[0];
      file.value = '';
      if (source) this.importFile(source);
    };
    window.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && e.code === 'KeyS') {
        e.preventDefault();
        if (!document.querySelector('dialog[open]')) this.open();
      }
    }, { signal });
    const hint = byId('drop-hint');
    window.addEventListener('dragover', e => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = this.busy || !editor.canManageFiles ? 'none' : 'copy';
      hint.classList.toggle('hidden', this.dialog.open || this.busy || !editor.canManageFiles);
      this.dialog.classList.add('dragging');
    }, { signal });
    const resetDrop = () => {
      hint.classList.add('hidden');
      this.dialog.classList.remove('dragging');
    };
    window.addEventListener('dragleave', e => { if (!e.relatedTarget) resetDrop(); }, { signal });
    window.addEventListener('drop', e => {
      resetDrop();
      e.preventDefault();
      const files = e.dataTransfer?.files;
      if (!files?.length || this.busy) return;
      const direct = !this.dialog.open;
      if (direct) this.open();
      if (!this.dialog.open) return;
      if (files.length !== 1) {
        this.message('Déposez un seul fichier à la fois.', true);
        return;
      }
      this.importFile(files[0], direct ? [e.clientX, e.clientY] : undefined);
    }, { signal });
  }

  open(): void {
    if (this.busy || byId('decision-dialog', 'dialog').open) return;
    if (!this.editor.canManageFiles) {
      this.toast('Revenez en édition et terminez le geste en cours.');
      return;
    }
    this.beforeOpen();
    this.name.value = this.editor.projectName;
    this.author.value = this.editor.genealogy.author;
    const budget = byId('file-budget');
    budget.textContent = this.editor.sdf.pending ? 'Calcul de l’espace disponible…' : '';
    void this.editor.whenSurfaceReady().then(() => {
      if (this.dialog.open) budget.textContent = fmt(this.editor.remainingSplats) + ' splats disponibles';
    });
    this.message(this.editor.logic.testing
      ? 'Le JSON conserve la pose de repos. Les exports 3D utilisent la pose du test.'
      : 'Glissez aussi vos fichiers directement dans la scène.');
    this.dialog.showModal();
    void this.refreshList();
  }

  private toast(text: string, duration = 4800): void {
    const notice = byId('studio-message');
    notice.textContent = text;
    notice.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => notice.classList.add('hidden'), duration);
  }

  private message(text: string, error = false): void {
    this.status.classList.toggle('file-error', error);
    this.status.textContent = text;
  }

  private async run(text: string, work: () => Promise<unknown>): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.message(text);
    const body = this.dialog.querySelector<HTMLElement>('.files-body')!;
    const close = byId('close-files', 'button');
    this.dialog.setAttribute('aria-busy', 'true');
    body.inert = close.disabled = true;
    try {
      await work();
    } catch (e) {
      this.message(e instanceof DOMException && e.name === 'QuotaExceededError'
        ? 'Stockage local plein. Exportez une copie JSON.'
        : e instanceof Error ? e.message : 'Opération impossible.', true);
    } finally {
      this.busy = body.inert = close.disabled = false;
      this.dialog.removeAttribute('aria-busy');
    }
  }

  private document(): SceneDocument {
    const scene = this.editor.sceneDocument();
    scene.name = this.name.value.trim() || 'Sans titre';
    scene.genealogy.author = this.author.value.trim();
    return scene;
  }

  private async export(format: 'json' | SplatFormat): Promise<void> {
    const scene = this.document();
    if (format === 'json') {
      download(await runFileTask('save', { scene }), scene.name + '.json');
      this.message('JSON exporté avec les clones, les scans et la logique.');
      return;
    }
    await this.editor.whenSurfaceReady();
    const chunk = this.editor.captureGeometry();
    const light = input('bake-light').checked ? this.editor.splats.captureLighting() : undefined;
    const buffer = await runFileTask('bake', { format, chunk, light });
    download(new Blob([buffer], { type: 'application/octet-stream' }), scene.name + '.' + format);
    this.message(fmt(chunk.count) + ' splats exportés au format ' + format.toUpperCase() + '.');
  }

  private importFile(file: File, drop?: [number, number]): void {
    void this.run('Lecture de ' + file.name + '…', async () => {
      const format = file.name.split('.').pop()?.toLowerCase();
      if (format === 'json') {
        await this.load(file, false);
        return;
      }
      if (format !== 'ply' && format !== 'splat') throw new Error('Formats acceptés : JSON, PLY et SPLAT.');
      await this.editor.whenSurfaceReady();
      const options = {
        budget: this.editor.remainingSplats, decimate: input('scan-reduce').checked, fit: input('scan-fit').checked,
      };
      const scan = await prepareScan(file, format, options, this.editor.signal);
      if (!scan) {
        this.message('Import annulé. Vous pouvez choisir un autre fichier.');
        return;
      }
      this.editor.placeScan(scan, options.fit, drop);
      const { data, sourceCount, sourceFaces, grid } = scan.asset;
      const kept = data.length / SPLAT_STRIDE;
      const total = sourceFaces || kept === sourceCount ? fmt(kept) : fmt(kept) + ' sur ' + fmt(sourceCount);
      this.dialog.close();
      this.toast((sourceFaces ? 'Maillage ajouté · ' : 'Scan ajouté · ') + total + ' splats' + (grid ? '' : ' · Aucune surface opaque'));
    });
  }

  async openPreset(scene: ScenePreset): Promise<void> {
    if (!this.editor.canManageFiles || !await this.confirmReplace()) return;
    this.beforeOpen();
    this.dialog.close();
    this.localId = null;
    this.editor.loadPreset(scene);
  }

  private async confirmReplace(): Promise<boolean> {
    if (!this.editor.hasUnsavedChanges()) return true;
    const choice = await decide({
      title: 'Enregistrer les changements ?',
      description: `La scène « ${this.editor.projectName} » contient des modifications. Vous pouvez les enregistrer ici avant de continuer.`,
      accept: 'Enregistrer et continuer', alternate: 'Continuer sans enregistrer',
    });
    if (choice !== 'accept') return choice === 'alternate';
    // Imports and library opens already run inside the file dialog. A preset
    // change enters the same save flow, including storage-error recovery.
    if (this.dialog.open) return this.save(false);
    this.open();
    if (!this.dialog.open) return false;
    let saved = false;
    await this.run('Enregistrement…', async () => { saved = await this.save(false); });
    return saved;
  }

  private async load(file: Blob, local: boolean): Promise<void> {
    const scene = await runFileTask('open', { file });
    if (!await this.confirmReplace()) {
      this.message('Ouverture annulée. La scène actuelle est conservée.');
      return;
    }
    this.editor.loadPreset(scene);
    this.localId = local ? scene.genealogy.id : null;
    this.dialog.close();
    this.toast('Scène ouverte · ' + scene.name);
  }

  private async save(copy: boolean): Promise<boolean> {
    if (!this.name.value.trim()) throw new Error('Saisissez le nom de votre création.');
    const scene = this.document();
    if (copy) {
      scene.genealogy = remix(scene.genealogy);
      scene.id = scene.genealogy.id;
      if (scene.name === this.editor.projectName) scene.name = scene.name.slice(0, 92).trimEnd() + ' · Remix';
    }
    await this.editor.whenSurfaceReady();
    const count = this.editor.splats.getCounts();
    const [thumbnail, file] = await Promise.all([
      this.editor.captureThumbnail(), runFileTask('save', { scene }),
    ]);
    const save = (replace: boolean) => this.library.save(scene.name, scene.genealogy,
      count.sculpt + count.paint + count.clones, thumbnail, file, replace);
    try {
      await save(this.localId === scene.id);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'ConstraintError')) throw error;
      const choice = await decide({
        title: 'Une copie locale existe déjà',
        description: `Créez un remix de « ${scene.name} » pour conserver les deux versions.`,
        accept: 'Créer un remix', alternate: 'Remplacer la copie locale',
      });
      if (choice === 'accept') return this.save(true);
      if (choice === 'cancel') {
        this.message('Enregistrement annulé. La copie locale est intacte.');
        return false;
      }
      await save(true);
    }
    this.name.value = scene.name;
    this.localId = scene.id;
    this.editor.markSaved(scene);
    await this.refreshList();
    this.message(copy ? 'Remix enregistré. L’original est conservé.' : 'Création enregistrée dans ce navigateur.');
    return true;
  }

  private clearList(): void {
    for (const url of this.urls) URL.revokeObjectURL(url);
    this.urls.length = 0;
    this.list.replaceChildren();
  }

  private async refreshList(): Promise<void> {
    try {
      const entries = await this.library.list();
      if (!this.dialog.open) return;
      this.clearList();
      byId('library-count').textContent = String(entries.length);
      if (!entries.length) {
        const empty = document.createElement('p');
        empty.className = 'empty-gallery';
        empty.textContent = 'Enregistrez votre première scène pour la retrouver ici avec sa vignette.';
        this.list.append(empty);
      }
      for (const entry of entries) this.list.append(this.row(entry));
    } catch {
      this.list.textContent = 'Stockage local indisponible. Vous pouvez toujours exporter un JSON.';
    }
  }

  private row(entry: CreationEntry): HTMLElement {
    const card = document.createElement('article');
    card.className = 'creation-row';
    const preview = document.createElement('img');
    preview.alt = '';
    preview.src = URL.createObjectURL(entry.thumbnail);
    this.urls.push(preview.src);
    const info = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = entry.name;
    name.title = entry.name;
    const meta = document.createElement('small');
    const date = new Date(entry.updated).toLocaleDateString('fr-CA');
    meta.textContent = [entry.author, date, fmt(entry.splats) + ' splats'].filter(Boolean).join(' · ');
    const open = document.createElement('button');
    open.className = 'mini-pill-btn active';
    open.textContent = 'Ouvrir';
    open.onclick = () => this.run('Ouverture…', async () => this.load(await this.library.read(entry.id), true));
    const remove = document.createElement('button');
    remove.className = 'mini-pill-btn danger';
    remove.textContent = 'Supprimer';
    remove.onclick = async () => {
      const choice = await decide({
        title: 'Supprimer la copie locale ?',
        description: `« ${entry.name} » disparaîtra de la galerie de ce navigateur. La scène ouverte restera en mémoire.`,
        accept: 'Supprimer', destructive: true,
      });
      if (choice !== 'accept') return;
      void this.run('Suppression…', async () => {
        await this.library.delete(entry.id);
        const active = this.localId === entry.id;
        if (active) {
          this.localId = null;
          this.editor.forgetSavedCopy();
        }
        await this.refreshList();
        this.message(active ? 'Copie supprimée. La scène ouverte reste à enregistrer.' : 'Copie locale supprimée.');
      });
    };
    info.append(name, meta, open, remove);
    card.append(preview, info);
    return card;
  }
}
