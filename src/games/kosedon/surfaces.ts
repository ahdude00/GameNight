import {
  BackSide, CanvasTexture, Color, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, RepeatWrapping, SRGBColorSpace, Scene as Space,
  SphereGeometry, type Texture, type WebGLRenderer,
} from 'three';
import { FRAMES, type Kind } from './world';

/** Yüzey dokuları: hiçbir resim inmez, hepsi telefonda çizilir. */
export const canvasOf = (w: number, h = w) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d')!] as const; };
export const textureOf = (c: HTMLCanvasElement) => { const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t; };
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Damarlı ahşap. Kenarları birleşir, masaya yan yana döşenir. */
export function wood(): CanvasTexture {
  const S = 1024;
  const [c, g] = canvasOf(S);
  const rnd = dice(11);
  const planks = 4;
  const w = S / planks;
  for (let k = 0; k < planks; k++) {
    const light = 66 + rnd() * 9;
    g.save();
    g.beginPath(); g.rect(k * w, 0, w, S); g.clip();
    g.fillStyle = `hsl(${28 + rnd() * 4} 42% ${light}%)`; g.fillRect(k * w, 0, w, S);
    // Dalga boyu dokunun boyuna tam böldüğü için üst ve alt kenar birleşir.
    const [bend, wave] = [4 + rnd() * 10, rnd() * 7];
    for (let i = 0; i < 90; i++) {
      const x = k * w + rnd() * w;
      g.strokeStyle = `hsl(24 45% ${rnd() < 0.3 ? 78 : 40}% / ${0.05 + rnd() * 0.16})`;
      g.lineWidth = 0.6 + rnd() * 2.6;
      g.beginPath();
      for (let y = -8; y <= S + 8; y += 16) g.lineTo(x + Math.sin((y / S) * 2 * Math.PI + wave) * bend + Math.sin((y / S) * 6 * Math.PI + wave * 2) * bend * 0.3, y);
      g.stroke();
    }
    g.fillStyle = 'rgb(50 25 10 / .5)'; g.fillRect(k * w, 0, 3, S);
    g.fillStyle = 'rgb(255 235 205 / .25)'; g.fillRect(k * w + 3, 0, 2, S);
    g.restore();
  }
  const t = textureOf(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Suyun dalgası: ışığı kıran yüzey yönleri. */
export function ripples(): CanvasTexture {
  const S = 256;
  const [c, g] = canvasOf(S);
  const image = g.createImageData(S, S);
  const waves = [[1, 3, 0.9], [3, -2, 0.7], [-4, 5, 0.45], [7, 2, 0.3], [5, -9, 0.22]] as const;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let [dx, dy] = [0, 0];
    for (const [a, b, h] of waves) { const s = Math.cos(((a * x + b * y) / S) * 2 * Math.PI + a) * h; dx += s * a * 0.09; dy += s * b * 0.09; }
    const l = Math.hypot(dx, dy, 1);
    image.data.set([(-dx / l) * 127 + 128, (-dy / l) * 127 + 128, 127 / l + 128, 255], (y * S + x) * 4);
  }
  g.putImageData(image, 0, 0);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(0.7, 0.7);
  return t;
}

/** Işıkların ve karın yumuşak yuvarlağı. */
export function softDot(): CanvasTexture {
  const [c, g] = canvasOf(64);
  const soft = g.createRadialGradient(32, 32, 1, 32, 32, 31);
  soft.addColorStop(0, '#fff'); soft.addColorStop(0.25, '#fff9'); soft.addColorStop(1, '#fff0');
  g.fillStyle = soft; g.fillRect(0, 0, 64, 64);
  return textureOf(c);
}

/** Masadaki boğazın kıyısı (birim: tahta). Su da kumsal da bunu kullanır. */
export const STRAIT = [[-0.9, -2.75], [0.6, -1.4, -1.5, 0.3, -0.5, 2.75], [0.75, 2.75], [-0.2, 0.6, 1.8, -1.2, 0.6, -2.75]] as const;
/** Masadaki tahtanın ortası: çimen, kumsal, ray yatağı ve minyatürlerin temas gölgeleri. 8x8 birimlik kare. */
export function land(): CanvasTexture {
  const S = 1280;
  const U = S / 8;
  const [c, g] = canvasOf(S);
  const rnd = dice(5);
  const blot = (x: number, y: number, r: number, color: string) => {
    const k = g.createRadialGradient(x, y, 0, x, y, r);
    k.addColorStop(0, color); k.addColorStop(1, `${color.slice(0, 7)}00`);
    g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  g.fillStyle = '#E6E2D0'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 150; i++) blot(rnd() * S, rnd() * S, 30 + rnd() * 90, rnd() < 0.5 ? '#FFFDF52e' : '#CFC8AE33');
  const [a, w] = [S / 2 - 2.62 * U, 5.24 * U];
  g.save();
  g.beginPath(); g.roundRect(a, a, w, w, 0.3 * U); g.clip();
  g.fillStyle = '#8DBB79'; g.fillRect(a, a, w, w);
  for (let i = 0; i < 260; i++) blot(a + rnd() * w, a + rnd() * w, 16 + rnd() * 80, ['#A9D08E55', '#6FA36355', '#C4DC9E44', '#5C925A44'][i % 4]!);
  for (let i = 0; i < 1500; i++) { g.fillStyle = i % 2 ? '#5F96584d' : '#CBE3A44d'; g.fillRect(a + rnd() * w, a + rnd() * w, 2, 5); }
  g.translate(S / 2, S / 2); g.scale(U, -U);
  g.beginPath(); g.moveTo(...(STRAIT[0]));
  g.bezierCurveTo(...(STRAIT[1])); g.lineTo(...(STRAIT[2])); g.bezierCurveTo(...(STRAIT[3])); g.closePath();
  g.lineJoin = 'round';
  for (const [color, width] of [['#D9C88E88', 0.62], ['#EFDFB0', 0.42], ['#FBF3D6', 0.2]] as const) { g.strokeStyle = color; g.lineWidth = width; g.stroke(); }
  g.restore();
  // Ray yatağı ve traversler
  const [r, side] = [2.84 * U, 5.68 * U];
  g.strokeStyle = '#A99F8A'; g.lineWidth = 0.3 * U; g.strokeRect(S / 2 - r, S / 2 - r, side, side);
  g.strokeStyle = '#6F5640'; g.lineWidth = 0.2 * U; g.setLineDash([0.055 * U, 0.1 * U]); g.strokeRect(S / 2 - r, S / 2 - r, side, side); g.setLineDash([]);
  for (const f of FRAMES.masa) if (!f.corner) {
    const [x, y] = [S / 2 + (f.x + Math.sin(f.angle) * 1.25) * U, S / 2 + (f.z - Math.cos(f.angle) * 1.25) * U];
    blot(x, y, 0.72 * U, '#4A402E66');
  }
  const t = textureOf(c);
  t.anisotropy = 8;
  return t;
}

/** Kürenin arkasındaki yıldızlı gece. */
export function night(): CanvasTexture {
  const [c, g] = canvasOf(512, 1024);
  const rnd = dice(3);
  const sky = g.createLinearGradient(0, 0, 0, 1024);
  sky.addColorStop(0, '#081226'); sky.addColorStop(0.45, '#14305A'); sky.addColorStop(0.75, '#1B3E6B'); sky.addColorStop(1, '#0B1B34');
  g.fillStyle = sky; g.fillRect(0, 0, 512, 1024);
  for (let i = 0; i < 46; i++) {
    const [x, y, r] = [rnd() * 512, rnd() * 1024, 10 + rnd() * 30];
    const k = g.createRadialGradient(x, y, r * 0.2, x, y, r);
    const color = i % 3 ? '255 190 110' : '150 200 255';
    k.addColorStop(0, `rgb(${color} / .16)`); k.addColorStop(0.85, `rgb(${color} / .1)`); k.addColorStop(1, `rgb(${color} / 0)`);
    g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 130; i++) { g.fillStyle = `rgb(225 238 255 / ${0.25 + rnd() * 0.6})`; g.beginPath(); g.arc(rnd() * 512, rnd() * 620, 0.5 + rnd() * 1.1, 0, 7); g.fill(); }
  return textureOf(c);
}

/** Parlak yüzeylerde yansıyan oda: masada pencere ışığı, kürede ay ve sıcak lambalar. */
export function surroundings(renderer: WebGLRenderer, kind: Kind): Texture {
  const space = new Space();
  const [c, g] = canvasOf(8, 256);
  const k = g.createLinearGradient(0, 0, 0, 256);
  (kind === 'kure' ? ['#33507F', '#4D73A6', '#2A2430', '#120E12'] : ['#FFF6E6', '#F3DDBB', '#B98D62', '#6B472C']).forEach((x, i) => k.addColorStop([0, 0.45, 0.58, 1][i]!, x));
  g.fillStyle = k; g.fillRect(0, 0, 8, 256);
  const map = textureOf(c);
  space.add(new Mesh(new SphereGeometry(20, 24, 16), new MeshBasicMaterial({ map, side: BackSide })));
  const panels: [string, number, number, number, number, number, number][] = kind === 'kure'
    ? [['#CFE2FF', 9, -8, 11, 6, 7, 7], ['#FFB45C', 7, 10, 4, 7, 5, 4], ['#FFB45C', 5, -4, 3, -12, 6, 3]]
    : [['#FFF4DF', 11, -9, 11, 6, 8, 9], ['#FFFFFF', 4, 11, 6, 3, 5, 9], ['#FFD9A6', 3, 0, 6, -13, 12, 4]];
  for (const [color, power, x, y, z, w, h] of panels) {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: 2 }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); space.add(m);
  }
  const maker = new PMREMGenerator(renderer);
  const { texture } = maker.fromScene(space, 0.03, 0.1, 100, { size: 64 });
  maker.dispose();
  map.dispose();
  space.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); o.material.dispose(); } });
  return texture;
}
