import { RuleError, type GameRules, type Pid } from '../../core/types';
import { CARDS, EACH, HOTEL, N, STUCK, TILES, housePrice, rents, teamOf } from './board';

export const CASH = 1500;
export const SALARY = 200;
/** Batan oyuncu bu parayla yeniden başlar: kimse elenmez. */
export const REFILL = 500;
export const TOW = 50;
export const MIN_BID = 10;
/** Bir sırada yapılabilecek takas teklifi. */
export const OFFERS = 3;
/** Tek hamle en çok 8 kadar olay üretir; kısa kopmalarda da eksiksiz oynatılsın diye fazlası tutulur. */
const KEEP_EVENTS = 30;

export interface Offer { to: Pid; give: number[]; take: number[]; /** Artı: teklif eden öder. Eksi: karşı taraf öder. */ cash: number }

/** Bankaya satılan bir ev ya da tapu. */
export interface Sale { i: number; v: number; house: boolean }

/** Olan biten. Her telefon animasyonu ve anlatımı bunlardan üretir. */
export type Event = { n: number } & (
  | { e: 'turn'; p: Pid }
  | { e: 'dice'; p: Pid; d: [number, number] }
  | { e: 'move'; p: Pid; from: number; steps: number }
  | { e: 'jump'; p: Pid; to: number }
  | { e: 'salary'; p: Pid }
  | { e: 'buy'; p: Pid; i: number; v: number }
  | { e: 'auction'; i: number; bids: [Pid, number][] }
  | { e: 'rent'; p: Pid; to: Pid; i: number; v: number }
  | { e: 'pay'; p: Pid; why: 'tax' | 'tow' | 'card'; v: number }
  | { e: 'card'; p: Pid; card: number }
  | { e: 'win'; p: Pid; v: number }
  | { e: 'each'; p: Pid; from: [Pid, number][] }
  | { e: 'snow'; p: Pid; how: 'in' | 'wait' | 'out' }
  | { e: 'build'; p: Pid; i: number; v: number }
  | { e: 'sell'; p: Pid; list: Sale[] }
  | { e: 'offer'; p: Pid; to: Pid }
  | { e: 'trade'; p: Pid; offer: Offer }
  | { e: 'refuse'; p: Pid; to: Pid }
  | { e: 'broke'; p: Pid }
);
type NewEvent = Event extends infer E ? (E extends Event ? Omit<E, 'n'> : never) : never;

/** Tahtanın görünen kısmı. Olaylar buna uygulanınca sonraki hâl çıkar. */
export interface Table {
  pos: Record<Pid, number>;
  cash: Record<Pid, number>;
  own: Record<number, Pid>;
  houses: Record<number, number>;
}
export type Phase = 'roll' | 'buy' | 'auction' | 'rent' | 'tax' | 'card' | 'storm' | 'manage' | 'offer';
export interface State extends Table {
  seed: number;
  /** Her hamlede artar (açık artırmadaki teklifler dışında). */
  k: number;
  players: Pid[];
  /** Yöneticinin çıkardıkları. Şehirleri durur ama kira almaz; dönünce kaldığı yerden oynar. */
  gone: Pid[];
  /** Oynanacak tur sayısı. null: yönetici bitirene kadar. */
  limit: number | null;
  round: number;
  turn: number;
  phase: Phase;
  dice: [number, number];
  doubles: number;
  /** Karda kalanın kaçıncı denemesi olduğu. */
  snow: Record<Pid, number>;
  card: number;
  bids: Record<Pid, number>;
  offer: Offer | null;
  offers: number;
  done: boolean;
  log: Event[];
}
export type Action =
  | { do: 'roll' | 'tow' | 'buy' | 'pass' | 'ok' | 'end' }
  | { do: 'bid'; v: number }
  | { do: 'build' | 'sell'; i: number }
  | { do: 'offer'; offer: Offer }
  | { do: 'answer'; yes: boolean };

// ---- Tahtayı okuyan yardımcılar (ekran da kullanır) ----

export const current = (s: State): Pid => s.players[s.turn]!;
export const playing = (s: State): Pid[] => s.players.filter((p) => !s.gone.includes(p));
export const owned = (t: Table, pid: Pid): number[] => TILES.flatMap((_, i) => (t.own[i] === pid ? [i] : []));
const mineIn = (t: Table, i: number, pid: Pid) => teamOf(i).filter((k) => t.own[k] === pid);

/** Üçlü takımın ikisini alan 2 eve, takımın tamamını alan otele kadar kurar. */
export function maxHouses(t: Table, i: number, pid: Pid): number {
  const team = teamOf(i);
  if (!team.length || t.own[i] !== pid) return 0;
  const have = mineIn(t, i, pid).length;
  return have === team.length ? HOTEL : have === 2 ? 2 : 0;
}
/** Şu an ev kurulabilecek şehirler. Evler takım içinde eşit eşit kurulur. */
export const buildable = (t: Table, pid: Pid): number[] => owned(t, pid).filter((i) => {
  const h = t.houses[i] ?? 0;
  return h < maxHouses(t, i, pid) && t.cash[pid]! >= housePrice(i) && mineIn(t, i, pid).every((k) => (t.houses[k] ?? 0) >= h);
});
/** Bankaya satılabilecek şey: önce en yüksek ev, takımda ev kalmayınca tapu. Yarı fiyatına. */
export function sellable(t: Table, i: number, pid: Pid): Sale | null {
  if (t.own[i] !== pid) return null;
  const h = t.houses[i] ?? 0;
  const team = mineIn(t, i, pid);
  if (h) return team.every((k) => (t.houses[k] ?? 0) <= h) ? { i, house: true, v: housePrice(i) / 2 } : null;
  return team.some((k) => t.houses[k]) ? null : { i, house: false, v: TILES[i]!.price / 2 };
}
/** Takas edilebilen tapular: takımında ev olmayanlar. */
export const tradable = (t: Table, pid: Pid): number[] => owned(t, pid).filter((i) => !mineIn(t, i, pid).some((k) => t.houses[k]));

export function rent(t: Table, i: number, dice: readonly [number, number]): number {
  const owner = t.own[i];
  if (!owner) return 0;
  const { kind } = TILES[i]!;
  const count = owned(t, owner).filter((k) => TILES[k]!.kind === kind).length;
  if (kind === 'road') return 25 * 2 ** (count - 1);
  if (kind === 'util') return (dice[0] + dice[1]) * (count === 2 ? 10 : 4);
  const h = t.houses[i] ?? 0;
  const base = rents(i)[h]!;
  return !h && mineIn(t, i, owner).length === teamOf(i).length ? base * 2 : base;
}
/** Servet: para, tapular ve evler (alış fiyatıyla). */
export const worth = (t: Table, pid: Pid): number =>
  owned(t, pid).reduce((sum, i) => sum + TILES[i]!.price + (t.houses[i] ?? 0) * housePrice(i), t.cash[pid]!);

/** Teklif kurala uymuyorsa nedenini söyler. */
export function offerProblem(s: State, from: Pid, o: Offer): string | null {
  if (o.to === from || !playing(s).includes(o.to)) return 'Bu kişiyle takas yapılamaz.';
  if (!Number.isInteger(o.cash)) return 'Tutar tam sayı olmalı.';
  if (!o.give.length && !o.take.length) return 'En az bir tapu seç.';
  if (new Set([...o.give, ...o.take]).size !== o.give.length + o.take.length) return 'Aynı tapu iki kez seçilmiş.';
  if (!o.give.every((i) => tradable(s, from).includes(i)) || !o.take.every((i) => tradable(s, o.to).includes(i))) return 'Takımında ev olan tapu takas edilemez.';
  if (o.cash > s.cash[from]!) return 'Bu kadar paran yok.';
  if (-o.cash > s.cash[o.to]!) return 'Karşı tarafın bu kadar parası yok.';
  return null;
}

/** Olayı tahtaya uygular. Kurallar da ekrandaki animasyon da bunu kullanır, ikisi ayrı düşemez. */
export function applyEvent(t: Table, ev: NewEvent): void {
  const add = (p: Pid, v: number) => { t.cash[p]! += v; };
  switch (ev.e) {
    case 'move': t.pos[ev.p] = (ev.from + ev.steps) % N; break;
    case 'jump': t.pos[ev.p] = ev.to; break;
    case 'salary': add(ev.p, SALARY); break;
    case 'buy': add(ev.p, -ev.v); t.own[ev.i] = ev.p; break;
    case 'auction': {
      const [win, v] = ev.bids[0] ?? ['', 0];
      if (v) { add(win, -v); t.own[ev.i] = win; }
      break;
    }
    case 'rent': add(ev.p, -ev.v); add(ev.to, ev.v); break;
    case 'pay': add(ev.p, -ev.v); break;
    case 'win': add(ev.p, ev.v); break;
    case 'each': for (const [p, v] of ev.from) { add(p, -v); add(ev.p, v); } break;
    case 'build': add(ev.p, -ev.v); t.houses[ev.i] = (t.houses[ev.i] ?? 0) + 1; break;
    case 'sell':
      for (const { i, v, house } of ev.list) {
        add(ev.p, v);
        if (house) { if (!--t.houses[i]!) delete t.houses[i]; } else delete t.own[i];
      }
      break;
    case 'trade':
      add(ev.p, -ev.offer.cash); add(ev.offer.to, ev.offer.cash);
      for (const i of ev.offer.give) t.own[i] = ev.offer.to;
      for (const i of ev.offer.take) t.own[i] = ev.p;
      break;
    case 'broke': t.cash[ev.p] = REFILL; break;
  }
}

// ---- Hamleler ----

function emit(s: State, ev: NewEvent) {
  applyEvent(s, ev);
  s.log.push({ ...ev, n: (s.log.at(-1)?.n ?? 0) + 1 } as Event);
  if (s.log.length > KEEP_EVENTS) s.log.splice(0, s.log.length - KEEP_EVENTS);
}

/** Tohumdan sıradaki rastgele sayı (0 ile 1 arası). Her telefonda aynıdır. */
function random(s: State): number {
  s.seed = (s.seed + 0x6D2B79F5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), s.seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pip = (s: State) => 1 + Math.floor(random(s) * 6);

/** Parası yetmeyenin önce evleri, sonra ucuzdan başlayarak tapuları bozdurulur. Yine yetmezse REFILL ile döner. */
function pay(s: State, amount: number, event: (v: number) => NewEvent) {
  const p = current(s);
  const list: Sale[] = [];
  const t: Table = structuredClone({ pos: s.pos, cash: s.cash, own: s.own, houses: s.houses });
  while (t.cash[p]! < amount) {
    const next = owned(t, p).map((i) => sellable(t, i, p)).filter((x) => x !== null)
      .sort((a, b) => (t.houses[b.i] ?? 0) - (t.houses[a.i] ?? 0) || a.v - b.v)[0];
    if (!next) break;
    list.push(next);
    applyEvent(t, { e: 'sell', p, list: [next] });
  }
  if (list.length) emit(s, { e: 'sell', p, list });
  const short = s.cash[p]! < amount;
  emit(s, event(Math.min(s.cash[p]!, amount)));
  if (short) emit(s, { e: 'broke', p });
}

function toSnow(s: State) {
  const p = current(s);
  s.snow[p] = 1;
  s.doubles = 0;
  s.phase = 'manage';
  emit(s, { e: 'jump', p, to: STUCK });
  emit(s, { e: 'snow', p, how: 'in' });
}

function land(s: State) {
  const p = current(s);
  const i = s.pos[p]!;
  const t = TILES[i]!;
  const owner = s.own[i];
  s.phase = 'manage';
  if (t.price && !owner) s.phase = 'buy';
  else if (owner && owner !== p && !s.gone.includes(owner)) s.phase = 'rent';
  else if (t.kind === 'tax' || t.kind === 'storm') s.phase = t.kind;
  else if (t.kind === 'card') {
    s.card = Math.floor(random(s) * CARDS.length);
    emit(s, { e: 'card', p, card: s.card });
    s.phase = 'card';
  }
}

function move(s: State) {
  const p = current(s);
  const from = s.pos[p]!;
  const steps = s.dice[0] + s.dice[1];
  emit(s, { e: 'move', p, from, steps });
  if (from + steps >= N) emit(s, { e: 'salary', p });
  land(s);
}

function roll(s: State) {
  const p = current(s);
  s.dice = [pip(s), pip(s)];
  emit(s, { e: 'dice', p, d: s.dice });
  const same = s.dice[0] === s.dice[1];
  if (s.snow[p]) {
    // Üçüncü denemede çift gelmese de yol açılır. Kardan çıkaran çift, ek zar vermez.
    if (same || s.snow[p]! >= 3) {
      delete s.snow[p];
      emit(s, { e: 'snow', p, how: 'out' });
      move(s);
    } else {
      s.snow[p]!++;
      s.phase = 'manage';
      emit(s, { e: 'snow', p, how: 'wait' });
    }
    return;
  }
  s.doubles = same ? s.doubles + 1 : 0;
  if (s.doubles === 3) toSnow(s); else move(s);
}

/** Zorunlu olanı yapar: kirayı veya vergiyi öder, kartı uygular. */
function settle(s: State) {
  const p = current(s);
  const i = s.pos[p]!;
  const { phase } = s;
  s.phase = 'manage';
  if (phase === 'rent') {
    const to = s.own[i]!;
    pay(s, rent(s, i, s.dice), (v) => ({ e: 'rent', p, to, i, v }));
  } else if (phase === 'tax') pay(s, TILES[i]!.tax, (v) => ({ e: 'pay', p, why: 'tax', v }));
  else if (phase === 'storm') toSnow(s);
  else {
    const what = CARDS[s.card]!.do;
    if (what === 'start') { emit(s, { e: 'jump', p, to: 0 }); emit(s, { e: 'salary', p }); }
    else if (what === 'stuck') toSnow(s);
    else if (what === 'each') emit(s, { e: 'each', p, from: playing(s).filter((x) => x !== p).map((x) => [x, Math.min(EACH, s.cash[x]!)]) });
    else if (what > 0) emit(s, { e: 'win', p, v: what });
    else pay(s, -what, (v) => ({ e: 'pay', p, why: 'card', v }));
  }
}

const bidders = (s: State) => playing(s).filter((p) => s.cash[p]! >= MIN_BID);
/** Herkes teklifini verdiyse zarflar açılır. Eşitlikte sırası gelen, sonra ondan sonrakiler önceliklidir. */
function openBids(s: State) {
  if (!bidders(s).every((p) => p in s.bids)) return;
  const order = [...s.players.slice(s.turn), ...s.players.slice(0, s.turn)].filter((p) => p in s.bids);
  const bids = order.map((p): [Pid, number] => [p, s.bids[p]!]).sort((a, b) => b[1] - a[1]);
  s.bids = {};
  s.phase = 'manage';
  s.k++;
  emit(s, { e: 'auction', i: s.pos[current(s)]!, bids });
}
function startAuction(s: State) { s.phase = 'auction'; s.bids = {}; openBids(s); }

function nextTurn(s: State) {
  s.doubles = 0;
  s.offers = 0;
  s.offer = null;
  s.bids = {};
  s.phase = 'roll';
  do {
    s.turn = (s.turn + 1) % s.players.length;
    if (!s.turn) s.round++;
  } while (s.gone.includes(current(s)));
  // Son turda herkes oynayınca oyun biter.
  if (s.limit !== null && s.round > s.limit) { s.done = true; return; }
  emit(s, { e: 'turn', p: current(s) });
}
const endTurn = (s: State) => {
  if (s.doubles) { s.phase = 'roll'; s.offers = 0; } else nextTurn(s);
};

function answer(s: State, yes: boolean) {
  const p = current(s);
  const offer = s.offer!;
  if (yes) {
    const problem = offerProblem(s, p, offer);
    if (problem) throw new RuleError(problem);
  }
  s.offer = null;
  s.phase = 'manage';
  emit(s, yes ? { e: 'trade', p, offer } : { e: 'refuse', p, to: offer.to });
}

const no = (): never => { throw new RuleError('Bu hamle şu an yapılamaz.'); };

export const rules: GameRules<State, Action> = {
  start(players, option) {
    const each = <T,>(v: T) => Object.fromEntries(players.map((p) => [p, v]));
    const s: State = {
      seed: Math.floor(Math.random() * 2 ** 31), k: 0, players: [...players], gone: [],
      limit: Number(option) || null, round: 1, turn: 0, phase: 'roll', dice: [3, 4], doubles: 0,
      pos: each(0), cash: each(CASH), own: {}, houses: {}, snow: {}, card: 0, bids: {}, offer: null, offers: 0, done: false, log: [],
    };
    // İlk başlayanı kura belirler; masadaki sıra değişmez.
    const first = Math.floor(random(s) * players.length);
    s.players = [...players.slice(first), ...players.slice(0, first)];
    emit(s, { e: 'turn', p: current(s) });
    return s;
  },

  waiting: (s) => s.done ? [] : s.phase === 'auction' ? bidders(s).filter((p) => !(p in s.bids)) : [s.phase === 'offer' ? s.offer!.to : current(s)],

  step: (s) => `${s.k}:${s.phase}`,

  seconds: (s) => ({ roll: 45, buy: 60, auction: 60, rent: 30, tax: 30, card: 30, storm: 30, manage: 120, offer: 60 })[s.phase],

  act(old, pid, a) {
    const s = structuredClone(old);
    if (s.phase === 'auction') {
      if (a.do !== 'bid') return no();
      if (!Number.isInteger(a.v) || a.v < 0 || (a.v > 0 && a.v < MIN_BID)) throw new RuleError(`Teklif en az ${MIN_BID} ₺ olmalı.`);
      if (a.v > s.cash[pid]!) throw new RuleError('Bu kadar paran yok.');
      s.bids[pid] = a.v;
      openBids(s);
      return s;
    }
    s.k++;
    if (s.phase === 'offer') { if (a.do !== 'answer') return no(); answer(s, a.yes); return s; }
    const i = s.pos[pid]!;
    if (a.do === 'sell') {
      const sale = s.phase === 'roll' ? null : sellable(s, a.i, pid);
      if (!sale) return no();
      emit(s, { e: 'sell', p: pid, list: [sale] });
    } else if (a.do === 'roll' && (s.phase === 'roll' || (s.phase === 'manage' && s.doubles))) { s.offers = 0; roll(s); }
    else if (a.do === 'tow' && s.phase === 'roll' && s.snow[pid]) {
      if (s.cash[pid]! < TOW) throw new RuleError('Paran yetmiyor.');
      delete s.snow[pid];
      emit(s, { e: 'pay', p: pid, why: 'tow', v: TOW });
    } else if (a.do === 'buy' && s.phase === 'buy') {
      const v = TILES[i]!.price;
      if (s.cash[pid]! < v) throw new RuleError('Paran yetmiyor.');
      emit(s, { e: 'buy', p: pid, i, v });
      s.phase = 'manage';
    } else if (a.do === 'pass' && s.phase === 'buy') startAuction(s);
    else if (a.do === 'ok' && ['rent', 'tax', 'card', 'storm'].includes(s.phase)) settle(s);
    else if (a.do === 'build' && s.phase === 'manage') {
      if (!buildable(s, pid).includes(a.i)) return no();
      emit(s, { e: 'build', p: pid, i: a.i, v: housePrice(a.i) });
    } else if (a.do === 'offer' && s.phase === 'manage') {
      if (s.offers >= OFFERS) throw new RuleError(`Bir sırada en fazla ${OFFERS} takas önerebilirsin.`);
      const problem = offerProblem(s, pid, a.offer);
      if (problem) throw new RuleError(problem);
      s.offer = a.offer;
      s.offers++;
      s.phase = 'offer';
      emit(s, { e: 'offer', p: pid, to: a.offer.to });
    } else if (a.do === 'end' && s.phase === 'manage') endTurn(s);
    else return no();
    return s;
  },

  /** Boş geçen kişi için oyunu ilerleten en sade hamle yapılır; zorunlu ödeme atlanmaz. */
  skip(old, pid) {
    const s = structuredClone(old);
    if (s.phase === 'auction') { s.bids[pid] = 0; openBids(s); return s; }
    s.k++;
    if (s.phase === 'offer') answer(s, false);
    else if (s.phase === 'roll') roll(s);
    else if (s.phase === 'buy') startAuction(s);
    else if (s.phase === 'manage') endTurn(s);
    else settle(s);
    return s;
  },

  leave(old, pid) {
    const s = structuredClone(old);
    const turn = current(s) === pid;
    const partner = s.phase === 'offer' && s.offer!.to === pid;
    const host = s.phase === 'rent' && s.own[s.pos[current(s)]!] === pid;
    s.gone.push(pid);
    delete s.bids[pid];
    if (turn) { s.k++; nextTurn(s); }
    else if (partner || host) { s.k++; s.offer = null; s.phase = 'manage'; }
    else if (s.phase === 'auction') openBids(s);
    return s;
  },

  join(old, pid) {
    const s = structuredClone(old);
    s.gone = s.gone.filter((p) => p !== pid);
    return s;
  },

  ranking: (s) => (s.done ? byWorth(s) : null),
  finish: (s) => (s.round > 1 ? byWorth(s) : null),
};

export function byWorth(s: State): Pid[][] {
  const totals = [...new Set(s.players.map((p) => worth(s, p)))].sort((a, b) => b - a);
  return totals.map((v) => s.players.filter((p) => worth(s, p) === v));
}
