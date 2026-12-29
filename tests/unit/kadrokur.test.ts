import { afterEach, describe, expect, it, vi } from 'vitest';
import { apply, inGame, start, waiting, type Envelope, type Op } from '../../src/core/engine';
import { RuleError } from '../../src/core/types';
import { portrait, sceneSvg } from '../../src/games/kadrokur/art';
import { charIds, chars, tasks } from '../../src/games/kadrokur/cast';
import { MONEY, enough, free, rules, task, type State } from '../../src/games/kadrokur/rules';
import { random } from '../../src/games/sahtekar/words';

const P = ['a', 'b', 'c', 'd', 'e', 'f'];
type Env = Envelope<State>;
let n = 0;
const go = (env: Env, op: Op): Env => apply(rules, env, 1, `op${n++}`, op);
const act = (env: Env, pid: string, action: unknown) => go(env, { type: 'act', pid, step: rules.step(env.game), action });
const all = (env: Env, action: (p: string) => unknown) => waiting(rules, env).reduce((e, p) => act(e, p, action(p)), env);
/** Sonuç ekranını çoğunlukla geçer. */
const next = (env: Env) => {
  const step = rules.step(env.game);
  while (rules.step(env.game) === step) env = act(env, waiting(rules, env)[0]!, { ready: true });
  return env;
};
const begin = (players = P) => start(rules, players) as Env;
const build = (env = begin()) => {
  while (env.game.phase === 'artirma') env = next(all(env, (p) => ({ bid: env.game.lots[env.game.players.indexOf(p)], v: 5 })));
  return env;
};
const send = (env: Env) => all(env, (p) => ({ send: free(env.game, p)[0], text: 'Halleder.' }));

afterEach(() => { vi.restoreAllMocks(); });

describe('kadro kur', () => {
  it('en yüksek teklif alır, kaybeden para ödemez ve bedava karakter alır', () => {
    let env = begin();
    const [x, y] = env.game.lots as [string, string];
    const bids: Record<string, [string, number]> = { a: [x, 30], b: [x, 45], c: [y, 0], d: [x, 45], e: [x, 10], f: [y, 20] };
    env = all(env, (p) => ({ bid: bids[p]![0], v: bids[p]![1] }));
    const s = env.game;
    expect(s.phase).toBe('zarf');
    // b ve d eşit: paraları da eşit olduğu için ilk turda sırası önde olan alır.
    expect(s.sales[x]).toMatchObject({ p: 'b', v: 45, free: false, lost: [['d', 45], ['a', 30], ['e', 10]] });
    expect(s.sales[y]).toMatchObject({ p: 'f', v: 20 });
    expect(s.money).toEqual({ a: 100, b: 55, c: 100, d: 100, e: 100, f: 80 });
    expect(P.map((p) => s.team[p]!.length)).toEqual([1, 1, 1, 1, 1, 1]);
    expect(new Set(P.flatMap((p) => s.team[p]!)).size).toBe(6);
  });

  it('eşit teklifte parası az olan alır', () => {
    let env = begin();
    const lots = env.game.lots;
    env = next(all(env, (p) => ({ bid: lots[P.indexOf(p)], v: p === 'e' ? 40 : 0 })));
    const c = env.game.lots[0]!;
    env = all(env, () => ({ bid: c, v: 25 }));
    expect(env.game.sales[c]!.p).toBe('e');
  });

  it('geçersiz hamleleri reddeder', () => {
    let env = begin();
    expect(() => act(env, 'a', { bid: 'yok', v: 5 })).toThrow(RuleError);
    for (const v of [-1, 2.5, MONEY + 1, NaN]) expect(() => act(env, 'a', { bid: env.game.lots[0], v })).toThrow(RuleError);
    env = next(build());
    const mine = env.game.team.a!;
    expect(() => act(env, 'a', { send: env.game.team.b![0], text: 'x' })).toThrow(RuleError);
    for (const text of ['', '   ', 'x'.repeat(121)]) expect(() => act(env, 'a', { send: mine[0], text })).toThrow(RuleError);
    env = send(env);
    expect(() => act(env, 'a', { vote: 'a' })).toThrow('Kendine');
    env = next(all(env, (p) => ({ vote: p === 'a' ? 'b' : 'a' })));
    expect(() => act(env, 'a', { send: mine[0], text: 'yine' })).toThrow(RuleError);
  });

  it('oylar puan olur, birinci 2 puan daha alır, son görev iki kat sayılır', () => {
    let env = next(build());
    expect(() => go(env, { type: 'finish', pid: 'a' })).toThrow(RuleError);
    for (let r = 0; r < 4; r++) {
      expect(env.game).toMatchObject({ phase: 'gorev', round: r });
      env = all(send(env), (p) => ({ vote: p === 'a' ? 'b' : p === 'b' || p === 'c' ? 'd' : 'a' }));
      const k = r === 3 ? 2 : 1;
      expect(env.game.gains).toEqual({ a: 5 * k, b: k, c: 0, d: 2 * k, e: 0, f: 0 });
      env = next(env);
    }
    expect(env.game).toMatchObject({ phase: 'sezon', points: { a: 25, b: 5, d: 10 } });
    env = next(env);
    expect(env.game).toMatchObject({ phase: 'artirma', season: 2, round: 0, points: { a: 0 }, score: { a: 25, d: 10 } });
    expect(env.game.money.a).toBe(MONEY);
    env = go(env, { type: 'finish', pid: 'a' });
    expect(env.ranking!.map((g) => [...g].sort())).toEqual([['a'], ['d'], ['b'], ['c', 'e', 'f']]);
  });

  it('puan eşitse parası çok kalan öne geçer', () => {
    let env = begin(['a', 'b', 'c']);
    while (env.game.phase === 'artirma') env = next(all(env, (p) => ({ bid: env.game.lots[env.game.players.indexOf(p)], v: p === 'b' ? 0 : p === 'a' ? 1 : 2 })));
    env = all(send(next(env)), (p) => ({ vote: { a: 'b', b: 'c', c: 'a' }[p] }));
    expect(go(env, { type: 'finish', pid: 'a' }).ranking).toEqual([['b'], ['a'], ['c']]);
  });

  it('sezon içinde karakter, altı sezon boyunca görev tekrar etmez', () => {
    let env = begin([...P, 'g', 'h', 'i', 'j']);
    const seen = new Set<string>();
    for (let season = 1; season <= 6; season++) {
      env = build(env);
      expect(new Set(Object.values(env.game.team).flat()).size).toBe(40);
      env = next(env);
      while (env.game.phase === 'gorev') { seen.add(task(env.game).n); env = next(all(send(env), (p) => ({ vote: p === 'a' ? 'b' : 'a' }))); }
      env = next(env);
    }
    expect(seen.size).toBe(24);
  });

  it('süresi dolan kişi oyunu tıkamaz: bedava karakter alır, cümlesiz yollar', () => {
    let env = begin();
    env = all(go(env, { type: 'timeout', pid: 'a', step: rules.step(env.game) }), () => ({ bid: env.game.lots[0], v: 5 }));
    expect(env.game.team.a).toHaveLength(1);
    env = next(build(next(env)));
    env = send(go(env, { type: 'timeout', pid: 'a', step: rules.step(env.game) }));
    expect(env.game.sent.a!.text).toBeNull();
    env = go(env, { type: 'skip', pid: 'a', step: rules.step(env.game) });
    env = all(env, (p) => ({ vote: p === 'b' ? 'c' : 'b' }));
    expect(env.game.phase).toBe('sonuc');
  });

  it('kimse oy vermezse kimse puan almaz', () => {
    let env = send(next(build()));
    while (env.game.phase === 'oy') env = go(env, { type: 'skip', pid: waiting(rules, env)[0]!, step: rules.step(env.game) });
    expect(Object.values(env.game.gains)).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('çıkana verilen oy yenilenir, dönen kadrosuyla sürer', () => {
    let env = send(next(build()));
    const team = env.game.team.b;
    env = act(env, 'a', { vote: 'b' });
    env = go(env, { type: 'leave', pid: 'b' });
    expect(waiting(rules, env)).toContain('a');
    expect(env.game.show).not.toContain('b');
    env = go(env, { type: 'join', pid: 'b' });
    expect(env.game.team.b).toEqual(team);
    env = next(all(env, (p) => ({ vote: p === 'c' ? 'd' : 'c' })));
    expect(send(env).game.phase).toBe('oy');
  });

  it('sonuç ekranındayken çıkanın kartı ekranda kalır', () => {
    let env = send(next(build()));
    env = all(env, (p) => ({ vote: p === 'b' ? 'a' : 'b' }));
    const card = env.game.sent.b;
    env = go(env, { type: 'leave', pid: 'b' });
    expect(env.game.phase).toBe('sonuc');
    expect(env.game.show).toContain('b');
    expect(env.game.sent.b).toEqual(card);
    env = next(env);
    expect(env.game).toMatchObject({ phase: 'gorev', sent: {}, show: [] });
  });

  it('rastgele gecede oyun hiç kilitlenmez', () => {
    for (let seed = 0; seed < Number(process.env.NIGHTS ?? 150); seed++) {
      const rnd = random(seed);
      vi.spyOn(Math, 'random').mockImplementation(rnd);
      const pick = <T,>(list: T[]) => list[Math.floor(rnd() * list.length)]!;
      let env = begin([...P, 'g', 'h', 'i', 'j'].slice(0, 3 + (seed % 8)));
      for (let i = 0; i < 400; i++) {
        const wait = waiting(rules, env);
        const s = env.game;
        expect(wait.length).toBeGreaterThan(0);
        expect([...s.players].sort()).toEqual([...inGame(env)].sort());
        expect(Object.values(s.money).every((m) => m >= 0)).toBe(true);
        if (['zarf', 'kadro', 'sonuc', 'sezon'].includes(s.phase)) expect(s.ready.length).toBeLessThan(enough(s));
        if (s.phase === 'gorev') for (const p of s.players) expect(free(s, p).length).toBeGreaterThan(0);
        // Oylama ve sonuç ekranları, gösterilen herkesin yolladığı kartı çizer.
        if (s.show.some((p) => !s.sent[p])) expect(s.phase).toBe('sezon');
        const roll = rnd();
        const pid = pick(wait);
        if (roll < 0.05 && inGame(env).length > 2) env = go(env, { type: 'leave', pid: pick(inGame(env)) });
        else if (roll < 0.12 && env.out.length) env = go(env, { type: 'join', pid: pick(env.out) });
        else if (roll < 0.2) env = go(env, { type: 'skip', pid, step: rules.step(s) });
        else env = act(env, pid, s.phase === 'artirma' ? { bid: pick(s.lots), v: Math.floor(rnd() * (s.money[pid]! + 1)) }
          : s.phase === 'gorev' ? { send: pick(free(s, pid)), text: `cümle ${i}` }
            : s.phase === 'oy' ? { vote: pick(s.show.filter((p) => p !== pid)) } : { ready: true });
      }
    }
  });
});

it('on kişilik sezona yetecek karakter var, her birinin ve her görevin çizimi tamam', () => {
  expect(charIds.length).toBeGreaterThanOrEqual(48);
  expect(new Set(charIds.map((c) => chars[c]!.n)).size).toBe(charIds.length);
  expect(new Set(charIds.map((c) => chars[c]!.prop)).size).toBe(charIds.length);
  for (const c of charIds) expect(portrait(c)).not.toMatch(/undefined|NaN/);
  for (const t of tasks) expect(sceneSvg(t.s)).not.toMatch(/undefined|NaN/);
});
