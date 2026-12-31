import { DreamsEditorController } from './editor/editorController';
import { GALLERY_PRESETS, preparePreset } from './editor/presets';
import { bindActionBanner } from './ui/actionBanner';
import { bindAssemblyPanel } from './ui/assemblyPanel';
import { bindBrushPanel } from './ui/brushPanel';
import { byId } from './ui/controls';
import { bindGestureDiagnostics } from './ui/gestureDiagnostics';
import { bindGuides } from './ui/guides';
import { bindLogic } from './ui/logic';
import { bindNavigation } from './ui/navigation';
import { bindPalette } from './ui/palette';
import { bindPlayControls } from './ui/playControls';
import { offerRecovery } from './ui/recovery';
import { bindThermometer } from './ui/thermometer';
import { bindToolbar } from './ui/toolbar';
import { bindVisualViewport } from './ui/visualViewport';

async function bootstrap(): Promise<void> {
  // Known demo links can still take a browser straight to a specific example.
  const requested = new URLSearchParams(location.search).get('scene');
  const selected = GALLERY_PRESETS.find(scene => scene.id === requested);
  let initial;
  if (selected) {
    try { initial = 'load' in selected ? await preparePreset(selected) : selected; }
    catch (error) { console.error(error); }
  }
  let editor: DreamsEditorController;
  try {
    editor = new DreamsEditorController(byId('viewport-container'), initial);
  } catch (error) {
    void offerRecovery();
    if (!(error instanceof Error && /WebGL/i.test(error.message))) throw error;
    return;
  }
  const logic = bindLogic(editor);
  const toolbar = bindToolbar(editor);
  const panels = [
    logic,
    toolbar.sync,
    bindGuides(editor),
    bindBrushPanel(editor),
    bindAssemblyPanel(editor),
    bindPalette(editor),
    bindActionBanner(editor),
    bindPlayControls(editor),
    bindNavigation(editor),
  ];

  function syncUi(): void {
    for (const render of panels) render();
  }
  editor.onUiSync(syncUi);
  import.meta.hot?.dispose(() => editor.dispose());
  syncUi();
  bindGestureDiagnostics(editor);
  bindThermometer(editor);
  bindVisualViewport(editor.signal);
  byId('studio-start').hidden = true;
  byId('app').inert = false;
  if (!initial) toolbar.files.open('welcome');
}

void bootstrap();
