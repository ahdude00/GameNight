import type { GameResult, Pid } from './types';

const POINTS = [10, 7, 5, 3, 2, 1];

/** Oyundaki sıraya göre puan. Eşitler aynı puanı alır, sonraki sıra atlanır (1, 1, 3). */
export function score(ranking: Pid[][]): Pick<GameResult, 'points' | 'place'> {
  const points: Record<Pid, number> = {};
  const place: Record<Pid, number> = {};
  let above = 0;
  for (const group of ranking) {
    for (const pid of group) {
      points[pid] = POINTS[above] ?? 1;
      place[pid] = above + 1;
    }
    above += group.length;
  }
  return { points, place };
}

export interface Standing { pid: Pid; points: number; wins: number; played: number; place: number }

/** Toplam puan hiçbir yerde saklanmaz, her seferinde sonuçlardan hesaplanır. */
export function standings(pids: Pid[], results: GameResult[]): Standing[] {
  const rows = pids.map((pid) => {
    const mine = results.filter((r) => pid in r.points);
    return {
      pid,
      points: mine.reduce((sum, r) => sum + (r.points[pid] ?? 0), 0),
      wins: mine.filter((r) => r.place[pid] === 1).length,
      played: mine.length,
      place: 0,
    };
  });
  rows.sort((a, b) => b.points - a.points || b.wins - a.wins);
  rows.forEach((row, i) => {
    const prev = rows[i - 1];
    row.place = prev && prev.points === row.points && prev.wins === row.wins ? prev.place : i + 1;
  });
  return rows;
}

export interface Badge { id: 'streak' | 'winner' | 'marathon'; name: string; pids: Pid[] }

/** Bütün oyunlarda ortak başarılar. Oyunlara özel olanlar oyunlarla birlikte eklenecek. */
export function badges(pids: Pid[], results: GameResult[]): Badge[] {
  const byTime = [...results].sort((a, b) => a.at - b.at);
  const streak = pids.filter((pid) => {
    let run = 0;
    for (const r of byTime) {
      if (!(pid in r.points)) continue;
      run = r.place[pid] === 1 ? run + 1 : 0;
      if (run === 3) return true;
    }
    return false;
  });
  const rows = standings(pids, results);
  const list: Badge[] = [
    { id: 'winner', name: 'İlk galibiyet', pids: rows.filter((r) => r.wins >= 1).map((r) => r.pid) },
    { id: 'streak', name: 'Üst üste 3', pids: streak },
    { id: 'marathon', name: 'Maraton: 10 oyun', pids: rows.filter((r) => r.played >= 10).map((r) => r.pid) },
  ];
  return list.filter((b) => b.pids.length > 0);
}
