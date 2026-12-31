import { SH_C0, SPLAT_BYTES, type SplatFormat } from './splatExporter.ts';
import { PLY_HEADER_BYTES, plyRecords, type Reader, type Records } from './plyReader.ts';
import { meshRecords, inspectMesh } from './meshReader.ts';

export type ScanFormat = SplatFormat | 'obj' | 'stl';

function splatRecords(buffer: ArrayBuffer, fileSize: number): Records {
  if (!fileSize || fileSize % SPLAT_BYTES) throw new Error('SPLAT invalide. Chaque enregistrement occupe 32 octets.');
  const view = new DataView(buffer);
  const floats = ['x', 'y', 'z', 'scale_0', 'scale_1', 'scale_2'];
  const channels = ['red', 'green', 'blue', 'alpha', 'rot_0', 'rot_1', 'rot_2', 'rot_3'];
  return {
    count: fileSize / SPLAT_BYTES, select() {},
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

/** Bind the fields once per file. Downstream code sees normalized colors,
 * opacity, physical radii and a wxyz quaternion, regardless of source format.
 * Call select in ascending order to keep ASCII imports streaming. */
export function readSplatColumns(buffer: ArrayBuffer, format: ScanFormat, fileSize = buffer.byteLength) {
  const records = format === 'ply' ? plyRecords(buffer, fileSize)
    : format === 'splat' ? splatRecords(buffer, fileSize) : meshRecords(buffer, format);
  function required(key: string): Reader {
    const reader = records.read(key);
    if (!reader) throw new Error('Propriété PLY manquante (' + key + ').');
    return reader;
  }
  const position = ['x', 'y', 'z'].map(required);
  const sh = !!records.read('f_dc_0');
  const rgb = ['red', 'green', 'blue'];
  const hasColor = rgb.some(k => records.read(k));
  function channel(key: string): Reader {
    const read = required(key);
    const type = records.type?.(key);
    if (type === 'ushort' || type === 'uint16') return row => read(row) / 65535;
    if (type?.startsWith('float') || type === 'double') return row => {
      const c = read(row);
      return c > 1 ? c / 255 : c;
    };
    return row => read(row) / 255;
  }
  const colors: Reader[] = rgb.map((key, i) => {
    if (sh) {
      const read = required('f_dc_' + i);
      return row => .5 + SH_C0 * read(row);
    }
    return hasColor ? channel(key) : () => .72;
  });
  const gaussian = sh || !!records.read('scale_0') || !!records.read('rot_0');
  const scales = gaussian ? ['scale_0', 'scale_1', 'scale_2'].map(required) : null;
  const rotation = gaussian ? ['rot_0', 'rot_1', 'rot_2', 'rot_3'].map(required) : null;
  const normals = ['nx', 'ny', 'nz'];
  const normal = !gaussian && normals.every(key => records.read(key)) ? normals.map(required) : undefined;
  const opacity = sh ? required('opacity') : gaussian ? records.read('opacity') : undefined;
  const alpha = records.read('alpha') ? channel('alpha')
    : !gaussian && records.read('opacity') ? channel('opacity') : undefined;
  return {
    count: records.count,
    sourceCount: records.sourceCount ?? records.count,
    select: records.select,
    position,
    color: colors,
    normal,
    faceCount: gaussian ? 0 : (records.faceCount ?? 0),
    visitFaces: records.visitFaces,
    opacity(row: number) {
      const value = opacity ? opacity(row) : alpha ? alpha(row) : 1;
      if (!Number.isFinite(value)) throw new Error('Opacité invalide dans le scan.');
      return opacity ? 1 / (1 + Math.exp(-value)) : value;
    },
    radii: scales?.map(read => format === 'splat' ? read : (row: number) => Math.exp(read(row))),
    rotation,
    // A reduced ASCII file may still have missing rows after the last selected one.
    checkLength() { records.select(records.count - 1); },
  };
}
export type SplatColumns = ReturnType<typeof readSplatColumns>;

export interface ScanInfo {
  kind: 'mesh' | 'points' | 'gaussian';
  count: number;
  faces: number;
}

/** Read a header when possible. OBJ and ASCII STL need a text pass to
 * count vertices and faces, so inspection also runs in a file worker. */
export async function inspectScan(file: File, format: ScanFormat): Promise<ScanInfo> {
  if (format === 'obj' || format === 'stl') return inspectMesh(file, format);
  const header = await file.slice(0, format === 'ply' ? PLY_HEADER_BYTES : SPLAT_BYTES).arrayBuffer();
  const { count, faceCount, radii } = readSplatColumns(header, format, file.size);
  return { count, faces: faceCount, kind: radii ? 'gaussian' : faceCount ? 'mesh' : 'points' };
}
