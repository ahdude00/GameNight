import type { GameCard } from '../core/types';
import { sahtekar } from './sahtekar/card';

/** Sitedeki oyunlar. Yeni oyun: kendi klasörünü yaz, kartını buraya ekle. */
export const games: GameCard[] = [sahtekar];

// Deneme oyunu yalnızca otomatik testlerde derlenir, yayınlanan sitede yer almaz.
if (import.meta.env.VITE_TEST_GAME === '1') {
  const { testGame } = await import('../../tests/fixtures/test-game');
  games.push(testGame);
}

export const findGame = (id: string) => games.find((g) => g.id === id);
