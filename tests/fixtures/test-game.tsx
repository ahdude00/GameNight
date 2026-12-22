import { RuleError, type GameCard, type GameRules, type GameViewProps, type Pid } from '../../src/core/types';

/**
 * Altyapıyı sınayan iki aşamalı deneme oyunu.
 * 1) Sırayla: herkes birer sayı ekler (sıralı hamle, süreli).
 * 2) Hep birlikte: herkes aynı anda bir kez basar (eşzamanlı hamle).
 */
interface S { players: Pid[]; phase: 'turn' | 'all' | 'done'; turn: number; sum: Record<Pid, number>; pressed: Pid[] }
type A = { add: number } | { press: true };

const advance = (s: S): S => {
  if (s.phase === 'turn' && s.turn >= s.players.length) s.phase = 'all';
  if (s.phase === 'all' && s.players.every((p) => s.pressed.includes(p))) s.phase = 'done';
  return s;
};

export const rules: GameRules<S, A> = {
  start: (players) => ({ players, phase: 'turn', turn: 0, sum: Object.fromEntries(players.map((p) => [p, 0])), pressed: [] }),
  waiting: (s) => s.phase === 'turn' ? [s.players[s.turn]!] : s.phase === 'all' ? s.players.filter((p) => !s.pressed.includes(p)) : [],
  step: (s) => s.phase === 'turn' ? `turn:${s.players[s.turn]}` : s.phase,
  seconds: (s) => s.phase === 'turn' ? Number(globalThis.localStorage?.getItem('gn.testSeconds') ?? 60) : null,
  act(old, pid, a) {
    const s = structuredClone(old);
    if ('add' in a) {
      if (s.phase !== 'turn' || a.add < 1 || a.add > 9) throw new RuleError('1 ile 9 arası olmalı');
      s.sum[pid]! += a.add; s.turn++;
    } else {
      if (s.phase !== 'all') throw new RuleError('Şimdi basılmaz');
      s.sum[pid]! += 1; s.pressed.push(pid);
    }
    return advance(s);
  },
  skip(old, pid) {
    const s = structuredClone(old);
    if (s.phase === 'turn') s.turn++; else s.pressed.push(pid);
    return advance(s);
  },
  leave(old, pid) {
    const s = structuredClone(old);
    const i = s.players.indexOf(pid);
    s.players.splice(i, 1);
    if (i < s.turn) s.turn--;
    return advance(s);
  },
  join(old, pid) {
    const s = structuredClone(old);
    s.players.push(pid);
    if (s.phase !== 'turn') s.pressed.push(pid);
    return s;
  },
  ranking(s) {
    if (s.phase !== 'done') return null;
    const totals = [...new Set(s.players.map((p) => s.sum[p]!))].sort((a, b) => b - a);
    return totals.map((t) => s.players.filter((p) => s.sum[p] === t));
  },
};

function View({ state, me, canAct, act }: GameViewProps<S, A>) {
  return (
    <div style={{ padding: '20px' }}>
      <p data-testid="phase">{state.phase}</p>
      <p data-testid="sum">{state.players.map((p) => state.sum[p]).join(',')}</p>
      {state.phase === 'turn' && <button class="btn gold" disabled={!canAct} onClick={() => act({ add: state.players.indexOf(me) + 1 })}>Ekle</button>}
      {state.phase === 'all' && <button class="btn gold" disabled={!canAct} onClick={() => act({ press: true })}>Bas</button>}
    </div>
  );
}

export const testGame: GameCard = {
  id: 'test', name: 'Deneme', color: '#17594B', ink: '#FFFFFF', min: 2, max: 10,
  load: async () => ({ rules, View }),
};
