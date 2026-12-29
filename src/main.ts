import { DreamsEditorController } from './editor/editorController';
import { bindAssemblyPanel } from './ui/assemblyPanel';
import { bindBrushPanel } from './ui/brushPanel';
import { byId } from './ui/controls';
import { bindGuides } from './ui/guides';
import { bindLogic } from './ui/logic';
import { bindPalette } from './ui/palette';
import { bindThermometer } from './ui/thermometer';
import { bindToolbar } from './ui/toolbar';

function bootstrap(): void {
  const editor = new DreamsEditorController(byId('viewport-container'));
  const panels = [
    bindLogic(editor),
    bindToolbar(editor),
    bindGuides(editor),
    bindBrushPanel(editor),
    bindAssemblyPanel(editor),
    bindPalette(editor),
  ];

  function syncUi(): void {
    for (const render of panels) render();
  }
  editor.onUiSync(syncUi);
  import.meta.hot?.dispose(() => editor.dispose());
  syncUi();
  bindThermometer(editor);
}

bootstrap();
