import { BufferGeometry, CircleGeometry, Float32BufferAttribute, OctahedronGeometry, PlaneGeometry, Shape, ShapeGeometry } from 'three';
import { ICON } from './art';
import { GROUPS, N, TILES } from './board';
import { Bag, MODEL, cottage, tree } from './models';
import { STRAIT } from './surfaces';

/** Küre: cam kürenin içindeki kasaba. Masa: masadaki minyatür tahta. */
export type Kind = 'kure' | 'masa';
const PI = Math.PI;
const SNOW = '#F7FBFC';
/** Kürede karelerin dizildiği halkanın yarıçapı. */
const RING = 7.7;

/** Karenin yeri: merkez, dönüş, genişlik, derinlik. `corner`: masadaki köşe kareleri. */
export interface Frame { x: number; z: number; angle: number; w: number; d: number; corner: boolean; /** Köşede binanın baktığı yön. */ face: number }
export const FRAMES: Record<Kind, Frame[]> = {
  kure: TILES.map((_, i) => {
    const angle = (i * 2 * PI) / N;
    return { x: -Math.sin(angle) * RING, z: Math.cos(angle) * RING, angle, face: angle, w: 1.34, d: 1.8, corner: false };
  }),
  masa: TILES.map((_, i) => {
    const side = Math.floor(i / 9);
    const k = i % 9;
    const angle = (side * PI) / 2;
    let x = k ? 4.5 - k : 4.75;
    let z = 4.75;
    for (let j = 0; j < side; j++) [x, z] = [-z, x];
    return { x, z, angle, face: k ? angle : angle - PI / 4, w: k ? 1 : 1.5, d: 1.5, corner: !k };
  }),
};
/** Karelerin üst yüzünün yüksekliği. */
export const TOP: Record<Kind, number> = { kure: 0.12, masa: 0.16 };
/** Kareye göre nokta: u sağa, v tahtanın içine doğru. */
export const spot = (f: Frame, u: number, v: number): [number, number] =>
  [f.x + u * Math.cos(f.angle) + v * Math.sin(f.angle), f.z + u * Math.sin(f.angle) - v * Math.cos(f.angle)];
/** Köşe komşularının binaları çakışmasın diye karenin üstüne kurulur. */
export const besideCorner = (kind: Kind, i: number) => kind === 'masa' && (i % 9 === 1 || i % 9 === 8);

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** SVG metnini tuvale çizilebilen resme çevirir. */
export function picture(svg: string): Promise<HTMLImageElement> {
  return new Promise((ok, no) => {
    const image = new Image();
    image.onload = () => ok(image);
    image.onerror = no;
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

const CELL = { w: 226, h: 340 };
const SHEET = { w: 2048, h: 1364 };
/** Yakından bakınca yazılar ve çizimler keskin dursun diye resim bu kat büyük çizilir. */
const SHARP = 1.6;
/** Bütün karelerin yüzü tek resimde, 9 sütun 4 satır. */
async function drawTiles(kind: Kind): Promise<HTMLCanvasElement> {
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(SHEET.w * SHARP), height: Math.round(SHEET.h * SHARP) });
  const g = canvas.getContext('2d')!;
  g.scale(canvas.width / SHEET.w, canvas.height / SHEET.h);
  await Promise.all(['Gabarito Variable', 'Figtree Variable'].map((f) => document.fonts.load(`700 30px "${f}"`, 'İşğ₺'))).catch(() => {});
  const art = await Promise.all(TILES.map((t) => picture(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -2 64 64" width="340" height="340">${ICON[t.art]}</svg>`)));
  TILES.forEach((t, i) => {
    const square = FRAMES[kind][i]!.corner;
    const { h } = CELL;
    const w = square ? h : CELL.w;
    g.save();
    g.translate((i % 9) * CELL.w, Math.floor(i / 9) * h);
    g.beginPath(); g.rect(0, 0, CELL.w, h); g.clip();
    g.scale(CELL.w / w, 1);
    g.fillStyle = '#0F3B33'; g.fillRect(0, 0, w, h);
    const paper = g.createLinearGradient(0, 0, 0, h);
    paper.addColorStop(0, t.price ? '#FFFEF8' : '#E6F1EC'); paper.addColorStop(1, t.price ? '#EAE8DA' : '#CBDDD5');
    g.fillStyle = paper;
    g.beginPath(); g.roundRect(5, 5, w - 10, h - 10, 16); g.fill(); g.clip();
    if (t.group) {
      g.fillStyle = GROUPS[t.group].color; g.fillRect(0, 0, w, 84);
      const gloss = g.createLinearGradient(0, 0, 0, 84);
      gloss.addColorStop(0, '#ffffff66'); gloss.addColorStop(0.5, '#ffffff14'); gloss.addColorStop(1, '#00000030');
      g.fillStyle = gloss; g.fillRect(0, 0, w, 84);
      g.fillStyle = '#0F3B3355'; g.fillRect(0, 82, w, 4);
    }
    g.strokeStyle = '#C9A44C88'; g.lineWidth = 2; g.beginPath(); g.roundRect(12, 12, w - 24, h - 24, 11); g.stroke();
    const size = square ? 170 : t.group ? 112 : 140;
    g.save(); g.shadowColor = '#0F3B3355'; g.shadowBlur = 9; g.shadowOffsetY = 5;
    g.drawImage(art[i]!, (w - size) / 2, t.group ? 88 : square ? 56 : 52, size, size);
    g.restore();
    g.fillStyle = '#0F3B33';
    g.textAlign = 'center';
    const lines = square ? [t.name] : t.name.split(' ');
    let font = 46;
    const fits = () => { g.font = `700 ${font}px "Gabarito Variable", sans-serif`; return lines.every((x) => g.measureText(x).width <= w - 24); };
    while (!fits()) font--;
    const under = t.price || t.tax;
    const y = square ? 280 : lines.length > 1 || under ? 242 : 258;
    lines.forEach((x, k) => g.fillText(x, w / 2, y + k * font * 0.95));
    if (under) { g.font = '600 34px "Figtree Variable", sans-serif'; g.fillStyle = '#46625B'; g.fillText(t.tax ? `−${t.tax} ₺` : `${t.price} ₺`, w / 2, 284); }
    g.restore();
  });
  return canvas;
}

/** Karelerin üst yüzleri. Yamuklar dilimlenir ki resim köşegenden kırılmasın. */
function tileTops(kind: Kind): BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const y = TOP[kind] + 0.003;
  FRAMES[kind].forEach((f, i) => {
    const half = (v: number) => (kind === 'kure' ? Math.tan(PI / N) * (RING - v) : f.w / 2) * 0.985;
    const corner = (side: number, v: number) => spot(f, side * half(v), v);
    const [outerL, outerR, innerL, innerR] = [corner(-1, -f.d / 2), corner(1, -f.d / 2), corner(-1, f.d / 2), corner(1, f.d / 2)];
    const row = Math.floor(i / 9);
    const u0 = ((i % 9) * CELL.w + 1) / SHEET.w;
    const u1 = ((i % 9) * CELL.w + CELL.w - 1) / SHEET.w;
    const v0 = 1 - (row * CELL.h + CELL.h - 1) / SHEET.h;
    const v1 = 1 - (row * CELL.h + 1) / SHEET.h;
    const SLICES = 8;
    for (let k = 0; k < SLICES; k++) {
      const at = (q: number) => {
        const left = [lerp(outerL[0], innerL[0], q), lerp(outerL[1], innerL[1], q), u0, lerp(v0, v1, q)];
        const right = [lerp(outerR[0], innerR[0], q), lerp(outerR[1], innerR[1], q), u1, lerp(v0, v1, q)];
        return [left, right] as const;
      };
      const [l0, r0] = at(k / SLICES);
      const [l1, r1] = at((k + 1) / SLICES);
      for (const p of [l0, r0, r1, l0, r1, l1]) { pos.push(p[0]!, y, p[1]!); uv.push(p[2]!, p[3]!); }
    }
  });
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(pos, 3))
    .setAttribute('uv', new Float32BufferAttribute(uv, 2))
    .setAttribute('normal', new Float32BufferAttribute(pos.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
}

const WALLS = ['#C98B5B', '#A9564A', '#D9B27C', '#5F8294', '#B8643D', '#E3D6B8'];

/** Ahşap ayak, karlı zemin, ortada büyük çam ve kasaba. */
function globe({ solid: b, glow: l, wood, metal, halos }: Bags, random: () => number) {
  wood.lathe('#8A5A3E', 0, 0, 0, [[0.01, -3.4], [8.6, -3.4], [9.1, -3], [8.9, -2.5], [8.2, -2.1], [8.5, -0.9], [9.35, -0.5], [9.35, -0.2], [9.2, 0]], 128);
  metal.lathe('#FFB347', 0, 0, 0, [[9.34, -0.56], [9.46, -0.48], [9.5, -0.36], [9.46, -0.24], [9.34, -0.16]], 128)
    .lathe('#FFB347', 0, 0, 0, [[8.22, -2.2], [8.36, -2.1], [8.22, -2]], 128).lathe('#FFB347', 0, 0, 0, [[8.66, 0.05], [8.7, 0.13], [8.74, 0.05]], 128);
  b.cyl('#E8F1F6', 0, -0.3, 0, 9.2, 9.2, 0.36, 128)
    .cyl('#0F3B33', 0, 0.05, 0, 8.68, 8.68, 0.065, 128).cyl('#EAF3F8', 0, 0.1, 0, 6.76, 6.76, 0.03, 128)
    .dome('#F3F8FB', 0, 0.05, 0, 4.7, 0.2, 96).cyl('#F7FBFC', 2.3, 0.72, 1.9, 1.05, 1.12, 0.05, 48);
  // Kenardaki ışık dizisi
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * 2 * PI;
    const [x, z, color] = [Math.sin(a) * 8.96, Math.cos(a) * 8.96, ['#FFD25A', '#FF8A5E', '#FFE9A8'][i % 3]!];
    l.ball(color, x, 0.12, z, 0.06); halos.push({ x, y: 0.14, z, color });
  }
  const ground = (x: number, z: number) => 0.05 + 0.94 * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / 22.1));
  const onPond = (x: number, z: number, r: number) => Math.hypot(x - 2.3, z - 1.9) < r;
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * 2 * PI + 0.2;
    const r = 2.1 + (i % 3) * 0.75;
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    if (!onPond(x, z, 1.35)) {
      const y = ground(x, z) - 0.05;
      cottage(b, l, x, y, z, a, 1.5 + random() * 0.4, WALLS[i % 6]!);
      halos.push({ x: x + Math.sin(a) * 0.32, y: y + 0.26, z: z + Math.cos(a) * 0.32, color: '#FFB04A' });
    }
  }
  for (let i = 0; i < 52; i++) {
    const a = random() * 2 * PI;
    const r = 1.5 + random() * 3.5;
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    if (!onPond(x, z, 1.2)) tree(b, x, Math.max(0.08, ground(x, z)) - 0.04, z, 0.55 + random() * 0.6);
  }
  for (let i = 0; i < 4; i++) b.cone(i % 2 ? '#256B49' : '#1F5D40', 0, 0.95 + i * 0.62, 0, 1.12 - i * 0.24, 1.15, 14);
  b.cyl('#6B4A33', 0, 0.75, 0, 0.16, 0.2, 0.4, 10);
  for (let i = 0; i < 64; i++) {
    const k = i / 64;
    const r = 1.06 * (1 - k) + 0.1;
    const [x, y, z, color] = [Math.sin(i * 2.4) * r, 1.15 + k * 2.35, Math.cos(i * 2.4) * r, ['#FFD25A', '#FF6B5E', '#7FD1FF', '#FFF3CF'][i % 4]!];
    l.ball(color, x, y, z, 0.055); halos.push({ x, y, z, color });
  }
  l.add(new OctahedronGeometry(0.24), '#FFE08A', 0, 4.1, 0);
  for (let i = 0; i < 4; i++) halos.push({ x: 0, y: 4.1, z: 0, color: '#FFD98A' });
}

/** Trenin döndüğü karenin yarı kenarı. */
export const RAIL = 2.84;
/** Ahşap masa, çerçeve ve ortada boğaz manzarası. */
function desk({ solid: b, glow: l, wood, metal }: Bags, random: () => number) {
  wood.box('#7E5842', 0, -0.3, 0, 11.9, 0.36, 11.9);
  b.box('#0F3B33', 0, 0.06, 0, 11.1, 0.1, 11.1).box('#DDE9DF', 0, 0.06, 0, 8, 0.11, 8);
  for (const s of [-1, 1]) {
    wood.box('#A8785A', 0, 0.06, s * 5.75, 11.9, 0.16, 0.4).box('#A8785A', s * 5.75, 0.06, 0, 0.4, 0.16, 11.9);
    metal.box('#D9A441', 0, 0.06, s * 5.53, 11.1, 0.125, 0.035).box('#D9A441', s * 5.53, 0.06, 0, 0.035, 0.125, 11.1);
  }
  // Köprü
  b.box('#C9283E', 0.05, 0.62, 0, 3, 0.05, 0.24).box('#DDE9DF', -1.35, 0.17, 0, 0.55, 0.42, 0.5).box('#DDE9DF', 1.5, 0.17, 0, 0.6, 0.42, 0.5);
  for (const x of [-0.95, 1.05]) {
    for (const z of [-0.1, 0.1]) b.box('#9E1B2E', x, 0.17, z, 0.08, 1.15, 0.06);
    b.box('#9E1B2E', x, 1.24, 0, 0.09, 0.07, 0.27);
  }
  for (const z of [-0.1, 0.1]) for (let i = 0; i < 16; i++) b.box('#7A2230', -0.95 + (i / 15) * 2, 0.64, z, 0.012, 0.08 + 0.56 * ((i - 7.5) / 7.5) ** 2, 0.012);
  const hills: [number, number, number, number][] = [[-1.9, -1.7, 0.75, 0.9], [2.05, 1.55, 0.7, 0.75], [2.1, -1.6, 0.55, 0.6]];
  for (const [x, z, r, s] of hills) {
    b.floor = 0.16;
    b.dome('#7DB273', x, 0.16, z, r, s, 48).dome(SNOW, x, 0.16 + r * s * 0.62, z, r * 0.62, s * 0.66, 48);
    b.floor = null;
  }
  for (let i = 0; i < 13; i++) {
    const x = (i % 2 ? 1 : -1) * (1.45 + random() * 0.95);
    const z = -2.1 + i * 0.36;
    if (Math.abs(z) < 0.5 || Math.hypot(x + 1.9, z + 1.7) < 0.8 || Math.hypot(x - 2.05, z - 1.55) < 0.8) continue;
    cottage(b, l, x, 0.17, z, random() * 6, 0.95, WALLS[i % 6]!, i % 3 ? '#B8643D' : SNOW);
  }
  for (let i = 0; i < 30; i++) {
    const x = (i % 2 ? 1 : -1) * (1.1 + random() * 1.5);
    const z = -2.5 + random() * 5;
    if (Math.abs(z) >= 0.4) tree(b, x, 0.17, z, 0.4 + random() * 0.3, false);
  }
  for (const s of [-1, 1]) for (const o of [-0.06, 0.06]) b.box('#5E6E75', 0, 0.17, s * RAIL + o, RAIL * 2, 0.025, 0.018).box('#5E6E75', s * RAIL + o, 0.17, 0, 0.018, 0.025, RAIL * 2);
}

/** Işık halesi: pencerelerin ve ampullerin çevresindeki parıltı. */
export interface Halo { x: number; y: number; z: number; color: string }
interface Bags { solid: Bag; glow: Bag; wood: Bag; metal: Bag; halos: Halo[] }
export interface World {
  solid: BufferGeometry; glow: BufferGeometry; wood: BufferGeometry; metal: BufferGeometry; water: BufferGeometry;
  tops: BufferGeometry; tiles: HTMLCanvasElement; halos: Halo[];
}

/** Masanın üstü: tahtanın çevresinde aydınlık, uzakta loş, tahtanın dibinde gölgeli. */
function tableTop(): BufferGeometry {
  const g = new PlaneGeometry(60, 60, 90, 90).rotateX(-PI / 2).translate(0, -0.3, 0).toNonIndexed();
  const pos = g.getAttribute('position');
  const color: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const [x, z] = [pos.getX(i), pos.getZ(i)];
    const near = Math.max(0, Math.max(Math.abs(x), Math.abs(z)) - 5.95);
    const k = Math.max(0.16, 1 - (Math.hypot(x, z) / 19) ** 2) * (1 - 0.4 * Math.exp(-near * 1.6));
    color.push(k, k * 0.98, k * 0.94);
  }
  return g.setAttribute('color', new Float32BufferAttribute(color, 3));
}
/** Ahşabın dokusu yukarıdan (masa) ya da çepeçevre (küre ayağı) giydirilir. */
function dress(g: BufferGeometry, kind: Kind): BufferGeometry {
  const pos = g.getAttribute('position');
  const uv: number[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const first = Math.atan2(pos.getX(i), pos.getZ(i));
    for (let k = i; k < i + 3; k++) {
      const [x, y, z] = [pos.getX(k), pos.getY(k), pos.getZ(k)];
      // Tam turun birleştiği üçgende resim geri sarmasın.
      let a = Math.atan2(x, z);
      if (a - first > PI) a -= 2 * PI; else if (first - a > PI) a += 2 * PI;
      if (kind === 'kure') uv.push(y * 0.12, (a / (2 * PI)) * 8); else uv.push((x + y) / 8, (z + y) / 8);
    }
  }
  return g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
}
function join(a: BufferGeometry, b: BufferGeometry): BufferGeometry {
  const g = new BufferGeometry();
  for (const name of ['position', 'normal', 'color']) g.setAttribute(name, new Float32BufferAttribute([...a.getAttribute(name).array, ...b.getAttribute(name).array], 3));
  return g;
}
function waterOf(kind: Kind): BufferGeometry {
  if (kind === 'kure') return new CircleGeometry(0.98, 48).rotateX(-PI / 2).translate(2.3, 0.775, 1.9);
  const strait = new Shape();
  strait.moveTo(...STRAIT[0]); strait.bezierCurveTo(...STRAIT[1]); strait.lineTo(...STRAIT[2]); strait.bezierCurveTo(...STRAIT[3]);
  return new ShapeGeometry(strait, 32).rotateX(-PI / 2).translate(0, 0.18, 0);
}
const built = new Map<Kind, Promise<World>>();
/** Değişmeyen dünya bir kez kurulur; görünüm yeniden açılınca hazır gelir. */
export function world(kind: Kind): Promise<World> {
  const build = async (): Promise<World> => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const bags: Bags = { solid: new Bag(), glow: new Bag(), wood: new Bag(), metal: new Bag(), halos: [] };
    const { solid, glow } = bags;
    FRAMES[kind].forEach((f, i) => {
      const model = MODEL[TILES[i]!.art];
      if (!model) return;
      const tight = besideCorner(kind, i);
      const [x, z] = kind === 'kure' ? spot(f, 0, f.d / 2 + 0.6) : f.corner ? spot(f, -0.42, 0.42) : spot(f, 0, f.d / 2 + (tight ? 0.02 : 0.5));
      const size = kind === 'kure' ? 0.98 : f.corner ? 0.62 : tight ? 0.7 : 0.92;
      for (const bag of [solid, glow]) bag.at(x, kind === 'kure' ? 0.06 : TOP.masa, z, -f.face, size);
      solid.floor = kind === 'kure' ? 0.06 : TOP.masa;
      model(solid, glow);
    });
    solid.floor = null;
    solid.at(0, 0, 0); glow.at(0, 0, 0);
    (kind === 'kure' ? globe : desk)(bags, random);
    const wood = bags.wood.geometry();
    return {
      solid: solid.geometry(), glow: glow.geometry(), wood: dress(kind === 'masa' ? join(wood, tableTop()) : wood, kind),
      metal: bags.metal.geometry(), water: waterOf(kind), halos: bags.halos, tops: tileTops(kind), tiles: await drawTiles(kind),
    };
  };
  let ready = built.get(kind);
  if (!ready) {
    ready = build();
    built.set(kind, ready);
    ready.catch(() => built.delete(kind));
  }
  return ready;
}
