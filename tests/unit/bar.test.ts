import { afterEach, describe, expect, it, vi } from 'vitest';
import { apply, inGame, start, waiting, type Envelope, type Op } from '../../src/core/engine';
import { RuleError } from '../../src/core/types';
import { closed, deck, fits, gotShot, mustCall, rules, type Rank, type State } from '../../src/games/bar/rules';
import { random } from '../../src/games/sahtekar/words';

afterEach(() => { vi.restoreAllMocks(); });
const P = ['a', 'b', 'c', 'd', 'e', 'f'];
let n = 0;
const go = (env: Envelope<State>, op: Op): Envelope<State> => apply(rules, env, n, `h${n++}`, op);
const act = (env: Envelope<State>, pid: string, action: unknown) => go(env, { type: 'act', pid, step: rules.step(env.game), action });
const skip = (env: Envelope<State>) => go(env, { type: 'skip', pid: waiting(rules, env)[0]!, step: rules.step(env.game) });
/** Elleri ve tepsileri belli bir oyun: sıra a'da, masanın kartı papaz, shot herkeste son bardakta. */
function begin(players = P, option = '6'): Envelope<State> {
  const env = start(rules, players, option) as Envelope<State>;
  const s = env.game;
  Object.assign(s, { turn: 'a', table: 'K' });
  for (const p of players) { s.hands[p] = ['K', 'K', 'Q', 'A', 'J']; s.trays[p] = { shot: s.cups - 1, open: [] }; }
  return env;
}

describe('yalancının barı', () => {
  it('deste kişi sayısına uyar, dört kişide özgün oyunla aynıdır', () => {
    const count = (d: Rank[]) => ['K', 'Q', 'A', 'J'].map((r) => d.filter((c) => c === r).length);
    expect(count(deck(4))).toEqual([6, 6, 6, 2]);
    expect(count(deck(6))).toEqual([9, 9, 9, 3]);
    for (let p = 2; p <= 10; p++) {
      const g = start(rules, P.concat('g', 'h', 'i', 'j').slice(0, p)).game as State;
      expect(Object.values(g.hands).every((h) => h.length === 5)).toBe(true);
    }
  });

  it('yalan yakalanınca atan, doğruysa itiraz eden bardak açar; haklı çıkan puan alır', () => {
    let env = act(begin(), 'a', { play: [0, 2] });
    expect(env.game).toMatchObject({ turn: 'b', pile: 2, last: { pid: 'a', cards: ['K', 'Q'] } });
    expect(act(env, 'b', { call: true }).game).toMatchObject({ phase: 'tepsi', call: { lie: true, loser: 'a' }, score: { a: 0, b: 1 } });
    // Joker her kartın yerine geçer.
    env = act(act(begin(), 'a', { play: [0, 1, 4] }), 'b', { call: true });
    expect(env.game).toMatchObject({ call: { lie: false, loser: 'b' }, score: { a: 1, b: 0 } });
    expect(waiting(rules, env)).toEqual(['b']);
  });

  it('yalnızca son atılana itiraz edilir', () => {
    let env = act(begin(), 'a', { play: [2] });
    env = act(act(env, 'b', { play: [0] }), 'c', { call: true });
    expect(env.game.call).toMatchObject({ on: 'b', lie: false, loser: 'c' });
  });

  it('geçersiz hamleler reddedilir', () => {
    const env = begin();
    for (const a of [{ play: [] }, { play: [0, 1, 2, 3] }, { play: [7] }, { call: true }, { cup: 0 }, { deal: true }, { dare: true }]) expect(() => act(env, 'a', a)).toThrow(RuleError);
    expect(() => act(env, 'b', { play: [0] })).toThrow();
  });

  it('boş bardak açık kalır, shot çıkınca sayılır ve tepsi yenilenir', () => {
    let env = act(act(begin(), 'a', { play: [2] }), 'b', { call: true });
    env = act(env, 'a', { cup: 0 });
    expect(gotShot(env.game)).toBe(false);
    expect(() => act(env, 'a', { dare: true })).toThrow(RuleError);
    env = act(env, 'a', { deal: true });
    expect(env.game).toMatchObject({ phase: 'oyun', turn: 'a', deal: 2, before: { loser: 'a', shot: false } });
    expect(closed(env.game, 'a')).toEqual([1, 2, 3, 4, 5]);

    Object.assign(env.game, { table: 'K' }); env.game.hands.a = ['Q'];
    env = act(act(env, 'a', { play: [0] }), 'b', { call: true });
    expect(() => act(env, 'a', { cup: 0 })).toThrow(RuleError);
    env = act(env, 'a', { cup: 5 });
    expect(env.game.shots).toMatchObject({ a: 1, b: 0 });
    env = act(env, 'a', { dare: true });
    expect(env.game.dare).toBeTruthy();
    expect(() => act(env, 'a', { dare: true })).toThrow(RuleError);
    env = act(env, 'a', { deal: true });
    expect(env.game).toMatchObject({ dare: null, before: { shot: true }, trays: { a: { open: [] } } });
  });

  it('eli biten atlanır, kartı kalan tek kişi itiraz etmek zorundadır', () => {
    let env = begin(['a', 'b', 'c']);
    env.game.hands = { a: ['K'], b: ['K'], c: ['K', 'Q'] };
    env = act(act(env, 'a', { play: [0] }), 'b', { play: [0] });
    expect(mustCall(env.game)).toBe(true);
    expect(() => act(env, 'c', { play: [0] })).toThrow('itiraz');
    expect(skip(env).game.call).toMatchObject({ by: 'c', on: 'b', loser: 'c' });
  });

  it('süresi dolan için varsa doğru kart atılır', () => {
    const env = begin();
    env.game.hands.a = ['Q', 'A', 'J'];
    expect(skip(env).game.last).toEqual({ pid: 'a', cards: ['J'] });
  });

  it('çıkan oyunu tıkamaz, dönen sonraki elde kart alır', () => {
    let env = act(begin(['a', 'b', 'c']), 'a', { play: [2] });
    env = go(env, { type: 'leave', pid: 'a' });
    expect(env.game).toMatchObject({ last: null, turn: 'b', deal: 1 });
    env = go(env, { type: 'join', pid: 'a' });
    env = act(act(env, 'b', { play: [2] }), 'c', { call: true });
    expect(env.game.call!.loser).toBe('b');
    env = go(env, { type: 'leave', pid: 'b' });
    expect(env.game).toMatchObject({ phase: 'oyun', deal: 2 });
    expect(env.game.hands.a).toHaveLength(5);
  });

  it('son atan kartı kalan tek kişiyse kendine itiraz etmez, el yenilenir', () => {
    let env = begin(['a', 'b', 'c']);
    env.game.hands.c = [];
    env = act(env, 'a', { play: [2] });
    expect(env.game.turn).toBe('b');
    env = go(env, { type: 'leave', pid: 'b' });
    expect(env.game).toMatchObject({ phase: 'oyun', deal: 2, turn: 'a', last: null, score: {} });
    expect(env.game.hands.a).toHaveLength(5);
  });

  it('bitirince çok puan, eşitlikte az shot öndedir', () => {
    const env = begin(['a', 'b', 'c', 'd']);
    expect(rules.finish!(env.game)).toBeNull();
    Object.assign(env.game, { rounds: 9, score: { a: 2, b: 3, c: 2, d: 2 }, shots: { a: 1, b: 2, c: 0, d: 1 } });
    expect(go(env, { type: 'finish', pid: 'a' }).ranking).toEqual([['b'], ['c'], ['a', 'd']]);
  });

  it('rastgele gecede oyun kilitlenmez ve kart kaybolmaz', () => {
    for (let seed = 0; seed < Number(process.env.NIGHTS ?? 200); seed++) {
      const rnd = random(seed);
      vi.spyOn(Math, 'random').mockImplementation(rnd);
      const pick = <T,>(list: T[]) => list[Math.floor(rnd() * list.length)]!;
      let env = start(rules, [...P, 'g', 'h', 'i', 'j'].slice(0, 2 + (seed % 9)), pick(['6', '4', '3'])) as Envelope<State>;
      for (let i = 0; i < 300; i++) {
        const s = env.game;
        const [pid] = waiting(rules, env);
        // 60 bin adımda expect çağrısı pahalı olduğu için yalnızca bozulan adım bildirilir.
        const check = (ok: unknown, what: string) => { if (!ok) expect.fail(`${what} (tohum ${seed}, adım ${i})`); };
        check(pid, 'beklenen kimse yok');
        check([...s.players].sort().join() === [...inGame(env)].sort().join(), 'oyuncular tutmuyor');
        if (s.phase === 'oyun') {
          check(s.hands[pid!]?.length, 'sıradakinin kartı yok');
          check(s.last?.pid !== pid, 'kendi kartına itiraz edecek');
          check(s.last || s.players.filter((p) => s.hands[p]?.length).length > 1, 'yapılacak hamle yok');
        } else check(closed(s, pid!).length + s.trays[pid!]!.open.length === s.cups, 'bardak sayısı tutmuyor');
        check(Object.values(s.hands).every((h) => h.every((c) => 'KQAJ'.includes(c))), 'bozuk kart');
        const roll = rnd();
        if (roll < 0.03 && inGame(env).length > 2) env = go(env, { type: 'leave', pid: pick(inGame(env)) });
        else if (roll < 0.08 && env.out.length) env = go(env, { type: 'join', pid: pick(env.out) });
        else if (roll < 0.15) env = skip(env);
        else if (s.phase === 'tepsi') env = act(env, pid!, { cup: pick(closed(s, pid!)) });
        else if (s.phase === 'sonuc') env = act(env, pid!, { deal: true });
        else if (mustCall(s) || (s.last && rnd() < 0.3)) env = act(env, pid!, { call: true });
        else env = act(env, pid!, { play: s.hands[pid!]!.map((_, k) => k).filter(() => rnd() < 0.4).slice(0, 3).concat(0).slice(0, 3) });
      }
    }
  });

  it('shot sıklığı bardak sayısıyla azalır', () => {
    const rate = (cups: string) => {
      vi.spyOn(Math, 'random').mockImplementation(random(7));
      let env = start(rules, P, cups) as Envelope<State>;
      while (env.game.rounds < 1500) {
        const s = env.game;
        const pid = waiting(rules, env)[0]!;
        env = s.phase === 'oyun' ? act(env, pid, s.last ? { call: true } : { play: [s.hands[pid]!.findIndex((c) => !fits(s, c)) < 0 ? 0 : 1] }) : skip(env);
      }
      return Object.values(env.game.shots).reduce((a, b) => a + b, 0) / env.game.rounds;
    };
    // n bardaklı tepside shot ortalama (n + 1) / 2 bardakta bir çıkar.
    expect(rate('6')).toBeCloseTo(2 / 7, 1);
    expect(rate('3')).toBeCloseTo(2 / 4, 1);
  });
});
