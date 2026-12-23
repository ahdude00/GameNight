import { isDeepStrictEqual } from 'node:util';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apply, start, type Op } from '../../src/core/engine';
import type { Pid } from '../../src/core/types';
import { CARDS, N, STUCK, TILES, housePrice, rents, teamOf } from '../../src/games/kosedon/board';
import { applyEvent, buildable, byWorth, current, maxHouses, offerProblem, owned, playing, rent, rules, sellable, tradable, worth, type Action, type State, type Table } from '../../src/games/kosedon/rules';

const six = ['a', 'b', 'c', 'd', 'e', 'f'];
const at = (name: string) => TILES.findIndex((t) => t.name === name);
const seeded = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const fresh = (players = six, option?: string): State => { const s = rules.start(players, option); s.players = [...players]; return s; };
const act = (s: State, pid: Pid, a: Action) => rules.act(s, pid, a);
/** Zarı bilinen bir duruma getirir. */
const rolled = (s: State, d: [number, number]): State => {
  for (let seed = 0; ; seed++) {
    const next = act({ ...s, seed }, current(s), { do: 'roll' });
    const dice = next.log.filter((e) => e.e === 'dice').at(-1)!;
    if (dice.e === 'dice' && dice.d[0] === d[0] && dice.d[1] === d[1]) return next;
  }
};
const give = (s: State, pid: Pid, ...names: string[]) => { for (const n of names) s.own[at(n)] = pid; };

afterEach(() => vi.restoreAllMocks());

describe('tahta', () => {
  it('36 kare, 8 takım, köşeler yerinde', () => {
    expect(N).toBe(36);
    expect(TILES.filter((t) => t.group)).toHaveLength(20);
    expect(new Set(TILES.map((t) => t.group)).size).toBe(9);
    expect(TILES[STUCK]!.kind).toBe('stuck');
    expect(rents(at('İstanbul'))).toEqual([40, 160, 440, 1040, 1440, 1840]);
  });
});

describe('kurallar', () => {
  it('sahipsiz şehir alınır, sonra gelen kira öder', () => {
    let s = rolled(fresh(), [1, 2]);
    expect(s.phase).toBe('buy');
    s = act(act(s, 'a', { do: 'buy' }), 'a', { do: 'end' });
    expect(s).toMatchObject({ cash: { a: 1420 }, own: { 3: 'a' }, turn: 1, phase: 'roll' });
    s = rolled(s, [2, 1]);
    expect(rules.waiting(s)).toEqual(['b']);
    s = act(s, 'b', { do: 'ok' });
    expect(s.cash).toMatchObject({ a: 1430, b: 1490 });
  });

  it('gizli artırmada en yüksek veren alır, eşitlikte sırası gelen önde', () => {
    let s = act(rolled(fresh(), [1, 2]), 'a', { do: 'pass' });
    expect(rules.waiting(s)).toEqual(six);
    const step = rules.step(s);
    s = act(s, 'b', { do: 'bid', v: 70 });
    // Bir teklif, diğerlerinin aynı anda verdiği teklifi eskitmez.
    expect(rules.step(s)).toBe(step);
    expect(() => act(s, 'c', { do: 'bid', v: 1501 })).toThrow('paran yok');
    expect(() => act(s, 'c', { do: 'bid', v: 5 })).toThrow('en az');
    for (const [p, v] of [['c', 70], ['d', 0], ['e', 40], ['f', 20], ['a', 0]] as const) s = act(s, p, { do: 'bid', v });
    expect(s).toMatchObject({ phase: 'manage', own: { 3: 'b' }, cash: { b: 1430, c: 1500 }, bids: {} });
    expect(rules.waiting(s)).toEqual(['a']);
  });

  it('kira: takım, durak ve şebeke', () => {
    const s = fresh();
    give(s, 'b', 'Kars', 'Otogar', 'Elektrik');
    expect(rent(s, at('Kars'), [1, 2])).toBe(5);
    give(s, 'b', 'Van', 'Liman', 'Gar', 'Su');
    expect(rent(s, at('Kars'), [1, 2])).toBe(10);
    expect(rent(s, at('Gar'), [1, 2])).toBe(100);
    expect(rent(s, at('Su'), [1, 2])).toBe(30);
    s.houses[at('Kars')] = 1;
    expect(rent(s, at('Kars'), [1, 2])).toBe(25);
  });

  it('ev: üçlüden ikisi 2 eve, tamamı otele kadar; hep eşit', () => {
    let s = { ...fresh(), phase: 'manage' as const };
    give(s, 'a', 'Rize');
    expect(buildable(s, 'a')).toEqual([]);
    give(s, 'a', 'Samsun');
    s = act(s, 'a', { do: 'build', i: at('Rize') }) as typeof s;
    expect(buildable(s, 'a')).toEqual([at('Samsun')]);
    expect(sellable(s, at('Samsun'), 'a')).toBeNull();
    expect(tradable(s, 'a')).toEqual([]);
    for (const n of ['Samsun', 'Rize', 'Samsun']) s = act(s, 'a', { do: 'build', i: at(n) }) as typeof s;
    expect(buildable(s, 'a')).toEqual([]);
    give(s, 'a', 'Trabzon');
    expect(maxHouses(s, at('Rize'), 'a')).toBe(5);
    expect(buildable(s, 'a')).toEqual([at('Trabzon')]);
    give(s, 'a', 'Kars');
    expect(maxHouses(s, at('Kars'), 'a')).toBe(0);
  });

  it('çift atan yine oynar, üçüncü çift karda bırakır', () => {
    let s = fresh();
    s.cash.a = 5000;
    for (const d of [[1, 1], [2, 2]] as [number, number][]) {
      s = rolled(s, d);
      if (s.phase === 'buy') s = act(s, 'a', { do: 'buy' });
      if (s.phase === 'card') { s.card = CARDS.findIndex((c) => c.do === 50); s = act(s, 'a', { do: 'ok' }); }
      s = act(s, 'a', { do: 'end' });
      expect(current(s)).toBe('a');
    }
    s = rolled(s, [3, 3]);
    expect(s).toMatchObject({ pos: { a: STUCK }, snow: { a: 1 }, phase: 'manage' });
    expect(current(act(s, 'a', { do: 'end' }))).toBe('b');
  });

  it('karda kalan 50 ₺ ile, çiftle ya da üçüncü denemede çıkar', () => {
    const s = fresh();
    s.pos.a = STUCK; s.snow.a = 1;
    const paid = act(s, 'a', { do: 'tow' });
    expect(paid).toMatchObject({ cash: { a: 1450 }, phase: 'roll', snow: {} });
    expect(rolled(s, [2, 2])).toMatchObject({ pos: { a: STUCK + 4 }, doubles: 0 });
    const wait = rolled(s, [1, 2]);
    expect(wait).toMatchObject({ pos: { a: STUCK }, snow: { a: 2 }, phase: 'manage' });
    expect(rolled({ ...s, snow: { a: 3 } }, [1, 2])).toMatchObject({ pos: { a: STUCK + 3 }, snow: {} });
  });

  it('borcu yetmeyenin malı bozdurulur, yine yetmezse 500 ₺ ile döner', () => {
    const s = fresh();
    give(s, 'b', 'İstanbul', 'Ankara');
    s.houses[at('İstanbul')] = 1;
    give(s, 'a', 'Kars', 'Van');
    s.houses[at('Kars')] = 1;
    Object.assign(s, { phase: 'rent', cash: { ...s.cash, a: 100 } });
    s.pos.a = at('İstanbul');
    const paid = act(s, 'a', { do: 'ok' });
    // 100 + ev 25 + Kars 30 + Van 40 = 195, kira 160.
    expect(paid).toMatchObject({ cash: { a: 35, b: 1660 }, houses: { [at('İstanbul')]: 1 } });
    expect(owned(paid, 'a')).toEqual([]);
    const broke = act({ ...paid, phase: 'rent' }, 'a', { do: 'ok' });
    expect(broke.cash).toMatchObject({ a: 500, b: 1695 });
    expect(rules.waiting(broke)).toEqual(['a']);
  });

  it('takas: karşı taraf kabul edince el değiştirir', () => {
    let s: State = { ...fresh(), phase: 'manage' };
    give(s, 'a', 'Rize'); give(s, 'c', 'Gar');
    const offer = { to: 'c', give: [at('Rize')], take: [at('Gar')], cash: 60 };
    expect(offerProblem(s, 'a', { ...offer, cash: 1501 })).toMatch('paran yok');
    expect(offerProblem(s, 'a', { ...offer, take: [at('Su')] })).toBeTruthy();
    expect(offerProblem(s, 'a', { ...offer, give: [], take: [] })).toBeTruthy();
    s = act(s, 'a', { do: 'offer', offer });
    expect(rules.waiting(s)).toEqual(['c']);
    expect(act(s, 'c', { do: 'answer', yes: false })).toMatchObject({ phase: 'manage', own: { [at('Rize')]: 'a' }, cash: { a: 1500 } });
    s = act(s, 'c', { do: 'answer', yes: true });
    expect(s).toMatchObject({ phase: 'manage', own: { [at('Rize')]: 'c', [at('Gar')]: 'a' }, cash: { a: 1440, c: 1560 } });
    for (let k = 0; k < 2; k++) s = act(act(s, 'a', { do: 'offer', offer: { to: 'c', give: [], take: [at('Rize')], cash: 0 } }), 'c', { do: 'answer', yes: false });
    expect(() => act(s, 'a', { do: 'offer', offer: { to: 'c', give: [], take: [at('Rize')], cash: 0 } })).toThrow('en fazla');
  });

  it('tur sınırı dolunca biter; bitirme en az bir tur ister', () => {
    let s = fresh(['a', 'b'], '2');
    expect(s.limit).toBe(2);
    expect(rules.finish!(s)).toBeNull();
    const pass = () => { do s = rules.skip(s, rules.waiting(s)[0]!); while (s.phase !== 'roll' || s.doubles); };
    pass(); pass();
    expect(s.round).toBe(2);
    expect(rules.finish!(s)).toHaveLength(new Set(['a', 'b'].map((p) => worth(s, p))).size);
    pass(); 
    expect(rules.ranking(s)).toBeNull();
    pass();
    expect(rules.waiting(s)).toEqual([]);
    expect(rules.ranking(s)).toEqual(byWorth(s));
  });

  it('çıkarılan oyuncu sırayı kilitlemez, dönünce malı durur', () => {
    const s = fresh();
    give(s, 'b', 'Van');
    const rentDue = rolled(s, [1, 2]);
    expect(rentDue.phase).toBe('rent');
    const gone = rules.leave(rentDue, 'b');
    expect(gone.phase).toBe('manage');
    expect(current(rules.act(gone, 'a', { do: 'end' }))).toBe('c');
    expect(rules.leave(rentDue, 'a')).toMatchObject({ turn: 1, phase: 'roll' });
    let bid = act(rolled(fresh(['a', 'b', 'c']), [1, 2]), 'a', { do: 'pass' });
    bid = act(act(bid, 'a', { do: 'bid', v: 0 }), 'b', { do: 'bid', v: 20 });
    expect(rules.leave(bid, 'c')).toMatchObject({ phase: 'manage', own: { 3: 'b' } });
    expect(owned(rules.join(gone, 'b'), 'b')).toEqual([at('Van')]);
  });

  it('sırası gelmeyen ya da yanlış aşamada oynayan reddedilir', () => {
    const env = start(rules, six, '40');
    const s = JSON.parse(JSON.stringify(env.game)) as State;
    const other = six.find((p) => p !== current(s))!;
    expect(() => apply(rules, env, 1, 'x', { type: 'act', pid: other, step: rules.step(s), action: { do: 'roll' } })).toThrow();
    for (const a of [{ do: 'end' }, { do: 'buy' }, { do: 'ok' }, { do: 'tow' }, { do: 'bid', v: 10 }, { do: 'build', i: 1 }, { do: 'sell', i: 1 }, { do: 'answer', yes: true }] as Action[]) {
      expect(() => act(s, current(s), a), a.do).toThrow('yapılamaz');
    }
  });
});

// ---- Sanal oyuncular ----

function bot(s: State, pid: Pid): Action {
  const cash = s.cash[pid]!;
  const near = (i: number) => teamOf(i).some((k) => s.own[k] === pid);
  if (s.phase === 'auction') {
    const i = s.pos[current(s)]!;
    const v = Math.floor(TILES[i]!.price * (0.4 + Math.random() * 0.6) * (near(i) ? 1.4 : 1) / 10) * 10;
    return { do: 'bid', v: v >= 10 && v <= cash - 100 ? v : 0 };
  }
  if (s.phase === 'offer') return { do: 'answer', yes: Math.random() < 0.5 && !offerProblem(s, current(s), s.offer!) };
  if (s.phase === 'roll') return s.snow[pid] && cash > 400 ? { do: 'tow' } : { do: 'roll' };
  if (s.phase === 'buy') return cash >= TILES[s.pos[pid]!]!.price + (near(s.pos[pid]!) ? 0 : 100) ? { do: 'buy' } : { do: 'pass' };
  if (s.phase !== 'manage') return { do: 'ok' };
  const build = buildable(s, pid).at(-1);
  if (build !== undefined && cash - housePrice(build) > 200) return { do: 'build', i: build };
  if (Math.random() < 0.03) {
    const i = owned(s, pid).find((k) => sellable(s, k, pid));
    if (i !== undefined) return { do: 'sell', i };
  }
  if (Math.random() < 0.15) {
    const to = playing(s).filter((p) => p !== pid)[Math.floor(Math.random() * (playing(s).length - 1))]!;
    const offer = { to, give: tradable(s, pid).slice(0, Math.floor(Math.random() * 3)), take: tradable(s, to).slice(0, 1), cash: Math.floor(Math.random() * 200) - 100 };
    if (s.offers < 3 && !offerProblem(s, pid, offer)) return { do: 'offer', offer };
  }
  return { do: 'end' };
}

const table = ({ pos, cash, own, houses }: State): Table => structuredClone({ pos, cash, own, houses });

it('rastgele oyun: kilitlenmez, para tutar, olaylar tahtayı birebir üretir', () => {
  const FROM = Number(process.env.TOHUM ?? 1);
  const COUNT = Number(process.env.OYUN ?? 60);
  const stats: number[][] = [];
  let size = 0;
  let longest = 0;
  for (let g = 0; g < COUNT; g++) {
    vi.spyOn(Math, 'random').mockImplementation(seeded(g + FROM));
    const players = six.slice(0, 2 + (g % 5));
    let env = start(rules, players, g % 3 ? '25' : '40');
    let broke = 0;
    let n = 0;
    while (!env.ranking) {
      const s = env.game as State;
      const wait = rules.waiting(s);
      if (!wait.length) throw new Error(`oyun ${g}, hamle ${n}: beklenen yok`);
      const pid = wait[Math.floor(Math.random() * wait.length)]!;
      const dice = Math.random();
      let op: Op = { type: 'act', pid, step: rules.step(s), action: bot(s, pid) };
      if (dice < 0.03) op = { type: 'skip', pid, step: rules.step(s) };
      else if (dice < 0.033 && playing(s).length > 2) op = { type: 'leave', pid: playing(s)[0]! } as Op;
      else if (dice < 0.05 && env.out.length) op = { type: 'join', pid: env.out[0]! } as Op;
      env = apply(rules, env, n, `op${n}`, op);
      const next = env.game as State;
      const seen = s.log.at(-1)?.n ?? 0;
      const fresh = next.log.filter((e) => e.n > seen);
      const replay = table(s);
      for (const e of fresh) { applyEvent(replay, e); if (e.e === 'broke') broke++; }
      if (!isDeepStrictEqual(replay, table(next))) expect(replay, `oyun ${g}, hamle ${n}`).toEqual(table(next));
      if (!players.every((p) => Number.isInteger(next.cash[p]) && next.cash[p]! >= 0)) throw new Error('para');
      for (const [i, h] of Object.entries(next.houses)) {
        if (!next.own[+i] || h < 1 || h > maxHouses(next, +i, next.own[+i]!)) throw new Error('ev');
      }
      size = Math.max(size, JSON.stringify(next).length);
      longest = Math.max(longest, fresh.length);
      if (++n > 20_000) throw new Error('bitmiyor');
    }
    expect(env.ranking.flat().sort()).toEqual([...players].sort());
    stats.push([n, broke]);
  }
  expect(size).toBeLessThan(8000);
  expect(longest).toBeLessThan(12);
  if (process.env.OYUN) console.log('en büyük kayıt', size, 'en çok olay', longest, 'hamle ort.', stats.reduce((a, [n]) => a + n!, 0) / COUNT, 'batma ort.', stats.reduce((a, [, b]) => a + b!, 0) / COUNT);
}, 600_000);
