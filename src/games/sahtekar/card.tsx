import type { GameCard } from '../../core/types';
import { Ornament } from '../../ui/Avatar';

const Playing = ({ x, turn }: { x: number; turn: number }) => (
  <g transform={`rotate(${turn} ${x + 40} 110)`}>
    <rect x={x} y="52" width="80" height="112" rx="12" fill="#fff" /><rect x={x + 8} y="60" width="64" height="96" rx="7" fill="#C21F30" />
  </g>
);

const Art = () => (
  <svg aria-hidden="true" viewBox="0 0 240 180">
    <path d="M0 12 Q120 46 240 12" fill="none" stroke="#7FB3A5" stroke-width="2" />
    {Array.from({ length: 10 }, (_, i) => {
      const x = 12 + i * 24;
      return <circle key={i} cx={x} cy={18 + 68 * (x / 240) * (1 - x / 240)} r="5" fill="#FFC857" />;
    })}
    <Playing x={42} turn={-20} /><Playing x={118} turn={20} />
    <g transform="translate(71 46)"><Ornament look="b3" ball="#E7D3A6" size={98} mask /></g>
    <g transform="translate(4 106)"><Ornament look="a1" ball="#D8344A" size={56} mood="saskin" /></g>
    <g transform="translate(180 106)"><Ornament look="a3" ball="#79BBD0" size={56} mood="saskin" /></g>
  </svg>
);

export const sahtekar: GameCard = {
  id: 'sahtekar', name: 'Sahtekâr', color: '#17594B', ink: '#FFFFFF', min: 3, max: 10, Art,
  load: async () => {
    const [{ rules }, { View }] = await Promise.all([import('./rules'), import('./View')]);
    return { rules, View };
  },
};
