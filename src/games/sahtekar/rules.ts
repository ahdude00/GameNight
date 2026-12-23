import { RuleError, type GameRules, type Pid } from '../../core/types';
import { deck, random, type Word } from './words';

/** Oylamada kişi yerine seçilebilen "bir tur daha ipucu" isteği. */
export const MORE = '+';
export const CLUE_MAX = 18;
const FOUND = 2;
const ESCAPED = 3;

export interface Clue { lap: number; pid: Pid; text: string | null }

/**
 * Bir el: kartlar, ipucu turları, oylama, sonuç. Eller sınırsızdır; oyun ancak
 * yönetici bitirince biter ve puanlar tamamlanan ellerden hesaplanır.
 */
export interface State {
  seed: number;
  /** Kelime destesinde başlanan yer. */
  from: number;
  /** Kaçıncı dağıtım (iptal edilen eller dahil). */
  deal: number;
  /** Tamamlanan el sayısı. */
  hands: number;
  players: Pid[];
  /** Yalnızca en az bir el bitirenler. Oyundan çıkanın puanı da kalır. */
  score: Record<Pid, number>;
  /** Kim kaç kez sahtekâr oldu. */
  turns: Record<Pid, number>;
  /** Bu eldekiler, ipucu sırasıyla. Sonradan gelen, sonraki eli bekler. */
  order: Pid[];
  impostor: Pid;
  card: Word;
  phase: 'kart' | 'ipucu' | 'oy' | 'sonuc';
  ready: Pid[];
  lap: number;
  turn: number;
  clues: Clue[];
  votes: Record<Pid, Pid | typeof MORE | null>;
  /** Bu elde kazanılan puanlar (sonuç ekranı). */
  gains: Record<Pid, number>;
  caught: boolean;
  /** Önceki elin özeti: ekranı kapalıyken sonucu kaçıran görsün. */
  before: { impostor: Pid; word: string; void: boolean } | null;
}
export type Action = { ready: true } | { clue: string } | { vote: Pid | typeof MORE };

export const lower = (text: string) => text.trim().toLocaleLowerCase('tr');
/** Sonuç ekranından çıkmak için gereken kişi: yarıdan bir fazla. Ekranı kapalı biri herkesi bekletmez. */
export const enough = (s: State) => Math.floor(s.order.length / 2) + 1;

/** Az sahtekâr olanın şansı daha yüksektir, ama sıra hiçbir zaman kesin tahmin edilemez. */
function pickImpostor(s: State, rnd: () => number): Pid {
  const least = Math.min(...s.players.map((p) => s.turns[p] ?? 0));
  const weight = s.players.map((p) => 3 ** (least - (s.turns[p] ?? 0)));
  let left = rnd() * weight.reduce((a, b) => a + b, 0);
  return s.players.find((_, i) => (left -= weight[i]!) < 0) ?? s.players[0]!;
}

function dealHand(s: State): State {
  s.deal++;
  const rnd = random(s.seed + s.deal * 7919);
  const first = s.deal % s.players.length;
  s.order = [...s.players.slice(first), ...s.players.slice(0, first)];
  s.impostor = pickImpostor(s, rnd);
  s.turns[s.impostor] = (s.turns[s.impostor] ?? 0) + 1;
  s.card = deck[(s.from + s.deal) % deck.length]!;
  return Object.assign(s, { phase: 'kart', ready: [], lap: 1, turn: 0, clues: [], votes: {}, gains: {}, caught: false });
}

function finishHand(s: State) {
  const count = (p: Pid) => s.order.filter((v) => s.votes[v] === p).length;
  const right = s.order.filter((p) => p !== s.impostor && s.votes[p] === s.impostor);
  // Yakalanması için en çok oyu tek başına almalı; eşitlikte sahtekâr kaçar.
  s.caught = s.order.every((p) => p === s.impostor || count(p) < count(s.impostor));
  for (const p of s.order) s.gains[p] = right.includes(p) ? FOUND : 0;
  if (!s.caught && s.order.some((p) => s.votes[p])) s.gains[s.impostor] = ESCAPED;
  for (const p of s.order) s.score[p] = (s.score[p] ?? 0) + s.gains[p]!;
  s.hands++;
  s.ready = [];
  s.phase = 'sonuc';
}

/** Beklenen kimse kalmadıysa sonraki aşamaya geçer. Eldeki herkes çıkmış da olabilir. */
function advance(s: State): State {
  if (s.phase === 'kart' && s.order.every((p) => s.ready.includes(p))) s.phase = 'ipucu';
  if (s.phase === 'ipucu' && s.turn >= s.order.length) { s.phase = 'oy'; s.votes = {}; }
  if (s.phase === 'oy' && s.order.every((p) => p in s.votes)) {
    const cast = s.order.map((p) => s.votes[p]).filter((v) => v !== null);
    if (cast.filter((v) => v === MORE).length * 2 > cast.length) {
      Object.assign(s, { phase: 'ipucu', lap: s.lap + 1, turn: 0, votes: {} });
    } else finishHand(s);
  } else if (s.phase === 'sonuc' && (!s.order.length || s.ready.length >= enough(s))) {
    s.before = { impostor: s.impostor, word: s.card.word, void: false };
    dealHand(s);
  }
  return s;
}

function checkClue(s: State, pid: Pid, raw: unknown): string {
  const text = String(raw).trim();
  if (!text) throw new RuleError('Bir ipucu yaz.');
  if (/\s/.test(text)) throw new RuleError('İpucu tek kelime olmalı.');
  if (text.length > CLUE_MAX) throw new RuleError(`İpucu en fazla ${CLUE_MAX} harf olabilir.`);
  if (s.clues.some((c) => c.text && lower(c.text) === lower(text))) throw new RuleError('Bu ipucu zaten verildi.');
  // Sahtekâra bu uyarı gösterilmez, yoksa kelimeyi bulduğunu anlardı.
  if (pid !== s.impostor && lower(s.card.word).split(' ').some((w) => lower(text) === w || (w.length > 3 && lower(text).startsWith(w)))) {
    throw new RuleError('Kelimenin kendisini yazamazsın.');
  }
  return text;
}

export const rules: GameRules<State, Action> = {
  start: (players) => dealHand({
    seed: Math.floor(Math.random() * 2 ** 31),
    // Desteye saate göre girilir: bir el iki dakikadan uzun sürdüğü için
    // aynı akşam açılan yeni oyunda önceki kelimeler tekrar gelmez.
    from: Math.floor(Date.now() / 120_000) % deck.length,
    deal: 0, hands: 0, players: [...players], score: {}, turns: {}, before: null,
  } as unknown as State),

  waiting: (s) => s.phase === 'ipucu' ? [s.order[s.turn]!]
    : s.phase === 'oy' ? s.order.filter((p) => !(p in s.votes))
      : s.order.filter((p) => !s.ready.includes(p)),

  step: (s) => `${s.deal}:${s.phase}${s.lap}${s.phase === 'ipucu' ? `:${s.order[s.turn]}` : ''}`,

  seconds: (s) => ({ kart: 60, ipucu: 60, oy: 120, sonuc: null })[s.phase],

  act(old, pid, a) {
    const s = structuredClone(old);
    if ('clue' in a && s.phase === 'ipucu') {
      s.clues.push({ lap: s.lap, pid, text: checkClue(s, pid, a.clue) });
      s.turn++;
    } else if ('vote' in a && s.phase === 'oy') {
      if (a.vote === pid) throw new RuleError('Kendine oy veremezsin.');
      if (a.vote !== MORE && !s.order.includes(a.vote)) throw new RuleError('Bu kişi bu elde oynamıyor.');
      s.votes[pid] = a.vote;
    } else if ('ready' in a && (s.phase === 'kart' || s.phase === 'sonuc')) {
      s.ready.push(pid);
    } else throw new RuleError('Bu hamle şu an yapılamaz.');
    return advance(s);
  },

  skip(old, pid) {
    const s = structuredClone(old);
    if (s.phase === 'ipucu') { s.clues.push({ lap: s.lap, pid, text: null }); s.turn++; }
    else if (s.phase === 'oy') s.votes[pid] = null;
    else s.ready.push(pid);
    return advance(s);
  },

  leave(old, pid) {
    const s = structuredClone(old);
    s.players = s.players.filter((p) => p !== pid);
    const at = s.order.indexOf(pid);
    if (at < 0) return s;
    // Sonuç açıklandıysa el zaten bitti; sahtekâr çıktıysa veya kişi yetmiyorsa el yenilenir.
    const rest = s.order.length - 1;
    if (s.phase !== 'sonuc' && (pid === s.impostor || rest < Math.min(3, s.players.length))) {
      s.before = { impostor: s.impostor, word: s.card.word, void: true };
      return dealHand(s);
    }
    s.order.splice(at, 1);
    if (at < s.turn) s.turn--;
    s.ready = s.ready.filter((p) => p !== pid);
    if (s.phase === 'oy') {
      delete s.votes[pid];
      // Çıkan kişiye oy verenler yeniden oy verir.
      for (const p of s.order) if (s.votes[p] === pid) delete s.votes[p];
    }
    return advance(s);
  },

  join(old, pid) {
    const s = structuredClone(old);
    s.players.push(pid);
    return s;
  },

  ranking: () => null,

  finish(s) {
    const pids = Object.keys(s.score);
    if (!pids.length) return null;
    const totals = [...new Set(Object.values(s.score))].sort((a, b) => b - a);
    return totals.map((t) => pids.filter((p) => s.score[p] === t));
  },
};
