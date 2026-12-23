import { players } from '../../net/store';
import type { Pid } from '../../core/types';
import { Ornament, balls } from '../../ui/Avatar';
import { ICON } from './art';
import { HOTEL, TILES } from './board';

export const lira = (n: number) => `${n.toLocaleString('tr-TR')} ₺`;
export const ballOf = (pid: Pid) => players.value[pid]?.ball ?? balls[0]!;

export const Picture = ({ art, size = 64 }: { art: string; size?: number }) => (
  <svg viewBox="0 -2 64 64" width={size} height={size} aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICON[art] ?? '' }} />
);
export const TilePicture = ({ i, size }: { i: number; size?: number }) => <Picture art={TILES[i]!.art} size={size} />;

/** Süs askısı olmayan, yuvarlak yüz: piyon ve tapu sahibi. Boyutu taşıyıcının `--z` değeridir. */
export const Face = ({ pid }: { pid: Pid }) => (
  <span class="k-face"><Ornament look={players.value[pid]?.avatar ?? 'a1'} ball={ballOf(pid)} size={100} /></span>
);

const House = () => <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h14v9H3Z" fill="#1F8A6C" /><path d="M0 11 10 1 20 11Z" fill="#fff" /><path d="M8 13h4v6H8z" fill="#FFD977" /></svg>;
const Hotel = () => <svg viewBox="0 0 20 20" class="k-hotel" aria-hidden="true"><path d="M3 19V5h14v14Z" fill="#C21F30" /><path d="M2 5 10 0 18 5Z" fill="#fff" /><path d="M6 8h2v3H6zM12 8h2v3h-2zM6 13h2v3H6zM12 13h2v3h-2z" fill="#FFD977" /></svg>;
export const Houses = ({ n }: { n: number }) => n === HOTEL ? <Hotel /> : <>{Array.from({ length: n }, (_, k) => <House key={k} />)}</>;

const SPOTS = [[], [5], [1, 9], [1, 5, 9], [1, 3, 7, 9], [1, 3, 5, 7, 9], [1, 4, 7, 3, 6, 9]];
const TO_FRONT = ['', '', 'rotateY(-90deg)', 'rotateX(90deg)', 'rotateX(-90deg)', 'rotateY(90deg)', 'rotateX(180deg)'];
const SIDE = ['', '', 'rotateY(90deg)', 'rotateX(-90deg)', 'rotateX(90deg)', 'rotateY(-90deg)', 'rotateX(180deg)'];
/** Sonuç oyundan gelir; küp yalnızca o yüze döner. `spin` her atışta artar. */
export const Dice = ({ d, spin }: { d: readonly [number, number]; spin: number }) => (
  <div class="k-dice" aria-hidden="true">
    {d.map((v, k) => (
      <div key={k} class="k-die" style={{ transform: `rotateX(${-18 + 720 * spin}deg) rotateY(${18 + 720 * spin * (k ? 1 : -1)}deg) ${TO_FRONT[v]}` }}>
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <span key={n} style={{ transform: `${SIDE[n]} translateZ(calc(var(--d) / 2))` }}>
            {SPOTS[n]!.map((s) => <u key={s} style={{ gridArea: `${Math.ceil(s / 3)} / ${((s - 1) % 3) + 1}` }} />)}
          </span>
        ))}
      </div>
    ))}
  </div>
);

export const Cube = () => <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7Z" /><path d="M3.5 7 12 11.5 20.5 7M12 11.5v10" /></svg>;

/** Ortadaki boşluğun gece manzarası. */
export const Night = () => (
  <svg class="k-night" viewBox="0 0 300 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <circle cx="236" cy="62" r="24" fill="#FFE3A0" /><circle cx="226" cy="55" r="22" fill="#0D332B" />
    {[[30, 40], [70, 90], [120, 34], [160, 104], [200, 130], [270, 120], [44, 150], [100, 160], [252, 180]].map(([x, y], i) => <circle key={x} cx={x} cy={y} r={1 + (i % 3) * 0.5} fill="#CFE6DD" />)}
    <path d="M0 210 Q60 150 120 196 T230 180 T300 200 V420 H0 Z" fill="#134237" /><path d="M0 250 Q80 205 160 240 T300 232 V420 H0 Z" fill="#185145" />
    {[[34, 218], [62, 226], [214, 220], [246, 214], [274, 222]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><path d="M-13 26 0-14 13 26Z" fill="#0F3B33" /><path d="M-5 1 0-14 5 1Z" fill="#3B7566" /></g>)}
  </svg>
);
