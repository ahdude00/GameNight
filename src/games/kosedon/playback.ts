import { useEffect, useRef, useState } from 'preact/hooks';
import type { Pid } from '../../core/types';
import { N } from './board';
import { applyEvent, type Event, type State, type Table } from './rules';

export interface Scene extends Table {
  turn: Pid;
  dice: readonly [number, number];
  spin: number;
  /** Oynatılan ya da en son oynatılmış olay. */
  now: Event | undefined;
  gains: Record<Pid, number>;
  busy: boolean;
}

const table = ({ pos, cash, own, houses }: Table): Table => structuredClone({ pos, cash, own, houses });
const settled = (s: State, spin: number): Scene => ({ ...table(s), turn: s.players[s.turn]!, dice: s.dice, spin, now: s.log.at(-1), gains: {}, busy: false });
const lastOf = (s: State) => s.log.at(-1)?.n ?? 0;
const PAUSE: Record<Event['e'], number> = {
  turn: 350, dice: 1000, move: 250, jump: 700, salary: 700, buy: 700, auction: 2800, rent: 1100, pay: 900, card: 300, win: 900,
  each: 1000, snow: 600, build: 600, sell: 600, offer: 300, trade: 1300, refuse: 1300, broke: 1600,
};
const STEP = 170;

/**
 * Ekrandaki tahta gerçek durumun gerisinden gelir ve olayları sırayla oynatır.
 * Ekran yeni açıldıysa, geri alındıysa ya da olaylar eksikse doğrudan son hâle geçer.
 */
export function usePlayback(state: State): Scene {
  const [scene, setScene] = useState<Scene>(() => settled(state, 0));
  const live = useRef({ state, n: lastOf(state), scene, playing: false, dead: false });
  live.current.state = state;

  useEffect(() => {
    const r = live.current;
    r.dead = false;
    const show = (patch: Partial<Scene>) => { r.scene = { ...r.scene, ...patch }; setScene(r.scene); };
    const snap = () => { r.n = lastOf(r.state); r.scene = settled(r.state, r.scene.spin); setScene(r.scene); };
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const play = async () => {
      r.playing = true;
      for (;;) {
        const { log } = r.state;
        const next = log.find((e) => e.n > r.n);
        if (!next || next.n !== r.n + 1 || document.visibilityState === 'hidden') break;
        const left = lastOf(r.state) - r.n;
        const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms * (still ? 0.4 : left > 12 ? 0.35 : 1)));
        r.n = next.n;
        const before = r.scene.cash;
        const t = table(r.scene);
        applyEvent(t, next);
        const gains = Object.fromEntries(Object.keys(t.cash).map((p) => [p, t.cash[p]! - before[p]!]).filter(([, v]) => v));
        const patch: Partial<Scene> = { now: next, gains, busy: true };
        if (next.e === 'turn') patch.turn = next.p;
        if (next.e === 'dice') { patch.dice = next.d; patch.spin = r.scene.spin + 1; }
        if (next.e === 'move' && !still) {
          for (let k = 1; k <= next.steps && !r.dead; k++) {
            show({ ...patch, pos: { ...r.scene.pos, [next.p]: (next.from + k) % N } });
            await wait(STEP);
          }
        } else show({ ...t, ...patch });
        await wait(PAUSE[next.e]);
        if (r.dead) return;
      }
      r.playing = false;
      snap();
    };

    // Oynatma sürerken gelen hamle sıraya kendiliğinden girer.
    if (!r.playing) { if (lastOf(state) !== r.n) void play(); else snap(); }
  }, [state]);

  useEffect(() => () => { live.current.dead = true; live.current.playing = false; }, []);
  return scene;
}
