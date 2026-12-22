import { describe, expect, it } from 'vitest';
import { apply, inGame, start, undo, waiting, type Envelope, type Op } from '../../src/core/engine';
import { isHere } from '../../src/core/presence';
import { badges, score, standings } from '../../src/core/scores';
import { RuleError, StaleError, type GameResult } from '../../src/core/types';
import { rules } from '../fixtures/test-game';

const P = ['a', 'b', 'c'];
let n = 0;
const go = (env: Envelope, op: Op, rev = 1) => apply(rules, env, rev, `op${n++}`, op);
const add = (env: Envelope, pid: string, v = 1) => go(env, { type: 'act', pid, step: rules.step(env.game), action: { add: v } });

describe('motor', () => {
  it('yalnızca hamlesi gereken kişiyi bekler', () => {
    let env = start(rules, P);
    expect(waiting(rules, env)).toEqual(['a']);
    env = add(env, 'a');
    expect(waiting(rules, env)).toEqual(['b']);
  });

  it('sırası olmayanın ve eski ekrana göre yapılan hamleyi yok sayar', () => {
    const env = start(rules, P);
    expect(() => add(env, 'b')).toThrow(StaleError);
    const next = add(env, 'a');
    expect(() => go(next, { type: 'act', pid: 'b', step: 'turn:a', action: { add: 1 } })).toThrow(StaleError);
    expect(() => go(next, { type: 'skip', pid: 'a', step: 'turn:a' })).toThrow(StaleError);
  });

  it('kurala uymayan hamleyi reddeder ve kaydı bozmaz', () => {
    const env = start(rules, P);
    const before = JSON.stringify(env);
    expect(() => add(env, 'a', 99)).toThrow(RuleError);
    expect(JSON.stringify(env)).toBe(before);
  });

  it('pas geçer, çıkarır ve geri alır', () => {
    let env = go(start(rules, P), { type: 'skip', pid: 'a', step: 'turn:a' });
    expect(waiting(rules, env)).toEqual(['b']);
    env = go(env, { type: 'leave', pid: 'b' });
    expect(waiting(rules, env)).toEqual(['c']);
    expect(inGame(env)).toEqual(['a', 'c']);
    expect(() => go(env, { type: 'leave', pid: 'a' })).toThrow(RuleError);
    env = go(env, { type: 'join', pid: 'b' });
    expect(inGame(env)).toEqual(['a', 'b', 'c']);
  });

  it('art arda geri alır; geri alınan hamlenin kimliği hatırlanır', () => {
    const s0 = start(rules, P);
    const s1 = apply(rules, s0, 1, 'x1', { type: 'act', pid: 'a', step: 'turn:a', action: { add: 1 } });
    const s2 = apply(rules, s1, 2, 'x2', { type: 'act', pid: 'b', step: 'turn:b', action: { add: 2 } });
    const history: Record<number, Envelope> = { 1: s0, 2: s1 };
    const u1 = undo(s2, history[s2.undoTo!]!, 'u1');
    expect(u1.game).toEqual(s1.game);
    expect(u1.acts).toContain('x2');
    const u2 = undo(u1, history[u1.undoTo!]!, 'u2');
    expect(u2.game).toEqual(s0.game);
    expect(u2.undoTo).toBeNull();
    expect(u2.epoch).toBe(2);
  });

  it('bitince sıralar, sonrasında hamle kabul etmez, baştan başlatılabilir', () => {
    let env = start(rules, P);
    env = add(add(add(env, 'a', 1), 'b', 5), 'c', 1);
    for (const p of P) env = go(env, { type: 'act', pid: p, step: 'all', action: { press: true } });
    expect(env.ranking).toEqual([['b'], ['a', 'c']]);
    expect(waiting(rules, env)).toEqual([]);
    expect(() => go(env, { type: 'leave', pid: 'a' })).toThrow(StaleError);
    const again = go(env, { type: 'restart' }, 7);
    expect(again.ranking).toBeNull();
    expect(again.undoTo).toBe(7);
  });
});

describe('puan', () => {
  const result = (at: number, ranking: string[][]): GameResult => ({ game: 'g', at, ...score(ranking) });
  it('eşitlere aynı puanı verir', () => {
    expect(score([['a', 'b'], ['c']])).toEqual({ points: { a: 10, b: 10, c: 5 }, place: { a: 1, b: 1, c: 3 } });
  });
  it('10 kişide herkes puan alır', () => {
    expect(Object.values(score([...'abcdefghij'].map((p) => [p])).points)).toEqual([10, 7, 5, 3, 2, 1, 1, 1, 1, 1]);
  });
  it('sıralamayı ve başarıları sonuçlardan hesaplar', () => {
    const list = [1, 2, 3].map((t) => result(t, [['a'], ['b'], ['c']]));
    expect(standings(P, list).map((r) => [r.pid, r.points, r.place])).toEqual([['a', 30, 1], ['b', 21, 2], ['c', 15, 3]]);
    expect(badges(P, list).map((b) => [b.id, b.pids])).toEqual([['winner', ['a']], ['streak', ['a']]]);
    expect(badges(P, list.slice(1)).map((b) => b.id)).toEqual(['winner']);
  });
});

it('kilitli, kopmuş ve hiç gelmemiş kişi aynı görünür: burada değil', () => {
  expect(isHere({ x: { at: 100_000, visible: true } }, 105_000)).toBe(true);
  expect(isHere({ x: { at: 100_000, visible: false } }, 105_000)).toBe(false);
  expect(isHere({ x: { at: 100_000, visible: true } }, 130_000)).toBe(false);
  expect(isHere(undefined, 0)).toBe(false);
  expect(isHere({ eski: { at: 0, visible: true }, yeni: { at: 100_000, visible: true } }, 101_000)).toBe(true);
});
