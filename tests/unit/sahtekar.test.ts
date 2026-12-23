import { afterEach, describe, expect, it, vi } from 'vitest';
import { apply, inGame, start, waiting, type Envelope, type Op } from '../../src/core/engine';
import { RuleError } from '../../src/core/types';
import { MORE, rules, type State } from '../../src/games/sahtekar/rules';
import { deck, random } from '../../src/games/sahtekar/words';

const P = ['a', 'b', 'c', 'd', 'e', 'f'];
let n = 0;
const go = (env: Envelope<State>, op: Op): Envelope<State> => apply(rules, env, 1, `op${n++}`, op);
const act = (env: Envelope<State>, pid: string, action: unknown) => go(env, { type: 'act', pid, step: rules.step(env.game), action });
const all = (env: Envelope<State>, action: (p: string) => unknown) => waiting(rules, env).reduce((e, p) => act(e, p, action(p)), env);
const lap = (env: Envelope<State>) => {
  while (env.game.phase === 'ipucu') env = act(env, waiting(rules, env)[0]!, { clue: `ipucu${n++}` });
  return env;
};
const toVote = (env = start(rules, P) as Envelope<State>) => lap(all(env, () => ({ ready: true })));
const crew = (s: State) => s.order.filter((p) => p !== s.impostor);
const nextHand = (env: Envelope<State>) => {
  const { deal } = env.game;
  while (env.game.deal === deal) env = act(env, waiting(rules, env)[0]!, { ready: true });
  return env;
};

afterEach(() => { vi.restoreAllMocks(); });

describe('sahtekâr', () => {
  it('yönetici bitirene kadar el üstüne el oynanır, puanlar birikir', () => {
    let env = start(rules, P) as Envelope<State>;
    const words = new Set<string>();
    for (let hand = 1; hand <= 40; hand++) {
      words.add(env.game.card.word);
      env = toVote(env);
      const s = env.game;
      env = all(env, (p) => ({ vote: p === s.impostor ? crew(s)[0] : s.impostor }));
      expect(env.game).toMatchObject({ phase: 'sonuc', hands: hand, caught: true });
      expect(env.ranking).toBeNull();
      env = nextHand(env);
    }
    expect(words.size).toBe(40);
    const total = Object.values(env.game.score).reduce((a, b) => a + b, 0);
    expect(total).toBe(40 * 5 * 2);
    // Herkes sahtekâr olur; kimse aşırı sık olmaz.
    expect(Math.min(...P.map((p) => env.game.turns[p]!))).toBeGreaterThanOrEqual(4);
    env = go(env, { type: 'finish', pid: 'a' });
    expect(env.ranking!.flat().sort()).toEqual(P);
    expect(waiting(rules, env)).toEqual([]);
  });

  it('hiç el tamamlanmadan bitirilemez', () => {
    expect(() => go(start(rules, P), { type: 'finish', pid: 'a' })).toThrow(RuleError);
  });

  it('eşitlikte sahtekâr kaçar ve puan alır', () => {
    let env = toVote();
    const [x, y, z] = crew(env.game) as [string, string, string];
    const s = env.game;
    env = all(env, (p) => ({ vote: p === y || p === z ? s.impostor : p === x ? y : x }));
    // sahtekâr: 2 oy, x: 3 oy
    expect(env.game.caught).toBe(false);
    expect(env.game.gains[s.impostor]).toBe(3);
    expect(env.game.gains[y]).toBe(2);
    env = toVote();
    const t = env.game;
    const c = crew(t);
    env = all(env, (p) => ({ vote: p === t.impostor || p === c[1] || p === c[2] ? c[0] : t.impostor }));
    expect(env.game.caught).toBe(false);
  });

  it('çoğunluk isterse aynı elde sınırsız ipucu turu olur', () => {
    let env = toVote();
    const { impostor, card } = env.game;
    for (let i = 2; i < 12; i++) {
      env = all(env, () => ({ vote: MORE }));
      expect(env.game).toMatchObject({ phase: 'ipucu', lap: i, impostor, card });
      env = lap(env);
    }
    expect(env.game.clues).toHaveLength(66);
  });

  it('ipucunu denetler, ama sahtekâra kelimeyi ele vermez', () => {
    let env = all(start(rules, P), () => ({ ready: true })) as Envelope<State>;
    env.game.card = { category: 'İçecek', word: 'Sıcak çikolata' };
    env.game.impostor = env.game.order[1]!;
    const [first, second] = env.game.order as [string, string];
    for (const bad of ['', 'iki kelime', 'SICAK', 'çikolatalı', 'x'.repeat(19)]) {
      expect(() => act(env, first, { clue: bad })).toThrow(RuleError);
    }
    env = act(env, first, { clue: 'Fincan' });
    expect(() => act(env, second, { clue: 'fincan' })).toThrow('zaten verildi');
    expect(act(env, second, { clue: 'sıcak' }).game.turn).toBe(2);
  });

  it('sonuç ekranında kilitli telefonlar yeni eli bekletmez', () => {
    let env = toVote();
    env = all(env, (p) => ({ vote: p === 'a' ? 'b' : 'a' }));
    for (const p of env.game.order.slice(0, 3)) env = act(env, p, { ready: true });
    expect(env.game.phase).toBe('sonuc');
    env = act(env, env.game.order[3]!, { ready: true });
    expect(env.game.phase).toBe('kart');
  });

  it('sahtekâr çıkarsa el yenilenir, başkası çıkarsa sürer; dönen sonraki elde oynar', () => {
    let env = toVote();
    const [x, y] = crew(env.game) as [string, string];
    env = act(env, y, { vote: x });
    env = go(env, { type: 'leave', pid: x });
    expect(env.game.phase).toBe('oy');
    expect(waiting(rules, env)).toContain(y);
    env = go(env, { type: 'join', pid: x });
    expect(waiting(rules, env)).not.toContain(x);
    const { impostor, deal } = env.game;
    env = go(env, { type: 'leave', pid: impostor });
    expect(env.game).toMatchObject({ phase: 'kart', deal: deal + 1, hands: 0, before: { impostor, void: true } });
    expect(env.game.order).toContain(x);
  });

  it('sonuç ekranında elin bütün oyuncuları çıkarsa kalanlarla yeni el başlar', () => {
    let env = start(rules, ['a', 'b', 'c', 'd']) as Envelope<State>;
    // c ve d çıkıp döner: bu elde değiller, sonraki eli beklerler.
    for (const type of ['leave', 'join'] as const) for (const pid of ['c', 'd']) env = go(env, { type, pid });
    while (env.game.phase !== 'sonuc') {
      const pid = waiting(rules, env)[0]!;
      env = go(env, { type: 'skip', pid, step: rules.step(env.game) });
    }
    for (const pid of [...env.game.order]) if (inGame(env).length > 2) env = go(env, { type: 'leave', pid });
    expect(waiting(rules, env).length).toBeGreaterThan(0);
  });

  it('rastgele gecede oyun hiç kilitlenmez', () => {
    for (let seed = 0; seed < Number(process.env.NIGHTS ?? 150); seed++) {
      const rnd = random(seed);
      // Kartlar da tohumdan gelsin: hata çıkarsa aynı gece yeniden oynanabilsin.
      vi.spyOn(Math, 'random').mockImplementation(rnd);
      const pick = <T,>(list: T[]) => list[Math.floor(rnd() * list.length)]!;
      let env = start(rules, P.slice(0, 3 + (seed % 4))) as Envelope<State>;
      for (let i = 0; i < 400; i++) {
        const wait = waiting(rules, env);
        expect(wait.length).toBeGreaterThan(0);
        expect(inGame(env)).toEqual(expect.arrayContaining(wait));
        const s = env.game;
        if (s.phase !== 'sonuc') expect(s.order).toContain(s.impostor);
        const dice = rnd();
        const pid = pick(wait);
        if (dice < 0.05 && inGame(env).length > 2) env = go(env, { type: 'leave', pid: pick(inGame(env)) });
        else if (dice < 0.12 && env.out.length) env = go(env, { type: 'join', pid: pick(env.out) });
        else if (dice < 0.2) env = go(env, { type: 'skip', pid, step: rules.step(s) });
        else env = act(env, pid, s.phase === 'ipucu' ? { clue: `i${n++}` } : s.phase === 'oy' ? { vote: rnd() < 0.3 ? MORE : pick(s.order.filter((p) => p !== pid)) } : { ready: true });
      }
    }
  });
});

it('kelime destesinde tekrar yok, kartlara sığar', () => {
  expect(new Set(deck.map((c) => c.word)).size).toBe(deck.length);
  expect(deck.length).toBeGreaterThan(250);
  expect(Math.max(...deck.flatMap((c) => c.word.split(' ').map((w) => w.length)))).toBeLessThanOrEqual(12);
});
