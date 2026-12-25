import type { JSX } from 'preact';
import type { Rank } from './rules';

export const rankName: Record<Rank, string> = { K: 'Papaz', Q: 'Kız', A: 'As', J: 'Joker' };
const ink: Record<Rank, string> = { K: '#1E5B86', Q: '#C21F30', A: '#0F3B33', J: '#7A4A9C' };
const shapes: Record<Rank, JSX.Element> = {
  K: <><path d="M8 44 4 16l14 11L30 8l12 19 14-11-4 28Z" /><rect x="8" y="48" width="44" height="7" rx="3" /><circle cx="4" cy="13" r="4" /><circle cx="30" cy="5" r="4" /><circle cx="56" cy="13" r="4" /></>,
  Q: <path d="M30 56C10 42 3 32 3 21A14 14 0 0 1 30 15 14 14 0 0 1 57 21C57 32 50 42 30 56Z" />,
  A: <path d="M30 3l8 17 19 2-14 13 4 19-17-9-17 9 4-19L3 22l19-2Z" />,
  J: <><path d="M10 42C10 28 6 22 0 20 10 8 22 12 30 28 38 12 50 8 60 20 54 22 50 28 50 42Z" /><rect x="8" y="46" width="44" height="8" rx="4" /><circle cx="3" cy="23" r="5" /><circle cx="57" cy="23" r="5" /></>,
};

export const Symbol = ({ rank }: { rank: Rank }) => <svg aria-hidden="true" viewBox="-3 0 66 60" fill={ink[rank]}>{shapes[rank]}</svg>;
export const Face = ({ rank }: { rank: Rank }) => (
  <span class="yb-face" style={{ color: ink[rank] }}><b>{rankName[rank]}</b><Symbol rank={rank} /></span>
);
export const Back = () => (
  <span class="yb-back"><svg aria-hidden="true" viewBox="-30 -30 60 60" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round">
    {[0, 60, 120, 180, 240, 300].map((a) => <path key={a} transform={`rotate(${a})`} d="M0 0V-24M0-14l-6-5M0-14l6-5" />)}
  </svg></span>
);

/** Altındaki bardağı gizleyen kırmızı kupa. */
const Cup = () => (
  <g class="yb-cup"><path d="M12 14h56l-7 74a6 6 0 0 1-6 5H25a6 6 0 0 1-6-5Z" fill="#C21F30" /><path d="M54 14h14l-7 74a6 6 0 0 1-6 5h-9Z" fill="#9B1524" />
    <rect x="8" y="7" width="64" height="12" rx="6" fill="#F1F5F3" /><path d="M17 58h46l-1 11H18Z" fill="#F1F5F3" opacity=".9" /></g>
);
/** Shot bardağı: dolu ya da boş. `state`: kapalı, şimdi açılan, önceden açılan. */
export function Glass({ full, state }: { full: boolean; state: 'kapali' | 'yeni' | 'acik' }) {
  return (
    <svg aria-hidden="true" class="yb-glass" data-state={state} viewBox="0 0 80 100">
      {state !== 'kapali' && <g>
        {full && <path d="M22 50h36l-4 38H26Z" fill="#F0953A" />}{full && <path d="M22 50h36l-.6 6H22.600Z" fill="#FFC857" />}
        <path d="M18 38h44l-6 54a3 3 0 0 1-3 3H27a3 3 0 0 1-3-3Z" fill="#fff" fill-opacity=".14" stroke="#D6E4DF" stroke-width="3.500" /><path d="M27 86h26" stroke="#D6E4DF" stroke-width="5" />
      </g>}
      {state !== 'acik' && <Cup />}
    </svg>
  );
}
