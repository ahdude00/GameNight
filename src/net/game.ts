import { computed, effect, signal } from '@preact/signals';
import { get, onValue, serverTimestamp, set, update } from './db';
import { apply, start, stepKey, undo, waiting, type Envelope, type Op } from '../core/engine';
import { randomId } from '../core/ids';
import { score } from '../core/scores';
import { StaleError, type GameMeta, type GameModule, type Pid } from '../core/types';
import { findGame } from '../games';
import { connected, now, reconnect, serverNow, visible } from './connection';
import { localKey } from './mode';
import { active, me } from './store';

interface Clock { step: string; left: number; running: boolean; at: number }
interface Stored { rev: number; env: Envelope }
export interface Live extends Stored { gid: string; at: number; meta: GameMeta; module: GameModule }

export const live = signal<Live | null>(null);
export const loadError = signal(false);
/** Kendi gönderdiğim, henüz onaylanmamış işlem var mı? */
export const sending = signal(0);
/** Ekran kapalıyken kaç hamle oynandı. */
export const missed = signal(0);
const clocks = signal<Record<Pid, Clock>>({});

export const awaited = computed(() => (live.value ? waiting(live.value.module.rules, live.value.env) : []));

const read = (v: any): Stored | null => (v ? { rev: v.rev, env: JSON.parse(v.data) } : null);
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const isDenied = (e: unknown) => /permission.?denied/i.test(String((e as Error)?.message ?? e));

/**
 * Bu kadar art arda ret gelip kayıt hiç değişmediyse telefon bir güncellemeyi kaçırmıştır: `get` de
 * izlenen kaydı önbellekten verdiği için eski hâlde takılı kalınır, bağlantı tazelenir.
 */
const STUCK = 4;

/** Yeni kaydı, öncekinin geçmişini ve (bittiyse) sonucu tek seferde yazar: ya hepsi ya hiçbiri. */
function write(gid: string, meta: GameMeta, old: Stored, next: Envelope) {
  return update('', {
    [`games/${gid}/state`]: { rev: old.rev + 1, data: JSON.stringify(next), at: serverTimestamp() },
    [`games/${gid}/history/${old.rev}`]: JSON.stringify(old.env),
    [`results/${gid}`]: next.ranking ? { game: meta.game, at: serverTimestamp(), ...score(next.ranking) } : null,
  });
}

/** Sunucudaki güncel hâl. Tam o anda bağlantı koptuysa gelene kadar bekler. */
async function latest(gid: string): Promise<Stored | null> {
  for (;;) {
    try {
      return read((await get(`games/${gid}/state`)).val());
    } catch {
      await pause(500);
    }
  }
}

/**
 * İşlemi güncel hâlin üstüne uygular. Başkası önce davrandıysa kurallar yazmayı reddeder;
 * güncel hâl alınıp yeniden denenir. StaleError: işlem artık anlamsız, sessizce bırakılır.
 */
async function commit(change: (current: Stored, id: string) => Envelope | Promise<Envelope>) {
  const game = live.value;
  if (!game) return;
  const id = randomId(10);
  sending.value++;
  try {
    let current: Stored = { rev: game.rev, env: game.env };
    let same = 0;
    for (let attempt = 0; attempt < 30; attempt++) {
      if (current.env.acts.includes(id)) return;
      const next = await change(current, id);
      try {
        await write(game.gid, game.meta, current, next);
        return;
      } catch (e) {
        if (!isDenied(e)) throw e;
        await pause(30 + Math.random() * 60 * Math.min(attempt + 1, 5));
        const fresh = await latest(game.gid);
        if (!fresh) return;
        same = fresh.rev === current.rev ? same + 1 : 0;
        if (same === STUCK) reconnect();
        current = fresh;
      }
    }
    throw new Error('Hamle gönderilemedi, tekrar dener misin?');
  } catch (e) {
    if (!(e instanceof StaleError)) throw e;
  } finally {
    sending.value--;
  }
}

const run = (op: Op) => {
  const rules = live.value!.module.rules;
  return commit((cur, id) => apply(rules, cur.env, cur.rev, id, op));
};

export const act = (step: string, action: unknown) => run({ type: 'act', pid: me.value, step, action });
export const skip = (pid: Pid) => run({ type: 'skip', pid, step: stepKey(live.value!.module.rules, live.value!.env) });
export const leave = (pid: Pid) => run({ type: 'leave', pid });
export const join = (pid: Pid) => run({ type: 'join', pid });
/** Kendiliğinden bitmeyen oyunu bitirir ve puanları verir. */
export const finish = () => run({ type: 'finish', pid: me.value });
export const restart = () => run({ type: 'restart' });

/** Ekranda görülen son hamleyi geri alır. O sırada yeni hamle geldiyse hiçbir şeyi geri almaz. */
export function undoLast(seenRev: number) {
  const gid = live.value!.gid;
  return commit(async (cur, id) => {
    if (cur.rev !== seenRev || cur.env.undoTo === null) throw new StaleError('Oyun ilerledi');
    const old = (await get(`games/${gid}/history/${cur.env.undoTo}`)).val();
    if (!old) throw new Error('Geri alınacak hamle bulunamadı.');
    return undo(cur.env, JSON.parse(old), id);
  });
}

export async function startGame(gameId: string, pids: Pid[], option?: string) {
  const module = await findGame(gameId)!.load();
  const gid = `${now().toString(36)}${randomId(4)}`;
  const meta: GameMeta = {
    game: gameId, createdAt: now(), players: Object.fromEntries(pids.map((p) => [p, true as const])),
  };
  await update('', {
    [`games/${gid}/meta`]: meta,
    [`games/${gid}/state`]: { rev: 1, data: JSON.stringify(start(module.rules, pids, option)), at: serverTimestamp() },
    active: gid,
  });
}

/** Oyunu masadan kaldırır. Bitmiş oyunun puanı kalır, yarım kalan oyun puan vermez. */
export const closeGame = () => set('active', null);

// ---- Süre: yalnızca hamlesi beklenen kişinin kendi telefonu, ekran açık ve bağlıyken işletir ----

/** Bir kişinin kalan süresi. Telefonu kapalıysa olduğu yerde durur. */
export function timeLeft(pid: Pid): { left: number; total: number; running: boolean } | null {
  const g = live.value;
  if (!g || !awaited.value.includes(pid)) return null;
  const total = g.module.rules.seconds?.(g.env.game) ?? null;
  if (total === null) return null;
  const c = clocks.value[pid];
  if (!c || c.step !== clockStep(g)) return { left: total, total, running: false };
  const age = Math.max(0, serverNow.value - c.at) / 1000;
  // Telefon habersiz kapandıysa son bildirdiğinden en fazla birkaç saniye ileri say.
  const running = c.running && age < 8;
  return { left: Math.max(0, c.left - (c.running ? Math.min(age, 8) : 0)), total, running };
}

/** Aynı adım boyunca değişmez: başkalarının hamlesi süreyi sıfırlamaz, geri alma sıfırlar. */
const clockStep = (g: Live) => `${g.env.epoch}.${stepKey(g.module.rules, g.env)}`;

function runClock() {
  let step = '';
  let left = 0;
  let last = 0;
  let sentAt = 0;
  let wasRunning = false;
  const send = (g: Live, running: boolean) => {
    sentAt = Date.now();
    void set(`games/${g.gid}/clocks/${me.value}`, { step, left, running, at: serverTimestamp() }).catch(() => {});
  };
  const beat = () => {
    const g = live.value;
    const total = g && awaited.value.includes(me.value) ? g.module.rules.seconds?.(g.env.game) ?? null : null;
    if (!g || total === null) { step = ''; wasRunning = false; return; }
    const key = clockStep(g);
    const t = performance.now();
    if (key !== step) {
      const saved = clocks.value[me.value];
      step = key;
      left = saved?.step === key ? saved.left : total;
      last = t;
      wasRunning = false;
    }
    const running = visible.value && connected.value;
    // Uyku sırasında geçen zaman sayılmasın: tek adımda en fazla 1 saniye düş.
    if (running && wasRunning) left -= Math.min((t - last) / 1000, 1);
    last = t;
    if (running !== wasRunning || (running && Date.now() - sentAt > 4000)) send(g, running);
    wasRunning = running;
    if (running && left <= 0 && sending.value === 0) {
      void run({ type: 'timeout', pid: me.value, step: stepKey(g.module.rules, g.env) }).catch(() => {});
    }
  };
  const timer = setInterval(beat, 250);
  const stop = visible.subscribe(beat);
  return () => { clearInterval(timer); stop(); };
}

const SEEN = localKey('seen');

function remember() {
  const g = live.value;
  missed.value = 0;
  if (g) localStorage.setItem(SEEN, JSON.stringify({ gid: g.gid, moves: g.env.moves }));
}

/** Ekrana dönünce kaç hamle kaçtığını sayar. Tarayıcı sayfayı kapatmış olsa da çalışır. */
async function countMissed() {
  const seen = JSON.parse(localStorage.getItem(SEEN) ?? 'null') as { gid: string; moves: number } | null;
  localStorage.removeItem(SEEN);
  if (!seen) return;
  const back = now();
  const before = live.value?.rev;
  // Yeniden kilitlenirse sayım bir sonraki dönüşe kalır.
  const hidden = () => !visible.value && (localStorage.setItem(SEEN, JSON.stringify(seen)), true);
  await pause(300);
  while (!connected.value || !live.value) {
    if (hidden()) return;
    await pause(200);
  }
  const count = () => {
    const g = live.value;
    if (g?.gid !== seen.gid) return;
    // Son hamle dönüşten sonra yapıldıysa kaçırılmış sayılmaz (saatler arası küçük farka pay bırakılır).
    missed.value = Math.max(0, g.env.moves - seen.moves - (g.at > back + 1000 ? 1 : 0));
  };
  // Hamleler ekran kapalıyken de gelmiş olabilir. Gelmediyse güncel hâl bağlantıdan
  // sonra gelir, yavaş internette bu saniyeler sürebilir.
  count();
  for (const until = Date.now() + 10_000; live.value?.rev === before; ) {
    if (hidden() || Date.now() > until) return;
    await pause(100);
  }
  count();
}

/** Masadaki oyunu izler: yeni oyun başlayınca herkes kendiliğinden ona geçer. */
export function watchGame(): () => void {
  let stopGame = () => {};
  const stopActive = effect(() => {
    const gid = active.value;
    stopGame();
    stopGame = gid ? open(gid) : (live.value = null, () => {});
  });
  const stopClock = runClock();

  const stopMissed = visible.subscribe((on) => { if (on) void countMissed(); else remember(); });
  return () => { stopActive(); stopClock(); stopMissed(); stopGame(); };
}

function open(gid: string): () => void {
  let stopped = false;
  let stop = () => {};
  loadError.value = false;
  void (async () => {
    for (let wait = 500; !stopped; wait = Math.min(wait * 2, 8000)) {
      try {
        const meta = (await get(`games/${gid}/meta`)).val() as GameMeta | null;
        const card = meta && findGame(meta.game);
        // Eski sürüm açık kalmış olabilir: oyunu tanımıyorsa yenilemesi söylenir.
        if (!meta || !card) { loadError.value = true; return; }
        const module = await card.load();
        if (stopped) return;
        const offState = onValue(`games/${gid}/state`, (s) => {
          const stored = read(s.val());
          if (stored) live.value = { gid, meta, module, at: s.val().at, ...stored };
        }, () => {});
        const offClocks = onValue(`games/${gid}/clocks`, (s) => { clocks.value = s.val() ?? {}; }, () => {});
        stop = () => { offState(); offClocks(); };
        return;
      } catch (e) {
        console.warn('Oyun yeniden yüklenecek', e);
        await pause(wait);
      }
    }
  })();
  return () => { stopped = true; stop(); live.value = null; clocks.value = {}; };
}
