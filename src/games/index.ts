import type { GameCard } from '../core/types';
import { bar } from './bar/card';
import { ikiarada } from './ikiarada/card';
import { kadrokur } from './kadrokur/card';
import { kosedon } from './kosedon/card';
import { sahtekar } from './sahtekar/card';

/** Sitedeki oyunlar. Yeni oyun: kendi klasörünü yaz, kartını buraya ekle. */
export const games: GameCard[] = [sahtekar, kosedon, kadrokur, bar, ikiarada];

// Deneme oyunu yalnızca otomatik testlerde derlenir, yayınlanan sitede yer almaz.
if (import.meta.env.VITE_TEST_GAME === '1') {
  const { testGame } = await import('../../tests/fixtures/test-game');
  games.push(testGame);
}

export const findGame = (id: string) => games.find((g) => g.id === id);
