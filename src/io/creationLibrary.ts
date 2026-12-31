import type { GalleryView, Genealogy } from '../types';

export interface CreationEntry {
  id: string;
  name: string;
  author: string;
  updated: number;
  thumbnail: Blob;
  splats: number;
  view?: GalleryView;
}

interface SaveOptions {
  replace?: boolean;
  previousId?: string;
  view?: GalleryView;
}

// An ephemeral WebKit store can accept binary buffers while refusing
// Blob values. Both encodings may coexist, with no database migration.
type StoredFile = Blob | { bytes: ArrayBuffer; type: string };
type StoredEntry = Omit<CreationEntry, 'thumbnail'> & { thumbnail: StoredFile };

function unpack(value: StoredFile): Blob {
  return value instanceof Blob ? value : new Blob([value.bytes], { type: value.type });
}

async function binary(blob: Blob): Promise<StoredFile> {
  return { bytes: await blob.arrayBuffer(), type: blob.type };
}

/** Keep lightweight gallery rows separate from the potentially large project blobs. */
export class CreationLibrary {
  private readonly database: string;
  private connection?: Promise<IDBDatabase>;
  private useBuffers = false;

  constructor(database = 'splatshaper-creations') {
    this.database = database;
  }

  private db(): Promise<IDBDatabase> {
    if (!this.connection) {
      this.connection = new Promise((resolve, reject) => {
        const request = indexedDB.open(this.database, 1);
        request.onupgradeneeded = () => {
          request.result.createObjectStore('entries', { keyPath: 'id' });
          request.result.createObjectStore('scenes');
        };
        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = db.onclose = () => {
            db.close();
            this.connection = undefined;
          };
          resolve(db);
        };
        request.onerror = () => {
          this.connection = undefined;
          reject(request.error);
        };
      });
    }
    return this.connection;
  }

  async list(): Promise<CreationEntry[]> {
    const db = await this.db();
    return new Promise((resolve, reject) => {
      const request = db.transaction('entries').objectStore('entries').getAll();
      request.onsuccess = () => {
        const entries: StoredEntry[] = request.result;
        // A missing preview must never make the original project inaccessible.
        if (entries.some(e => e.thumbnail && !(e.thumbnail instanceof Blob))) this.useBuffers = true;
        resolve(entries.sort((a, b) => b.updated - a.updated).map(entry => ({
          ...entry, thumbnail: entry.thumbnail instanceof Blob || entry.thumbnail?.bytes instanceof ArrayBuffer
            ? unpack(entry.thumbnail) : new Blob(),
        })));
      };
      request.onerror = () => reject(request.error);
    });
  }

  async read(id: string): Promise<Blob> {
    const db = await this.db();
    return new Promise((resolve, reject) => {
      const request = db.transaction('scenes').objectStore('scenes').get(id);
      request.onsuccess = () => {
        if (!request.result) return reject(new Error('Création introuvable.'));
        if (!(request.result instanceof Blob)) this.useBuffers = true;
        resolve(unpack(request.result));
      };
      request.onerror = () => reject(request.error);
    });
  }

  private async write(change: (entries: IDBObjectStore, scenes: IDBObjectStore) => void): Promise<void> {
    const db = await this.db();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['entries', 'scenes'], 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error('Écriture locale annulée.'));
      try {
        change(tx.objectStore('entries'), tx.objectStore('scenes'));
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  }

  async save(name: string, { id, author }: Pick<Genealogy, 'id' | 'author'>, splats: number, thumbnail: Blob,
    file: Blob, { replace = false, previousId, view }: SaveOptions = {}): Promise<void> {
    const store = (image: StoredFile, project: StoredFile) => this.write((entries, scenes) => {
      const entry = { id, name, author, updated: Date.now(), thumbnail: image, splats, view };
      if (previousId && previousId !== id) {
        entries.delete(previousId);
        scenes.delete(previousId);
      }
      // The gallery may be stale or still loading. Enforce uniqueness in the transaction.
      if (replace) {
        entries.put(entry);
        scenes.put(project, id);
      } else {
        entries.add(entry);
        scenes.add(project, id);
      }
    });
    if (!this.useBuffers) {
      try {
        await store(thumbnail, file);
        return;
      } catch (error) {
        if (!(error instanceof DOMException) || !['UnknownError', 'DataCloneError'].includes(error.name)) throw error;
      }
    }
    // Convert outside the transaction, then retry the entire atomic write.
    // Quota and duplicate-id errors must always reach the file dialog.
    const [image, project] = await Promise.all([binary(thumbnail), binary(file)]);
    await store(image, project);
    this.useBuffers = true;
  }

  delete(id: string): Promise<void> {
    return this.write((entries, scenes) => {
      entries.delete(id);
      scenes.delete(id);
    });
  }
}
