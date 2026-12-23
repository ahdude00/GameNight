/** Takımlar: aynı renkteki şehirler. `house` bir evin fiyatıdır. */
export const GROUPS = {
  dogu: { name: 'Doğu', color: '#6FB1DA', house: 50 },
  gdogu: { name: 'Güneydoğu', color: '#9C6B45', house: 50 },
  kara: { name: 'Karadeniz', color: '#3C9A5F', house: 100 },
  ic: { name: 'İç Anadolu', color: '#E3B02F', house: 100 },
  akd: { name: 'Akdeniz', color: '#EF7D32', house: 150 },
  ege: { name: 'Ege', color: '#2F6FC9', house: 150 },
  marm: { name: 'Marmara', color: '#8E5BB5', house: 200 },
  bas: { name: 'Büyükşehir', color: '#C9283E', house: 200 },
} as const;
export type GroupId = keyof typeof GROUPS;

export interface Tile {
  kind: 'start' | 'city' | 'road' | 'util' | 'tax' | 'card' | 'stuck' | 'rest' | 'storm';
  name: string;
  /** Dar karede yazılan ad. */
  short: string;
  /** Çizimin adı (art.tsx). */
  art: string;
  /** Satın alınabilen karelerin fiyatı, diğerlerinde 0. */
  price: number;
  group: GroupId | null;
  tax: number;
}

const tile = (kind: Tile['kind'], name: string, art: string, more: Partial<Tile> = {}): Tile =>
  ({ kind, name, short: name, art, price: 0, group: null, tax: 0, ...more });
const city = (name: string, art: string, group: GroupId, price: number) => tile('city', name, art, { group, price });
const road = (name: string, art: string, short = name) => tile('road', name, art, { price: 200, short });
const util = (name: string, art: string) => tile('util', name, art, { price: 150 });
const luck = () => tile('card', 'Sürpriz', 'surpriz');
const gift = () => tile('card', 'Yılbaşı paketi', 'paket', { short: 'Paket' });

export const TILES: readonly Tile[] = [
  tile('start', 'Başla', 'basla'),
  city('Kars', 'kars', 'dogu', 60), gift(), city('Van', 'van', 'dogu', 80), tile('tax', 'Vergi', 'vergi', { tax: 150 }),
  road('Otogar', 'otogar'), city('Mardin', 'mardin', 'gdogu', 100), luck(), city('Urfa', 'urfa', 'gdogu', 120),
  tile('stuck', 'Karda kaldın', 'kar', { short: 'Karda' }),
  city('Rize', 'rize', 'kara', 140), util('Elektrik', 'elektrik'), city('Samsun', 'samsun', 'kara', 140), city('Trabzon', 'trabzon', 'kara', 160),
  road('Liman', 'liman'), city('Sivas', 'sivas', 'ic', 180), city('Konya', 'konya', 'ic', 180), city('Ürgüp', 'urgup', 'ic', 200),
  tile('rest', 'Çay molası', 'cay', { short: 'Çay' }),
  city('Mersin', 'mersin', 'akd', 220), city('Adana', 'adana', 'akd', 220), luck(), city('Antalya', 'antalya', 'akd', 240),
  road('Gar', 'gar'), city('Çeşme', 'cesme', 'ege', 260), city('Bodrum', 'bodrum', 'ege', 260), city('İzmir', 'izmir', 'ege', 280),
  tile('storm', 'Kar fırtınası', 'firtina', { short: 'Fırtına' }),
  city('Edirne', 'edirne', 'marm', 300), util('Su', 'su'), city('Bursa', 'bursa', 'marm', 320), gift(),
  road('Havaalanı', 'hava', 'Uçak'), city('Ankara', 'ankara', 'bas', 360), tile('tax', 'Fatura', 'fatura', { tax: 100 }), city('İstanbul', 'istanbul', 'bas', 400),
];
export const N = TILES.length;
export const STUCK = TILES.findIndex((t) => t.kind === 'stuck');

/** Kartın etkisi: para (eksi: ödeme), Başla'ya git, karda kal veya herkesten para al. */
export interface Card { text: string; do: number | 'start' | 'stuck' | 'each' }
export const EACH = 20;
export const CARDS: readonly Card[] = [
  { text: 'Tombala sana çıktı', do: 100 },
  { text: 'Piyango biletin tuttu', do: 150 },
  { text: 'Hindi yandı, yemeği dışarıdan söyledin', do: -60 },
  { text: 'Kombi bozuldu', do: -90 },
  { text: 'Kestane tezgâhın iyi iş yaptı', do: 50 },
  { text: 'Yılbaşı ikramiyesi yattı', do: 200 },
  { text: 'Çam ağacı devrildi, süsler kırıldı', do: -40 },
  { text: 'Taksi seni Başla karesine bıraktı', do: 'start' },
  { text: 'Kar yolu kapattı', do: 'stuck' },
  { text: 'Herkes sana çay ısmarlıyor', do: 'each' },
  { text: 'Çekilişte hediye sana geldi', do: 80 },
  { text: 'Kar lastiği taktırdın', do: -70 },
];

/** Aynı takımdaki kareler (kendisi dahil). Takımı yoksa boş. */
const teams = TILES.map((t) => (t.group ? TILES.flatMap((x, i) => (x.group === t.group ? [i] : [])) : []));
export const teamOf = (i: number): number[] => teams[i]!;
export const housePrice = (i: number): number => { const g = TILES[i]!.group; return g ? GROUPS[g].house : 0; };

/** Arsa, 1-4 ev ve otel kirası. */
const RATE = [0.1, 0.4, 1.1, 2.6, 3.6, 4.6];
export const HOTEL = 5;
export const rents = (i: number): number[] => RATE.map((r) => Math.max(5, Math.round((TILES[i]!.price * r) / 5) * 5));
