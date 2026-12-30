import type { DreamsEditorController } from '../editor/editorController';
import type { CompiledObject } from '../editor/objectGeometry';
import { ObjectLibrary } from '../io/objectLibrary';
import type { ObjectSource } from '../types';
import { byId, describe } from './controls';
import { decide } from './decision';
import { objectThumbnail, thumbnailBlob } from './objectThumbnail';
import type { ToolSheet } from './toolSheet';

const errorText = (error: unknown) => error instanceof Error ? error.message : 'Opération impossible.';

export function bindLibrary(editor: DreamsEditorController, sheet: ToolSheet) {
  const library = new ObjectLibrary();
  const list = byId('object-library-list');
  const message = byId('object-library-info');
  const urls: string[] = [];
  let revision = 0;
  let writes = Promise.resolve();

  function clear(): void {
    revision++;
    for (const url of urls.splice(0)) URL.revokeObjectURL(url);
    list.replaceChildren();
  }
  editor.signal.addEventListener('abort', clear, { once: true });
  sheet.onClose = clear;

  function save(model: CompiledObject, previous?: ObjectSource): Promise<void> {
    const { source, baseSplatCount } = model;
    // Serialize rapid consecutive edits so an older thumbnail cannot win.
    const pending = writes.then(async () => {
      const blob = await thumbnailBlob(model);
      await library.publish(source, baseSplatCount, blob, previous);
    });
    writes = pending.catch(() => {});
    return pending.catch(() => {
      throw new Error('Enregistrement impossible dans Mes objets. Le brouillon reste ouvert.');
    });
  }

  function publish(model: CompiledObject, previous?: ObjectSource): Promise<void> {
    return save(model, previous).then(() => {
      const { source } = model;
      if (!editor.signal.aborted) editor.onMessage?.('« ' + source.name + ' » enregistré dans Mes objets.');
    }).catch(() => {
      if (!editor.signal.aborted) editor.onMessage?.('Objet conservé dans la scène. Bibliothèque indisponible, enregistrez le projet JSON.', 4800);
    });
  }

  function row(name: string, count: number, picture: HTMLElement, action: () => Promise<ObjectSource>, local?: CompiledObject) {
    const line = document.createElement('article');
    line.className = 'object-entry';
    line.setAttribute('aria-label', name);
    const heading = document.createElement('label');
    const place = document.createElement('button');
    const edit = document.createElement('button');
    place.id = 'place-model-' + list.childElementCount;
    heading.htmlFor = place.id;
    const label = document.createElement('span');
    const cost = document.createElement('small');
    label.textContent = name;
    cost.textContent = count.toLocaleString('fr-FR') + ' splats';
    label.append(cost);
    heading.append(picture, label);
    edit.innerHTML = '<svg aria-hidden="true"><use href="#crayon"/></svg>Modifier';
    place.innerHTML = '<svg aria-hidden="true"><use href="#placer"/></svg>Placer';
    edit.className = 'edit-library-model';
    place.className = 'place-library-model';
    describe(place, 'Placer ' + name);
    describe(edit, 'Modifier ' + name);
    async function choose(modify: boolean) {
      const ticket = revision;
      place.disabled = edit.disabled = more.disabled = true;
      try {
        const source = await action();
        if (ticket !== revision || !editor.canManageFiles) return;
        if (modify) {
          sheet.close();
          await editor.objects.begin(source);
          if (editor.objects.draft) editor.hint('Modifiez le modèle, puis touchez Terminer pour revenir à Mes objets.');
        } else if (editor.objects.use(source)) sheet.close(true);
      } catch (error) {
        if (ticket === revision) message.textContent = errorText(error);
      } finally { place.disabled = edit.disabled = more.disabled = false; }
    }
    place.onclick = () => choose(false);
    edit.onclick = () => choose(true);
    const more = document.createElement('button');
    more.className = 'library-extra';
    if (local) {
      more.textContent = 'Garder';
      describe(more, 'Garder ' + name + ' dans Mes objets');
      more.onclick = async () => {
        const ticket = revision;
        more.disabled = true;
        await publish(local);
        if (ticket === revision) void open();
      };
    } else {
      more.innerHTML = '<svg aria-hidden="true"><use href="#corbeille"/></svg>';
      describe(more, 'Retirer ' + name + ' de Mes objets');
    }
    const actions = document.createElement('div');
    actions.className = 'library-actions';
    actions.append(edit, place);
    line.append(heading, more, actions);
    list.append(line);
    return more;
  }

  async function open(): Promise<void> {
    clear();
    const ticket = revision;
    message.textContent = 'Ouverture de la bibliothèque…';
    await writes;
    if (ticket !== revision) return;
    const saved = new Set<string>();
    try {
      const items = await library.list();
      if (ticket !== revision) return;
      message.textContent = items.length ? ''
        : 'Terminez un objet pour le retrouver ici dans tous vos projets sur ce navigateur.';
      for (const item of items) {
        const image = new Image();
        image.alt = '';
        image.src = URL.createObjectURL(item.thumbnail);
        urls.push(image.src);
        saved.add(item.id);
        const remove = row(item.name, item.splats, image, () => library.read(item.id));
        remove.onclick = async () => {
          const answer = await decide({
            title: 'Retirer « ' + item.name + ' » de Mes objets ?',
            description: 'Les exemplaires dans les scènes sont conservés. La suppression de la bibliothèque est définitive.',
            accept: 'Retirer de la bibliothèque', destructive: true,
          });
          if (answer !== 'accept' || ticket !== revision) return;
          try {
            await library.remove(item.id);
            if (ticket === revision) void open();
          } catch { message.textContent = 'Suppression impossible dans ce navigateur.'; }
        };
      }
    } catch {
      if (ticket !== revision) return;
      message.textContent = 'Stockage local indisponible. Les objets du projet restent accessibles.';
    }
    const used = new Set(editor.assembly.getClones().map(c => c.blueprintId));
    const local = editor.assembly.objects.filter(m => !saved.has(m.id) && used.has(m.id));
    if (local.length) {
      const heading = document.createElement('strong');
      heading.textContent = 'Dans cette scène uniquement';
      list.append(heading);
    }
    for (const source of local) {
      const item = editor.assembly.object(source.id)!;
      const picture = document.createElement('canvas');
      picture.width = 160;
      picture.height = 120;
      picture.getContext('2d')!.drawImage(objectThumbnail(item), 0, 0);
      row(source.name, item.baseSplatCount, picture, async () => source, item);
    }
  }
  return { open, publish, save };
}
