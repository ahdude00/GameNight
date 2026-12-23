import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Pid } from '../../core/types';
import { players } from '../../net/store';
import { Ornament } from '../../ui/Avatar';
import { Picture, ballOf } from './parts';
import type { Scene } from './playback';
import type { Cover, Stage } from './stage3d';
import type { Kind } from './world';

/** Yüzü askısız, tek başına bir SVG olarak yazar; 3B piyonların üstüne resim olur. */
function faceOf(pid: Pid): string {
  const box = document.createElement('div');
  render(<Ornament look={players.value[pid]?.avatar ?? 'a1'} ball={ballOf(pid)} size={192} />, box);
  const svg = box.querySelector('svg')!;
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svg.setAttribute('viewBox', '0 18 100 100');
  svg.setAttribute('height', '192');
  const text = svg.outerHTML;
  render(null, box);
  return text;
}

const RETRY_MS = 15_000;

/** 3B görünüm. Kütüphanesi yalnızca seçilince iner. Açılamazsa ya da üst üste düşerse `onFail` çağrılır. */
export function Board3d({ kind, scene, order, width, height, cover, wide, onTile, onFail }: {
  kind: Kind; scene: Scene; order: Pid[]; width: number; height: number; cover: Cover; wide: boolean; onTile(i: number): void; onFail(): void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [round, setRound] = useState(0);
  const latest = useRef({ onTile, onFail });
  latest.current = { onTile, onFail };
  const lostAt = useRef(-RETRY_MS);
  const who = order.join();

  useEffect(() => {
    let gone = false;
    let mine: Stage | null = null;
    const lost = () => {
      const t = performance.now();
      if (t - lostAt.current < RETRY_MS) latest.current.onFail();
      else { lostAt.current = t; setRound((r) => r + 1); }
    };
    void (async () => {
      try {
        const { openStage } = await import('./stage3d');
        const seats = order.map((pid) => ({ pid, ball: ballOf(pid), face: faceOf(pid) }));
        if (gone) return;
        mine = await openStage(box.current!, kind, seats, (i) => latest.current.onTile(i), lost);
        if (gone) mine.destroy(); else setStage(mine);
      } catch (e) {
        console.error(e);
        if (!gone) latest.current.onFail();
      }
    })();
    return () => { gone = true; mine?.destroy(); setStage(null); };
  }, [kind, who, round]);

  useEffect(() => { stage?.resize(width, height, cover); }, [stage, width, height, cover.left, cover.bottom]);
  useEffect(() => { stage?.overview(wide); }, [stage, wide]);
  useEffect(() => { stage?.show(scene); }, [stage, scene]);

  return (
    <div class="k-3d" data-kind={kind} data-ready={!!stage} role="img" aria-label="Üç boyutlu tahta. Bir kareye dokununca bilgisi açılır.">
      <div ref={box} />
      {!stage && <div class="k-load"><Picture art={kind === 'kure' ? 'kar' : 'istanbul'} size={80} />Hazırlanıyor</div>}
    </div>
  );
}
