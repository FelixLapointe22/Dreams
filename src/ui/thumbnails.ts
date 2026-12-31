/** Miniatures des boutons reprises de docs/UI-v2/jardin.js.
 * Le canevas principal est exclusivement celui du moteur WebGL. */
type Context = CanvasRenderingContext2D;
type Kind = 'shape' | 'texture' | 'object';

export function thumbnail(kind: Kind, index: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 112;
  canvas.height = 88;
  canvas.setAttribute('aria-hidden', 'true');
  drawThumbnail(canvas, kind, index);
  return canvas;
}

export function drawThumbnail(canvas: HTMLCanvasElement, kind: Kind, index: number, color = ''): void {
  const key = kind + index + color;
  if (canvas.dataset.preview === key) return;
  const c = canvas.getContext('2d')!;
  c.clearRect(0, 0, 112, 88);
  c.save();
  c.translate(56, 44);
  c.scale(37, 37);
  if (kind === 'shape') volume(c, index, color);
  else if (kind === 'object') object(c, index);
  else texture(c, index);
  c.restore();
  canvas.dataset.preview = key;
}

/** Rasterize at the largest preview size once per pigment and screen density.
 * The rail scales this bitmap during the drag. The default clay is vector art. */
export function drawRadiusSphere(canvas: HTMLCanvasElement, color: string): void {
  const size = Math.ceil(60 * window.devicePixelRatio);
  if (canvas.width === size && canvas.dataset.preview === color) return;
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  c.translate(size / 2, size / 2);
  c.scale(size / 2, size / 2);
  volume(c, 0, color);
  canvas.dataset.preview = color;
}

function oval(c: Context, x: number, y: number, rx: number, ry: number, colour: string | CanvasGradient, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, Math.PI*2);
  c.fillStyle = colour;
  c.fill();
}

function face(c: Context, vertices: number[][], colour: string) {
  c.beginPath();
  for (const [x, y] of vertices) c.lineTo(x, y);
  c.closePath();
  c.fillStyle = colour;
  c.fill();
}

function mix(a: string, b: string, v: number) {
  const channel = (t: string, i: number) => parseInt(t.slice(i, i+2), 16);
  return '#'+[1, 3, 5].map(i=>Math.round(channel(a, i)*(1-v)+channel(b, i)*v).toString(16).padStart(2, '0')).join('');
}

function volume(c: Context, shape: number, pigment: string) {
  const light = mix(pigment, '#fff5ce', .56), dark = mix(pigment, '#251731', .56);
  const g = c.createRadialGradient(-.35, -.48, .03, 0, 0, 1.1);
  g.addColorStop(0, light);
  g.addColorStop(.55, pigment);
  g.addColorStop(1, dark);
  if (shape === 1) {
    face(c, [[0, -1], [1, -.55], [0, 0], [-1, -.55]], light);
    face(c, [[-1, -.55], [0, 0], [0, 1], [-1, .46]], pigment);
    face(c, [[0, 0], [1, -.55], [1, .46], [0, 1]], dark);
  } else if (shape === 2) {
    c.fillStyle = g; c.fillRect(-.77, -.66, 1.54, 1.32);
    oval(c, 0, .66, .77, .33, g); oval(c, 0, -.66, .77, .33, light);
  } else if (shape === 3) {
    c.rotate(-.72); c.lineCap = 'round'; c.strokeStyle = g; c.lineWidth = 1.15;
    c.beginPath(); c.moveTo(-.58, 0); c.lineTo(.58, 0); c.stroke();
  } else if (shape === 4) {
    c.lineWidth = .45; c.strokeStyle = g;
    c.beginPath(); c.ellipse(0, 0, .83, .62, -.38, 0, Math.PI*2); c.stroke();
  } else if (shape === 5) {
    const side = c.createLinearGradient(-.88, .2, .88, .2);
    side.addColorStop(0, pigment);
    side.addColorStop(.32, light);
    side.addColorStop(.65, pigment);
    side.addColorStop(1, dark);
    c.fillStyle = side;
    c.beginPath(); c.moveTo(0, -1.08);
    c.ellipse(0, .63, .88, .33, 0, 0, Math.PI); c.closePath(); c.fill();
  } else if (shape === 6) {
    face(c, [[0, -1.05], [-1.07, .55], [.24, 1]], light);
    face(c, [[0, -1.05], [.24, 1], [1.06, .38]], dark);
    face(c, [[0, -1.05], [-.99, .58], [.24, 1]], pigment);
  } else {
    oval(c, 0, 0, 1, 1, g);
    oval(c, -.39, -.56, .19, .09, '#fffde899', -.6);
  }
}

function object(c: Context, type: number) {
  if (type === 6) {
    oval(c, 0, .12, 1.27, .46, '#838d9e');
    oval(c, 0, 0, 1.27, .46, '#d9dee6');
    return;
  }
  const t = ['#bb987b', '#bdaba2', '#777c88', '#37d6df', '#559b4c', '#a47e66'][type];
  const light = mix(t, '#ffffcc', .48), shade = mix(t, '#171c3c', .52);
  if (type === 0 || type === 1) {
    if (type === 0) c.scale(1.15, .53);
    volume(c, type === 0?1:2, t);
  } else if (type === 2) {
    face(c, [[-1, .1], [-.6, -.6], [.15, -.8], [.89, -.3], [1, .49], [.22, .82], [-.77, .7]], t);
    face(c, [[-1, .1], [-.6, -.6], [.15, -.8], [.45, -.2], [-.22, .11]], light);
    face(c, [[.45, -.2], [.89, -.3], [1, .49], [.22, .82], [-.77, .7], [-.25, .42]], shade);
  } else if (type === 3) {
    face(c, [[0, -1.1], [-.7, -.2], [-.43, .8], [.25, 1], [.68, .45], [.61, -.5]], t);
    face(c, [[0, -1.1], [-.7, -.2], [-.43, .8], [-.08, .6], [.08, -.22]], light);
    face(c, [[.61, -.5], [.68, .45], [.25, 1], [-.08, .6]], shade);
  } else if (type === 4) {
    for (const [x, y, r] of [[-.49, .17, .64], [.5, .17, .62], [.03, -.19, .76], [-.08, .38, .55]]) {
      c.save(); c.translate(x, y); c.scale(r, r); volume(c, 0, t); c.restore();
    }
  } else {
    for (const [delta, colour] of [[.12, shade], [0, t], [-.055, light]] as const) {
      c.lineWidth = colour === light ? .06 : .36; c.strokeStyle = colour;
      c.beginPath(); c.moveTo(-.8+delta, .96); c.arc(delta, 0, .8, Math.PI, Math.PI*2); c.lineTo(.8+delta, .96); c.stroke();
    }
  }
}

function texture(c: Context, profile: number) {
  const t = ['#739dd5', '#ef8148', '#77b965', '#da91b2', '#b4d8ff', '', '#ca9558', '#69ae76', '#57afb0', '#ca7550'][profile];
  const nuance = mix(t, '#321e39', .08);
  c.scale(.8, .75);
  c.translate(0, .19);
  if (profile === 2) {
    for (let j = -3; j <= 3; j++) {
      c.fillStyle = j%2?nuance:mix(t, '#feffe7', .24);
      c.beginPath(); c.moveTo(j*.14, .4); c.quadraticCurveTo(j*.08, -.4, j*.29, -1-Math.sin(2+j)*.35);
      c.lineTo(j*.14+.14, .4); c.fill();
    }
  } else if (profile === 3) {
    c.rotate(.66); c.fillStyle = nuance; c.fillRect(-.67, -.65, 1.3, 1.31);
  } else if (profile >= 6) {
    for (let i = -3; i <= 3; i++) {
      const x = i * .19, y = .2 * Math.sin(i * 2.2);
      if (profile === 8) oval(c, x, i % 2 * .36, .25, .53, nuance, .45);
      else oval(c, x, y, profile === 9 ? .135 : .066, .8 - Math.abs(x) * .32, nuance,
        profile === 7 ? -x * .48 : -.28);
    }
  } else if (profile === 4) {
    c.globalAlpha*=.52; oval(c, 0, 0, .8, .7, nuance); oval(c, .32, -.2, .6, .68, nuance); oval(c, -.48, .05, .62, .48, nuance);
  } else {
    oval(c, 0, 0, 1, profile === 1 ? .39 : .7, nuance, -.44);
    oval(c, -.23, -.27, .52, .05, '#fff6', -.45);
  }
}
