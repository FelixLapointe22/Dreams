import { DreamsEditorController } from './editor/editorController';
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

function bootstrap(): void {
  let editor: DreamsEditorController;
  try {
    editor = new DreamsEditorController(byId('viewport-container'));
  } catch (error) {
    void offerRecovery();
    if (!(error instanceof Error && /WebGL/i.test(error.message))) throw error;
    return;
  }
  const panels = [
    bindLogic(editor),
    bindToolbar(editor),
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
}

bootstrap();
