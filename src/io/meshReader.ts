import type { Records } from './plyReader.ts';

type MeshFormat = 'obj' | 'stl';
const axes = ['x', 'y', 'z'];
const rgb = ['red', 'green', 'blue'];

// OBJ and ASCII STL have no count header. Iterate over the text without
// retaining an array of every line or of every corner in every polygon.
function* lines(text: string) {
  for (const match of text.matchAll(/[^\n\r]+/g)) {
    const line = match[0].split('#', 1)[0].trim();
    if (line) yield line;
  }
}

function binaryFacets(data: ArrayBuffer, size: number): number | undefined {
  if (data.byteLength >= 84) {
    const count = new DataView(data).getUint32(80, true);
    // The header is arbitrary and may itself begin with "solid".
    if (count && 84 + 50 * count === size) return count;
  }
  if (!/^\s*solid\b/i.test(new TextDecoder().decode(data.slice(0, 80)))) {
    throw new Error('STL binaire invalide ou tronqué.');
  }
  return;
}

function counts(text: string, format: MeshFormat) {
  let count = 0, faces = 0, normals = 0;
  for (const line of lines(text)) {
    if (format === 'obj') {
      if (/^v\s/.test(line)) count++;
      else if (/^f\s/.test(line)) faces++;
      else if (/^vn\s/.test(line)) normals++;
    } else {
      if (/^vertex\s/i.test(line)) count++;
      else if (/^facet\s/i.test(line)) faces++;
    }
  }
  if (!faces || count < 3 || (format === 'stl' && count !== 3 * faces)) {
    throw new Error('Le fichier ' + format.toUpperCase() + ' ne contient pas de maillage valide.');
  }
  return { count, faces, normals };
}

export async function inspectMesh(file: File, format: MeshFormat) {
  if (format === 'stl') {
    const faces = binaryFacets(await file.slice(0, 84).arrayBuffer(), file.size);
    if (faces) return { kind: 'mesh' as const, count: faces * 3, faces };
  }
  const { count, faces } = counts(await file.text(), format);
  return { kind: 'mesh' as const, count, faces };
}

function stl(data: ArrayBuffer): Records {
  const binary = binaryFacets(data, data.byteLength);
  const view = new DataView(data);
  let ascii: Float32Array | undefined;
  let faceCount: number;
  if (binary) faceCount = binary;
  else {
    const text = new TextDecoder().decode(data);
    const { count, faces } = counts(text, 'stl');
    faceCount = faces;
    ascii = new Float32Array(count * 3);
    let i = 0, corner = -1;
    for (const line of lines(text)) {
      if (/^facet\s/i.test(line)) {
        if (corner !== -1) throw new Error('Facette STL incomplète.');
        corner = 0;
      } else if (/^vertex\s/i.test(line)) {
        if (corner < 0 || ++corner > 3) throw new Error('Triangle STL invalide.');
        const words = line.split(/\s+/);
        for (let j = 1; j <= 3; j++) ascii[i++] = Number(words[j]);
      } else if (/^endfacet\b/i.test(line)) {
        if (corner !== 3) throw new Error('Facette STL incomplète.');
        corner = -1;
      }
    }
    if (corner !== -1) throw new Error('STL tronqué.');
  }
  // Keep independent corners so that the sampler derives flat normals
  // from the winding, even if the file stores zero normals.
  return {
    count: 3 * faceCount, faceCount, select() {},
    read(name) {
      const axis = axes.indexOf(name);
      if (axis < 0) return;
      return row => ascii ? ascii[row * 3 + axis]
        : view.getFloat32(96 + Math.floor(row / 3) * 50 + (row % 3) * 12 + axis * 4, true);
    },
    visitFaces(visit) {
      const tri = [0, 1, 2];
      for (let i = 0; i < faceCount; i++) {
        visit(tri);
        for (let k = 0; k < 3; k++) tri[k] += 3;
      }
    },
  };
}

function index(token: string, length: number) {
  const raw = Number(token);
  const i = raw < 0 ? length + raw : raw - 1;
  if (!Number.isSafeInteger(i) || i < 0 || i >= length) throw new Error('Indice OBJ invalide.');
  return i;
}

function obj(data: ArrayBuffer): Records {
  const text = new TextDecoder().decode(data);
  const { count, faces, normals } = counts(text, 'obj');
  const pos = new Float32Array(3 * count);
  const colors = new Uint8Array(3 * count).fill(184);
  const normal = new Float32Array(3 * normals);
  const refs = new Int32Array(count).fill(-1);
  // Only split vertices with distinct normals, as on a crisp box edge.
  const splits = new Map<string, number>();
  const extra: number[] = [], extraNormals: number[] = [];
  let hasNormals = normals > 0;

  function parse(visit?: Parameters<NonNullable<Records['visitFaces']>>[0]) {
    let v = 0, n = 0;
    const face: number[] = [];
    for (const line of lines(text)) {
      if (/^v\s/.test(line)) {
        if (!visit) {
          const words = line.split(/\s+/);
          for (let k = 0; k < 3; k++) pos[3 * v + k] = Number(words[1 + k]);
          if (words.length >= 7) {
            const rgb = words.slice(4, 7).map(Number);
            if (rgb.some(c => !Number.isFinite(c) || c < 0 || c > 255)) throw new Error('Couleur OBJ invalide.');
            const scale = Math.max(...rgb) <= 1 ? 255 : 1;
            for (let k = 0; k < 3; k++) colors[3 * v + k] = Math.round(rgb[k] * scale);
          }
        }
        v++;
      } else if (/^vn\s/.test(line)) {
        if (!visit) {
          const words = line.split(/\s+/);
          for (let k = 0; k < 3; k++) normal[3 * n + k] = Number(words[k + 1]);
        }
        n++;
      } else if (/^f\s/.test(line)) {
        face.length = 0;
        for (const ref of line.split(/\s+/).slice(1)) {
          const [vertex, , direction] = ref.split('/');
          const id = index(vertex, v);
          let row = id;
          if (!direction) hasNormals = false;
          else {
            const normalId = index(direction, n);
            if (refs[id] === -1) refs[id] = normalId;
            if (refs[id] !== normalId) {
              const key = id + '/' + normalId;
              if (!splits.has(key)) {
                splits.set(key, count + extra.length);
                extra.push(id);
                extraNormals.push(normalId);
              }
              row = splits.get(key)!;
            }
          }
          face.push(row);
        }
        if (face.length < 3) throw new Error('Face OBJ incomplète.');
        visit?.(face);
      }
    }
  }
  parse();
  const point = (row: number) => row < count ? row : extra[row - count];
  return {
    count: count + extra.length, sourceCount: count, faceCount: faces, select() {},
    read(name) {
      const axis = axes.indexOf(name), channel = rgb.indexOf(name);
      if (axis >= 0) return row => pos[3 * point(row) + axis];
      if (channel >= 0) return row => colors[3 * point(row) + channel];
      const component = name.startsWith('n') ? axes.indexOf(name.slice(1)) : -1;
      if (hasNormals && component >= 0) return row => {
        const ref = row < count ? refs[row] : extraNormals[row - count];
        return ref < 0 ? 0 : normal[3 * ref + component];
      };
      return;
    },
    visitFaces: parse,
  };
}

export function meshRecords(data: ArrayBuffer, format: MeshFormat): Records {
  return format === 'obj' ? obj(data) : stl(data);
}
