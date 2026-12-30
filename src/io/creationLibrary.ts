import type { Genealogy } from '../types';

export interface CreationEntry {
  id: string;
  name: string;
  author: string;
  updated: number;
  thumbnail: Blob;
  splats: number;
}

/** Keep lightweight gallery rows separate from the potentially large project blobs. */
export class CreationLibrary {
  private readonly database: string;
  private connection?: Promise<IDBDatabase>;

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
          db.onversionchange = () => {
            db.close();
            this.connection = undefined;
          };
          resolve(db);
        };
        request.onerror = () => reject(request.error);
      });
    }
    return this.connection;
  }

  async list(): Promise<CreationEntry[]> {
    const db = await this.db();
    return new Promise((resolve, reject) => {
      const request = db.transaction('entries').objectStore('entries').getAll();
      request.onsuccess = () => resolve(request.result.sort((a, b) => b.updated - a.updated));
      request.onerror = () => reject(request.error);
    });
  }

  async read(id: string): Promise<Blob> {
    const db = await this.db();
    return new Promise((resolve, reject) => {
      const request = db.transaction('scenes').objectStore('scenes').get(id);
      request.onsuccess = () => request.result ? resolve(request.result) : reject(new Error('Création introuvable.'));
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

  save(name: string, { id, author }: Pick<Genealogy, 'id' | 'author'>, splats: number, thumbnail: Blob,
    file: Blob, replace = false, previousId?: string): Promise<void> {
    return this.write((entries, scenes) => {
      const entry = { id, name, author, updated: Date.now(), thumbnail, splats };
      if (previousId && previousId !== id) {
        entries.delete(previousId);
        scenes.delete(previousId);
      }
      // The gallery may be stale or still loading. Enforce uniqueness in the transaction.
      if (replace) {
        entries.put(entry);
        scenes.put(file, id);
      } else {
        entries.add(entry);
        scenes.add(file, id);
      }
    });
  }

  delete(id: string): Promise<void> {
    return this.write((entries, scenes) => {
      entries.delete(id);
      scenes.delete(id);
    });
  }
}
