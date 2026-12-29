import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, DirectionalLight, Euler, Float32BufferAttribute, Fog, Group,
  HemisphereLight, InstancedMesh, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, NeutralToneMapping, Object3D, PCFShadowMap,
  PerspectiveCamera, Plane, PlaneGeometry, PointLight, Points, PointsMaterial, Quaternion, Raycaster, Scene as Space, ShaderMaterial,
  SphereGeometry, Sprite, SpriteMaterial, TorusGeometry, Vector2, Vector3, WebGLRenderer, type Material, type Texture,
} from 'three';
import type { Pid } from '../../core/types';
import { HOTEL, N, TILES } from './board';
import { Bag } from './models';
import type { Scene } from './playback';
import { canvasOf, land, night, ripples, softDot, surroundings, textureOf, wood } from './surfaces';
import { FRAMES, RAIL, TOP, besideCorner, picture, spot, world, type Kind } from './world';

export interface Seat { pid: Pid; ball: string; /** Yüzün SVG metni. */ face: string }
/** Karar panelinin kapladığı yer: tahta kalan boşluğa ortalanır. */
export interface Cover { left: number; bottom: number }
export interface Stage {
  show(scene: Scene): void;
  resize(width: number, height: number, cover: Cover): void;
  overview(on: boolean): void;
  destroy(): void;
}

const PI = Math.PI;
const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);
const near = (to: number, from: number) => { let d = (to - from) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return from + d; };

const SPOTS = [[], [5], [1, 9], [1, 5, 9], [1, 3, 7, 9], [1, 3, 5, 7, 9], [1, 4, 7, 3, 6, 9]];
/** Bu dönüşle o sayı üste gelir. */
const UP: [number, number, number][] = [[0, 0, 0], [0, 0, 0], [0, 0, PI / 2], [-PI / 2, 0, 0], [PI / 2, 0, 0], [0, 0, -PI / 2], [PI, 0, 0]];
/** Köşeleri yuvarlatılmış zar. */
function die(): Mesh {
  const g = new BoxGeometry(1, 1, 1, 8, 8, 8);
  const pos = g.getAttribute('position');
  const normal = g.getAttribute('normal');
  const r = 0.17;
  const [v, inner] = [new Vector3(), new Vector3()];
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    inner.copy(v).clampScalar(r - 0.5, 0.5 - r);
    v.sub(inner).normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
    pos.setXYZ(i, inner.x + v.x * r, inner.y + v.y * r, inner.z + v.z * r);
  }
  return new Mesh(g, [2, 5, 1, 6, 3, 4].map((n) => {
    const [c, x] = canvasOf(128);
    x.fillStyle = '#FBFBF6'; x.fillRect(0, 0, 128, 128);
    x.fillStyle = '#C21F30';
    for (const s of SPOTS[n]!) { x.beginPath(); x.arc(32 + ((s - 1) % 3) * 32, 32 + Math.floor((s - 1) / 3) * 32, n === 1 ? 17 : 12.5, 0, 7); x.fill(); }
    return new MeshStandardMaterial({ map: textureOf(c), roughness: 0.16 });
  }));
}

/**
 * Telefonun gücüne göre kalite. Kareler gecikirse bir basamak iner ve o telefonda öyle kalır:
 * 0 en keskin, 1 keskin, 2 düşük çözünürlük, 3 gölgesiz, 4 yalnızca oyun oynarken çizer (kar ve tren durur, dokunma beklemez).
 */
let level = 0;
const LAST = 4;
/** Kareler ortalama bu kadar ms'yi aşarsa basamak iner. En keskin hâl yalnızca akıcıysa kalır. */
const SLOW = [30, 70, 70, 70];
const SAMPLE = 10;

interface Hop { from: Vector3; to: Vector3; at: number; ms: number; high: number }

/** 3B tahtayı kurar. Oyunu bilmez; yalnızca kendisine verilen `Scene` ile önceki arasındaki farkı canlandırır. */
export async function openStage(box: HTMLElement, kind: Kind, seats: Seat[], tap: (i: number) => void, lost: () => void): Promise<Stage> {
  const inGlobe = kind === 'kure';
  const frames = FRAMES[kind];
  const top = TOP[kind];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const made = await world(kind);
  const faces = await Promise.all(seats.map((s) => picture(s.face)));

  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = inGlobe ? 1.1 : 1;
  const canvas = renderer.domElement;
  box.append(canvas);

  const space = new Space();
  const camera = new PerspectiveCamera(34, 1, 0.1, 120);
  space.add(camera);
  const sky = inGlobe ? '#14305A' : '#3A2416';
  const backdrop = inGlobe ? night() : null;
  space.background = backdrop ?? new Color(sky);
  const room = surroundings(renderer, kind);
  space.environment = room;
  space.environmentIntensity = inGlobe ? 0.75 : 0.5;
  const fog = new Fog(sky, 22, 70);
  space.fog = fog;
  space.add(new HemisphereLight(inGlobe ? '#C4D8F2' : '#FFF9EE', inGlobe ? '#23344F' : '#A98A66', inGlobe ? 0.7 : 0.8));
  const sun = new DirectionalLight(inGlobe ? '#CFE2FF' : '#FFF0D8', inGlobe ? 1.5 : 2.6);
  sun.position.set(-8, 13, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 2, far: 34 });
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  space.add(sun);
  const setQuality = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, [2.5, 1.75, 1][level] ?? 1) * (level > 2 ? 0.75 : 1));
    sun.castShadow = level < 3;
  };
  setQuality();
  const lamps: [number, number, number, number][] = [[0, 3.4, 2, 38], [-3.4, 2.2, 0.8, 30], [3.4, 2.2, -0.8, 30]];
  if (inGlobe) for (const [x, y, z, power] of lamps) { const l = new PointLight('#FFB85C', power, 9); l.position.set(x, y, z); space.add(l); }

  const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
  const gold = new MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.95 });
  const put = <T extends Mesh>(m: T, shadow = true): T => { m.castShadow = m.receiveShadow = shadow; space.add(m); return m; };
  const board = textureOf(made.tiles);
  board.anisotropy = 8;
  const floor = (m: Mesh) => { put(m).castShadow = false; return m; };
  floor(new Mesh(made.tops, new MeshStandardMaterial({ map: board, roughness: 0.5 })));
  put(new Mesh(made.solid, paint));
  put(new Mesh(made.metal, gold));
  put(new Mesh(made.glow, new MeshBasicMaterial({ vertexColors: true, toneMapped: !inGlobe })), false);
  floor(new Mesh(made.wood, new MeshStandardMaterial({ map: wood(), vertexColors: true, roughness: 0.42 })));
  if (!inGlobe) floor(new Mesh(new PlaneGeometry(8, 8).rotateX(-PI / 2).translate(0, 0.174, 0), new MeshStandardMaterial({ map: land(), roughness: 0.85 })));
  const wave = ripples();
  floor(new Mesh(made.water, new MeshStandardMaterial({ color: inGlobe ? '#8CC4E0' : '#1F8FBF', roughness: 0.1, normalMap: wave, normalScale: new Vector2(0.3, 0.3) })));
  const dot = softDot();
  if (made.halos.length) {
    const tint = new Color();
    const g = new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(made.halos.flatMap((h) => [h.x, h.y, h.z]), 3))
      .setAttribute('color', new Float32BufferAttribute(made.halos.flatMap((h) => tint.set(h.color).toArray()), 3));
    space.add(new Points(g, new PointsMaterial({ size: 0.75, map: dot, vertexColors: true, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false, toneMapped: false })));
  }

  // Cam: kenarda parlar, ortada görünmez.
  if (inGlobe) {
    const glass = put(new Mesh(new SphereGeometry(10.4, 64, 40, 0, 2 * PI, 0, PI * 0.655), new ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: 'varying vec3 n; varying vec3 e; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); n = normalize(normalMatrix*normal); e = normalize(-p.xyz); gl_Position = projectionMatrix*p; }',
      fragmentShader: 'varying vec3 n; varying vec3 e; void main(){ float d = abs(dot(normalize(n), normalize(e))); float f = pow(1.-d, 3.2); float s = pow(max(0., dot(normalize(n), normalize(vec3(-.55,.62,.56)))), 60.); gl_FragColor = vec4(mix(vec3(.55,.78,.95), vec3(1.), s), f*.72 + s*.5); }',
    })), false);
    glass.position.y = 4.55;
    glass.renderOrder = 9;
  }

  // Kar
  const FLAKES = inGlobe && !still ? 420 : 0;
  const flake = new Float32Array(FLAKES * 3);
  const fall = Array.from({ length: FLAKES }, () => 0.35 + Math.random() * 0.5);
  let snow: Points | null = null;
  if (FLAKES) {
    for (let i = 0; i < FLAKES; i++) { const r = 8.6 * Math.sqrt(Math.random()); const a = Math.random() * 7; flake.set([Math.sin(a) * r, 0.3 + Math.random() * 11, Math.cos(a) * r], i * 3); }
    snow = new Points(new BufferGeometry().setAttribute('position', new BufferAttribute(flake, 3)), new PointsMaterial({ size: 0.17, map: dot, transparent: true, depthWrite: false, opacity: 0.9 }));
    snow.frustumCulled = false;
    space.add(snow);
  }
  const train = inGlobe ? [] : [0, 1, 2].map((k) => {
    const t = new Bag();
    if (!k) t.box('#23313A', 0, 0.05, 0, 0.34, 0.12, 0.17).cyl('#C9283E', 0.09, 0.17, 0, 0.035, 0.03, 0.12, 8).box('#C9283E', -0.09, 0.17, 0, 0.14, 0.13, 0.17);
    else t.box(k === 1 ? '#1F8A6C' : '#FFC857', 0, 0.05, 0, 0.34, 0.16, 0.17).box('#F7FBFC', 0, 0.21, 0, 0.36, 0.025, 0.19);
    return put(new Mesh(t.geometry(), paint));
  });

  // Evler, oteller ve sahip şeritleri
  const many = (g: BufferGeometry, m: Material, n: number) => { const o = put(new InstancedMesh(g, m, n)); o.frustumCulled = false; o.count = 0; return o; };
  const hotel = new Bag();
  hotel.floor = 0;
  hotel.box('#C21F30', 0, 0, 0, 0.5, 0.34, 0.24).roof('#8E1522', 0, 0.335, 0, 0.58, 0.16, 0.28).roof('#FBFDFD', 0, 0.365, 0, 0.5, 0.138, 0.285);
  for (const x of [-0.16, 0, 0.16]) for (const y of [0.05, 0.19]) hotel.box('#FFD977', x, y, 0.122, 0.08, 0.08, 0.01);
  const house = new Bag();
  house.floor = 0;
  house.box('#1F9A76', 0, 0, 0, 0.17, 0.13, 0.17).roof('#12604A', 0, 0.125, 0, 0.23, 0.11, 0.2).roof('#FBFDFD', 0, 0.15, 0, 0.19, 0.095, 0.205)
    .box('#8E4F34', 0.05, 0.16, -0.04, 0.03, 0.09, 0.03).box('#FFE08A', -0.045, 0.05, 0.086, 0.04, 0.045, 0.004).box('#FFE08A', 0.045, 0.05, 0.086, 0.04, 0.045, 0.004);
  const houses = many(house.geometry(), paint, 100);
  const hotels = many(hotel.geometry(), paint, 22);
  const strips = many(new BoxGeometry(1, 0.07, 0.13), new MeshStandardMaterial({ roughness: 0.4 }), N);

  const [body, neck] = [new LatheGeometry([[0.001, 0.05], [0.2, 0.05], [0.2, 0.09], [0.13, 0.14], [0.09, 0.24], [0.08, 0.34], [0.001, 0.36]].map(([a, b]) => new Vector2(a, b)), 40), new LatheGeometry([[0.08, 0.32], [0.135, 0.345], [0.14, 0.36], [0.1, 0.38], [0.001, 0.38]].map(([a, b]) => new Vector2(a, b)), 40)];
  const foot = new LatheGeometry([[0.001, 0], [0.23, 0], [0.245, 0.025], [0.235, 0.055], [0.19, 0.065], [0.001, 0.065]].map(([a, b]) => new Vector2(a, b)), 40);
  const brass = new MeshStandardMaterial({ color: '#F0B84A', roughness: 0.2, metalness: 1 });
  const pawns = seats.map((s, k) => {
    const g = new Group();
    const lacquer = new MeshStandardMaterial({ color: s.ball, roughness: 0.14 });
    const head = new Mesh(new SphereGeometry(0.15, 32, 20), lacquer);
    head.position.y = 0.48;
    const parts = [new Mesh(foot, brass), new Mesh(neck, brass), new Mesh(body, lacquer), head];
    for (const p of parts) p.castShadow = p.receiveShadow = true;
    const [c, x] = canvasOf(192);
    x.fillStyle = '#fff'; x.beginPath(); x.arc(96, 96, 95, 0, 7); x.fill();
    x.beginPath(); x.arc(96, 96, 87, 0, 7); x.clip();
    x.drawImage(faces[k]!, 6, 6, 180, 180);
    const badge = new Sprite(new SpriteMaterial({ map: textureOf(c), toneMapped: false }));
    badge.scale.setScalar(0.56); badge.position.y = 0.86;
    g.add(...parts, badge);
    g.scale.setScalar(inGlobe ? 1 : 0.86);
    space.add(g);
    return g;
  });
  const colorOf = new Map(seats.map((s) => [s.pid, s.ball]));
  /** Sırası gelenin piyonunun altındaki ışıklı halka. */
  const ring = new Mesh(new TorusGeometry(0.3, 0.022, 8, 48).rotateX(PI / 2), new MeshBasicMaterial({ color: '#FFC857', toneMapped: false }));
  space.add(ring);

  const tray = new Group();
  tray.position.set(0, 0, -5); tray.rotation.x = 0.95; tray.visible = false;
  const dice = [die(), die()];
  tray.add(...dice);
  camera.add(tray);
  let throwAt = 0;
  let ends: Quaternion[] = [];

  // ---- Kamera ----
  const goal = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0.6, dist: 7, dx: 0, dy: 0 };
  const now = { ...goal };
  const size = { w: 1, h: 1 };
  let wide = false;
  let hold = 0;
  let focus = 0;
  const aspect = () => size.w / size.h;
  function aimAt() {
    if (wide) {
      goal.x = goal.z = 0;
      goal.y = inGlobe ? 1.5 : 0;
      goal.pitch = inGlobe ? 0.66 : 1.02;
      if (!inGlobe) goal.yaw = near(0, goal.yaw);
      // Panelin örtmediği alana sığsın.
      const free = Math.min(size.w + goal.dx * 2, (size.h - goal.dy * 2) * 1.05) / size.h;
      goal.dist = (inGlobe ? 10.1 : 6.7) / (Math.tan((17 * PI) / 180) * Math.min(free, inGlobe ? 0.86 : 0.9));
    } else {
      const f = frames[focus]!;
      [goal.x, goal.z] = spot(f, 0, inGlobe ? 1.15 : 1);
      goal.y = 0.45;
      goal.yaw = near(f.angle, goal.yaw);
      goal.pitch = inGlobe ? 0.5 : 0.62;
      goal.dist = Math.max(inGlobe ? 8 : 7.2, 6.2 / Math.max(0.55, aspect()));
    }
  }
  const follow = (i: number) => { focus = i; if (!wide && performance.now() > hold) aimAt(); };
  const ahead = new Vector3();
  function aim() {
    ahead.set(-Math.sin(now.yaw) * Math.cos(now.pitch), Math.sin(now.pitch), Math.cos(now.yaw) * Math.cos(now.pitch)).multiplyScalar(now.dist);
    camera.position.set(now.x + ahead.x, now.y + ahead.y, now.z + ahead.z);
    camera.lookAt(now.x, now.y, now.z);
    camera.setViewOffset(size.w, size.h, now.dx, now.dy, size.w, size.h);
  }

  // ---- Sahne ----
  let shown: Scene | null = null;
  let dirty = true;
  const hops: (Hop | null)[] = seats.map(() => null);
  const seatOf = (scene: Scene, k: number) => {
    const i = scene.pos[seats[k]!.pid]!;
    const here = seats.map((_, j) => j).filter((j) => scene.pos[seats[j]!.pid] === i);
    const [n, at] = [here.length, here.indexOf(k)];
    const u = n < 2 ? 0 : at % 2 ? 0.24 : -0.24;
    const v = n < 3 ? 0 : (Math.floor(at / 2) - (Math.ceil(n / 2) - 1) / 2) * 0.36;
    const [x, z] = spot(frames[i]!, u, v + (inGlobe ? 0.32 : 0.2));
    return new Vector3(x, top, z);
  };
  function build(scene: Scene) {
    const o = new Object3D();
    const tint = new Color();
    let [a, h, s] = [0, 0, 0];
    TILES.forEach((_, i) => {
      const f = frames[i]!;
      const owner = scene.own[i];
      const count = scene.houses[i] ?? 0;
      const set = (list: InstancedMesh, k: number, u: number, v: number, y: number, x: number, all = 1) => {
        const [px, pz] = spot(f, u, v);
        o.position.set(px, top + y, pz); o.rotation.set(0, -f.angle, 0); o.scale.set(x, all, all); o.updateMatrix();
        list.setMatrixAt(k, o.matrix);
      };
      if (owner) { set(strips, s, 0, -f.d / 2 + 0.08, 0.035, f.w * 0.94); strips.setColorAt(s++, tint.set(colorOf.get(owner) ?? '#fff')); }
      const v = f.d / 2 - (besideCorner(kind, i) ? 0.5 : 0.23);
      if (count === HOTEL) { const z = inGlobe ? 1.25 : 1; set(hotels, h++, 0, v, 0, z, z); }
      else for (let k = 0; k < count; k++) { const z = inGlobe ? 1.25 : 1.12; set(houses, a++, (k - (count - 1) / 2) * (inGlobe ? 0.26 : 0.235), v, 0, z, z); }
    });
    houses.count = a; hotels.count = h; strips.count = s;
    for (const m of [houses, hotels, strips]) m.instanceMatrix.needsUpdate = true;
    if (strips.instanceColor) strips.instanceColor.needsUpdate = true;
  }
  function show(scene: Scene) {
    const old = shown;
    shown = scene;
    dirty = true;
    const t = performance.now();
    const live = !!old && !still && scene.busy;
    if (!old || old.own !== scene.own || old.houses !== scene.houses) build(scene);
    seats.forEach((s, k) => {
      const to = seatOf(scene, k);
      const steps = old ? (scene.pos[s.pid]! - old.pos[s.pid]! + N) % N : 0;
      if (hops[k]?.to.equals(to) || (!hops[k] && pawns[k]!.position.equals(to))) return;
      if (!live) { hops[k] = null; pawns[k]!.position.copy(to); return; }
      hops[k] = { from: pawns[k]!.position.clone(), to, at: t, ms: steps > 1 ? 680 : 165, high: steps > 1 ? 2.6 : steps ? 0.42 : 0 };
    });
    if (live && scene.spin !== old.spin) {
      hold = 0;
      throwAt = t;
      ends = scene.dice.map((n, i) => new Quaternion().setFromEuler(new Euler(0, i ? 0.35 : -0.3, 0)).multiply(new Quaternion().setFromEuler(new Euler(...UP[n]!))));
    }
    const ev = scene.now;
    follow(live && ev && (ev.e === 'buy' || ev.e === 'build' || ev.e === 'auction') ? ev.i : scene.pos[scene.turn]!);
    if (!old) { aimAt(); Object.assign(now, goal); }
  }

  const spin = new Quaternion();
  function roll(t: number) {
    const ms = t - throwAt;
    tray.visible = throwAt > 0 && ms < 1500;
    if (!tray.visible) { throwAt = 0; return; }
    dirty = true;
    const k = Math.min(1, ms / 720);
    const g = 1 - (1 - k) ** 2;
    const s = 0.42 * Math.min(1, aspect() * 1.3);
    dice.forEach((d, i) => {
      const side = i ? 1 : -1;
      d.scale.setScalar(s);
      d.position.set(side * s * 0.78 + (1 - g) * 2.4 * side, Math.abs(Math.cos(k * PI * 2.5)) * (1 - k) * 1.5, (1 - g) * 2);
      d.quaternion.copy(spin.setFromEuler(new Euler((1 - g) * 11, (1 - g) * 7 * side, (1 - g) * 9))).multiply(ends[i]!);
    });
  }

  let dead = false;
  let last = 0;
  let rail = 0;
  const pixel = new Uint8Array(4);
  // İlk kareler hazırlık yüzünden yavaştır, sayılmaz.
  let count = -8;
  let spent = 0;
  let rest = 0;
  function frame(t: number) {
    if (dead) return;
    requestAnimationFrame(frame);
    const gap = t - last;
    const dt = Math.min(0.05, gap / 1000);
    const k = still ? 1 : 1 - Math.exp(-dt * 5);
    let moving = tray.visible || throwAt > 0 || hops.some(Boolean);
    for (const q of Object.keys(goal) as (keyof typeof goal)[]) {
      const d = goal[q] - now[q];
      if (Math.abs(d) > 0.0008) moving = true;
    }
    // Oyun beklerken pil için saniyede 30 kare; oynayan bir şey yoksa hiç çizilmez.
    const idle = !moving && !dirty;
    if (idle && (gap < 32 || level === LAST || (!snow && (!train.length || still)))) return;
    // Çok yavaş telefonda çizimler arasında dokunmaya yer kalsın.
    if (level === LAST && gap < rest) return;
    last = t;
    for (const q of Object.keys(goal) as (keyof typeof goal)[]) now[q] += (goal[q] - now[q]) * k;
    // Uzun aralar (kilit, boşta bekleme) sayılmaz.
    if (gap < 1500 && level < LAST) {
      // Beklerken kareler bilerek seyrektir; en keskin hâl bu yüzden düşürülmesin.
      if (count >= 0) spent += idle && !level ? gap - 16 : gap;
      if (++count === SAMPLE) {
        const pace = spent / SAMPLE;
        if (pace > SLOW[level]!) { level = Math.min(LAST, level + (pace > 150 ? 2 : 1)); setQuality(); dirty = true; }
        count = spent = 0;
      }
    }
    const began = performance.now();

    hops.forEach((h, i) => {
      if (!h) return;
      const q = Math.min(1, (performance.now() - h.at) / h.ms);
      const p = pawns[i]!.position.lerpVectors(h.from, h.to, ease(q));
      if (q < 1) p.y = top + Math.sin(q * PI) * h.high; else { p.copy(h.to); hops[i] = null; }
      dirty = true;
    });
    const who = shown ? seats.findIndex((s) => s.pid === shown!.turn) : -1;
    ring.visible = who >= 0;
    if (ring.visible) ring.position.set(pawns[who]!.position.x, top + 0.02, pawns[who]!.position.z);
    if (!still) wave.offset.set((t / 60_000) % 1, (t / 90_000) % 1);
    roll(performance.now());
    if (snow) {
      for (let i = 0; i < FLAKES; i++) {
        const [x, y, z] = [i * 3, i * 3 + 1, i * 3 + 2];
        flake[y]! -= fall[i]! * dt;
        flake[x]! += Math.sin(t / 900 + i) * 0.002;
        if (flake[y]! < 0.2) flake[y] = 11.3;
        if (flake[x]! ** 2 + flake[z]! ** 2 + (flake[y]! - 4.55) ** 2 > 98) flake[y]! -= 0.12;
      }
      snow.geometry.getAttribute('position').needsUpdate = true;
    }
    if (train.length && !still) {
      rail += dt * 0.75;
      train.forEach((m, j) => {
        const L = RAIL;
        const s = (rail - j * 0.4 + 8 * L) % (8 * L);
        const o = (s % (2 * L)) - L;
        const [x, z, r] = ([[o, L, 0], [L, -o, PI / 2], [-o, -L, PI], [-L, o, -PI / 2]] as const)[Math.floor(s / (2 * L)) % 4]!;
        m.position.set(x, 0.18, z);
        m.rotation.y = r;
      });
    }
    if (dirty) { renderer.shadowMap.needsUpdate = true; dirty = false; }
    aim();
    fog.near = now.dist * 1.7;
    fog.far = now.dist * (inGlobe ? 5 : 3.4);
    renderer.render(space, camera);
    if (level === LAST) {
      // Çizimin gerçekten bitmesi beklenir ki süresi ölçülebilsin.
      renderer.getContext().readPixels(0, 0, 1, 1, renderer.getContext().RGBA, renderer.getContext().UNSIGNED_BYTE, pixel);
      rest = (performance.now() - began) * 2;
    }
  }

  // ---- Dokunma: az oynayan parmak seçer, çok oynayan kamerayı çevirir, iki parmak yakınlaştırır ----
  const fingers = new Map<number, PointerEvent>();
  let from = { x: 0, y: 0, yaw: 0, pitch: 0, moved: false };
  let pinch = 0;
  const zoom = (d: number) => { goal.dist = Math.max(4, Math.min(70, d)); hold = performance.now() + 4000; };
  function pick(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    aim();
    camera.updateMatrixWorld();
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
    const p = ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -top), new Vector3());
    if (!p) return;
    const [best] = frames.map((f, i) => [i, Math.hypot(p.x - f.x, p.z - f.z)] as const).sort((a, b) => a[1] - b[1]);
    if (best![1] < 1.1) tap(best![0]);
  }
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, e);
    if (fingers.size === 1) from = { x: e.clientX, y: e.clientY, yaw: goal.yaw, pitch: goal.pitch, moved: false };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, e);
    if (fingers.size > 1) {
      const [a, b] = [...fingers.values()] as [PointerEvent, PointerEvent];
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinch) zoom((goal.dist * pinch) / d);
      pinch = d;
      from.moved = true;
      return;
    }
    const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
    if (Math.hypot(dx, dy) > 7) from.moved = true;
    if (!from.moved) return;
    hold = performance.now() + 4000;
    goal.yaw = from.yaw + dx * 0.006;
    goal.pitch = Math.max(0.16, Math.min(1.45, from.pitch + dy * 0.005));
  });
  const lift = (e: PointerEvent) => {
    if (!fingers.delete(e.pointerId)) return;
    pinch = 0;
    if (e.type === 'pointerup' && !from.moved) pick(e);
    // İkinci parmak kalkınca kalan parmak yeni bir sürükleme sayılır, görüntü sıçramaz.
    const rest = [...fingers.values()][0];
    if (rest) from = { x: rest.clientX, y: rest.clientY, yaw: goal.yaw, pitch: goal.pitch, moved: true };
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(goal.dist * Math.exp(e.deltaY * 0.001)); }, { passive: false });
  // Telefon belleği geri isteyebilir (çoğunlukla kilitliyken); görünüm baştan kurulur.
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (!dead) lost(); });

  requestAnimationFrame(frame);
  return {
    show,
    resize(w, h, cover) {
      const first = size.w === 1;
      if (w !== size.w || h !== size.h) { Object.assign(size, { w, h }); renderer.setSize(w, h, false); camera.aspect = w / h; }
      if (backdrop) {
        // Gökyüzü esnemesin: ekranın biçimine uyan parçası gösterilir (resim 1'e 2).
        const a = (w / h) * 2;
        backdrop.repeat.set(Math.min(1, a), Math.min(1, 1 / a));
        backdrop.offset.set((1 - backdrop.repeat.x) / 2, (1 - backdrop.repeat.y) * 0.6);
      }
      goal.dx = -cover.left / 2;
      goal.dy = cover.bottom / 2;
      if (wide || performance.now() > hold) aimAt();
      if (first) Object.assign(now, goal);
      dirty = true;
    },
    overview(on) { wide = on; hold = 0; aimAt(); },
    destroy() {
      dead = true;
      space.traverse((o) => {
        const { geometry, material } = o as Partial<Mesh>;
        // Ortak geometriler de bırakılır: yalnızca ekran kartındaki kopya silinir, veri durur.
        geometry?.dispose();
        for (const m of [material ?? []].flat()) { const { map, normalMap } = m as Material & { map?: Texture | null; normalMap?: Texture | null }; map?.dispose(); normalMap?.dispose(); m.dispose(); }
      });
      backdrop?.dispose();
      room.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
