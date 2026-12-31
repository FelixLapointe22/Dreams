/** Read the vertex table once and revisit faces directly in the source file.
 * No array of triangle objects or copy of the index buffer is needed. */
export type Reader = (row: number) => number;
export type FaceVisitor = (indices: readonly number[]) => void;
export interface Records {
  count: number;
  sourceCount?: number;
  select(row: number): void;
  read(name: string): Reader | undefined;
  type?(name: string): string | undefined;
  faceCount?: number;
  visitFaces?(visitor: FaceVisitor): void;
}

const scalarBytes = new Map([
  ['uchar', 1], ['uint8', 1], ['char', 1], ['int8', 1],
  ['short', 2], ['int16', 2], ['ushort', 2], ['uint16', 2],
  ['float', 4], ['float32', 4], ['int', 4], ['int32', 4], ['uint', 4], ['uint32', 4],
  ['double', 8], ['float64', 8],
]);

function scalar(view: DataView, type: string, p: number, little: boolean): number {
  switch (type) {
    case 'uchar': case 'uint8': return view.getUint8(p);
    case 'char': case 'int8': return view.getInt8(p);
    case 'short': case 'int16': return view.getInt16(p, little);
    case 'ushort': case 'uint16': return view.getUint16(p, little);
    case 'int': case 'int32': return view.getInt32(p, little);
    case 'uint': case 'uint32': return view.getUint32(p, little);
    case 'double': case 'float64': return view.getFloat64(p, little);
    default: return view.getFloat32(p, little);
  }
}

interface Property { type: string; length?: string; indices: boolean }

export const PLY_HEADER_BYTES = 1024 * 1024;

export function plyRecords(buffer: ArrayBuffer, fileSize: number): Records {
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder('ascii');
  const text = decoder.decode(bytes.subarray(0, PLY_HEADER_BYTES));
  const end = /^end_header[ \t]*\r?\n/m.exec(text);
  if (!/^ply\r?\n/.test(text) || !end) throw new Error('En-tête PLY absent ou incomplet.');
  const offset = end.index + end[0].length;
  const fields = new Map<string, { type: string; byte: number; column: number }>();
  const properties: Property[] = [];
  let format = '', count = 0, stride = 0, element = '', faceCount = 0, skipped = false;
  for (const line of text.slice(0, end.index).split('\n')) {
    const [key, type, name, item, listName] = line.trim().split(/\s+/);
    if (key === 'format') format = type;
    if (key === 'element') {
      const rows = Number(name);
      if (!Number.isSafeInteger(rows) || rows < 0) throw new Error('Nombre d’éléments PLY invalide.');
      if (type === 'chunk' && rows) throw new Error('PLY compressé. Décompressez le fichier avant de l’importer.');
      if (!count && rows && type !== 'vertex') throw new Error('Le premier élément PLY doit être vertex.');
      element = type;
      if (type === 'vertex') {
        if (count) throw new Error('Table des sommets PLY en double.');
        count = rows;
      } else if (type === 'face' && rows) {
        if (skipped || faceCount) throw new Error('Les faces PLY doivent suivre les sommets.');
        faceCount = rows;
      } else if (rows) skipped = true;
    }
    if (key !== 'property') continue;
    if (element === 'vertex') {
      if (name === 'packed_position') throw new Error('PLY compressé. Décompressez le fichier avant de l’importer.');
      const size = scalarBytes.get(type);
      if (!size || !name || fields.has(name)) throw new Error('Propriété PLY invalide ou non prise en charge.');
      fields.set(name, { type, byte: stride, column: fields.size });
      stride += size;
    } else if (element === 'face' && faceCount) {
      const list = type === 'list';
      if (!scalarBytes.has(list ? item : type) || list && !scalarBytes.has(name)) throw new Error('Propriété de face PLY inconnue.');
      properties.push({ type: list ? item : type, length: list ? name : undefined,
        indices: list && (listName === 'vertex_indices' || listName === 'vertex_index') });
    }
  }
  if (!count || !stride) throw new Error('Le PLY ne contient aucun sommet valide.');
  if (faceCount && properties.filter(p => p.indices).length !== 1) throw new Error('Indices des faces PLY manquants ou ambigus.');
  const ascii = format === 'ascii';
  const little = format === 'binary_little_endian';
  if (!ascii && !little && format !== 'binary_big_endian') throw new Error('Encodage PLY inconnu.');
  if (count * (ascii ? fields.size : stride) > fileSize - offset) throw new Error('Sommets PLY tronqués.');
  const view = new DataView(buffer);
  let start = offset, current = -1;
  let values: string[] = [];

  function lineAt(index: number): number {
    if (index >= bytes.length) throw new Error('Sommets ou indices PLY tronqués.');
    const next = bytes.indexOf(10, index);
    return next < 0 ? bytes.length : next;
  }

  return {
    count, faceCount,
    type(name) { return fields.get(name)?.type; },
    select(row) {
      if (!ascii) return;
      while (current < row) {
        const stop = lineAt(start);
        if (++current === row) {
          values = decoder.decode(bytes.subarray(start, stop)).trim().split(/\s+/);
          if (values.length < fields.size) throw new Error('Sommet PLY ASCII incomplet.');
        }
        start = stop + 1;
      }
    },
    read(name) {
      const prop = fields.get(name);
      if (!prop) return;
      return ascii ? () => Number(values[prop.column]) :
        row => scalar(view, prop.type, offset + row * stride + prop.byte, little);
    },
    visitFaces(visitor) {
      // ASCII vertices have already advanced start to the first face.
      let pos = ascii ? start : offset + count * stride;
      const indices: number[] = [];
      let tokens: string[] = [], column = 0;
      function read(type: string): number {
        if (ascii) {
          if (column >= tokens.length) throw new Error('Indices PLY tronqués.');
          return Number(tokens[column++]);
        }
        const size = scalarBytes.get(type)!;
        if (pos + size > bytes.length) throw new Error('Indices PLY tronqués.');
        const value = scalar(view, type, pos, little);
        pos += size;
        return value;
      }
      for (let row = 0; row < faceCount; row++) {
        if (ascii) {
          const stop = lineAt(pos);
          tokens = decoder.decode(bytes.subarray(pos, stop)).trim().split(/\s+/);
          column = 0;
          pos = stop + 1;
        }
        for (const prop of properties) {
          const n = prop.length ? read(prop.length) : 1;
          if (!Number.isSafeInteger(n) || n < 0) throw new Error('Longueur de face PLY invalide.');
          if (!prop.indices) {
            if (ascii) column += n;
            else pos += n * scalarBytes.get(prop.type)!;
            if (ascii ? column > tokens.length : pos > bytes.length) throw new Error('Propriétés de face PLY tronquées.');
            continue;
          }
          if (n < 3 || n > count) throw new Error('Face PLY invalide.');
          for (let i = 0; i < n; i++) {
            const index = read(prop.type);
            if (!Number.isInteger(index) || index < 0 || index >= count) throw new Error('Indice de sommet PLY hors limites.');
            indices[i] = index;
          }
          indices.length = n;
        }
        visitor(indices);
      }
    },
  };
}
