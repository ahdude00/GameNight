import type { GameCard } from '../../core/types';
import { Ornament } from '../../ui/Avatar';

const Pick = ({ x, y, turn, color, children }: { x: number; y: number; turn: number; color: string; children?: preact.ComponentChildren }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn} 34 46)`}><rect width="68" height="92" rx="11" fill="#fff" /><rect x="5" y="5" width="58" height="66" rx="7" fill={color} />
    <rect x="11" y="77" width="34" height="6" rx="3" fill="#0F3B33" />{children}</g>
);
const Bust = ({ hair, top }: { hair: string; top: string }) => (
  <><path d="M12 71c0-14 10-18 22-18s22 4 22 18Z" fill={top} /><path d="M29 44h10v11q-5 5-10 0Z" fill="#EFC09A" /><ellipse cx="34" cy="35" rx="12" ry="14" fill="#EFC09A" /><path d="M21 34C19 18 28 16 34 16s15 2 13 18c-2-6-6-9-13-9s-11 3-13 9Z" fill={hair} /><g fill="#1b1416"><circle cx="29" cy="36" r="1.8" /><circle cx="39" cy="36" r="1.8" /></g></>
);

const Art = () => (
  <svg aria-hidden="true" viewBox="0 0 240 180">
    <path d="M0 0h240v16H0Z" fill="#8E1322" />
    {Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${i * 30} 0h30v16a15 15 0 0 1-30 0Z`} fill={i % 2 ? '#FFC857' : '#C21F30'} />)}
    <Pick x={26} y={56} turn={-14} color="#3C9CC4"><Bust hair="#4a3a30" top="#24507F" /><path d="M24 42q5-5 10-1q5-4 10 1q-5 4-10 1q-5 3-10-1Z" fill="#4a3a30" /></Pick>
    <Pick x={146} y={56} turn={14} color="#1F6B52"><Bust hair="#C2481F" top="#0F4A8A" /><path d="M23 20l2-11 5 6 4-8 4 8 5-6 2 11Z" fill="#FFC857" /></Pick>
    <Pick x={86} y={44} turn={0} color="#E0568C"><Bust hair="#241a1c" top="#7B3FA0" /><path d="M29 43q5 4 10-1" fill="none" stroke="#7d2a2a" stroke-width="2" /></Pick>
    <g transform="translate(6 126)"><Ornament look="a1" ball="#D8344A" size={44} /></g><g transform="translate(190 126)"><Ornament look="b2" ball="#8A5AA6" size={44} /></g>
    <g transform="translate(120 152)"><circle r="21" fill="#FFC857" /><circle r="16" fill="none" stroke="#B5722F" stroke-width="2" /><path d="M-3 11V-11M-9 -2L5 -8M-9 4L5 -2M-3 11Q9 11 9 0" fill="none" stroke="#0F3B33" stroke-width="3" stroke-linecap="round" /></g>
  </svg>
);

export const kadrokur: GameCard = {
  id: 'kadrokur', name: 'Kadro Kur', color: '#6B2440', ink: '#FFFFFF', min: 3, max: 10, Art,
  load: async () => {
    const [{ rules }, { View }] = await Promise.all([import('./rules'), import('./View')]);
    return { rules, View, compact: true };
  },
};
