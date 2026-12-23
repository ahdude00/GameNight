import type { GameCard } from '../../core/types';
import { Ornament } from '../../ui/Avatar';

const House = ({ x, y, roof }: { x: number; y: number; roof: string }) => (
  <g transform={`translate(${x} ${y})`}><path d="M4 18h32v26H4Z" fill="#FFF4E2" /><path d="M0 20 20 2 40 20Z" fill={roof} /><path d="M15 28h10v16H15Z" fill="#FFC857" /></g>
);
const Tile = ({ x, y, color }: { x: number; y: number; color: string }) => (
  <g transform={`translate(${x} ${y})`}><rect width="44" height="44" rx="8" fill="#F1F5F3" /><path d="M0 14V8a8 8 0 0 1 8-8h28a8 8 0 0 1 8 8v6Z" fill={color} /></g>
);

const Art = () => (
  <svg aria-hidden="true" viewBox="0 0 240 180">
    {['#6FB1DA', '#E3B02F', '#3C9A5F', '#EF7D32'].map((c, i) => <Tile key={c} x={4 + i * 47} y={132} color={c} />)}
    {['#C9283E', '#8E5BB5', '#2F6FC9'].map((c, i) => <Tile key={c} x={192} y={132 - i * 47} color={c} />)}
    <House x={6} y={86} roof="#C21F30" /><House x={54} y={86} roof="#0F3B33" />
    <g transform="translate(100 34)"><Ornament look="b2" ball="#8A5AA6" size={80} /></g>
    <g transform="rotate(-14 50 42)"><rect x="24" y="16" width="52" height="52" rx="12" fill="#fff" />
      {[[38, 30], [62, 30], [50, 42], [38, 54], [62, 54]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4.6" fill="#C21F30" />)}</g>
  </svg>
);

export const kosedon: GameCard = {
  id: 'kosedon', name: 'Köşeyi Dön', color: '#1E5B86', ink: '#FFFFFF', min: 2, max: 8, Art,
  choice: {
    title: 'Ne kadar sürsün?',
    options: [
      { id: '40', name: '40 tur', sub: '6 kişiyle 1,5-2 saat' },
      { id: '25', name: '25 tur', sub: '6 kişiyle 1 saat' },
      { id: '0', name: 'Sınırsız', sub: 'Sen bitirene kadar' },
    ],
  },
  load: async () => {
    const [{ rules }, { View }] = await Promise.all([import('./rules'), import('./View')]);
    return { rules, View, compact: true };
  },
};
