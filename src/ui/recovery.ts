import { iPadApp } from './platform';
import { CreationLibrary } from '../io/creationLibrary';
import { byId } from './controls';
import { download } from './filePanel';

/** A browser without WebGL can still return the original stored JSON blobs. */
export async function offerRecovery(): Promise<void> {
  byId('app').hidden = true;
  byId('studio-start').querySelector('p')!.textContent = 'L’atelier 3D ne peut pas démarrer. Vérifiez que WebGL 2 est disponible.';
  byId('studio-recovery').hidden = false;
  byId('studio-retry').onclick = () => window.location.reload();
  const status = byId('recovery-status');
  const files = byId('recovery-files');
  const library = new CreationLibrary();
  try {
    const entries = await library.list();
    status.textContent = entries.length ? 'Récupérez vos créations au format JSON.' : 'Aucune création locale.';
    for (const { id, name } of entries) {
      const save = document.createElement('button');
      save.textContent = (iPadApp ? 'Exporter « ' : 'Télécharger « ') + name + ' »';
      save.onclick = async () => {
        try {
          download(await library.read(id), name + '.json');
        } catch {
          status.textContent = 'Lecture impossible. Vérifiez le stockage local.';
        }
      };
      files.append(save);
    }
  } catch {
    status.textContent = 'Le stockage local est indisponible.';
  }
}
