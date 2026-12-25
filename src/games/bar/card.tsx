import type { ComponentChildren } from 'preact';
import type { GameCard } from '../../core/types';
import { Ornament } from '../../ui/Avatar';
import { Glass } from './art';

const Playing = ({ x, turn, children }: { x: number; turn: number; children?: ComponentChildren }) => (
  <g transform={`rotate(${turn} ${x + 32} 150)`}><rect x={x} y="22" width="64" height="92" rx="10" fill="#fff" />{children}</g>
);

const Art = () => (
  <svg aria-hidden="true" viewBox="0 0 240 180">
    <Playing x={56} turn={-20}><path transform="translate(64 40) scale(.8)" d="M8 44 4 16l14 11L30 8l12 19 14-11-4 28Z" fill="#1E5B86" /></Playing>
    <Playing x={120} turn={20}><path transform="translate(128 40) scale(.8)" d="M30 3l8 17 19 2-14 13 4 19-17-9-17 9 4-19L3 22l19-2Z" fill="#0F3B33" /></Playing>
    <g transform="translate(70 34)"><Ornament look="b1" ball="#2F8F6E" size={100} mask /></g>
    <svg x="6" y="96" width="66" height="82"><Glass full={false} state="kapali" /></svg>
    <svg x="168" y="96" width="66" height="82"><Glass full state="acik" /></svg>
  </svg>
);

export const bar: GameCard = {
  id: 'bar', name: 'Yalancının Barı', color: '#5A2333', ink: '#FFFFFF', min: 2, max: 10, Art,
  choice: {
    title: 'Shot ne sıklıkta gelsin?',
    options: [
      { id: '6', name: 'Seyrek', sub: '6 bardakta 1' },
      { id: '4', name: 'Orta', sub: '4 bardakta 1' },
      { id: '3', name: 'Sık', sub: '3 bardakta 1' },
    ],
  },
  load: async () => {
    const [{ rules }, { View }] = await Promise.all([import('./rules'), import('./View')]);
    return { rules, View, compact: true };
  },
};
