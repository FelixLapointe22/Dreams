import { CreationLibrary } from './creationLibrary.ts';
import { validateObject } from './sceneSchema.ts';
import type { ObjectSource } from '../types.ts';

/** Separate storage and thumbnails from the project gallery. Each id identifies
 * one immutable edition. A scene can be reopened without access to this library. */
export class ObjectLibrary {
  private readonly files = new CreationLibrary('splatshaper-objects');

  list() { return this.files.list(); }
  remove(id: string) { return this.files.delete(id); }

  async read(id: string): Promise<ObjectSource> {
    const data: unknown = JSON.parse(await (await this.files.read(id)).text());
    validateObject(data);
    if (data.id !== id) throw new Error('Cette version est introuvable.');
    return data;
  }

  async publish(source: ObjectSource, count: number, image: Blob, previous?: ObjectSource): Promise<void> {
    validateObject(source);
    let replaced: string | undefined;
    if (previous) {
      // A JSON import can supply arbitrary ids. Never overwrite an unrelated
      // local model, or a more recent edition saved by another project.
      const current = await this.read(previous.id).catch(() => undefined);
      if (current && JSON.stringify(current) === JSON.stringify(previous)) replaced = previous.id;
    }
    const file = new Blob([JSON.stringify(source)], { type: 'application/json' });
    await this.files.save(source.name, { id: source.id, author: '' }, count, image, file, { previousId: replaced });
  }
}
