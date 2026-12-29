import { RuleError, type GameRules, type Pid } from '../../core/types';
import { random } from '../sahtekar/words';
import { dares } from './dares';

/** Papaz, kız, as ve her kartın yerine geçen joker. */
export type Rank = 'K' | 'Q' | 'A' | 'J';
export const RANKS = ['K', 'Q', 'A'] as const;
export const HAND = 5;
export const MAX_PLAY = 3;

/** Herkesin kendi tepsisi: kapalı bardaklardan yalnızca birinde shot vardır. */
export interface Tray { shot: number; open: number[] }

/**
 * Bir el: kartlar dağıtılır, sırayla kapalı kart atılır, biri "Yalancı!" der,
 * haksız çıkan kendi tepsisinden bardak açar. Eller yönetici bitirene kadar sürer.
 */
export interface State {
  seed: number;
  /** Çekilen rastgele sayı adedi; her çekiliş ayrı bir tohum kullanır. */
  draws: number;
  /** Tepsideki bardak sayısı. */
  cups: number;
  deal: number;
  /** Biri haksız çıkarak biten eller. */
  rounds: number;
  /** Oturma sırası. */
  players: Pid[];
  score: Record<Pid, number>;
  shots: Record<Pid, number>;
  trays: Record<Pid, Tray>;

  phase: 'oyun' | 'tepsi' | 'sonuc';
  /** Bu elde herkesin attığını söylediği kart. */
  table: (typeof RANKS)[number];
  /** Yalnızca bu ele kart alanlar. Eli boşalan güvendedir. */
  hands: Record<Pid, Rank[]>;
  turn: Pid;
  /** Bu elde kaç kez kart atıldı. */
  plays: number;
  /** Ortadaki bütün kartlar. */
  pile: number;
  last: { pid: Pid; cards: Rank[] } | null;
  call: { by: Pid; on: Pid; lie: boolean; loser: Pid } | null;
  /** Son açılan bardak. */
  pick: number | null;
  /** Shot yerine çekilen ceza. */
  dare: string | null;
  /** Önceki elin özeti: ekranı kapalıyken kaçıran görsün. */
  before: { by: Pid; on: Pid; lie: boolean; loser: Pid; shot: boolean } | null;
}
export type Action = { play: number[] } | { call: true } | { cup: number } | { deal: true } | { dare: true };

export const fits = (s: Pick<State, 'table'>, c: Rank) => c === 'J' || c === s.table;
export const gotShot = (s: State) => s.phase === 'sonuc' && s.pick === s.trays[s.call!.loser]!.shot;
export const closed = (s: State, pid: Pid) => Array.from({ length: s.cups }, (_, i) => i).filter((i) => !s.trays[pid]!.open.includes(i));
const holding = (s: State) => s.players.filter((p) => s.hands[p]?.length);
/** Elinde kart kalan tek kişi kart atamaz, son atana itiraz etmek zorundadır. */
export const mustCall = (s: State) => s.phase === 'oyun' && !!s.last && holding(s).length === 1;

function draw(s: State) { return random(s.seed + ++s.draws * 7919); }
const newTray = (s: State): Tray => ({ shot: Math.floor(draw(s)() * s.cups), open: [] });

/** Kişi başı beş kart; dört kişide özgün oyundaki gibi 6-6-6 ve iki joker. */
export function deck(players: number): Rank[] {
  const size = players * HAND;
  const jokers = Math.max(1, Math.floor(players / 2));
  return Array.from({ length: size }, (_, i) => (i < jokers ? 'J' : RANKS[(i - jokers) % 3]!));
}

function after(s: State, pid: Pid): Pid {
  const at = s.players.indexOf(pid);
  const round = [...s.players.slice(at + 1), ...s.players.slice(0, at + 1)];
  return round.find((p) => s.hands[p]?.length) ?? s.players[0]!;
}

function dealHand(s: State, first: Pid): State {
  const rnd = draw(s);
  const cards = deck(s.players.length);
  // Kart sayısı üçe tam bölünmeyince hep aynı kart fazla çıkmasın.
  const shift = Math.floor(rnd() * 3);
  for (const [i, c] of cards.entries()) if (c !== 'J') cards[i] = RANKS[(RANKS.indexOf(c) + shift) % 3]!;
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [cards[i], cards[j]] = [cards[j]!, cards[i]!];
  }
  const order: Rank[] = ['K', 'Q', 'A', 'J'];
  s.hands = {};
  s.players.forEach((p, i) => {
    s.hands[p] = cards.slice(i * HAND, (i + 1) * HAND).sort((a, b) => order.indexOf(a) - order.indexOf(b));
    // Shotu açılan tepsi yenilenir.
    const tray = s.trays[p];
    if (!tray || tray.open.includes(tray.shot)) s.trays[p] = newTray(s);
  });
  return Object.assign(s, {
    deal: s.deal + 1, phase: 'oyun', table: RANKS[Math.floor(rnd() * 3)]!, turn: s.players.includes(first) ? first : s.players[0]!,
    plays: 0, pile: 0, last: null, call: null, pick: null, dare: null,
  });
}

function play(s: State, pid: Pid, picks: number[]) {
  const hand = s.hands[pid]!;
  s.last = { pid, cards: picks.map((i) => hand[i]!) };
  s.hands[pid] = hand.filter((_, i) => !picks.includes(i));
  s.plays++;
  s.pile += picks.length;
  s.turn = after(s, pid);
}

function call(s: State, by: Pid) {
  const on = s.last!.pid;
  const lie = s.last!.cards.some((c) => !fits(s, c));
  s.call = { by, on, lie, loser: lie ? on : by };
  const right = lie ? by : on;
  for (const p of Object.keys(s.hands)) { s.score[p] ??= 0; s.shots[p] ??= 0; }
  s.score[right] = (s.score[right] ?? 0) + 1;
  s.rounds++;
  s.phase = 'tepsi';
}

function open(s: State, cup: number) {
  const { loser } = s.call!;
  const tray = s.trays[loser]!;
  tray.open.push(cup);
  s.pick = cup;
  s.phase = 'sonuc';
  if (cup === tray.shot) s.shots[loser] = (s.shots[loser] ?? 0) + 1;
}

/** Haksız çıkan yeni eli dağıtır ve ilk oynar. */
function next(s: State): State {
  s.before = { ...s.call!, shot: gotShot(s) };
  return dealHand(s, s.call!.loser);
}

export const rules: GameRules<State, Action> = {
  start(players, option) {
    const s = {
      seed: Math.floor(Math.random() * 2 ** 31), draws: 0, cups: Number(option) || 6, deal: 0, rounds: 0,
      players: [...players], score: {}, shots: {}, trays: {}, before: null,
    } as unknown as State;
    return dealHand(s, players[Math.floor(Math.random() * players.length)]!);
  },

  waiting: (s) => [s.phase === 'oyun' ? s.turn : s.call!.loser],
  step: (s) => `${s.deal}:${s.phase}:${s.plays}:${s.phase === 'oyun' ? s.turn : s.call!.loser}${s.dare ? ':ceza' : ''}`,
  seconds: (s) => (s.phase === 'oyun' ? 60 : s.phase === 'tepsi' ? 45 : gotShot(s) ? 180 : 45),

  act(old, pid, a) {
    const s = structuredClone(old);
    if ('play' in a && s.phase === 'oyun') {
      if (mustCall(s)) throw new RuleError('Kartı kalan tek kişi sensin, itiraz etmelisin.');
      const picks = [...new Set(a.play)];
      if (!picks.length || picks.length > MAX_PLAY || picks.some((i) => !s.hands[pid]?.[i])) throw new RuleError(`1 ile ${MAX_PLAY} arasında kart seç.`);
      play(s, pid, picks);
    } else if ('call' in a && s.phase === 'oyun') {
      if (!s.last) throw new RuleError('Henüz kart atılmadı.');
      call(s, pid);
    } else if ('cup' in a && s.phase === 'tepsi') {
      if (!closed(s, pid).includes(a.cup)) throw new RuleError('Kapalı bir bardak seç.');
      open(s, a.cup);
    } else if ('dare' in a && gotShot(s) && !s.dare) {
      s.dare = dares[Math.floor(draw(s)() * dares.length)]!;
    } else if ('deal' in a && s.phase === 'sonuc') return next(s);
    else throw new RuleError('Bu hamle şu an yapılamaz.');
    return s;
  },

  skip(old, pid) {
    const s = structuredClone(old);
    if (s.phase === 'sonuc') return next(s);
    if (s.phase === 'tepsi') open(s, closed(s, pid)[0]!);
    else if (mustCall(s)) call(s, pid);
    // Süresi dolan için doğru bir kart atılır; yoksa mecburen blöf.
    else play(s, pid, [Math.max(0, s.hands[pid]!.findIndex((c) => fits(s, c)))]);
    return s;
  },

  leave(old, pid) {
    const s = structuredClone(old);
    const heir = after(s, pid);
    s.players = s.players.filter((p) => p !== pid);
    delete s.hands[pid];
    if (s.phase !== 'oyun') {
      if (s.call!.loser !== pid) return s;
      s.before = null;
      return dealHand(s, heir);
    }
    if (s.last?.pid === pid) s.last = null;
    if (s.turn === pid) s.turn = heir;
    // Kartı kalan tek kişinin itiraz edeceği başka biri yoksa el yenilenir; kimse kendine itiraz edemez.
    const left = holding(s);
    return !left.length || (left.length === 1 && (!s.last || s.last.pid === left[0])) ? dealHand(s, s.turn) : s;
  },

  join(old, pid) {
    const s = structuredClone(old);
    s.players.push(pid);
    return s;
  },

  ranking: () => null,

  /** Çok puan önde; eşitlikte az shot içen. */
  finish(s) {
    if (!s.rounds) return null;
    const groups = new Map<string, Pid[]>();
    const pids = Object.keys(s.score).sort((a, b) => s.score[b]! - s.score[a]! || s.shots[a]! - s.shots[b]!);
    for (const p of pids) {
      const key = `${s.score[p]}/${s.shots[p]}`;
      groups.set(key, [...(groups.get(key) ?? []), p]);
    }
    return [...groups.values()];
  },
};
