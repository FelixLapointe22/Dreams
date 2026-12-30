import { byId } from './controls';

interface Choice {
  title: string;
  description: string;
  accept: string;
  alternate?: string;
  destructive?: boolean;
}

/** A nested, native modal works over both the editor and the file manager.
 * Treat Escape, an external close and duplicate requests as cancellation. */
export function decide(choice: Choice): Promise<'accept' | 'alternate' | 'cancel'> {
  const dialog = byId('decision-dialog', 'dialog');
  if (dialog.open) return Promise.resolve('cancel');
  byId('decision-title').textContent = choice.title;
  byId('decision-description').textContent = choice.description;
  const accept = dialog.querySelector<HTMLButtonElement>('[value=accept]')!;
  const alternate = dialog.querySelector<HTMLButtonElement>('[value=alternate]')!;
  accept.textContent = choice.accept;
  accept.classList.toggle('destructive', !!choice.destructive);
  alternate.textContent = choice.alternate ?? '';
  alternate.hidden = !choice.alternate;
  return new Promise(resolve => {
    const form = dialog.querySelector('form')!;
    function finish(result?: string): void {
      form.onsubmit = dialog.oncancel = dialog.onclose = null;
      dialog.close();
      resolve(result === 'accept' || result === 'alternate' ? result : 'cancel');
    }
    form.onsubmit = event => {
      event.preventDefault();
      finish(event.submitter?.getAttribute('value') ?? undefined);
    };
    dialog.oncancel = event => {
      event.preventDefault();
      finish();
    };
    // A previous close event may arrive after the next dialog has opened.
    dialog.onclose = () => { if (!dialog.open) finish(); };
    dialog.showModal();
  });
}
