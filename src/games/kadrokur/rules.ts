import { RuleError, type GameRules, type Pid } from '../../core/types';
import { random } from '../sahtekar/words';
import { charIds, tasks } from './cast';

export const ROUNDS = 4;
export const MONEY = 100;
export const TEXT_MAX = 120;
/** Görevin birincisine, aldığı oyların üstüne eklenir. */
const BEST = 2;

export interface Bid { c: string; v: number }
/** Karakterin satışı. `free`: teklifi geçilene boşta kalan düşer. */
export interface Sale { p: Pid; v: number; free: boolean; lost: [Pid, number][] }
/** text null: süresi doldu veya pas geçildi, kadrosundan biri cümlesiz yollandı. */
export interface Play { c: string; text: string | null }

/**
 * Bir sezon: dört artırma turunda kadro kurulur, dört görevde yarışılır.
 * Sezonlar sınırsızdır; oyun ancak yönetici bitirince biter ve puanlar tamamlanan görevlerden hesaplanır.
 */
export interface State {
  seed: number;
  season: number;
  phase: 'artirma' | 'zarf' | 'kadro' | 'gorev' | 'oy' | 'sonuc' | 'sezon';
  /** Artırmada kaçıncı tur, sonra kaçıncı görev (0'dan başlar). */
  round: number;
  players: Pid[];
  /** Karakter ve görev destelerinde kalınan yer. */
  card: number;
  job: number;
  lots: string[];
  bids: Record<Pid, Bid | null>;
  sales: Record<string, Sale>;
  money: Record<Pid, number>;
  team: Record<Pid, string[]>;
  used: Record<Pid, string[]>;
  sent: Record<Pid, Play>;
  /** Oylamada kartların sırası; kimin yolladığını ele vermesin diye karışıktır. */
  show: Pid[];
  votes: Record<Pid, Pid | null>;
  gains: Record<Pid, number>;
  /** Bu sezonun puanı. */
  points: Record<Pid, number>;
  /** Bütün sezonların puanı; en az bir görev bitirenler. Oyundan çıkanınki de kalır. */
  score: Record<Pid, number>;
  /** Artırmalardan artan para: puan eşitliğini bozar. */
  saved: Record<Pid, number>;
  /** Sonuç ekranlarında devam diyenler. */
  ready: Pid[];
}
export type Action = { bid: string; v: number } | { send: string; text: string } | { vote: Pid } | { ready: true };

/** Sonuç ekranından çıkmak için gereken kişi: yarıdan bir fazla. Ekranı kapalı biri herkesi bekletmez. */
export const enough = (s: State) => Math.floor(s.players.length / 2) + 1;
export const task = (s: State) => tasks[shuffle(tasks.map((_, i) => i), random(s.seed ^ 0x5bd1))[(s.job + s.round) % tasks.length]!]!;
export const isFinal = (s: State) => s.round === ROUNDS - 1;
export const free = (s: State, p: Pid) => (s.team[p] ?? []).filter((c) => !s.used[p]?.includes(c));

function shuffle<T>(list: T[], rnd: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
const dice = (s: State, salt: number) => random(s.seed + s.season * 7919 + s.round * 104729 + salt);

/** Desteden sıradaki karakter. Bu sezon ortada olan biri ikinci kez gelmez. */
function draw(s: State): string {
  const deck = shuffle(charIds, random(s.seed));
  const taken = new Set([...s.lots, ...Object.values(s.team).flat()]);
  for (let i = 0; i < deck.length; i++) {
    const c = deck[s.card++ % deck.length]!;
    if (!taken.has(c)) return c;
  }
  return deck[s.card++ % deck.length]!;
}

function openLots(s: State) {
  Object.assign(s, { phase: 'artirma', bids: {}, sales: {}, lots: [], ready: [] });
  for (const _ of s.players) s.lots.push(draw(s));
}

function newSeason(s: State): State {
  s.season++;
  if (s.season > 1) s.job += ROUNDS;
  Object.assign(s, { round: 0, money: {}, team: {}, used: {}, points: {}, sent: {}, votes: {}, gains: {}, show: [], lots: [] });
  for (const p of s.players) enlist(s, p, 0);
  openLots(s);
  return s;
}

/** Kişiyi sezona yazar; kaçırdığı her tur için desteden bir karakter verir. */
function enlist(s: State, p: Pid, size: number) {
  s.money[p] ??= MONEY;
  s.team[p] ??= [];
  s.used[p] ??= [];
  s.points[p] ??= 0;
  while (s.team[p]!.length < size) s.team[p]!.push(draw(s));
}

/** Zarflar açılır: karakteri en yüksek veren alır, kaybeden para ödemez ve boşta kalanlardan birini bedava alır. */
function openBids(s: State) {
  const seat = (p: Pid) => (s.players.indexOf(p) - s.round + s.players.length * ROUNDS) % s.players.length;
  const lucky = new Set<Pid>();
  for (const c of s.lots) {
    const who = s.players.filter((p) => s.bids[p]?.c === c)
      .sort((a, b) => s.bids[b]!.v - s.bids[a]!.v || s.money[a]! - s.money[b]! || seat(a) - seat(b));
    if (!who.length) continue;
    s.sales[c] = { p: who[0]!, v: s.bids[who[0]!]!.v, free: false, lost: who.slice(1).map((p) => [p, s.bids[p]!.v]) };
    lucky.add(who[0]!);
  }
  const rest = shuffle(s.lots.filter((c) => !s.sales[c]), dice(s, 1));
  for (const p of s.players) if (!lucky.has(p)) s.sales[rest.pop()!] = { p, v: 0, free: true, lost: [] };
  for (const c of s.lots) {
    const sale = s.sales[c];
    if (!sale) continue;
    s.money[sale.p]! -= sale.v;
    s.team[sale.p]!.push(c);
  }
  s.phase = 'zarf';
  s.ready = [];
}

function openPlays(s: State) {
  s.show = shuffle(s.players, dice(s, 2));
  for (const p of s.show) s.used[p]!.push(s.sent[p]!.c);
  s.phase = 'oy';
  s.votes = {};
}

function openVotes(s: State) {
  const count = (p: Pid) => s.players.filter((v) => s.votes[v] === p).length;
  const top = Math.max(1, ...s.show.map(count));
  for (const p of s.show) {
    s.gains[p] = (count(p) + (count(p) === top ? BEST : 0)) * (isFinal(s) ? 2 : 1);
    s.points[p] = (s.points[p] ?? 0) + s.gains[p]!;
    s.score[p] = (s.score[p] ?? 0) + s.gains[p]!;
  }
  s.phase = 'sonuc';
  s.ready = [];
}

function openTask(s: State) { Object.assign(s, { phase: 'gorev', sent: {}, votes: {}, gains: {}, show: [], ready: [] }); }

/** Beklenen kimse kalmadıysa sonraki aşamaya geçer. */
function advance(s: State): State {
  if (s.phase === 'artirma') { if (s.players.every((p) => p in s.bids)) openBids(s); return s; }
  if (s.phase === 'gorev') { if (s.players.every((p) => p in s.sent)) openPlays(s); return s; }
  if (s.phase === 'oy') {
    // Oy verebileceği kimse kalmayan (ör. göreve sonradan katılan) beklenmez.
    for (const p of s.players) if (!s.show.some((x) => x !== p)) s.votes[p] = null;
    if (s.players.every((p) => p in s.votes)) openVotes(s);
    return s;
  }
  if (s.ready.length < enough(s)) return s;
  if (s.phase === 'zarf') {
    if (s.round < ROUNDS - 1) { s.round++; openLots(s); } else {
      for (const p of s.players) s.saved[p] = (s.saved[p] ?? 0) + s.money[p]!;
      s.round = 0; s.phase = 'kadro'; s.ready = [];
    }
  } else if (s.phase === 'kadro') openTask(s);
  else if (s.phase === 'sonuc') {
    if (isFinal(s)) { s.phase = 'sezon'; s.ready = []; } else { s.round++; openTask(s); }
  } else return newSeason(s);
  return s;
}

export const rules: GameRules<State, Action> = {
  start: (players) => newSeason({
    seed: Math.floor(Math.random() * 2 ** 31), season: 0, card: 0, job: 0, players: [...players], score: {}, saved: {},
  } as unknown as State),

  waiting: (s) => s.players.filter((p) => !(p in s.bids && s.phase === 'artirma') && !(p in s.sent && s.phase === 'gorev')
    && !(p in s.votes && s.phase === 'oy') && !s.ready.includes(p)),

  step: (s) => `${s.season}:${s.round}:${s.phase}`,

  seconds: (s) => ({ artirma: 60, gorev: 120, oy: 90, zarf: null, kadro: null, sonuc: null, sezon: null })[s.phase],

  act(old, pid, a) {
    const s = structuredClone(old);
    if ('bid' in a && s.phase === 'artirma') {
      if (!s.lots.includes(a.bid)) throw new RuleError('Bu karakter bu turda yok.');
      if (!Number.isInteger(a.v) || a.v < 0) throw new RuleError('Teklif geçersiz.');
      if (a.v > s.money[pid]!) throw new RuleError('Paran bu teklife yetmiyor.');
      s.bids[pid] = { c: a.bid, v: a.v };
    } else if ('send' in a && s.phase === 'gorev') {
      const text = String(a.text).trim().replace(/\s+/g, ' ');
      if (!free(s, pid).includes(a.send)) throw new RuleError('Bu karakter artık yollanamaz.');
      if (!text) throw new RuleError('Bir cümle yaz.');
      if (text.length > TEXT_MAX) throw new RuleError(`Cümle en fazla ${TEXT_MAX} harf olabilir.`);
      s.sent[pid] = { c: a.send, text };
    } else if ('vote' in a && s.phase === 'oy') {
      if (a.vote === pid) throw new RuleError('Kendine oy veremezsin.');
      if (!s.show.includes(a.vote)) throw new RuleError('Bu oyuncu bu görevde yok.');
      s.votes[pid] = a.vote;
    } else if ('ready' in a && ['zarf', 'kadro', 'sonuc', 'sezon'].includes(s.phase)) {
      s.ready.push(pid);
    } else throw new RuleError('Bu hamle şu an yapılamaz.');
    return advance(s);
  },

  skip(old, pid) {
    const s = structuredClone(old);
    if (s.phase === 'artirma') s.bids[pid] = null;
    else if (s.phase === 'gorev') s.sent[pid] = { c: free(s, pid)[0]!, text: null };
    else if (s.phase === 'oy') s.votes[pid] = null;
    else s.ready.push(pid);
    return advance(s);
  },

  leave(old, pid) {
    const s = structuredClone(old);
    s.players = s.players.filter((p) => p !== pid);
    s.ready = s.ready.filter((p) => p !== pid);
    delete s.bids[pid];
    // Sonuç ekranı çıkanın kartını da gösterir.
    if (s.phase !== 'sonuc') delete s.sent[pid];
    if (s.phase === 'oy') {
      s.show = s.show.filter((p) => p !== pid);
      delete s.votes[pid];
      // Çıkan kişiye oy verenler yeniden oy verir.
      for (const p of s.players) if (s.votes[p] === pid) delete s.votes[p];
    }
    return advance(s);
  },

  join(old, pid) {
    const s = structuredClone(old);
    const building = s.phase === 'artirma' || s.phase === 'zarf';
    // Göreve katılacak kişinin, kalan görevlere yetecek karakteri olmalı.
    enlist(s, pid, building ? s.round + (s.phase === 'zarf' ? 1 : 0) : ROUNDS);
    s.players.push(pid);
    if (s.phase === 'artirma') s.lots.push(draw(s));
    return s;
  },

  ranking: () => null,

  finish(s) {
    const pids = Object.keys(s.score);
    if (!pids.length) return null;
    const worth = (p: Pid) => s.score[p]! * 1e6 + (s.saved[p] ?? 0);
    return [...new Set(pids.map(worth))].sort((a, b) => b - a).map((w) => pids.filter((p) => worth(p) === w));
  },
};
