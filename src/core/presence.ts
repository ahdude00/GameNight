export interface Conn { at: number; visible: boolean }
export type Conns = Record<string, Conn>;

export const BEAT_MS = 10_000;
export const STALE_MS = 25_000;

/**
 * Kişi şu an ekrana bakıyor mu? Kilit, arka plan ve kopma bilerek ayrılmaz:
 * hepsi "burada değil" demektir ve oyunu etkilemez, yalnızca ekranda gösterilir.
 */
export function isHere(conns: Conns | undefined | null, now: number): boolean {
  return Object.values(conns ?? {}).some((c) => c.visible && now - c.at < STALE_MS);
}
