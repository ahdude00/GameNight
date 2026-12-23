import type { Pid } from '../../core/types';
import { CARDS, EACH, HOTEL, N, TILES } from './board';
import { REFILL, SALARY, type Event, type Table } from './rules';
import { lira } from './parts';

/** Olayı bir cümleyle anlatır. İsimlere ek getirilmez, her isimle doğru okunur. */
export function tell(ev: Event, name: (p: Pid) => string, t: Table): string {
  const who = 'p' in ev ? name(ev.p) : '';
  const tile = 'i' in ev ? TILES[ev.i]!.name : '';
  switch (ev.e) {
    case 'turn': return `Sıra: ${who}`;
    case 'dice': return `${who} ${ev.d[0]} ve ${ev.d[1]} attı`;
    case 'move': return `${who} ${TILES[(ev.from + ev.steps) % N]!.name} karesine geldi`;
    case 'jump': return `${who} ${TILES[ev.to]!.name} karesine gitti`;
    case 'salary': return `${who} Başla karesinden ${lira(SALARY)} aldı`;
    case 'buy': return `${who}, ${tile} tapusunu ${lira(ev.v)} ile aldı`;
    case 'auction': {
      const [win, v] = ev.bids[0] ?? ['', 0];
      return v ? `${name(win)}, ${tile} tapusunu ${lira(v)} ile kazandı` : `${tile} için teklif veren olmadı`;
    }
    case 'rent': return `${who}, ${name(ev.to)} oyuncusuna ${lira(ev.v)} kira ödedi`;
    case 'pay': return ev.why === 'tow' ? `${who} ${lira(ev.v)} verip yolu açtırdı` : `${who} bankaya ${lira(ev.v)} ödedi`;
    case 'card': return `${who} kart çekti: ${CARDS[ev.card]!.text}`;
    case 'win': return `${who} bankadan ${lira(ev.v)} aldı`;
    case 'each': return `Herkes ${who} oyuncusuna ${lira(EACH)} verdi`;
    case 'snow': return { in: `${who} karda kaldı`, wait: `${who} karda beklemeye devam ediyor`, out: `${who} kardan çıktı` }[ev.how];
    case 'build': return `${who}, ${tile} şehrine ${t.houses[ev.i] === HOTEL ? 'otel' : 'ev'} kurdu`;
    case 'sell': {
      const homes = ev.list.filter((x) => x.house).length;
      const deeds = ev.list.length - homes;
      const what = ev.list.length === 1 ? `${TILES[ev.list[0]!.i]!.name} ${homes ? 'evini' : 'tapusunu'}` : [homes && `${homes} ev`, deeds && `${deeds} tapu`].filter(Boolean).join(' ve ');
      return `${who}, bankaya ${what} sattı ve ${lira(ev.list.reduce((sum, x) => sum + x.v, 0))} aldı`;
    }
    case 'offer': return `${who}, ${name(ev.to)} oyuncusuna takas öneriyor`;
    case 'trade': return `${who} ile ${name(ev.offer.to)} takas yaptı`;
    case 'refuse': return `${name(ev.to)} takası kabul etmedi`;
    case 'broke': return `${who} battı, ${lira(REFILL)} ile yeniden başlıyor`;
  }
}
