import type { ComponentType } from 'preact';

export type Pid = string;

/**
 * Oyunun kuralları. Saf fonksiyonlardır: aynı girdiyle her telefonda aynı sonucu verir.
 * Yalnızca `start` rastgele olabilir; sonrası için gereken tohumu oyunun hâline yazar.
 */
export interface GameRules<S = any, A = any> {
  /** `option`: yöneticinin başlatırken seçtiği seçenek (GameCard.choice). */
  start(players: Pid[], option?: string): S;
  /** Şu an hamlesi beklenenler. Oyun yalnızca bu kişileri bekler. */
  waiting(state: S): Pid[];
  /** İçinde bulunulan adımın adı (ör. "tur2:ipucu:ayse"). Eski ekrana göre yapılan hamleyi ayıklar. */
  step(state: S): string;
  /** Beklenen kişinin süresi (saniye). Süresizse null. */
  seconds?(state: S): number | null;
  /** Hamleyi uygular. Geçersizse RuleError fırlatır. */
  act(state: S, pid: Pid, action: A): S;
  /** Kişinin şu anki hamlesini boş geçer (yönetici pas geçince veya süresi bitince). */
  skip(state: S, pid: Pid): S;
  /** Kişi oyundan çıkarıldı; oyun onsuz sürebilmeli. */
  leave(state: S, pid: Pid): S;
  /** Çıkarılan kişi geri alındı. */
  join(state: S, pid: Pid): S;
  /** Bittiyse sıralama (eşit olanlar aynı grupta), bitmediyse null. */
  ranking(state: S): Pid[][] | null;
  /**
   * Kendiliğinden bitmeyen oyunlar için: yönetici şimdi bitirirse oluşacak sıralama.
   * Henüz sayılacak puan yoksa null.
   */
  finish?(state: S): Pid[][] | null;
}

export interface GameViewProps<S = any, A = any> {
  state: S;
  me: Pid;
  players: Pid[];
  /** Hamle yapılabilir mi: sıra bende, bağlantı var ve gönderilen hamle yok. */
  canAct: boolean;
  act(action: A): void;
  nameOf(pid: Pid): string;
  /** Bu ekran sayfa yeni açılırken mi çizildi? O zaman kaçırılan animasyonlar oynatılmaz. */
  resumed: boolean;
  /** Yalnızca yöneticide ve oyun bitirilebiliyorsa vardır: onay penceresini açar. */
  finish?: () => void;
}

export interface GameModule<S = any, A = any> {
  rules: GameRules<S, A>;
  View: ComponentType<GameViewProps<S, A>>;
  /** Ekranı dolduran oyunlar için üstteki ışık dizisi çizilmez. */
  compact?: boolean;
}

/** Ana sayfadaki kare. Oyunun kodu ancak seçilince indirilir. */
export interface GameCard {
  id: string;
  name: string;
  color: string;
  ink: string;
  /** Karedeki resim. */
  Art?: ComponentType;
  min: number;
  max: number;
  /** Başlatırken sorulan tek seçenek (ör. oyunun uzunluğu). İlki önerilendir. */
  choice?: { title: string; options: { id: string; name: string; sub: string }[] };
  load(): Promise<GameModule>;
}

/** Hamle kurala uymuyor. Mesaj oyuncuya gösterilebilir. */
export class RuleError extends Error {}
/** Hamle eski bir ekrana göre yapılmış; sessizce yok sayılır. */
export class StaleError extends Error {}

export interface Player {
  name: string;
  avatar: string;
  ball: string;
  createdAt: number;
}

export interface GameMeta {
  game: string;
  players: Record<Pid, true>;
  createdAt: number;
}

export interface GameResult {
  game: string;
  at: number;
  points: Record<Pid, number>;
  place: Record<Pid, number>;
}
