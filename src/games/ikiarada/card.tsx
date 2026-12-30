import type { GameCard } from '../../core/types';
import { Ornament } from '../../ui/Avatar';

const Door = ({ x, color, dark, turn }: { x: number; color: string; dark: string; turn: number }) => (
  <g transform={`rotate(${turn} ${x + 34} 150)`}>
    <path d={`M${x} 158V62a34 34 0 0 1 68 0v96Z`} fill={dark} /><path d={`M${x + 7} 158V64a27 27 0 0 1 54 0v94Z`} fill={color} />
    <circle cx={x + 50} cy="112" r="4.500" fill="#FFE7A8" /><path d={`M${x + 18} 70a16 16 0 0 1 32 0v14H${x + 18}Z`} fill="#fff" opacity=".35" />
  </g>
);

const Art = () => (
  <svg aria-hidden="true" viewBox="0 0 240 180">
    <Door x={26} color="#F0785F" dark="#B94A36" turn={-5} /><Door x={146} color="#45B7B0" dark="#22807B" turn={5} />
    <g transform="translate(74 58)"><Ornament look="a2" ball="#FFC857" size={92} mood="saskin" /></g>
    <g fill="#fff" font-family="sans-serif" font-weight="800" text-anchor="middle"><text x="86" y="40" font-size="34" transform="rotate(-14 86 40)">?</text><text x="156" y="36" font-size="40" transform="rotate(12 156 36)">?</text></g>
  </svg>
);

export const ikiarada: GameCard = {
  id: 'ikiarada', name: 'İki Arada', color: '#4A3B86', ink: '#FFFFFF', min: 2, max: 10, Art,
  choice: {
    title: 'Ne konuşalım?',
    options: [
      { id: 'karisik', name: 'Karışık', sub: 'her telden' },
      { id: 'iliski', name: 'İlişkiler', sub: 'aşk, dostluk' },
      { id: 'derin', name: 'Derin', sub: 'hayat, vicdan' },
    ],
  },
  load: async () => {
    const [{ rules }, { View }] = await Promise.all([import('./rules'), import('./View')]);
    return { rules, View, compact: true };
  },
};
