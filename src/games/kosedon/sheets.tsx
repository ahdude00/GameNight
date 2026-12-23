import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { Pid } from '../../core/types';
import { Avatar } from '../../ui/Avatar';
import { Sheet } from '../../ui/Sheet';
import { GROUPS, HOTEL, TILES, housePrice, rents, teamOf } from './board';
import { CASH, REFILL, SALARY, buildable, offerProblem, owned, playing, sellable, tradable, worth, type Action, type Offer, type State } from './rules';
import { Houses, Picture, TilePicture, lira } from './parts';

const colorOf = (i: number) => { const g = TILES[i]!.group; return g ? GROUPS[g].color : '#A9B7BC'; };
const list = (names: string[]) => new Intl.ListFormat('tr').format(names);

const ABOUT: Partial<Record<(typeof TILES)[number]['kind'], string>> = {
  start: `Buradan her geçişinde bankadan ${lira(SALARY)} alırsın.`,
  stuck: 'Fırtınaya yakalanan burada bekler. Yolu geçerken gelen yalnızca ziyaretçidir.',
  rest: 'Kimse kimseye bir şey ödemez.',
  storm: 'Gelen, Karda kaldın karesine gider.',
  card: 'Bir kart açılır. Para, masraf ya da yolculuk çıkabilir.',
  road: 'Kira, sahibinin durak sayısına göre 25, 50, 100 veya 200 ₺ olur.',
  util: 'Kira, atılan zarın 4 katıdır. İkisi de aynı kişideyse 10 katı olur.',
};

/** Tapu düğmesi: takas ve oyuncu pencerelerinde. */
function Deed({ i, houses, on, onClick }: { i: number; houses?: number; on?: boolean; onClick(): void }) {
  return (
    <button class="k-deed" style={{ '--gc': colorOf(i) }} aria-pressed={on} onClick={onClick}>
      <TilePicture i={i} size={44} /><b>{TILES[i]!.name}</b><small>{houses ? <Houses n={houses} /> : lira(TILES[i]!.price)}</small>
    </button>
  );
}

export function TileSheet({ i, state: s, me, canSell, act, nameOf, onClose }: { i: number; state: State; me: Pid; canSell: boolean; act(a: Action): void; nameOf(p: Pid): string; onClose(): void }) {
  const t = TILES[i]!;
  const owner = s.own[i];
  const h = s.houses[i] ?? 0;
  const g = t.group && GROUPS[t.group];
  const r = g ? rents(i) : [];
  const sale = sellable(s, i, me);
  return (
    <Sheet title={t.name} sub={[g && `${g.name} takımı`, t.price && lira(t.price)].filter(Boolean).join(', ') || undefined} onClose={onClose}>
      <div class="k-title" style={{ '--gc': colorOf(i) }}><span><TilePicture i={i} size={84} /></span>
        {owner ? <p><Avatar pid={owner} size={34} />Sahibi: {nameOf(owner)}</p> : t.price ? <p>Sahipsiz. Üstüne gelen alabilir.</p> : <p>{t.tax ? `Gelen, bankaya ${lira(t.tax)} öder.` : ABOUT[t.kind]}</p>}</div>
      {g ? <>
        <ul class="k-rents">{r.map((v, k) => (
          <li key={k} data-now={!!owner && k === h}><em>{k === 0 ? 'Arsa' : k === HOTEL ? 'Otel' : `${k} ev`}</em><span style={{ width: `${Math.max(4, (v / r[HOTEL]!) * 100)}%` }} /><b>{lira(v)}</b></li>
        ))}</ul>
        <p class="soft">Takımı: {list(teamOf(i).map((k) => TILES[k]!.name))}. {teamOf(i).length === 3 ? 'İkisini alan 2 eve kadar, üçünü alan otele kadar kurar.' : 'İkisini de alan ev kurar.'} Bir ev {lira(g.house)}. Takımı tamamlayanın evsiz arsalarında kira iki katıdır.</p>
      </> : t.price ? <p class="soft">{ABOUT[t.kind]}</p> : null}
      {canSell && sale && <button class="btn" style={{ width: '100%', marginTop: '14px' }} onClick={() => { act({ do: 'sell', i }); onClose(); }}>{sale.house ? 'Bir evi' : 'Tapuyu'} bankaya sat, {lira(sale.v)} al</button>}
    </Sheet>
  );
}

export function PersonSheet({ pid, state: s, nameOf, onTile, onTrade, onClose }: { pid: Pid; state: State; nameOf(p: Pid): string; onTile(i: number): void; onTrade?: () => void; onClose(): void }) {
  const mine = owned(s, pid);
  return (
    <Sheet title={nameOf(pid)} sub={`Parası ${lira(s.cash[pid]!)}, toplam serveti ${lira(worth(s, pid))}`} onClose={onClose}>
      {mine.length ? <div class="k-deeds">{mine.map((i) => <Deed key={i} i={i} houses={s.houses[i]} onClick={() => onTile(i)} />)}</div> : <p class="soft">Henüz tapusu yok.</p>}
      {onTrade && <button class="btn gold" style={{ width: '100%', marginTop: '16px' }} onClick={onTrade}>Takas öner</button>}
    </Sheet>
  );
}

export function BuildSheet({ state: s, me, canAct, act, onClose }: { state: State; me: Pid; canAct: boolean; act(a: Action): void; onClose(): void }) {
  const can = buildable(s, me);
  return (
    <Sheet title="Nereye kuralım?" sub={`Paran ${lira(s.cash[me]!)}`} onClose={onClose}>
      {can.length ? <div>{can.map((i) => {
        const h = s.houses[i] ?? 0;
        const full = teamOf(i).every((k) => s.own[k] === me);
        return (
          <button key={i} class="act" disabled={!canAct} onClick={() => act({ do: 'build', i })}>
            <TilePicture i={i} size={48} /><span style={{ flex: 1 }}><b>{TILES[i]!.name}, {h === HOTEL - 1 ? 'otel' : `${h + 1}. ev`}</b><small>Kira {lira(rents(i)[h]! * (!h && full ? 2 : 1))} yerine {lira(rents(i)[h + 1]!)}</small></span><strong class="k-price">{lira(housePrice(i))}</strong>
          </button>
        );
      })}</div> : <p class="soft">Şimdilik kurabileceğin başka ev yok.</p>}
    </Sheet>
  );
}

export function TradeSheet({ state: s, me, first, canAct, act, nameOf, onClose }: { state: State; me: Pid; first?: Pid; canAct: boolean; act(a: Action): void; nameOf(p: Pid): string; onClose(): void }) {
  const others = playing(s).filter((p) => p !== me);
  const [to, setTo] = useState<Pid | undefined>(first ?? (others.length === 1 ? others[0] : undefined));
  const [give, setGive] = useState<number[]>([]);
  const [take, setTake] = useState<number[]>([]);
  const [cash, setCash] = useState(0);
  if (!to) return (
    <Sheet title="Kiminle takas?" onClose={onClose}>
      <div>{others.map((p) => <button key={p} class="act" onClick={() => setTo(p)}><Avatar pid={p} size={44} /><span><b>{nameOf(p)}</b><small>{owned(s, p).length} tapu, {lira(s.cash[p]!)}</small></span></button>)}</div>
    </Sheet>
  );
  const pick = (pid: Pid, chosen: number[], set: (v: number[]) => void) => {
    const can = tradable(s, pid);
    return can.length ? <div class="k-deeds">{can.map((i) => <Deed key={i} i={i} on={chosen.includes(i)} onClick={() => set(chosen.includes(i) ? chosen.filter((k) => k !== i) : [...chosen, i])} />)}</div>
      : <p class="soft">Takas edilebilecek tapu yok.</p>;
  };
  const by = (v: number) => <button aria-label={v > 0 ? `${v} ₺ daha ver` : `${-v} ₺ daha iste`} onClick={() => setCash(Math.max(-s.cash[to]!, Math.min(s.cash[me]!, cash + v)))}>{v > 0 ? '+' : '−'}{Math.abs(v)}</button>;
  const offer: Offer = { to, give, take, cash };
  const problem = offerProblem(s, me, offer);
  return (
    <Sheet title={`${nameOf(to)} ile takas`} sub="Takımında ev olan şehirler takas edilemez." onClose={onClose}>
      <div class="stack">
        <h2>Sen ne veriyorsun?</h2>{pick(me, give, setGive)}
        <h2>Karşılığında ne istiyorsun?</h2>{pick(to, take, setTake)}
        <h2>Üste para</h2>
        <div class="k-step">{by(-50)}{by(-10)}<output>{cash === 0 ? 'Yok' : cash > 0 ? `Sen ${lira(cash)} verirsin` : `Sen ${lira(-cash)} alırsın`}</output>{by(10)}{by(50)}</div>
        <button class="btn gold" disabled={!canAct || !!problem} onClick={() => { act({ do: 'offer', offer }); onClose(); }}>{problem ?? 'Teklifi gönder'}</button>
      </div>
    </Sheet>
  );
}

export function OfferSheet({ state: s, from, canAct, act, nameOf, onClose }: { state: State; from: Pid; canAct: boolean; act(a: Action): void; nameOf(p: Pid): string; onClose(): void }) {
  const o = s.offer!;
  const side = (title: string, tiles: number[], cash: number): ComponentChildren => (
    <div><h2>{title}</h2><ul class="k-offer">
      {tiles.map((i) => <li key={i} style={{ '--gc': colorOf(i) }}><TilePicture i={i} size={40} /><b>{TILES[i]!.name}</b><small>{lira(TILES[i]!.price)}</small></li>)}
      {cash > 0 && <li class="k-money"><b>{lira(cash)}</b></li>}
      {!tiles.length && cash <= 0 && <li class="k-money"><b>Hiçbir şey</b></li>}
    </ul></div>
  );
  return (
    <Sheet title={`${nameOf(from)} takas öneriyor`} onClose={onClose}>
      <div class="k-sides">{side('Sen alıyorsun', o.give, o.cash)}{side('Sen veriyorsun', o.take, -o.cash)}</div>
      <div class="row" style={{ marginTop: '18px' }}>
        <button class="btn" disabled={!canAct} onClick={() => act({ do: 'answer', yes: false })}>İstemiyorum</button>
        <button class="btn gold" disabled={!canAct} onClick={() => act({ do: 'answer', yes: true })}>Kabul et</button>
      </div>
    </Sheet>
  );
}

export type Look = 'tahta' | 'kure' | 'masa';
const LOOKS: [Look, string, string, string][] = [
  ['tahta', 'Tahta', 'Bütün kareler tek bakışta. Pili en az bu harcar.', '#1A5447'],
  ['kure', 'Küre', 'Kar küresinin içinde 3B kasaba.', '#0B1D33'],
  ['masa', 'Masa', 'Ahşap masada 3B minyatür tahta.', '#C6A882'],
];
const LookArt = ({ look }: { look: Look }) => (
  <svg viewBox="0 0 72 60" width="72" height="60" aria-hidden="true">
    {look === 'tahta' && <><path d="M12 6h48v48H12Z" fill="#F1F5F3" /><path d="M22 16h28v28H22Z" fill="#0D332B" /><path d="M12 6h12v5H12ZM36 6h12v5H36Z" fill="#EF7D32" /><path d="M12 49h12v5H12ZM36 49h12v5H36Z" fill="#6FB1DA" /></>}
    {look === 'kure' && <><path d="M18 46h36l4 9H14Z" fill="#7A4B2A" /><circle cx="36" cy="27" r="23" fill="#2B5D8C" /><path d="M16 38a23 23 0 0 0 40 0Q36 28 16 38Z" fill="#F1F5F3" /><path d="M36 9 47 35H25Z" fill="#2A7450" /><circle cx="36" cy="10" r="2.6" fill="#FFC857" /><path d="M20 18a18 18 0 0 1 9-9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" /></>}
    {look === 'masa' && <><path d="M36 12 68 30 36 48 4 30Z" fill="#7A4B2A" /><path d="M36 15 62 30 36 45 10 30Z" fill="#F1F5F3" /><path d="M36 22 50 30 36 38 22 30Z" fill="#3F9FC4" /><path d="M20 20h9v11h-9Z" fill="#C98B5B" /><path d="M18 21l6.5-7 6.5 7Z" fill="#C21F30" /><path d="M45 22h7v13h-7Z" fill="#E3D6B8" /><path d="M43 23l5.5-7 5.5 7Z" fill="#0F3B33" /></>}
  </svg>
);
export const LookSheet = ({ look, onPick, onClose }: { look: Look; onPick(l: Look): void; onClose(): void }) => (
  <Sheet title="Görünüm" sub="Yalnızca senin ekranın değişir, oyun aynı oyundur." onClose={onClose}>
    <div class="k-looks">{LOOKS.map(([id, name, sub, color]) => (
      <button key={id} aria-pressed={look === id} onClick={() => onPick(id)}><i style={{ background: color }}><LookArt look={id} /></i><span><b>{name}</b><small>{sub}</small></span></button>
    ))}</div>
  </Sheet>
);

export const HowSheet = ({ limit, onClose }: { limit: number | null; onClose(): void }) => (
  <Sheet title="Dört adımda oyun" onClose={onClose}>
    <ol class="k-how">{([
      ['basla', 'Zar at, ilerle', `Herkes ${lira(CASH)} ile başlar. Ne yapacağını ekran söyler, kural ezberlemen gerekmez.`],
      ['rize', 'Sahipsiz şehri al', 'Artık oraya gelen herkes sana kira öder. Eksik şehirleri takasla tamamlayabilirsin.'],
      ['bodrum', 'Aynı renkten topla, ev kur', 'Ev kurdukça kira hızla artar.'],
      ['istanbul', limit ? `${limit}. tur bitince en zengin kazanır` : 'Oyun bitince en zengin kazanır', `Servet: para, tapular ve evler. Parası biten ${lira(REFILL)} ile yeniden başlar, kimse elenmez.`],
    ] as const).map(([art, title, text]) => <li key={art}><Picture art={art} size={58} /><div><b>{title}</b>{text}</div></li>)}</ol>
  </Sheet>
);

