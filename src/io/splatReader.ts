import { SH_C0, SPLAT_BYTES, type SplatFormat } from './splatExporter.ts';

type Reader = (row: number) => number;
interface Records {
  count: number;
  select(row: number): void;
  read(name: string): Reader | undefined;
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

function plyRecords(buffer: ArrayBuffer): Records {
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder('ascii');
  const text = decoder.decode(bytes.subarray(0, 1024 * 1024));
  const end = /^end_header[ \t]*\r?\n/m.exec(text);
  if (!/^ply\r?\n/.test(text) || !end) throw new Error('En-tête PLY absent ou incomplet.');
  const offset = end.index + end[0].length;
  const fields = new Map<string, { type: string; byte: number; column: number }>();
  let format = '', count = 0, stride = 0, element = '';
  for (const line of text.slice(0, end.index).split('\n')) {
    const [key, type, name] = line.trim().split(/\s+/);
    if (key === 'format') format = type;
    if (key === 'element') {
      if (element === 'vertex') break;
      if (type !== 'vertex' && Number(name) !== 0) throw new Error('Le premier élément PLY doit être vertex. Vérifiez que le fichier est décompressé.');
      element = type;
      if (type === 'vertex') count = Number(name);
    }
    if (element !== 'vertex' || key !== 'property') continue;
    const size = scalarBytes.get(type);
    if (!size || !name || fields.has(name)) throw new Error('Propriété PLY invalide ou non prise en charge.');
    fields.set(name, { type, byte: stride, column: fields.size });
    stride += size;
  }
  if (!Number.isSafeInteger(count) || count < 1 || !stride) throw new Error('Le PLY ne contient aucun sommet valide.');
  if (format === 'ascii') {
    let start = offset, current = -1;
    let values: string[] = [];
    return {
      count,
      select(row) {
        while (current < row) {
          if (start >= bytes.length) throw new Error('Sommets PLY ASCII tronqués.');
          const newline = bytes.indexOf(10, start);
          const stop = newline < 0 ? bytes.length : newline;
          current++;
          if (current === row) {
            values = decoder.decode(bytes.subarray(start, stop)).trim().split(/\s+/);
            if (values.length < fields.size) throw new Error('Sommet PLY ASCII incomplet.');
          }
          start = stop + 1;
        }
      },
      read(name) {
        const prop = fields.get(name);
        return prop && (() => Number(values[prop.column]));
      },
    };
  }
  const little = format === 'binary_little_endian';
  if (!little && format !== 'binary_big_endian') throw new Error('Encodage PLY inconnu.');
  if (count * stride > buffer.byteLength - offset) throw new Error('Données PLY tronquées.');
  const view = new DataView(buffer, offset);
  return {
    count, select() {},
    read(name) {
      const prop = fields.get(name);
      return prop && (row => scalar(view, prop.type, row * stride + prop.byte, little));
    },
  };
}

function splatRecords(buffer: ArrayBuffer): Records {
  if (!buffer.byteLength || buffer.byteLength % SPLAT_BYTES) throw new Error('SPLAT invalide. Chaque enregistrement occupe 32 octets.');
  const view = new DataView(buffer);
  const floats = ['x', 'y', 'z', 'scale_0', 'scale_1', 'scale_2'];
  const channels = ['red', 'green', 'blue', 'alpha', 'rot_0', 'rot_1', 'rot_2', 'rot_3'];
  return {
    count: buffer.byteLength / SPLAT_BYTES, select() {},
    read(name) {
      const f = floats.indexOf(name);
      if (f >= 0) return row => view.getFloat32(row * SPLAT_BYTES + 4 * f, true);
      const b = channels.indexOf(name);
      if (b < 0) return;
      return row => {
        const v = view.getUint8(row * SPLAT_BYTES + 24 + b);
        return b < 4 ? v : (v - 128) / 128;
      };
    },
  };
}

/** Bind the fields once per file. Downstream code always sees linear colors,
 * opacity, physical radii and a wxyz quaternion, regardless of source format.
 * Call select in ascending order to keep ASCII imports streaming. */
export function readSplatColumns(buffer: ArrayBuffer, format: SplatFormat) {
  const records = format === 'ply' ? plyRecords(buffer) : splatRecords(buffer);
  function required(key: string): Reader {
    const reader = records.read(key);
    if (!reader) throw new Error('Propriété PLY manquante (' + key + ').');
    return reader;
  }
  const position = ['x', 'y', 'z'].map(required);
  const sh = !!records.read('f_dc_0');
  const colors = (sh ? ['f_dc_0', 'f_dc_1', 'f_dc_2'] : ['red', 'green', 'blue']).map(required);
  const gaussian = sh || !!records.read('scale_0') || !!records.read('rot_0');
  const scales = gaussian ? ['scale_0', 'scale_1', 'scale_2'].map(required) : null;
  const rotation = gaussian ? ['rot_0', 'rot_1', 'rot_2', 'rot_3'].map(required) : null;
  const opacity = sh ? required('opacity') : records.read('opacity');
  const alpha = records.read('alpha');
  return {
    count: records.count,
    select: records.select,
    position,
    color: colors.map(read => sh ? (row: number) => 0.5 + SH_C0 * read(row) : (row: number) => read(row) / 255),
    opacity(row: number) {
      const value = opacity ? opacity(row) : alpha ? alpha(row) : 255;
      if (!Number.isFinite(value)) throw new Error('Opacité invalide dans le scan.');
      return opacity ? 1 / (1 + Math.exp(-value)) : value / 255;
    },
    radii: scales?.map(read => format === 'splat' ? read : (row: number) => Math.exp(read(row))),
    rotation,
    // A reduced ASCII file may still have missing rows after the last selected one.
    checkLength() { records.select(records.count - 1); },
  };
}
