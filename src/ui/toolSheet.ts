import type { DreamsEditorController } from '../editor/editorController';
import type { EditorMode } from '../types';
import { buttons, byId } from './controls';

const titles = {
  sculpt: 'Modeler', paint: 'Peindre', coat: 'Teinter', effects: 'Animer',
  assembly: 'Objets', logic: 'Logique', shape: 'Forme', form: 'Régler la forme', profile: 'Texture',
  color: 'Couleur', movement: 'Mouvement', intensity: 'Effets', catalog: 'Ajouter', tree: 'Objets', move: 'Déplacer',
  lights: 'Lumières', gadget: 'Gadgets', radius: 'Rayon du pinceau', pressure: 'Pression de sculpture', quickSettings: 'Réglages rapides', settings: 'Réglages de l’atelier', project: 'Projet',
  quality: 'Image', library: 'Mes objets', parts: 'Formes et peinture',
  transform: 'Transformer', collective: 'Transformer ensemble',
};
type Page = keyof typeof titles;
const menuActions = '.command-menu:not([hidden]) button:enabled:not([hidden])';
const inlineSections = ['section-pigment', 'section-coat-material', 'section-style-flecks'];

/** Only one sheet is ever mounted. Quick pickers and full tools can share
 * existing controls (including their listeners, focus and disclosure state). */
export class ToolSheet {
  onOpen?: (page: Page) => void;
  onClose?: () => void;
  private readonly editor: DreamsEditorController;
  private readonly root = byId('studio-sidebar');
  private readonly body = byId('sheet-body');
  private readonly title = byId('sheet-title');
  private readonly closeButton = byId('close-sheet');
  private readonly tabs = buttons('.mode-tab');
  private readonly triggers = buttons('[data-sheet]');
  private readonly sections = Array.from(this.body.querySelectorAll<HTMLElement>('[data-pages]'));
  private readonly savedDisclosure = new Map<HTMLDetailsElement, boolean>();
  private page: Page | null = null;
  get currentPage() { return this.page; }
  private opener?: HTMLElement;
  private mode: EditorMode;

  constructor(editor: DreamsEditorController) {
    this.editor = editor;
    this.mode = editor.brush.mode;
    const { signal } = editor;
    this.closeButton.onclick = () => this.close(true);
    for (const button of this.triggers) {
      button.setAttribute('aria-controls', this.root.id);
      button.onclick = event => {
        const page = button.dataset.sheet === 'tool' ? editor.brush.mode : button.dataset.sheet as Page;
        if (page === this.page || page === 'quickSettings' && this.page === 'settings') this.close(true);
        else {
          this.open(page, button);
          if (event.detail === 0 && (page === 'project' || page === 'quickSettings')) {
            this.body.querySelector<HTMLButtonElement>(menuActions)?.focus();
          }
        }
      };
    }
    for (const tab of this.tabs) this.bindMode(tab);

    // Consume the dismissing down event before OrbitControls or a brush can take it.
    byId('viewport-container').addEventListener('pointerdown', event => {
      if ((event.target as Element).closest('.qv-pick') || !this.page || this.page === 'tree' || this.page === 'move') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      this.close();
    }, { capture: true, signal });
    window.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || this.editor.drawing || !this.page || document.querySelector('dialog[open]')) return;
      if (this.editor.cancelPick) {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.editor.cancelPick();
        return;
      }
      if (event.target instanceof HTMLInputElement && event.target.id === 'group-name') return;
      if (this.page !== 'collective' && event.target instanceof HTMLInputElement && event.target.closest('.pose-value')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      this.close(true);
    }, { capture: true, signal });
    // WebKit can skip buttons during Tab navigation. Step through the
    // open command list, leaving its boundaries to the normal focus order.
    this.body.addEventListener('keydown', event => {
      if (event.key !== 'Tab' || event.altKey || event.metaKey || event.ctrlKey ||
          !(event.target instanceof HTMLButtonElement) || !event.target.matches(menuActions)) return;
      const actions = Array.from(this.body.querySelectorAll<HTMLButtonElement>(menuActions));
      const next = actions[actions.indexOf(event.target) + (event.shiftKey ? -1 : 1)];
      if (!next) return;
      event.preventDefault();
      next.focus();
    }, { signal });
    this.body.addEventListener('click', event => {
      const button = event.composedPath().find(node => node instanceof HTMLButtonElement);
      if (!button) return;
      if (button.id === 'asm-tool-stamp' || button.dataset.gadget === 'light' || button.matches('[data-frame], [data-density]') ||
          (this.root.classList.contains('quick') && button.matches('.prim-btn, [data-profile-id], [data-effect-id], [data-bp-id], [data-gadget]'))) {
        this.close(true);
      }
    }, { signal });
    this.updateTriggers();
  }

  private bindMode(tab: HTMLButtonElement): void {
    const { editor } = this;
    const { signal } = editor;
    const mode = tab.dataset.mode as EditorMode;
    tab.setAttribute('aria-describedby', 'mode-tip');
    tab.title = titles[mode] + ' (' + (this.tabs.indexOf(tab) + 1) + ') · Réglages au second appui';
    const activate = (direct: boolean) => {
      if (editor.brush.mode === mode) {
        if (!direct && this.page === mode) this.close(true);
        else this.open(mode, tab);
      } else {
        editor.setMode(mode);
        if (editor.brush.mode !== mode) return;
        if (direct) this.open(mode, tab);
      }
    };
    let timer = 0;
    let held = false;
    let pointer: number | null = null;
    let startX = 0, startY = 0;
    function cancel(): void {
      clearTimeout(timer);
      pointer = null;
    }
    tab.addEventListener('pointerdown', event => {
      if (event.button !== 0 || pointer !== null || tab.disabled) return;
      held = false;
      startX = event.clientX;
      startY = event.clientY;
      pointer = event.pointerId;
      timer = window.setTimeout(() => {
        held = true;
        if (!tab.disabled) activate(true);
      }, 420);
    }, { signal });
    tab.addEventListener('pointermove', event => {
      if (event.pointerId === pointer && Math.hypot(event.clientX - startX, event.clientY - startY) > 8) {
        held = true; // Suppress the synthetic click even if the drag ends over this button.
        cancel();
      }
    }, { signal });
    for (const name of ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture']) {
      tab.addEventListener(name, cancel, { signal });
    }
    window.addEventListener('blur', cancel, { signal });
    signal.addEventListener('abort', cancel, { once: true });
    tab.oncontextmenu = event => event.preventDefault();
    tab.onclick = event => {
      if (!held || !event.detail) activate(false);
      held = false;
    };
  }

  private updateTriggers(): void {
    for (const trigger of [...this.tabs, ...this.triggers]) {
      const page = trigger.dataset.sheet === 'tool' ? this.mode : trigger.dataset.mode ?? trigger.dataset.sheet;
      trigger.setAttribute('aria-expanded', String(this.page === page || page === 'quickSettings' && this.page === 'settings'));
    }
  }

  private restoreSections(): void {
    for (const [section, wasOpen] of this.savedDisclosure) {
      section.open = wasOpen;
      section.classList.remove('inline-section');
    }
    this.savedDisclosure.clear();
  }

  open(page: Page, opener: HTMLElement): void {
    if (page === 'tree' && this.editor.brush.assembly.subTool === 'stamp') {
      this.editor.brush.assembly.subTool = 'select';
      this.editor.interaction.selectAfterPlacement = false;
      this.editor.scheduleStrokePreview();
    }
    if (page === 'collective' && this.editor.assembly.selection.ids.size < 2) return;
    if (this.page && page !== this.page) this.leavePage();
    this.restoreSections();
    const top = page === 'quality' || page === 'project' || page === 'settings' || page === 'quickSettings';
    const tool = page === this.editor.brush.mode;
    this.opener = page === 'settings' || page === 'quality' ? byId('settings-btn') : this.root.contains(opener) ? byId('mode-' + this.mode + '-btn') : opener;
    this.page = page;
    this.title.textContent = page === 'project' ? this.editor.projectName : titles[page];
    if (page === 'project') {
      const name = opener.querySelector('span')!;
      this.root.classList.toggle('truncated', !name.clientWidth || name.scrollWidth > name.clientWidth);
    }
    this.root.dataset.page = page;
    this.root.classList.toggle('top', top);
    this.root.classList.toggle('quick', !top && !tool);
    for (const section of this.sections) section.hidden = !section.dataset.pages!.split(' ').includes(page);
    if (page === 'color' || page === 'coat') {
      for (const id of page === 'color' ? ['section-pigment'] : inlineSections) {
        const section = byId(id, 'details');
        this.savedDisclosure.set(section, section.open);
        section.classList.add('inline-section');
        section.open = true;
      }
    }
    this.root.hidden = false;
    this.onOpen?.(page);
    this.updateTriggers();
    if (page !== 'tree') this.body.scrollTop = 0;
    this.editor.refreshUi();
    const focus = page === 'project' ? byId('project-new') : this.closeButton;
    focus.focus({ preventScroll: true });
  }

  private leavePage(): void {
    this.editor.handles.adjustment = undefined;
    this.editor.handles.invalidate();
    this.onClose?.();
  }

  close(restoreFocus = false): void {
    if (!this.page) return;
    const wasTree = this.page === 'tree';
    this.page = null;
    this.root.hidden = true;
    this.leavePage();
    if (wasTree || this.editor.logic.selected?.kind === 'light') this.editor.refreshUi();
    if (this.opener?.matches('[data-handle]')) this.editor.handles.sync();
    this.restoreSections();
    this.updateTriggers();
    if (restoreFocus) {
      const origin = this.opener?.getClientRects().length ? this.opener : byId('mode-' + this.mode + '-btn');
      origin.focus({ preventScroll: true });
    }
  }

  render(): void {
    const { brush, puppet, logic } = this.editor;
    const grouping = !!this.editor.objects.selection;
    if (brush.mode !== this.mode || this.editor.interfaceHidden || puppet.isPossessed || this.editor.navigation.active || (logic.testing && (this.page === 'gadget' || this.page === 'lights')) ||
        this.page === 'parts' && !grouping || this.page === 'assembly' && grouping ||
        this.page === 'collective' && (this.editor.handles.adjustment?.selection !== this.editor.assembly.selection ||
          brush.assembly.subTool !== 'select') ||
        this.page === 'transform' && (!this.editor.assembly.selectedCloneId || brush.assembly.subTool !== 'select')) this.close();
    this.mode = brush.mode;
    if (this.page === 'project') this.title.textContent = this.editor.projectName;
    if (this.page === 'color' && this.mode === 'coat' && !brush.coatChannels.applyTint) this.close();
    if (this.page === 'color') {
      byId('section-coat-material').hidden = this.mode !== 'sculpt' && this.mode !== 'paint' &&
        !(this.mode === 'coat' && brush.coatChannels.applyFinish);
    }
    if (this.page === 'coat') {
      const { applyTint, applyFinish, applyStyle } = brush.coatChannels;
      byId('section-pigment').hidden = !applyTint;
      byId('section-coat-material').hidden = !applyFinish;
      byId('section-style-flecks').hidden = !applyStyle;
    }
    if (this.page === 'move' && (!this.editor.assembly.selection.ids.size || brush.assembly.subTool !== 'select')) this.close();
    if (this.page === 'tree') this.title.textContent = this.editor.assembly.groups.scope?.name ?? 'Objets';
    if (this.page === 'assembly') {
      byId('section-pigment').hidden = brush.assembly.subTool === 'select' && !this.editor.assembly.selectedCloneId;
    }
    const detail = this.mode === 'sculpt' && brush.detailLevel !== undefined;
    if (this.page === 'sculpt') {
      this.title.textContent = detail ? 'Détail local' : titles.sculpt;
      for (const section of this.sections) section.hidden = !section.dataset.pages!.split(' ').includes(detail ? 'detail' : 'sculpt');
    }
    const palette = byId('palette');
    byId('compact-tool').dataset.sheet = grouping ? 'parts' : 'tool';
    for (const rail of Array.from(palette.querySelectorAll<HTMLElement>('[data-rail]'))) {
      rail.hidden = rail.dataset.rail !== (grouping ? 'parts' : detail ? 'detail' : this.mode);
    }
    const noBrush = this.mode === 'logic' || this.mode === 'assembly';
    palette.classList.toggle('actions-only', noBrush);
    palette.setAttribute('aria-label', 'Palette · ' + (detail ? 'Détail local' : titles[this.mode]));
    byId('rail-brush').hidden = noBrush;
    byId('pressure-control').hidden = detail || this.mode !== 'sculpt';
    byId('color-btn').hidden = detail || this.mode === 'effects' || this.mode === 'coat' && !brush.coatChannels.applyTint;
  }
}
