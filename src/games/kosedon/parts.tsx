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

/** Ortadaki boşluğun gece manzarası: ay, karlı dağlar ve ışıkları yanan köy. Alt yarısı yazılar okunsun diye sakindir. Hareket etmez, pil harcamaz. */
const STARS = [[30, 40, 1.2], [70, 90, 0.9], [120, 34, 1.4], [160, 84, 0.8], [196, 118, 1], [272, 112, 1.2], [44, 130, 0.8], [100, 128, 1], [18, 84, 0.7], [142, 22, 0.8], [180, 52, 1], [92, 58, 0.7], [286, 150, 0.8], [54, 18, 0.9]] as const;
const HOMES = [[58, 229, 1, '#8A4A3C'], [92, 238, 1.15, '#5F6F86'], [176, 236, 1.1, '#8C5A3A'], [208, 227, 0.95, '#56707A'], [250, 233, 1.05, '#87503F']] as const;
const PINES = [[16, 238, 1.35], [36, 246, 1], [122, 246, 1.1], [146, 250, 0.85], [230, 246, 0.9], [278, 242, 1.4]] as const;
export const Night = () => (
  <svg class="k-night" viewBox="0 0 300 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="kn-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#071E24" /><stop offset=".34" stop-color="#0F3F43" /><stop offset=".56" stop-color="#2A6A62" /></linearGradient>
      <radialGradient id="kn-moon"><stop offset="0" stop-color="#FFE9B8" stop-opacity=".55" /><stop offset=".35" stop-color="#FFE3A0" stop-opacity=".16" /><stop offset="1" stop-color="#FFE3A0" stop-opacity="0" /></radialGradient>
      <linearGradient id="kn-far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6FA7A3" /><stop offset="1" stop-color="#2C6A64" /></linearGradient>
      <linearGradient id="kn-snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9CC9C4" /><stop offset=".22" stop-color="#3F7F77" /><stop offset=".6" stop-color="#174A40" /><stop offset="1" stop-color="#0F382F" /></linearGradient>
      <linearGradient id="kn-near" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2F7468" /><stop offset=".3" stop-color="#18503F" /><stop offset="1" stop-color="#0F382F" /></linearGradient>
      <radialGradient id="kn-lamp"><stop offset="0" stop-color="#FFC96B" stop-opacity=".6" /><stop offset="1" stop-color="#FFC96B" stop-opacity="0" /></radialGradient>
    </defs>
    <rect y="-600" width="300" height="1020" fill="#071E24" /><rect width="300" height="420" fill="url(#kn-sky)" />
    <circle cx="222" cy="66" r="86" fill="url(#kn-moon)" />
    <path d="M222 42a24 24 0 1 0 22 34a20 20 0 0 1-22-34Z" fill="#FFE9B8" />
    {STARS.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#DDF1EC" opacity={0.5 + r / 3} />)}
    <path d="M0 214 34 168 58 192 96 142 132 188 158 164 196 206 232 154 266 190 300 166V300H0Z" fill="url(#kn-far)" />
    <path d="M96 142 110 160 102 158 96 165 89 157 82 161ZM232 154 245 168 238 167 232 174 225 166 218 171ZM34 168 43 177 37 176 32 181 27 178Z" fill="#E9F6F3" opacity=".85" />
    <path d="M0 222Q60 196 120 222T230 214T300 222V420H0Z" fill="url(#kn-snow)" />
    {HOMES.map(([x, y, s, wall]) => (
      <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
        <circle cy="-5" r="24" fill="url(#kn-lamp)" /><path d="M-10 0V-11H10V0Z" fill={wall} /><path d="M5-19h4v8H5Z" fill="#4A2F28" /><path d="M-14-10 0-22 14-10Z" fill="#F4FBFA" /><path d="M-14-10 0-22-3-10Z" fill="#C9E0DE" />
        <path d="M-7-8h5v5h-5ZM2-8h5v5H2Z" fill="#FFD977" />
      </g>
    ))}
    {PINES.map(([x, y, s]) => (
      <g key={x} transform={`translate(${x} ${y}) scale(${s})`}><path d="M-1.500 0h3v4h-3Z" fill="#3B2D28" /><path d="M-12 1 0-14 12 1ZM-10-7 0-21 10-7ZM-7-15 0-28 7-15Z" fill="#1B5A48" /><path d="M-7-15 0-28 0-15-3-13ZM-10-7-3-13 0-8-4-5ZM-12 1-4-5 0 0-5 3Z" fill="#D5ECE8" opacity=".75" /></g>
    ))}
    {Array.from({ length: 26 }, (_, i) => <circle key={i} cx={(i * 47 + 13) % 300} cy={(i * 71 + 30) % 236} r={0.9 + (i % 3) * 0.55} fill="#fff" opacity={0.35 + (i % 4) * 0.12} />)}
    <path d="M0 256Q80 232 160 252T300 246V420H0Z" fill="url(#kn-near)" />
  </svg>
);
