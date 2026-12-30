import { afterEach, describe, expect, it, vi } from 'vitest';
import { apply, inGame, start, waiting, type Envelope, type Op } from '../../src/core/engine';
import { RuleError } from '../../src/core/types';
import { PACKS, TOPICS, cards } from '../../src/games/ikiarada/cards';
import { deckOf, enough, rules, type State } from '../../src/games/ikiarada/rules';
import { random } from '../../src/games/sahtekar/words';

const P = ['a', 'b', 'c', 'd', 'e'];
type Env = Envelope<State>;
let n = 0;
const go = (env: Env, op: Op): Env => apply(rules, env, 1, `i${n++}`, op);
const act = (env: Env, pid: string, action: unknown) => go(env, { type: 'act', pid, step: rules.step(env.game), action });
/** Konuğun a olduğu bir oyun. */
function begin(players = P, option?: string): Env {
  const env = start(rules, players, option) as Env;
  env.game.guest = 'a';
  env.game.been = { a: 1 };
  return env;
}
const pickAll = (env: Env, pick: (p: string) => 'a' | 'b', guess: (p: string) => 'a' | 'b') =>
  env.game.order.reduce((e, p) => act(e, p, p === e.game.guest ? { pick: pick(p) } : { pick: pick(p), guess: guess(p) }), env);
const next = (env: Env) => { const { drawn } = env.game; while (env.game.drawn === drawn) env = act(env, waiting(rules, env)[0]!, { ready: true }); return env; };

afterEach(() => { vi.restoreAllMocks(); });

describe('iki arada', () => {
  it('konuğu bilen puan alır; en az yarısı bilince konuk da alır', () => {
    let env = pickAll(begin(), () => 'a', (p) => (p === 'b' || p === 'c' ? 'a' : 'b'));
    expect(env.game.phase).toBe('konus');
    expect(env.game.gains).toEqual({ a: 1, b: 1, c: 1, d: 0, e: 0 });
    env = pickAll(begin(), () => 'a', (p) => (p === 'b' ? 'a' : 'b'));
    expect(env.game.gains).toEqual({ a: 0, b: 1, c: 0, d: 0, e: 0 });
  });

  it('etkileyen oy başına puan alır, puanlar ancak konuşma bitince eklenir', () => {
    let env = pickAll(begin(), () => 'a', () => 'b');
    expect(rules.finish!(env.game)).toBeNull();
    for (const p of ['a', 'c', 'd']) env = act(env, p, { heard: 'b', moved: p === 'c' });
    expect(rules.seconds!(env.game)).toBe(60);
    env = act(act(env, 'b', { heard: null, moved: false }), 'e', { heard: 'a', moved: false });
    expect(env.game).toMatchObject({ phase: 'ozet', rounds: 1, score: { a: 1, b: 3, c: 0, d: 0, e: 0 } });
    expect(go(env, { type: 'finish', pid: 'a' }).ranking).toEqual([['b'], ['a'], ['c', 'd', 'e']]);
  });

  it('kurala uymayanı reddeder', () => {
    const env = begin();
    expect(() => act(env, 'b', { pick: 'a' })).toThrow(RuleError);
    expect(() => act(env, 'b', { pick: 'c', guess: 'a' })).toThrow(RuleError);
    expect(() => act(env, 'b', { swap: true })).toThrow(RuleError);
    expect(() => act(env, 'b', { ready: true })).toThrow(RuleError);
    const talk = pickAll(env, () => 'a', () => 'a');
    expect(() => act(talk, 'b', { heard: 'b', moved: false })).toThrow(RuleError);
    expect(() => act(talk, 'b', { heard: 'yok', moved: false })).toThrow(RuleError);
  });

  it('konuk soruyu iki kez değiştirir, verilen cevaplar silinir', () => {
    let env = act(begin(), 'b', { pick: 'a', guess: 'a' });
    const first = env.game.card;
    env = act(env, 'a', { swap: true });
    expect(env.game.card).not.toEqual(first);
    expect(env.game).toMatchObject({ picks: {}, guest: 'a' });
    env = act(env, 'a', { swap: true });
    expect(() => act(env, 'a', { swap: true })).toThrow(RuleError);
  });

  it('cevap vermek istemeyen beklenmez; konuk pas geçerse kimse tahmin puanı almaz', () => {
    let env = act(begin(), 'a', { pass: true });
    for (const p of ['b', 'c', 'd', 'e']) env = act(env, p, { pick: 'a', guess: 'a' });
    expect(env.game.phase).toBe('konus');
    expect(Object.values(env.game.gains)).toEqual([0, 0, 0, 0, 0]);
  });

  it('herkes sırayla konuk olur', () => {
    let env = start(rules, P) as Env;
    const guests: string[] = [];
    for (let i = 0; i < 10; i++) {
      guests.push(env.game.guest);
      while (env.game.phase !== 'ozet') env = go(env, { type: 'skip', pid: waiting(rules, env)[0]!, step: rules.step(env.game) });
      env = next(env);
    }
    expect([...guests.slice(0, 5)].sort()).toEqual(P);
    expect(guests.slice(5)).toEqual(guests.slice(0, 5));
  });

  it('konuk çıkarsa aynı soru yeni konukla sorulur, çıkan geri dönebilir', () => {
    let env = act(begin(), 'b', { pick: 'a', guess: 'a' });
    const { card, drawn } = env.game;
    env = go(env, { type: 'leave', pid: 'a' });
    expect(env.game).toMatchObject({ card, guest: 'b', picks: {}, guesses: {} });
    expect(env.game.drawn).toBeGreaterThan(drawn);
    env = pickAll(env, () => 'a', () => 'a');
    env = go(env, { type: 'join', pid: 'a' });
    expect(waiting(rules, env)).not.toContain('a');
    env = act(env, 'c', { heard: 'd', moved: false });
    env = go(env, { type: 'leave', pid: 'd' });
    expect(env.game.heard.c).toEqual({ to: null, moved: false });
  });

  it('rastgele gecede oyun kilitlenmez', () => {
    for (let seed = 0; seed < Number(process.env.NIGHTS ?? 200); seed++) {
      const rnd = random(seed);
      vi.spyOn(Math, 'random').mockImplementation(rnd);
      const pick = <T,>(list: T[]) => list[Math.floor(rnd() * list.length)]!;
      let env = start(rules, [...P, 'f', 'g', 'h', 'i', 'j'].slice(0, 2 + (seed % 9)), pick(Object.keys(PACKS))) as Env;
      for (let i = 0; i < 300; i++) {
        const s = env.game;
        const wait = waiting(rules, env);
        const check = (ok: unknown, what: string) => { if (!ok) expect.fail(`${what} (tohum ${seed}, adım ${i})`); };
        check(wait.length, 'beklenen kimse yok');
        check([...s.players].sort().join() === [...inGame(env)].sort().join(), 'oyuncular tutmuyor');
        check(s.order.every((p) => s.players.includes(p)), 'çıkan kişi ikilemde kalmış');
        check(s.phase !== 'secim' || s.order.includes(s.guest), 'konuk yok');
        check(s.phase !== 'ozet' || s.ready.length < enough(s), 'geçilmesi gerekirdi');
        const pid = pick(wait);
        const roll = rnd();
        if (roll < 0.04 && inGame(env).length > 2) env = go(env, { type: 'leave', pid: pick(inGame(env)) });
        else if (roll < 0.1 && env.out.length) env = go(env, { type: 'join', pid: pick(env.out) });
        else if (roll < 0.18) env = go(env, { type: 'skip', pid, step: rules.step(s) });
        else if (s.phase === 'secim') env = act(env, pid, pid === s.guest && s.swaps < 2 && rnd() < 0.2 ? { swap: true } : rnd() < 0.1 ? { pass: true } : { pick: pick(['a', 'b']), guess: pick(['a', 'b']) });
        else if (s.phase === 'konus') env = act(env, pid, { heard: pick([null, ...s.order.filter((p) => p !== pid)]), moved: rnd() < 0.3 });
        else env = act(env, pid, { ready: true });
      }
    }
  });
});

it('desteler eksiksiz, tekrarsız ve konular dönüşümlü', () => {
  expect(new Set(cards.map((c) => c.a + c.b)).size).toBe(cards.length);
  for (const c of cards) {
    expect(c.more).toMatch(/[?]|İsim ver|Söylemek/);
    expect(Math.max(c.a.length, c.b.length), c.a).toBeLessThanOrEqual(52);
    expect((c.q ?? '').length).toBeLessThanOrEqual(90);
  }
  for (const [pack, topics] of Object.entries(PACKS)) {
    const deck = deckOf(pack);
    expect(deck).toHaveLength(cards.filter((c) => topics.includes(c.topic)).length);
    let row = 1;
    for (let i = 1; i < deck.length; i++) { row = deck[i]!.topic === deck[i - 1]!.topic ? row + 1 : 1; expect(row, `${pack} ${i}`).toBeLessThanOrEqual(2); }
  }
  expect(Object.keys(TOPICS)).toHaveLength(5);
  for (let i = 0; i < 20; i++) expect((start(rules, P, 'karisik').game as State).card.topic).toBe('guc');
});
