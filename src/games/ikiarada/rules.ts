import { RuleError, type GameRules, type Pid } from '../../core/types';
import { random } from '../sahtekar/words';
import { PACKS, TOPICS, cards, type Dilemma, type Topic } from './cards';

export type Side = 'a' | 'b';
/** Konuk sırası gelince sorusunu en çok bu kadar değiştirebilir. */
export const SWAPS = 2;

/** Konuşma bitince verilen cevap: kim etkiledi, fikir değişti mi? */
export interface Heard { to: Pid | null; moved: boolean }

/**
 * Bir ikilem: herkes gizlice seçer ve konuğun seçimini tahmin eder, seçimler açılınca konuşulur,
 * sonra herkes kendisini en çok etkileyeni söyler. İkilemler yönetici bitirene kadar sürer.
 */
export interface State {
  seed: number;
  pack: string;
  /** Destede başlanan yer ve çekilen kart sayısı. */
  from: number;
  drawn: number;
  /** Tamamlanan ikilem sayısı. */
  rounds: number;
  players: Pid[];
  /** Yalnızca en az bir ikilem bitirenler. Oyundan çıkanın puanı da kalır. */
  score: Record<Pid, number>;
  /** Kim kaç kez konuk oldu. */
  been: Record<Pid, number>;
  phase: 'secim' | 'konus' | 'ozet';
  card: Dilemma;
  guest: Pid;
  swaps: number;
  /** Bu ikilemdekiler. Konuşurken katılan sonrakini bekler. */
  order: Pid[];
  /** null: cevap vermek istemedi ya da süresi doldu. */
  picks: Record<Pid, Side | null>;
  guesses: Record<Pid, Side>;
  heard: Record<Pid, Heard>;
  gains: Record<Pid, number>;
  ready: Pid[];
}
export type Action = { pick: Side; guess?: Side } | { pass: true } | { swap: true } | { heard: Pid | null; moved: boolean } | { ready: true };

/** Özet ekranından çıkmak için gereken kişi: yarıdan bir fazla. Ekranı kapalı biri herkesi bekletmez. */
export const enough = (s: State) => Math.floor(s.order.length / 2) + 1;
export const on = (s: State, side: Side) => s.order.filter((p) => s.picks[p] === side);
/** Konuğun seçimini bilenler. */
export const knew = (s: State) => (s.picks[s.guest] ? s.order.filter((p) => s.guesses[p] === s.picks[s.guest]) : []);
export const votesFor = (s: State, pid: Pid) => Object.values(s.heard).filter((h) => h.to === pid).length;

function shuffle<T>(list: readonly T[], rnd: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Destenin değişmeyen sırası. Konular dönüşümlü gelir ki üst üste aynı şey konuşulmasın. */
const decks = new Map<string, Dilemma[]>();
export function deckOf(pack: string): Dilemma[] {
  const topics: readonly Topic[] = PACKS[pack] ?? PACKS.karisik!;
  let deck = decks.get(pack);
  if (!deck) {
    const rnd = random(2027);
    const piles = topics.map((t) => shuffle(cards.filter((c) => c.topic === t), rnd));
    // Kalabalık konu desteye eşit aralıkla yayılır.
    deck = piles.flatMap((pile, k) => pile.map((card, i) => ({ card, at: (i + (k + 0.5) / piles.length) / pile.length })))
      .sort((x, y) => x.at - y.at).map((x) => x.card);
    decks.set(pack, deck);
  }
  return deck;
}

function draw(s: State) {
  const deck = deckOf(s.pack);
  s.card = deck[(s.from + s.drawn++) % deck.length]!;
  Object.assign(s, { phase: 'secim', picks: {}, guesses: {}, heard: {}, gains: {}, ready: [], order: [...s.players] });
}

/** En az konuk olan sıradaki kişi. */
function invite(s: State, after: number): Pid {
  const line = [...s.players.slice(after), ...s.players.slice(0, after)];
  const least = Math.min(...line.map((p) => s.been[p] ?? 0));
  const guest = line.find((p) => (s.been[p] ?? 0) === least)!;
  s.been[guest] = least + 1;
  return guest;
}

function nextRound(s: State): State {
  s.guest = invite(s, s.players.indexOf(s.guest) + 1);
  s.swaps = 0;
  draw(s);
  return s;
}

/** Seçimler açılır. Konuğu bilen 1 puan; bilenler en az yarıysa konuk da 1 puan alır, yani açık sözlülük kazandırır. */
function reveal(s: State) {
  const right = knew(s);
  const tried = s.order.filter((p) => s.guesses[p]).length;
  for (const p of s.order) s.gains[p] = right.includes(p) ? 1 : 0;
  if (right.length && right.length * 2 >= tried) s.gains[s.guest] = 1;
  s.phase = 'konus';
}

/** Konuşma biter. Etkileyen, aldığı her oy için 1 puan alır. */
function close(s: State) {
  for (const p of s.order) {
    s.gains[p] = (s.gains[p] ?? 0) + votesFor(s, p);
    s.score[p] = (s.score[p] ?? 0) + s.gains[p]!;
  }
  s.rounds++;
  s.ready = [];
  s.phase = 'ozet';
}

/** Beklenen kimse kalmadıysa sonraki aşamaya geçer. */
function advance(s: State): State {
  if (s.phase === 'secim') { if (s.order.every((p) => p in s.picks)) reveal(s); return s; }
  if (s.phase === 'konus' && s.order.every((p) => p in s.heard)) close(s);
  if (s.phase === 'ozet' && (!s.order.length || s.ready.length >= enough(s))) return nextRound(s);
  return s;
}

const isSide = (v: unknown): v is Side => v === 'a' || v === 'b';

export const rules: GameRules<State, Action> = {
  start(players, option) {
    const pack = option && PACKS[option] ? option : 'karisik';
    const deck = deckOf(pack);
    const s = {
      seed: Math.floor(Math.random() * 2 ** 31), pack, drawn: 0, rounds: 0, players: [...players], score: {}, been: {},
      // Desteye saate göre girilir: bir ikilem iki dakikadan uzun konuşulduğu için
      // aynı akşam açılan yeni oyunda önceki sorular tekrar gelmez.
      from: Math.floor(Date.now() / 120_000) % deck.length,
    } as unknown as State;
    // Karışık deste ısınmak için hafif bir soruyla açılır.
    if (pack === 'karisik') while (deck[s.from % deck.length]!.topic !== 'guc') s.from++;
    s.guest = players[random(s.seed)() * players.length | 0]!;
    return nextRound(s);
  },

  waiting: (s) => s.order.filter((p) => !(p in { secim: s.picks, konus: s.heard, ozet: {} }[s.phase]) && !s.ready.includes(p)),

  step: (s) => `${s.drawn}:${s.phase}`,

  /** Konuşma süresizdir; yarıdan fazlası bitirince kalanlara bir dakika tanınır. */
  seconds: (s) => (s.phase === 'secim' ? 90 : s.phase === 'konus' && Object.keys(s.heard).length >= enough(s) ? 60 : null),

  act(old, pid, a) {
    const s = structuredClone(old);
    if ('pick' in a && s.phase === 'secim') {
      if (!isSide(a.pick)) throw new RuleError('Birini seçmelisin.');
      if (pid !== s.guest) {
        if (!isSide(a.guess)) throw new RuleError('Konuğun seçimini de tahmin et.');
        s.guesses[pid] = a.guess;
      }
      s.picks[pid] = a.pick;
    } else if ('pass' in a && s.phase === 'secim') s.picks[pid] = null;
    else if ('swap' in a && s.phase === 'secim') {
      if (pid !== s.guest) throw new RuleError('Soruyu yalnızca konuk değiştirebilir.');
      if (s.swaps >= SWAPS) throw new RuleError(`Soru en fazla ${SWAPS} kez değiştirilebilir.`);
      s.swaps++;
      draw(s);
    } else if ('heard' in a && s.phase === 'konus') {
      if (a.heard === pid) throw new RuleError('Kendini seçemezsin.');
      if (a.heard !== null && !s.order.includes(a.heard)) throw new RuleError('Bu kişi bu ikilemde yok.');
      s.heard[pid] = { to: a.heard, moved: a.moved === true };
    } else if ('ready' in a && s.phase === 'ozet') s.ready.push(pid);
    else throw new RuleError('Bu hamle şu an yapılamaz.');
    return advance(s);
  },

  skip(old, pid) {
    const s = structuredClone(old);
    if (s.phase === 'secim') s.picks[pid] = null;
    else if (s.phase === 'konus') s.heard[pid] = { to: null, moved: false };
    else s.ready.push(pid);
    return advance(s);
  },

  leave(old, pid) {
    const s = structuredClone(old);
    const seat = s.players.indexOf(pid);
    s.players = s.players.filter((p) => p !== pid);
    if (!s.order.includes(pid)) return s;
    // Konuk seçim yapılırken çıkarsa aynı soru yeni konukla baştan sorulur.
    if (s.phase === 'secim' && pid === s.guest) {
      const { card } = s;
      s.guest = invite(s, seat);
      s.swaps = 0;
      draw(s);
      s.card = card;
      return s;
    }
    s.order = s.order.filter((p) => p !== pid);
    s.ready = s.ready.filter((p) => p !== pid);
    for (const list of [s.picks, s.guesses, s.heard]) delete list[pid];
    if (s.phase === 'konus') for (const h of Object.values(s.heard)) if (h.to === pid) h.to = null;
    return advance(s);
  },

  join(old, pid) {
    const s = structuredClone(old);
    // Sonradan gelen, üst üste konuk olup arayı kapatmaya çalışmasın.
    s.been[pid] = Math.max(s.been[pid] ?? 0, Math.min(...s.players.map((p) => s.been[p] ?? 0)));
    s.players.push(pid);
    if (s.phase === 'secim') s.order.push(pid);
    return s;
  },

  ranking: () => null,

  finish(s) {
    if (!s.rounds) return null;
    const pids = Object.keys(s.score);
    return [...new Set(Object.values(s.score))].sort((a, b) => b - a).map((t) => pids.filter((p) => s.score[p] === t));
  },
};

export const topicOf = (s: State) => TOPICS[s.card.topic];
