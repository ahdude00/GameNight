import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import { players } from '../net/store';
import type { Pid } from '../core/types';
import { jobs } from './jobs';

export type Mood = 'mutlu' | 'saskin' | 'uzgun';

export interface Look {
  /** Seçim ekranında altında yazan ad. */
  name?: string;
  skin: string; hair: string; top: string; back: string; front: string;
  beard?: string; glasses?: boolean; hat?: boolean; lashes?: boolean;
  /** Boynun üstüne gelen kıyafet, saçın üstüne gelen aksesuar ve öndeki eşya. */
  wear?: ComponentChildren; gear?: ComponentChildren; prop?: ComponentChildren;
}

/** Önce arkadaş grubunun meslekleri, sonra genel yüzler. */
export const looks: Record<string, Look> = {
  ...jobs,
  a1: { skin: '#F3C7A4', hair: '#4A2A1C', top: '#FFF4E2', back: 'M26 62 C24 36 38 29 50 29 C62 29 76 36 74 62 L79 98 C66 104 34 104 21 98 Z', front: 'M29 61 C27 43 38 35 50 35 C62 35 73 43 71 61 C66 53 60 49 55 45 C48 52 38 54 29 61 Z' },
  a2: { skin: '#F7D3B8', hair: '#A5431F', top: '#0F3B33', back: 'M50 28 a12 12 0 0 1 18 6 a11 11 0 0 1 9 17 a11 11 0 0 1 2 18 a10 10 0 0 1 -9 14 a10 10 0 0 1 -12 4 L42 87 a10 10 0 0 1 -12 -4 a10 10 0 0 1 -9 -14 a11 11 0 0 1 2 -18 a11 11 0 0 1 9 -17 a12 12 0 0 1 18 -6 Z', front: 'M29 59 a8 8 0 0 1 4 -14 a9 9 0 0 1 14 -8 a9 9 0 0 1 14 2 a9 9 0 0 1 10 20 C67 54 63 50 58 48 C50 54 40 52 29 59 Z' },
  a3: { skin: '#E9B48C', hair: '#1E1A22', top: '#C21F30', glasses: true, back: 'M39 30 a11 11 0 1 1 22 0 C70 34 75 44 73 64 C73 72 70 75 68 75 L32 75 C30 75 27 72 27 64 C25 44 30 34 39 30 Z', front: 'M29 63 C27 44 38 36 50 36 C62 36 73 44 71 63 C66 57 57 52 50 42 C43 52 34 57 29 63 Z' },
  b1: { skin: '#EDBE97', hair: '#33211A', top: '#FFC857', beard: 'M29 66 C30 88 40 93 50 93 C60 93 70 88 71 66 C68 74 63 74 58 73 C54 71 46 71 42 73 C37 74 32 74 29 66 Z', back: 'M28 62 C25 40 36 32 50 32 C64 32 75 40 72 62 Z', front: 'M29 57 C26 39 40 29 55 31 C68 33 74 43 71 57 C68 50 64 47 58 46 C48 48 40 46 34 48 C31 51 30 53 29 57 Z' },
  b2: { skin: '#C98F66', hair: '#17131A', top: '#F1F5F3', back: 'M28 62 C24 40 36 31 50 31 C64 31 76 40 72 62 Z', front: 'M29 57 a7 7 0 0 1 0 -11 a8 8 0 0 1 9 -10 a8 8 0 0 1 12 -5 a8 8 0 0 1 13 4 a8 8 0 0 1 8 10 a7 7 0 0 1 0 12 C68 52 65 49 60 49 C54 51 46 51 40 49 C35 49 32 52 29 57 Z' },
  b3: { skin: '#F6CDB0', hair: '#B98A4A', top: '#2B4C7E', hat: true, back: 'M28 66 C26 44 36 34 50 34 C64 34 74 44 72 66 Z', front: 'M29 60 L31 52 L69 52 L71 60 L68 57 L32 57 Z' },
};

export const balls = ['#D8344A', '#F0953A', '#79BBD0', '#2F8F6E', '#8A5AA6', '#E7D3A6', '#4C7BD9', '#E58FB1', '#9BB84A', '#B5653A'];

const moods = {
  mutlu: { mouth: 'M41 75 Q50 86 59 75 Z', fill: '#6B1A22', line: 'none', left: 'M37 57 Q41 54 45 56', right: 'M55 56 Q59 54 63 57', eye: 2.7 },
  saskin: { mouth: 'M46 79 a4 5 0 1 0 8 0 a4 5 0 1 0 -8 0 Z', fill: '#6B1A22', line: 'none', left: 'M36 53 Q41 49 46 53', right: 'M54 53 Q59 49 64 53', eye: 3.6 },
  uzgun: { mouth: 'M43 81 Q50 74 57 81', fill: 'none', line: '#6B1A22', left: 'M37 58 L45 54', right: 'M55 54 L63 58', eye: 2.5 },
};

/** 100x118'lik yüzün üstüne oturan maske. */
export const MaskPath = () => <path d="M27 58 Q50 52 73 58 Q74 74 61 74 Q54 74 50 68 Q46 74 39 74 Q26 74 27 58 Z M36 64 a5 3.500 0 1 0 10 0 a5 3.500 0 1 0 -10 0 Z M54 64 a5 3.500 0 1 0 10 0 a5 3.500 0 1 0 -10 0 Z" fill="#050B0A" stroke="#FFC857" stroke-width="1.500" fill-rule="evenodd" />;

/** Yılbaşı süsü biçiminde yüz. `lit`: kişi şu an ekrana bakıyor. */
export function Ornament({ look, ball, size, lit = true, mood = 'mutlu', mask = false }: { look: string; ball: string; size: number; lit?: boolean; mood?: Mood; mask?: boolean }) {
  const clip = useId().replace(/[^\w-]/g, '');
  const p = looks[look] ?? looks.a1!;
  const m = moods[mood];
  const cap = lit ? '#FFC857' : '#8FA39C';
  return (
    <svg aria-hidden="true" class="ornament" width={size} height={Math.round(size * 1.18)} viewBox="0 0 100 118">
      <defs><clipPath id={clip}><circle cx="50" cy="68" r="48" /></clipPath></defs>
      <path d="M44 9 a6 6 0 1 1 12 0" fill="none" stroke={cap} stroke-width="3" />
      <rect x="38" y="10" width="24" height="13" rx="3" fill={cap} />
      <circle cx="50" cy="68" r="48" fill={lit ? ball : '#587068'} />
      <g clip-path={`url(#${clip})`} opacity={lit ? 1 : 0.42}>
        <path d={p.back} fill={p.hair} />
        <path d="M12 118 C14 98 34 94 50 94 C66 94 86 98 88 118 Z" fill={p.top} />
        <path d="M42 82 h16 v13 a8 6 0 0 1 -16 0 Z" fill={p.skin} />
        {p.wear}
        <ellipse cx="50" cy="66" rx="21" ry="24" fill={p.skin} />
        {p.beard && <path d={p.beard} fill={p.hair} />}
        <g fill="#E2574C" opacity="0.3"><ellipse cx="36" cy="72" rx="4" ry="2.6" /><ellipse cx="64" cy="72" rx="4" ry="2.6" /></g>
        <g fill="#1B1416"><circle cx="41" cy="64" r={m.eye} /><circle cx="59" cy="64" r={m.eye} /></g>
        <g fill="#fff"><circle cx="42" cy="63" r="0.9" /><circle cx="60" cy="63" r="0.9" /></g>
        {p.lashes && <path d="M38.600 63.400 l-3 -.7 M39 62 l-2.500 -1.800 M61.400 63.400 l3 -.7 M61 62 l2.500 -1.800" stroke="#1B1416" stroke-width="1.200" stroke-linecap="round" />}
        <g fill="none" stroke={p.hair} stroke-width={p.lashes ? 1.7 : 2.2} stroke-linecap="round" transform={p.lashes ? 'translate(0 -1.8)' : undefined}><path d={m.left} /><path d={m.right} /></g>
        <path d={m.mouth} fill={m.fill} stroke={p.beard && m.line !== 'none' ? '#F3D9C6' : m.line} stroke-width="2.6" stroke-linecap="round" />
        <path d={p.front} fill={p.hair} />
        {p.hat && <><circle cx="50" cy="29" r="6" fill="#F1F5F3" /><path d="M28 52 C26 38 38 31 50 31 C62 31 74 38 72 52 Z" fill="#C21F30" /><rect x="26" y="47" width="48" height="9" rx="4.5" fill="#F1F5F3" /></>}
        {p.glasses && <g fill="none" stroke="#1E1A22" stroke-width="2"><circle cx="41" cy="64" r="7.5" /><circle cx="59" cy="64" r="7.5" /><path d="M48.500 63 h3" /></g>}
        {p.gear}
        {mask && <MaskPath />}
        {p.prop}
      </g>
      <path d="M13 58 A39 39 0 0 1 33 33" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity={lit ? 0.55 : 0.15} />
    </svg>
  );
}

export function Avatar({ pid, ...rest }: { pid: Pid; size: number; lit?: boolean; mood?: Mood }) {
  const p = players.value[pid];
  return <Ornament look={p?.avatar ?? 'a1'} ball={p?.ball ?? balls[0]!} {...rest} />;
}
