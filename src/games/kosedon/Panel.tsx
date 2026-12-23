import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Pid } from '../../core/types';
import { Avatar } from '../../ui/Avatar';
import { CARDS, EACH, HOTEL, TILES, rents } from './board';
import { MIN_BID, OFFERS, SALARY, TOW, buildable, current, playing, rent, type Action, type State } from './rules';
import type { Scene } from './playback';
import { Face, Picture, TilePicture, lira } from './parts';
import { tell } from './text';

export interface PanelProps {
  state: State; scene: Scene; me: Pid; waiting: Pid[]; canAct: boolean;
  act(a: Action): void; nameOf(pid: Pid): string; open(sheet: 'build' | 'trade' | 'offer'): void;
}
type Button = [label: string, onClick: () => void, look?: 'gold' | 'red', off?: boolean];

export function Panel({ state: s, scene, me, waiting, canAct, act, nameOf, open }: PanelProps) {
  const pid = current(s);
  const i = s.pos[pid]!;
  const t = TILES[i]!;
  const p = scene.turn;
  const names = new Intl.ListFormat('tr').format(waiting.map(nameOf));

  const box = (art: ComponentChildren, title: string, text?: string, buttons: Button[] = [], extra?: ComponentChildren) => (
    <div class="k-panel" data-testid="karar">
      <div class="k-what" aria-live="polite">{art}<div><h2>{title}</h2>{text && <p>{text}</p>}</div></div>
      {extra}
      {buttons.length > 0 && <div class="k-go" data-n={buttons.length}>
        {buttons.map(([label, onClick, look = '', off = false]) => <button key={label} class={`btn ${look}`} disabled={!canAct || off} onClick={onClick}>{label}</button>)}
      </div>}
    </div>
  );
  const picture = <TilePicture i={i} size={58} />;
  const face = (who: Pid) => <Avatar pid={who} size={50} />;

  if (scene.busy) {
    const ev = scene.now!;
    const text = tell(ev, nameOf, scene);
    if (ev.e === 'auction') return box(<TilePicture i={ev.i} size={58} />, 'Teklifler açıldı', text, [], (
      <ul class="k-bids">{ev.bids.map(([who, v]) => <li key={who}><Face pid={who} />{v ? lira(v) : 'Yok'}</li>)}</ul>
    ));
    return box(face(p), p === me ? 'Sıra sende' : `${nameOf(p)} oynuyor`, ev.e === 'turn' ? undefined : text);
  }
  const last = scene.now ? tell(scene.now, nameOf, scene) : '';

  if (s.phase === 'auction') {
    if (waiting.includes(me)) return <Bid key={s.k} max={s.cash[me]!} price={t.price} box={(extra, bid) => box(picture, `${t.name} için teklif ver`, 'Herkes gizlice tek teklif yazar, hepsi aynı anda açılır. En yüksek veren alır.', [
      ['Teklifi gönder', () => act({ do: 'bid', v: bid }), 'gold'], ['İstemiyorum', () => act({ do: 'bid', v: 0 })],
    ], extra)} />;
    return box(picture, `${t.name} artırmada`, `${me in s.bids ? 'Teklifin zarfta.' : 'Bu artırmada yoksun.'} Beklenen: ${names}`);
  }
  if (s.phase === 'offer') {
    const { to } = s.offer!;
    if (to === me) return box(face(pid), `${nameOf(pid)} takas öneriyor`, 'Ne verip ne aldığına bak, istersen kabul et.', [['Teklife bak', () => open('offer'), 'gold']]);
    return box(face(pid), `${nameOf(pid)} takas öneriyor`, `${nameOf(to)} düşünüyor.`);
  }
  if (pid !== me) return box(face(pid), `${nameOf(pid)} oynuyor`, scene.now?.e === 'turn' ? undefined : last);

  const poor = s.cash[me]! < t.price;
  switch (s.phase) {
    case 'roll':
      if (s.snow[me]) return box(<Picture art="kar" size={58} />, 'Karda kaldın', `Çift atarsan çıkarsın. ${s.snow[me]! >= 3 ? 'Bu denemede yol kendiliğinden açılıyor.' : 'Üçüncü denemede yol kendiliğinden açılır.'}`,
        [['Zar at', () => act({ do: 'roll' }), 'gold'], [`${lira(TOW)} ver, yolu açtır`, () => act({ do: 'tow' }), undefined, s.cash[me]! < TOW]]);
      return box(face(me), s.doubles ? 'Çift attın, bir daha at' : 'Sıra sende', 'Zarı at, çıkan sayı kadar ilerle.', [['Zar at', () => act({ do: 'roll' }), 'gold']]);
    case 'buy': {
      const earn = t.kind === 'city' ? `${lira(rents(i)[0]!)} öder. Ev kurdukça kira artar.` : t.kind === 'road' ? '25 ₺ öder. Durak sayın arttıkça kira katlanır.' : 'zarının 4 katını öder.';
      return box(picture, `${t.name} sahipsiz`, `Alırsan buraya gelen her rakip sana ${earn}`, [
        [poor ? 'Paran yetmiyor' : `${lira(t.price)} ver, al`, () => act({ do: 'buy' }), 'gold', poor], ['Artırmaya çıkar', () => act({ do: 'pass' })],
      ]);
    }
    case 'rent': {
      const owner = s.own[i]!;
      const v = lira(rent(s, i, s.dice));
      return box(face(owner), `${t.name} sahibi: ${nameOf(owner)}`, `Misafir olduğun için ${v} kira ödüyorsun.`, [[`${v} öde`, () => act({ do: 'ok' }), 'red']]);
    }
    case 'tax': return box(picture, `${t.name} geldi`, `Bankaya ${lira(t.tax)} ödüyorsun.`, [[`${lira(t.tax)} öde`, () => act({ do: 'ok' }), 'red']]);
    case 'storm': return box(picture, 'Kar fırtınasına yakalandın', 'Karda kaldın karesine gidiyorsun.', [['Tamam', () => act({ do: 'ok' }), 'gold']]);
    case 'card': {
      const { text, do: what } = CARDS[s.card]!;
      const note = what === 'start' ? `Oraya varınca ${lira(SALARY)} alıyorsun.` : what === 'stuck' ? 'Karda kaldın karesine gidiyorsun.' : what === 'each' ? `Her oyuncudan ${lira(EACH)} alıyorsun.`
        : what > 0 ? `Bankadan ${lira(what)} alıyorsun.` : `Bankaya ${lira(-what)} ödüyorsun.`;
      return box(picture, text, note, [['Tamam', () => act({ do: 'ok' }), 'gold']]);
    }
  }
  const end: Button = s.doubles ? ['Tekrar zar at', () => act({ do: 'roll' }), 'gold'] : ['Sırayı ver', () => act({ do: 'end' }), 'gold'];
  const trade: Button = ['Takas', () => open('trade'), undefined, s.offers >= OFFERS || playing(s).length < 2 || !Object.keys(s.own).length];
  const can = buildable(s, me);
  const buttons: Button[] = can.length ? [end, ['Ev kur', () => open('build')], trade] : [end, trade];
  if (s.snow[me]) return box(<Picture art="kar" size={58} />, 'Karda kaldın', 'Sıran gelince yeniden çıkmayı deneyeceksin.', buttons);
  if (can.length) return box(<TilePicture i={can.at(-1)!} size={58} />, `${(s.houses[can.at(-1)!] ?? 0) === HOTEL - 1 ? 'Otel' : 'Ev'} kurabilirsin`, 'Ev kurduğun şehrin kirası hızla artar.', buttons);
  if (t.kind === 'rest') return box(picture, 'Çay molası', 'Burada kimse kimseye bir şey ödemez.', buttons);
  return box(s.own[i] === me ? picture : face(me), s.own[i] === me ? `${t.name} senin` : 'Hamlen tamam', last, buttons);
}

function Bid({ max, price, box }: { max: number; price: number; box(extra: ComponentChildren, bid: number): ComponentChildren }) {
  const fit = (v: number) => Math.max(MIN_BID, Math.min(max, v));
  const [bid, setBid] = useState(() => fit(Math.round((price * 0.6) / 10) * 10));
  useEffect(() => setBid(fit), [max]);
  const by = (v: number) => <button aria-label={`${Math.abs(v)} ₺ ${v > 0 ? 'artır' : 'azalt'}`} onClick={() => setBid(fit(bid + v))}>{v > 0 ? '+' : '−'}{Math.abs(v)}</button>;
  return <>{box(<div class="k-step">{by(-50)}{by(-10)}<output>{lira(bid)}</output>{by(10)}{by(50)}</div>, bid)}</>;
}
