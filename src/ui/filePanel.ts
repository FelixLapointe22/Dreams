import { BLANK_STUDIO } from '../editor/presets';
import { prepareObjects } from '../editor/prepareObjects';
import { iPadApp } from './platform';
import { CreationLibrary, type CreationEntry } from '../io/creationLibrary';
import { runFileTask } from '../io/fileTasks';
import { remix, type SceneDocument } from '../io/sceneFile';
import type { SplatFormat } from '../io/splatExporter';
import { SPLAT_STRIDE, type ScenePreset } from '../types';
import type { DreamsEditorController } from '../editor/editorController';
import { byId } from './controls';
import { decide } from './decision';
import { Gallery } from './gallery';
import { prepareScan } from './scanDialog';

type FileTool = 'save' | 'remix' | 'import' | 'export';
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
  private readonly gallery: Gallery;
  private readonly tools = byId('file-tools');
  private readonly actions = byId('creation-actions', 'dialog');
  private welcome = false;
  private readonly name = input('project-name');
  private readonly author = input('project-author');
  private readonly status = byId('file-status');
  private busy = false;
  private toastTimer = 0;
  private readonly beforeOpen: () => void;
  private localId: string | null = null;

  constructor(editor: DreamsEditorController, beforeOpen: () => void) {
    this.editor = editor;
    this.beforeOpen = beforeOpen;
    this.gallery = new Gallery({
      preset: scene => this.run('Ouverture de ' + scene.name + '…', () => this.openPreset(scene)),
      open: entry => {
        if (entry.id === this.localId) this.dialog.close();
        else void this.run('Ouverture de ' + entry.name + '…',
          async () => this.load(await this.library.read(entry.id), entry));
      },
      more: entry => this.showActions(entry),
    });
    const { signal } = editor;
    signal.addEventListener('abort', () => {
      clearTimeout(this.toastTimer);
      this.gallery.clear();
      this.actions.close();
      this.dialog.close();
    }, { once: true });
    editor.onMessage = (message, duration) => this.toast(message, duration);
    if (iPadApp) {
      for (const [event, message] of [
        ['studio-export-saved', 'Copie enregistrée dans Fichiers.'],
        ['studio-export-cancelled', 'Export annulé.'],
        ['studio-export-failed', 'Impossible d’exporter cette copie.'],
      ]) {
        window.addEventListener(event, () => {
          if (this.dialog.open) this.message(message, event === 'studio-export-failed');
          else this.toast(message);
        }, { signal });
      }
    }
    this.button.onclick = () => this.open();
    byId('project-new').onclick = () => {
      if (this.busy || !editor.canManageFiles) return;
      this.beforeOpen();
      void this.openPreset(BLANK_STUDIO);
    };
    for (const id of ['save', 'remix', 'import', 'export'] as const) {
      byId('project-' + id).onclick = () => {
        if (id !== 'save' || this.localId !== editor.genealogy.id) return this.open(id);
        this.open();
        if (!this.dialog.open) return;
        void this.run('Enregistrement…', async () => {
          if (await this.save(false)) {
            this.dialog.close();
            this.toast('Création enregistrée.');
          }
        });
      };
      if (id !== 'remix') byId('gallery-' + id).onclick = () => this.showTools(id);
    }
    byId('close-actions').onclick = () => this.actions.close();
    byId('hide-tools').onclick = () => this.hideTools();
    byId('close-files').onclick = () => this.dialog.close();
    this.dialog.oncancel = event => {
      if (this.busy || this.welcome || !this.tools.hidden) event.preventDefault();
      if (!this.busy && !this.tools.hidden) this.hideTools();
    };
    this.dialog.onclose = () => {
      if (this.dialog.open) return;
      this.gallery.clear();
      this.editor.setGalleryVisible(false);
      // The close event is queued. Keep focus if the next gesture already
      // reached a control, such as a brush slider or the observation tab.
      if (!this.editor.signal.aborted && document.activeElement === document.body) {
        byId('project-btn').focus({ preventScroll: true });
      }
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
      if (!e.metaKey && !e.ctrlKey) return;
      if (editor.interfaceHidden) {
        if (e.code === 'KeyO' || e.code === 'KeyS') e.preventDefault();
        return;
      }
      if (e.code === 'KeyO' && !document.querySelector('dialog[open]')) {
        e.preventDefault();
        this.open();
      }
      if (e.code === 'KeyS') {
        e.preventDefault();
        if (!document.querySelector('dialog[open]')) this.open('save');
        else if (this.dialog.open && !this.welcome && !this.busy && !this.actions.open) this.showTools('save');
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

  open(view?: FileTool | 'welcome'): void {
    if (this.busy || this.dialog.open || byId('decision-dialog', 'dialog').open) return;
    if (!this.editor.canManageFiles) {
      this.toast('Revenez en édition et terminez le geste en cours.');
      return;
    }
    this.beforeOpen();
    this.welcome = view === 'welcome';
    for (const id of ['gallery-current', 'close-files', 'save-tools', 'export-tools']) {
      byId(id).hidden = this.welcome;
    }
    this.dialog.classList.toggle('welcome', this.welcome);
    this.tools.hidden = true;
    this.name.value = this.editor.projectName;
    this.author.value = this.editor.genealogy.author;
    this.updateCurrent();
    byId('v5-notice').hidden = this.welcome || this.editor.sceneDocument().version !== 5;
    this.message('');
    this.gallery.reset();
    this.dialog.showModal();
    this.editor.setGalleryVisible(true);
    this.dialog.querySelector('.creation-gallery')!.scrollTop = 0;
    void this.gallery.refresh(this.library, this.localId);
    if (view && view !== 'welcome') this.showTools(view);
  }

  private updateCurrent(): void {
    const title = byId('current-title');
    title.title = title.textContent = this.editor.projectName;
    title.classList.toggle('dirty', this.editor.dirty);
  }

  private showTools(tool: FileTool): void {
    this.tools.hidden = false;
    // Put the requested controls at the top, including on short split screens.
    const section = byId((tool === 'remix' ? 'save' : tool) + '-tools');
    this.tools.insertBefore(section, this.tools.querySelector('section'));
    this.message(this.editor.logic.testing
      ? 'JSON · pose de repos. PLY et SPLAT · pose du test.' : '');
    const target = { save: 'project-name', remix: 'remix-scene', import: 'choose-file', export: 'export-json-btn' }[tool];
    this.tools.scrollTop = 0;
    byId(target).focus({ preventScroll: true });
    byId(target).scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  private hideTools(): void {
    this.tools.hidden = true;
    byId('files-title').focus({ preventScroll: true });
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
    const header = this.dialog.querySelector<HTMLElement>('.gallery-header')!;
    this.dialog.setAttribute('aria-busy', 'true');
    body.inert = header.inert = true;
    try {
      await work();
    } catch (e) {
      this.message(e instanceof DOMException && e.name === 'QuotaExceededError'
        ? 'Stockage local plein. Exportez une copie JSON.'
        : e instanceof Error ? e.message : 'Opération impossible.', true);
    } finally {
      this.busy = body.inert = header.inert = false;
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
      this.message(iPadApp ? '' : 'Projet JSON exporté.');
      return;
    }
    await this.editor.whenSurfaceReady();
    const chunk = this.editor.captureGeometry();
    const light = input('bake-light').checked ? this.editor.splats.captureLighting() : undefined;
    const buffer = await runFileTask('bake', { format, chunk, light });
    download(new Blob([buffer], { type: 'application/octet-stream' }), scene.name + '.' + format);
    this.message(iPadApp ? '' : format.toUpperCase() + ' · ' + fmt(chunk.count) + ' splats exportés.');
  }

  private importFile(file: File, drop?: [number, number]): void {
    void this.run('Lecture de ' + file.name + '…', async () => {
      const format = file.name.split('.').pop()?.toLowerCase();
      if (format === 'json') {
        await this.load(file);
        return;
      }
      if (format !== 'ply' && format !== 'splat' && format !== 'obj' && format !== 'stl') {
        throw new Error('Choisissez un fichier JSON, PLY, SPLAT, OBJ ou STL.');
      }
      await this.editor.whenSurfaceReady();
      const options = {
        budget: this.editor.remainingSplats, decimate: false, fit: input('scan-fit').checked,
      };
      const scan = await prepareScan(file, format, options, this.editor.signal, this.editor.splats.sceneCount);
      if (!scan) {
        this.message('Import annulé.');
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
    if (!this.editor.canManageFiles || !await this.confirmReplace()) {
      if (this.dialog.open && !this.status.classList.contains('file-error')) this.message('Ouverture annulée.');
      return;
    }
    const projected = scene.objects === this.editor.assembly.objects ? undefined :
      await prepareObjects(scene.objects, this.editor.signal);
    this.beforeOpen();
    this.localId = null;
    this.editor.loadPreset(scene, undefined, projected);
    if (this.dialog.open) {
      await this.editor.whenSurfaceReady();
      this.dialog.close();
    }
  }

  private async confirmReplace(): Promise<boolean> {
    if (!this.editor.hasUnsavedChanges()) return true;
    const choice = await decide({
      title: 'Enregistrer les changements ?',
      description: `« ${this.editor.projectName} » contient des modifications non enregistrées.`,
      accept: 'Enregistrer et continuer', alternate: 'Continuer sans enregistrer',
    });
    if (choice !== 'accept') return choice === 'alternate';
    // Imports and library opens already run inside the file dialog. A preset
    // change enters the same save flow, including storage-error recovery.
    if (this.dialog.open) return this.save(false);
    this.open('save');
    if (!this.dialog.open) return false;
    let saved = false;
    await this.run('Enregistrement…', async () => { saved = await this.save(false); });
    return saved;
  }

  private async load(file: Blob, local?: CreationEntry): Promise<void> {
    const scene = await runFileTask('open', { file });
    // Reloading the active copy has its own explicit destructive confirmation.
    if (local?.id !== this.localId && !await this.confirmReplace()) {
      this.message('Ouverture annulée.');
      return;
    }
    const projected = await prepareObjects(scene.objects, this.editor.signal);
    this.editor.loadPreset(scene, local?.view, projected);
    this.localId = local ? scene.genealogy.id : null;
    await this.editor.whenSurfaceReady();
    this.dialog.close();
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
    const { position, target, far, fov, focus } = this.editor.viewport.opening ?? this.editor.viewport.currentView();
    const view = { position, target, far, fov, focus };
    const [thumbnail, file] = await Promise.all([
      this.editor.captureThumbnail(), runFileTask('save', { scene }),
    ]);
    const save = (replace: boolean) => this.library.save(scene.name, scene.genealogy,
      count.sculpt + count.paint + count.clones, thumbnail, file, { replace, view });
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
        this.message('Enregistrement annulé.');
        return false;
      }
      await save(true);
    }
    this.name.value = scene.name;
    this.localId = scene.id;
    this.editor.markSaved(scene);
    this.updateCurrent();
    this.gallery.reset();
    await this.gallery.refresh(this.library, this.localId);
    this.message(copy ? 'Remix enregistré.' : 'Création enregistrée.');
    return true;
  }

  private showActions(entry: CreationEntry): void {
    byId('creation-title').textContent = entry.name;
    byId('creation-description').textContent = [
      entry.author, new Date(entry.updated).toLocaleDateString('fr-CA'), fmt(entry.splats) + ' splats',
    ].filter(Boolean).join(' · ');
    const reload = byId('creation-reload');
    reload.hidden = this.localId !== entry.id;
    reload.onclick = () => {
      this.actions.close();
      void this.run('Ouverture…', async () => {
        // Even with a clean document, reloading would discard the undo stack.
        const choice = await decide({
          title: 'Recharger la version enregistrée ?',
          description: 'Les modifications en attente et l’historique de cette session seront perdus.',
          accept: 'Recharger', destructive: true,
        });
        if (choice !== 'accept') return this.message('');
        await this.load(await this.library.read(entry.id), entry);
      });
    };
    byId('creation-export').onclick = () => {
      this.actions.close();
      void this.run('Préparation du projet…', async () => {
        download(await this.library.read(entry.id), entry.name + '.json');
        this.message(iPadApp ? '' : 'Projet JSON exporté.');
      });
    };
    byId('creation-remove').onclick = async () => {
      this.actions.close();
      const choice = await decide({
        title: 'Supprimer la copie locale ?',
        description: `« ${entry.name} » sera supprimé de la galerie.` + (this.localId === entry.id ? ' Le projet restera ouvert.' : ''),
        accept: 'Supprimer', destructive: true,
      });
      if (choice !== 'accept') return;
      void this.run('Suppression…', async () => {
        await this.library.delete(entry.id);
        const active = this.localId === entry.id;
        if (active) {
          this.localId = null;
          this.editor.forgetSavedCopy();
          this.updateCurrent();
        }
        await this.gallery.refresh(this.library, this.localId);
        this.message(active ? 'Copie supprimée. La scène ouverte reste à enregistrer.' : 'Copie locale supprimée.');
      });
    };
    this.actions.showModal();
  }
}
