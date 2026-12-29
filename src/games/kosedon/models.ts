import {
  BoxGeometry, BufferGeometry, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, DodecahedronGeometry, Euler, ExtrudeGeometry,
  Float32BufferAttribute, LatheGeometry, Matrix4, Quaternion, Shape, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const local = new Matrix4();
const turn = new Quaternion();
const move = new Vector3();
const one = new Vector3(1, 1, 1);
const euler = new Euler();

/** Parça parça kurulan minyatürler tek geometride birleşir; telefon bütün şehri tek seferde çizer. */
export class Bag {
  private p: number[] = [];
  private n: number[] = [];
  private c: number[] = [];
  base = new Matrix4();
  /** Doluysa bu yüksekliğe yakın yerler koyulaşır: parçalar zemine otururken gerçek gibi gölgelenir. */
  floor: number | null = null;
  /** Sonraki parçalar bu noktaya, yöne ve ölçeğe göre eklenir. */
  at(x: number, y: number, z: number, ry = 0, s = 1) {
    this.base.compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(0, ry, 0)), new Vector3(s, s, s));
    return this;
  }
  add(g: BufferGeometry, color: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    const flat = g.index ? g.toNonIndexed() : g;
    flat.applyMatrix4(local.compose(move.set(x, y, z), turn.setFromEuler(euler.set(rx, ry, rz)), one).premultiply(this.base));
    const c = new Color(color);
    const pos = flat.getAttribute('position').array;
    const normal = flat.getAttribute('normal').array;
    for (let i = 0; i < pos.length; i++) { this.p.push(pos[i]!); this.n.push(normal[i]!); }
    const high = 0.42 * this.base.getMaxScaleOnAxis();
    for (let i = 0; i < pos.length; i += 3) {
      const k = this.floor === null ? 1 : Math.min(1, Math.max(0, (pos[i + 1]! - this.floor) / high));
      const s = 1 - 0.42 * (1 - k) ** 2;
      this.c.push(c.r * s, c.g * s, c.b * s);
    }
    return this;
  }
  box(c: string, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, rz = 0) { 
    // Kenarları hafif yuvarlaktır ki ışık alsın; çok ince parçalarda fark edilmez.
    const thin = Math.min(w, h, d);
    return this.add(thin < 0.05 ? new BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, Math.min(0.03, thin * 0.22)), c, x, y + h / 2, z, 0, ry, rz);
  }
  cyl(c: string, x: number, y: number, z: number, top: number, bottom: number, h: number, seg = 24) { return this.add(new CylinderGeometry(top, bottom, h, seg), c, x, y + h / 2, z); }
  cone(c: string, x: number, y: number, z: number, r: number, h: number, seg = 24, ry = 0) { return this.add(new ConeGeometry(r, h, seg), c, x, y + h / 2, z, 0, ry); }
  ball(c: string, x: number, y: number, z: number, r: number, sy = 1) { return this.add(new SphereGeometry(r, r < 0.08 ? 12 : 22, r < 0.08 ? 8 : 14).scale(1, sy, 1), c, x, y, z); }
  dome(c: string, x: number, y: number, z: number, r: number, sy = 1, seg = 28) { return this.add(new SphereGeometry(r, seg, Math.ceil(seg / 3), 0, Math.PI * 2, 0, Math.PI / 2).scale(1, sy, 1), c, x, y, z); }
  lathe(c: string, x: number, y: number, z: number, line: [number, number][], seg = 24) { return this.add(new LatheGeometry(line.map(([a, b]) => new Vector2(a, b)), seg), c, x, y, z); }
  roof(c: string, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0) {
    const side = new Shape([new Vector2(-w / 2, 0), new Vector2(w / 2, 0), new Vector2(0, h)]);
    return this.add(new ExtrudeGeometry(side, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), c, x, y, z, 0, ry);
  }
  geometry(): BufferGeometry {
    return new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(this.p, 3))
      .setAttribute('normal', new Float32BufferAttribute(this.n, 3))
      .setAttribute('color', new Float32BufferAttribute(this.c, 3));
  }
}

const SN = '#F7FBFC', ST = '#E9DFC8', TE = '#6C8A93', WI = '#5B3F30';
const minaret = (b: Bag, x: number, z: number, h: number, c = ST, t = TE) => b.cyl(c, x, 0, z, 0.028, 0.034, h, 8).cyl(t, x, h * 0.66, z, 0.052, 0.04, 0.035, 8).cone(t, x, h, z, 0.04, 0.17, 8);
/** Karenin çizim adına göre minyatürü. `l`: gece ışık veren pencereler ayrı torbaya gider. Ön yüz +z. */
export const MODEL: Record<string, (b: Bag, l: Bag) => void> = {
  kars(b, l) { b.cyl('#A9B7BC', 0, 0, 0, 0.44, 0.5, 0.16, 7).box('#8A7567', 0, 0.16, 0, 0.6, 0.34, 0.4); for (const [x, z] of [[-0.3, -0.2], [0.3, -0.2], [-0.3, 0.2], [0.3, 0.2]] as [number, number][]) b.cyl('#94806F', x, 0.14, z, 0.1, 0.12, 0.52, 10).cyl(SN, x, 0.66, z, 0.12, 0.12, 0.05, 10); b.box(WI, 0, 0.16, 0.205, 0.14, 0.2, 0.02); l.box('#FFD977', -0.16, 0.34, 0.205, 0.05, 0.08, 0.02).box('#FFD977', 0.16, 0.34, 0.205, 0.05, 0.08, 0.02); },
  van(b, l) { b.cyl('#4FA3C7', 0, 0, 0, 0.5, 0.5, 0.05, 24).cyl('#B89B6A', 0, 0.05, 0, 0.3, 0.38, 0.08, 9).box('#D59B62', 0, 0.12, 0, 0.36, 0.26, 0.3).roof('#8E4F34', 0, 0.38, 0, 0.42, 0.12, 0.34).cyl('#C4854C', 0, 0.38, 0, 0.12, 0.12, 0.24, 12).cone('#8E4F34', 0, 0.62, 0, 0.16, 0.24, 12); l.box('#FFD977', 0, 0.2, 0.152, 0.07, 0.11, 0.02); },
  mardin(b, l) { b.box('#D9B27C', 0, 0, 0.06, 0.84, 0.26, 0.6).box('#E6C592', 0, 0.26, -0.03, 0.62, 0.22, 0.42).box('#D9B27C', 0, 0.48, -0.1, 0.36, 0.2, 0.28); for (const x of [-0.3, -0.1, 0.1, 0.3]) b.box('#8A5F39', x, 0, 0.365, 0.1, 0.17, 0.02); for (const x of [-0.18, 0, 0.18]) l.box('#FFD977', x, 0.33, 0.185, 0.06, 0.09, 0.02); minaret(b, 0.34, -0.06, 1, '#EBD3A8', '#A87645'); },
  urfa(b, l) { b.box('#E2BE88', 0, 0, -0.18, 0.86, 0.4, 0.3).box('#C79A61', 0, 0.4, -0.18, 0.92, 0.05, 0.34).dome('#8CA7A0', 0, 0.45, -0.18, 0.15).box('#C79A61', 0, 0, 0.2, 0.9, 0.05, 0.46).box('#3F9FB5', 0, 0.02, 0.2, 0.8, 0.045, 0.36); for (const x of [-0.3, -0.1, 0.1, 0.3]) l.box('#F2B25C', x, 0.03, -0.025, 0.11, 0.24, 0.02); minaret(b, -0.4, -0.2, 0.9, '#EBD3A8', '#A87645'); },
  rize(b) { b.dome('#2F7D4B', -0.2, 0, -0.1, 0.34, 0.8).dome('#3E9B5F', 0.24, 0, -0.14, 0.27, 0.9).dome('#2F7D4B', 0.05, 0, 0.12, 0.34, 0.35); b.cyl(SN, 0.02, 0.1, 0.12, 0.23, 0.18, 0.04, 24).lathe('#C03A1E', 0.02, 0.14, 0.12, [[0.001, 0], [0.1, 0], [0.14, 0.09], [0.1, 0.24], [0.13, 0.36], [0.001, 0.36]]).lathe('#E8F2F1', 0.02, 0.14, 0.12, [[0.131, 0.35], [0.155, 0.45], [0.145, 0.45], [0.12, 0.35]]); },
  samsun(b, l) { b.box('#2C7FA3', 0, 0, 0, 0.98, 0.06, 0.5).box('#23313A', 0, 0.04, 0, 0.7, 0.18, 0.26).add(new ConeGeometry(0.17, 0.2, 4), '#23313A', 0.42, 0.13, 0, 0, 0, -Math.PI / 2).box('#C9283E', 0, 0.2, 0, 0.72, 0.03, 0.27).box(SN, -0.04, 0.23, 0, 0.44, 0.13, 0.2).box(SN, 0, 0.36, 0, 0.2, 0.09, 0.16).cyl('#C9283E', -0.15, 0.36, 0, 0.055, 0.055, 0.25, 12).cyl('#8A6A4B', 0.3, 0.2, 0, 0.012, 0.015, 0.5, 6); for (const x of [-0.2, -0.08, 0.04]) l.box('#FFD977', x, 0.27, 0.102, 0.05, 0.05, 0.02); },
  trabzon(b, l) { b.add(new DodecahedronGeometry(0.46), '#6E7F86', 0, 0.4, -0.1).add(new DodecahedronGeometry(0.3), '#7D8F97', 0.2, 0.74, -0.18).add(new DodecahedronGeometry(0.2), SN, 0.14, 0.94, -0.18).box('#E5D2AE', -0.02, 0.36, 0.3, 0.46, 0.26, 0.14).box('#A5523A', -0.02, 0.62, 0.3, 0.52, 0.04, 0.2); for (const x of [-0.18, -0.06, 0.06, 0.16]) l.box('#FFD977', x, 0.43, 0.375, 0.05, 0.1, 0.02); for (const x of [-0.36, 0.36]) b.cone('#2F7D4B', x, 0, 0.3, 0.13, 0.36, 8); },
  sivas(b) { b.box('#C98B5B', 0, 0, 0, 0.64, 0.58, 0.34).box('#E7C79C', 0, 0.58, 0, 0.68, 0.05, 0.38).box('#7A472B', 0, 0, 0.175, 0.26, 0.4, 0.02).cone('#7A472B', 0, 0.4, 0.13, 0.14, 0.14, 4, Math.PI / 4).box(WI, 0, 0, 0.19, 0.12, 0.24, 0.02); for (const x of [-0.24, 0.24]) { b.cyl('#B8643D', x, 0.6, 0, 0.06, 0.07, 0.44, 12); for (const y of [0.68, 0.8, 0.92]) b.cyl('#58B6BE', x, y, 0, 0.072, 0.072, 0.035, 12); b.cone('#58B6BE', x, 1.04, 0, 0.075, 0.16, 12); } },
  konya(b, l) { b.box('#E3D6B8', 0, 0, 0, 0.84, 0.3, 0.5).dome('#8796A0', -0.2, 0.3, 0, 0.18).cyl('#EFE5CC', 0.2, 0.3, 0, 0.18, 0.18, 0.2, 16).cyl('#2D9C8F', 0.2, 0.5, 0, 0.2, 0.18, 0.05, 16).cone('#23A394', 0.2, 0.55, 0, 0.2, 0.5, 16); for (const x of [-0.28, -0.1, 0.1, 0.28]) l.box('#FFD977', x, 0.09, 0.252, 0.07, 0.11, 0.02); minaret(b, -0.4, -0.2, 0.85); },
  urgup(b, l) { for (const [x, z, r, h] of [[-0.3, 0.05, 0.2, 0.6], [-0.02, -0.2, 0.22, 0.75], [0.34, 0.05, 0.17, 0.45]] as [number, number, number, number][]) b.cone('#D8B48C', x, 0, z, r, h, 10).cone('#8D6447', x, h * 0.66, z, r * 0.44, h * 0.44, 10); l.box('#FFD977', -0.03, 0.2, -0.05, 0.06, 0.1, 0.02); b.ball('#C9283E', 0.16, 1.02, 0.12, 0.24, 1.1); for (const a of [0, 1.05, 2.1]) b.add(new TorusGeometry(0.245, 0.018, 6, 24), '#FFD25A', 0.16, 1.02, 0.12, 0, a, 0); b.cone('#9E1B2E', 0.16, 0.66, 0.12, 0.13, 0.001, 8).box('#7A4B2A', 0.16, 0.6, 0.12, 0.09, 0.08, 0.09); for (const x of [0.12, 0.2]) b.cyl('#7A4B2A', x, 0.67, 0.12, 0.006, 0.006, 0.14, 4); },
  mersin(b) { b.cyl('#7A4B2A', 0, 0, 0, 0.06, 0.08, 0.34, 8).ball('#2F8F57', 0, 0.62, 0, 0.32).ball('#37A264', -0.22, 0.5, 0.08, 0.2).ball('#28804C', 0.22, 0.52, -0.04, 0.22); for (const [x, y, z] of [[-0.1, 0.72, 0.27], [0.14, 0.62, 0.29], [-0.28, 0.5, 0.26], [0, 0.46, 0.28], [0.3, 0.52, 0.17], [0.05, 0.85, 0.2], [0.24, 0.78, 0.15]] as [number, number, number][]) b.ball('#FF9A2E', x, y, z, 0.055); },
  adana(b) { b.box('#3F9FB5', 0, 0, 0, 1, 0.04, 0.6); for (const x of [-0.42, -0.14, 0.14, 0.42]) b.box('#C9A877', x, 0, 0, 0.1, 0.24, 0.26); b.box('#C9A877', 0, 0.2, 0, 1, 0.1, 0.26).box('#E4CDA3', 0, 0.3, 0, 1, 0.04, 0.3).box('#E8D9BA', 0, 0.34, 0, 0.18, 0.46, 0.18).box('#fff', 0, 0.62, 0.092, 0.11, 0.11, 0.01).box('#23313A', 0, 0.67, 0.1, 0.012, 0.05, 0.01).cone('#A5523A', 0, 0.8, 0, 0.17, 0.2, 4, Math.PI / 4); },
  antalya(b) { b.cyl('#25A5B8', 0, 0, 0, 0.5, 0.5, 0.04, 24).cyl('#EBD3A0', 0, 0.04, 0, 0.26, 0.36, 0.06, 16); for (let i = 0; i < 6; i++) b.cyl('#8D6447', -0.14 + 0.012 * i * i * 0.6, 0.08 + i * 0.11, 0, 0.034, 0.044, 0.13, 8); for (let i = 0; i < 7; i++) { const a = i * 0.9, g = new SphereGeometry(0.2, 8, 5); g.scale(1, 0.14, 0.32); g.translate(0.18, 0, 0); g.rotateZ(-0.38); b.add(g, i % 2 ? '#2F8F57' : '#3EA868', 0.03, 0.78, 0, 0, a, 0); } b.cyl('#fff', 0.24, 0.08, 0.12, 0.01, 0.01, 0.3, 5).cone('#C9283E', 0.24, 0.34, 0.12, 0.17, 0.11, 8).box('#2F6FC9', 0.12, 0.1, 0.2, 0.18, 0.02, 0.09); },
  cesme(b) { b.dome('#A9BE6A', 0, 0, 0, 0.46, 0.25).cyl('#F4F1E8', 0, 0.08, 0, 0.17, 0.22, 0.52, 16).cone('#7A4B2A', 0, 0.6, 0, 0.22, 0.24, 16).box('#2F6FC9', 0, 0.1, 0.205, 0.1, 0.17, 0.03).cyl('#7A4B2A', 0, 0.6, 0.2, 0.03, 0.03, 0.05, 8); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.3, g = new BoxGeometry(0.1, 0.32, 0.012); g.translate(0.05, 0.24, 0); b.add(g, SN, 0, 0.62, 0.24, 0, 0, a); const h = new BoxGeometry(0.02, 0.42, 0.02); h.translate(0, 0.21, 0); b.add(h, '#7A4B2A', 0, 0.62, 0.235, 0, 0, a); } },
  bodrum(b) { b.box('#2F8FC4', 0, 0, 0.12, 0.96, 0.04, 0.66).box('#FBFBF6', -0.2, 0, 0, 0.42, 0.36, 0.4).dome('#FBFBF6', -0.2, 0.36, 0, 0.16).box('#ECEFEA', 0.18, 0, -0.06, 0.4, 0.56, 0.42); for (const [x, y, z] of [[-0.28, 0.17, 0.202], [0.09, 0.36, 0.152], [0.28, 0.36, 0.152]] as [number, number, number][]) b.box('#2F6FC9', x, y, z, 0.09, 0.1, 0.02); b.box('#2F6FC9', -0.1, 0, 0.202, 0.1, 0.2, 0.02).box('#2F6FC9', 0.18, 0, 0.152, 0.11, 0.21, 0.02); for (const [x, y, z] of [[0.38, 0.3, 0.12], [0.41, 0.2, 0.17], [0.36, 0.12, 0.2], [0.42, 0.4, 0.1]] as [number, number, number][]) b.ball('#D9408B', x, y, z, 0.075); },
  izmir(b, l) { b.box('#CDBF9F', 0, 0, 0, 0.7, 0.07, 0.7).box('#EFE5CC', 0, 0.07, 0, 0.42, 0.28, 0.42); for (const x of [-0.24, 0.24]) for (const z of [-0.24, 0.24]) b.cyl('#EFE5CC', x, 0.07, z, 0.09, 0.09, 0.22, 10).dome('#7FA0AC', x, 0.29, z, 0.1); b.box(TE, 0, 0.07, 0.215, 0.14, 0.2, 0.02).box('#F6EEDA', 0, 0.35, 0, 0.26, 0.42, 0.26).box('#CDBF9F', 0, 0.77, 0, 0.32, 0.04, 0.32).cyl('#EFE5CC', 0, 0.81, 0, 0.11, 0.11, 0.14, 12).dome('#7FA0AC', 0, 0.95, 0, 0.13, 1.3); const g = () => new CylinderGeometry(0.095, 0.095, 0.02, 20); b.add(g(), '#23313A', 0, 0.6, 0.13, Math.PI / 2); const h = new CylinderGeometry(0.078, 0.078, 0.02, 20); l.add(h, '#FFF3CF', 0, 0.6, 0.136, Math.PI / 2); b.box('#23313A', 0, 0.6, 0.15, 0.012, 0.055, 0.01).box('#23313A', 0.02, 0.594, 0.15, 0.045, 0.012, 0.01); },
  edirne(b, l) { b.box('#DCD3BE', 0, 0, 0, 0.76, 0.26, 0.66).box('#EAE2CF', 0, 0.26, 0, 0.56, 0.16, 0.5).dome('#7D919B', 0, 0.42, 0, 0.27, 0.95).cyl('#FFC857', 0, 0.66, 0, 0.01, 0.018, 0.1, 6); for (const x of [-0.24, 0.24]) b.dome('#7D919B', x, 0.26, 0.26, 0.1); for (const x of [-0.26, -0.13, 0, 0.13, 0.26]) l.box('#FFD977', x, 0.08, 0.332, 0.06, 0.11, 0.02); for (const x of [-0.4, 0.4]) for (const z of [-0.33, 0.33]) minaret(b, x, z, 0.92); },
  bursa(b, l) { b.cone('#5F8294', -0.12, 0, -0.12, 0.44, 0.92, 7).cone(SN, -0.12, 0.6, -0.12, 0.158, 0.33, 7).cone('#6F92A3', 0.26, 0, -0.1, 0.28, 0.6, 7).cone(SN, 0.26, 0.42, -0.1, 0.088, 0.19, 7); for (const [x, z, s] of [[-0.36, 0.26, 0.3], [-0.14, 0.34, 0.36], [0.1, 0.3, 0.27], [0.4, 0.24, 0.33]] as [number, number, number][]) b.cone('#2F7D4B', x, 0, z, 0.1, s, 8); b.add(new CylinderGeometry(0.008, 0.008, 1, 5), '#23313A', 0.02, 0.66, 0.2, 0, 0, 1.2).cyl('#23313A', 0.06, 0.56, 0.2, 0.008, 0.008, 0.1, 5).box('#C9283E', 0.06, 0.42, 0.2, 0.2, 0.15, 0.13); l.box('#D9F0F5', 0.06, 0.48, 0.267, 0.15, 0.06, 0.01); },
  ankara(b) { b.box('#BFA985', 0, 0, 0, 0.94, 0.06, 0.7).box('#D3BE99', 0, 0.06, 0, 0.86, 0.06, 0.62).box('#8C7350', 0, 0.12, 0, 0.62, 0.38, 0.38); for (let i = 0; i < 6; i++) for (const z of [-0.24, 0.24]) b.box('#E6D3AE', -0.35 + i * 0.14, 0.12, z, 0.06, 0.38, 0.06); for (const x of [-0.35, 0.35]) for (const z of [-0.08, 0.08]) b.box('#E6D3AE', x, 0.12, z, 0.06, 0.38, 0.06); b.box('#D9C39A', 0, 0.5, 0, 0.82, 0.12, 0.6).box('#EAD9B6', 0, 0.62, 0, 0.7, 0.04, 0.48).cyl('#8A6A4B', 0.3, 0.12, 0.31, 0.01, 0.01, 0.78, 6).box('#D8202F', 0.4, 0.75, 0.31, 0.2, 0.13, 0.012); },
  istanbul(b, l) { b.cyl('#7D919B', 0, 0, 0, 0.46, 0.48, 0.05, 20); for (const [x, z, h] of [[-0.32, 0.12, 0.26], [0.32, 0.12, 0.22], [-0.26, -0.24, 0.34], [0.28, -0.24, 0.3]] as [number, number, number][]) b.box('#E6C592', x, 0.05, z, 0.2, h, 0.2, 0.2).cone('#B8643D', x, 0.05 + h, z, 0.17, 0.12, 4, Math.PI / 4 + 0.2); b.cyl('#E2C79A', 0, 0.05, 0, 0.17, 0.2, 0.68, 20).cyl('#B8935E', 0, 0.73, 0, 0.22, 0.2, 0.05, 20).cyl('#EAD6AE', 0, 0.78, 0, 0.17, 0.17, 0.17, 20).cone('#4F6D7A', 0, 0.95, 0, 0.21, 0.42, 20).cyl('#FFC857', 0, 1.36, 0, 0.006, 0.012, 0.1, 6); for (const [x, y] of [[0, 0.28], [0, 0.46], [-0.1, 0.38], [0.1, 0.38], [0, 0.83], [-0.1, 0.83], [0.1, 0.83]] as [number, number][]) l.box('#FFD977', x, y, Math.sqrt(0.185 ** 2 - x * x), 0.045, 0.08, 0.02); },
  otogar(b, l) { b.box('#EF7D32', 0, 0.09, 0, 0.8, 0.34, 0.3).box(SN, 0, 0.2, 0, 0.81, 0.05, 0.31).box(SN, 0, 0.43, 0, 0.7, 0.03, 0.26); for (const x of [-0.27, -0.09, 0.09, 0.27]) l.box('#CDEAF2', x, 0.28, 0.152, 0.13, 0.11, 0.01); for (const x of [-0.24, 0.24]) b.add(new CylinderGeometry(0.09, 0.09, 0.34, 14), '#23313A', x, 0.09, 0, Math.PI / 2); },
  liman(b, l) { b.box('#2C7FA3', 0, 0, 0, 1, 0.05, 0.56).box(SN, 0, 0.04, 0, 0.8, 0.14, 0.3).box('#23313A', 0, 0.18, 0, 0.84, 0.03, 0.32).box(SN, 0, 0.21, 0, 0.62, 0.13, 0.26).box(SN, 0, 0.34, 0, 0.36, 0.11, 0.2).cyl('#FFC857', 0, 0.45, 0, 0.07, 0.07, 0.2, 14).cyl('#23313A', 0, 0.62, 0, 0.072, 0.072, 0.05, 14); for (const x of [-0.24, -0.12, 0, 0.12, 0.24]) l.box('#FFD977', x, 0.25, 0.132, 0.07, 0.06, 0.01); },
  gar(b, l) { b.box('#6B7A80', 0, 0, 0, 0.96, 0.03, 0.34).box('#C9283E', 0, 0.08, 0, 0.8, 0.34, 0.3).box(SN, 0, 0.17, 0, 0.81, 0.04, 0.31).box('#9E1B2E', 0, 0.42, 0, 0.7, 0.04, 0.24); for (const x of [-0.27, -0.09, 0.09, 0.27]) l.box('#CDEAF2', x, 0.26, 0.152, 0.13, 0.1, 0.01); for (const x of [-0.28, -0.12, 0.12, 0.28]) b.add(new CylinderGeometry(0.06, 0.06, 0.32, 12), '#23313A', x, 0.07, 0, Math.PI / 2); },
  hava(b) { b.cyl(SN, -0.3, 0, -0.1, 0.05, 0.08, 0.5, 10).cyl('#4FA3C7', -0.3, 0.5, -0.1, 0.13, 0.09, 0.12, 10).cyl(SN, -0.3, 0.62, -0.1, 0.14, 0.14, 0.03, 10); const f = new CapsuleGeometry(0.08, 0.5, 6, 14); b.add(f, SN, 0.12, 0.34, 0.12, 0, -0.3, Math.PI / 2 - 0.18).box('#C9283E', 0.12, 0.33, 0.12, 0.15, 0.02, 0.8, -0.3).box('#C9283E', -0.16, 0.3, 0.03, 0.09, 0.2, 0.02, -0.3).box('#C9283E', -0.16, 0.31, 0.03, 0.08, 0.02, 0.28, -0.3); },
  elektrik(b) { for (const [x, z, h] of [[-0.2, -0.05, 0.8], [0.24, 0.1, 0.62]] as [number, number, number][]) { b.cyl(SN, x, 0, z, 0.018, 0.035, h, 8).ball('#7D919B', x, h, z + 0.03, 0.04); for (let i = 0; i < 3; i++) { const g = new BoxGeometry(0.05, 0.32, 0.012); g.translate(0, 0.17, 0); b.add(g, SN, x, h, z + 0.05, 0, 0, i * 2.094 + x); } } },
  su(b) { for (const x of [-0.16, 0.16]) for (const z of [-0.16, 0.16]) b.cyl('#7D919B', x, 0, z, 0.02, 0.025, 0.46, 6); b.cyl('#3F9FD6', 0, 0.46, 0, 0.26, 0.26, 0.3, 18).cyl(SN, 0, 0.58, 0, 0.265, 0.265, 0.05, 18).cone('#5E7E8C', 0, 0.76, 0, 0.29, 0.16, 18); },
  cay(b) { b.cyl('#C9283E', 0, 0, 0, 0.36, 0.3, 0.05, 24).lathe('#C03A1E', 0, 0.05, 0, [[0.001, 0], [0.14, 0], [0.2, 0.13], [0.14, 0.34], [0.18, 0.5], [0.001, 0.5]]).lathe('#E8F2F1', 0, 0.05, 0, [[0.185, 0.49], [0.215, 0.62], [0.2, 0.62], [0.17, 0.49]]); },
  kar(b) { b.ball(SN, 0, 0.2, 0, 0.24).ball(SN, 0, 0.52, 0, 0.17).ball(SN, 0, 0.77, 0, 0.12).cone('#EF7D32', 0, 0.7, 0.16, 0.03, 0.001, 6).add(new ConeGeometry(0.028, 0.16, 8), '#EF7D32', 0, 0.77, 0.18, Math.PI / 2).ball('#23313A', -0.045, 0.82, 0.105, 0.017).ball('#23313A', 0.045, 0.82, 0.105, 0.017).cyl('#C9283E', 0, 0.63, 0, 0.13, 0.14, 0.055, 14).cyl('#23313A', 0, 0.86, 0, 0.14, 0.14, 0.02, 14).cyl('#23313A', 0, 0.88, 0, 0.09, 0.09, 0.14, 14); },
  paket(b) { b.box('#1F8A6C', 0, 0, 0, 0.46, 0.34, 0.46).box('#2AA583', 0, 0.34, 0, 0.52, 0.1, 0.52).box('#FFC857', 0, 0, 0, 0.09, 0.445, 0.525).box('#FFC857', 0, 0, 0, 0.525, 0.445, 0.09).add(new TorusGeometry(0.08, 0.026, 8, 16), '#FFC857', -0.08, 0.51, 0, 0, 0.3, 0).add(new TorusGeometry(0.08, 0.026, 8, 16), '#FFC857', 0.08, 0.51, 0, 0, -0.3, 0); },
  firtina(b) { for (const [x, y, z, r] of [[-0.2, 0.7, 0, 0.18], [0.02, 0.78, 0, 0.25], [0.24, 0.7, 0, 0.17]] as [number, number, number, number][]) b.ball('#7D919B', x, y, z, r, 0.8); for (const [x, y] of [[-0.2, 0.4], [0, 0.46], [0.2, 0.38], [-0.1, 0.2], [0.12, 0.18]] as [number, number][]) b.ball(SN, x, y, 0, 0.045); },
};
export function tree(b: Bag, x: number, y: number, z: number, s: number, snow = true) { b.floor = y; b.cyl('#6B4A33', x, y, z, 0.04 * s, 0.05 * s, 0.16 * s, 6); for (let i = 0; i < 3; i++) b.cone(i % 2 ? '#2A7450' : '#236545', x, y + (0.13 + i * 0.2) * s, z, (0.27 - i * 0.065) * s, 0.36 * s, 12); if (snow) b.cone(SN, x, y + 0.72 * s, z, 0.07 * s, 0.18 * s, 9); b.floor = null; }
export function cottage(b: Bag, l: Bag, x: number, y: number, z: number, ry: number, s: number, wall: string, roof = SN) { const save = b.base.clone(), lb = l.base.clone(); b.at(x, y, z, ry, s); l.at(x, y, z, ry, s); b.floor = y; b.box(wall, 0, 0, 0, 0.4, 0.3, 0.34).roof(roof, 0, 0.3, 0, 0.5, 0.22, 0.42).box('#8E4F34', 0.11, 0.36, -0.06, 0.07, 0.2, 0.07).box(WI, 0, 0, 0.172, 0.08, 0.16, 0.01); l.box('#FFD977', -0.12, 0.11, 0.172, 0.08, 0.09, 0.012).box('#FFD977', 0.12, 0.11, 0.172, 0.08, 0.09, 0.012); b.floor = null; b.base.copy(save); l.base.copy(lb); }
