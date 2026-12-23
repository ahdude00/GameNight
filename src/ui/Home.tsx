import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { badges, standings } from '../core/scores';
import type { Pid } from '../core/types';
import { findGame, games } from '../games';
import { serverNow } from '../net/connection';
import { live, startGame } from '../net/game';
import { active, here, isAdmin, me, nameOf, order, results } from '../net/store';
import { Avatar } from './Avatar';
import { Icon, type IconName } from './icons';
import { go, route } from './route';
import { attempt } from './toast';

function untilNewYear(t: number): string {
  const d = new Date(t);
  if (d.getMonth() === 0 && d.getDate() <= 2) return 'Mutlu yıllar!';
  const min = Math.ceil((new Date(d.getFullYear() + 1, 0, 1).getTime() - t) / 60_000);
  const [days, hours, mins] = [Math.floor(min / 1440), Math.floor((min % 1440) / 60), min % 60];
  const parts = days ? [`${days} gün`, hours && `${hours} saat`] : [hours && `${hours} saat`, mins && `${mins} dakika`];
  return `Yeni yıla ${parts.filter(Boolean).join(' ')}`;
}

const drop = [14, 30, 10, 26, 12, 24];

function Strand({ pids }: { pids: Pid[] }) {
  return (
    <div class="garland">
      <svg aria-hidden="true" viewBox="0 0 390 40" preserveAspectRatio="none"><path d="M0 4 Q195 60 390 4" fill="none" stroke="#0F3B33" stroke-width="2" vector-effect="non-scaling-stroke" /></svg>
      <ul aria-label="Oyuncular">
        {pids.map((pid, i) => {
          const x = (i + 0.5) / pids.length;
          const lit = here.value.has(pid);
          return (
            <li key={pid} style={{ paddingTop: `${4 + 112 * x * (1 - x)}px` }}>
              <i style={{ height: `${drop[i % drop.length]}px` }} />
              <Avatar pid={pid} size={50} lit={lit} />
              <span class="cut">{pid === me.value ? 'Sen' : nameOf(pid)}</span>
              {!lit && <small>uzakta</small>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function Home({ manage }: { manage: ComponentChildren }) {
  const all = order.value;
  const half = all.length > 6 ? Math.ceil(all.length / 2) : all.length;
  const table = live.value;
  return (
    <>
      <header class="wrap top"><span class="brand">GameNight</span></header>
      <Strand pids={all.slice(0, half)} />
      {all.length > half && <Strand pids={all.slice(half)} />}
      <main class="wrap main">
        <h1>{untilNewYear(serverNow.value)}</h1>
        {active.value && table && !table.env.ranking && (
          <div class="note"><span>Şu an {findGame(table.meta.game)?.name} oynanıyor</span>{manage}</div>
        )}
        {games.length === 0 ? (
          <div class="empty"><Icon name="games" size={40} /><h2>Oyunlar yakında</h2><p class="soft">Şimdilik linkini aç, telefonunu tanıt. Oyunlar buraya gelecek.</p></div>
        ) : (
          <ul class="tiles" aria-label="Oyunlar">
            {games.map((g) => (
              <li key={g.id}><button class="tile" style={{ background: g.color, color: g.ink }} disabled={!isAdmin.value || !!active.value}
                onClick={() => go(`kur/${g.id}`)}>{g.Art && <g.Art />}<span>{g.name}</span></button></li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}

export function SetUpGame({ id }: { id: string }) {
  const game = findGame(id);
  const [off, setOff] = useState<Record<Pid, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [option, setOption] = useState(game?.choice?.options[0]?.id);
  if (!game || !isAdmin.value) return null;
  const chosen = order.value.filter((p) => !off[p]);
  const problem = chosen.length < game.min ? `Bu oyun için en az ${game.min} kişi seç`
    : chosen.length > game.max ? `Bu oyun en fazla ${game.max} kişilik` : '';
  return (
    <>
      <header class="wrap narrow top"><button class="icon" aria-label="Ana sayfaya dön" onClick={() => go('')}><Icon name="back" /></button><strong>{game.name}</strong></header>
      <main class="wrap narrow main">
        <div class="stack" style={{ gap: '6px' }}><h1 style={{ fontSize: '34px' }}>Kimler oynuyor?</h1><p class="soft">Işığı yanan şu an sitede. Uzakta olanı da seçebilirsin.</p></div>
        <div class="pick">
          {order.value.map((pid) => {
            const lit = here.value.has(pid);
            return (
              <button key={pid} aria-pressed={!off[pid]} onClick={() => setOff({ ...off, [pid]: !off[pid] })}>
                {!off[pid] && <span class="tick"><Icon name="check" size={16} /></span>}
                <Avatar pid={pid} size={72} lit={lit} /><span class="cut">{nameOf(pid)}</span>
                <small>{pid === me.value ? 'sen' : lit ? 'hazır' : 'uzakta'}</small>
              </button>
            );
          })}
        </div>
        {game.choice && <div class="stack" role="group" aria-label={game.choice.title}>
          <h2>{game.choice.title}</h2>
          <div class="choice">{game.choice.options.map((o) => (
            <button key={o.id} aria-pressed={option === o.id} onClick={() => setOption(o.id)}><b>{o.name}</b><small>{o.sub}</small></button>
          ))}</div>
        </div>}
        <button class="btn red" style={{ marginTop: 'auto' }} disabled={!!problem || busy || !!active.value} onClick={async () => {
          setBusy(true);
          if (await attempt(() => startGame(game.id, chosen, option))) go('');
          setBusy(false);
        }}>{problem || `${chosen.length} kişiyle başlat`}</button>
      </main>
    </>
  );
}

const badgeIcon: Record<string, IconName> = { winner: 'crown', streak: 'star', marathon: 'games' };

export function Podium({ rows }: { rows: { pid: Pid; place: number; note: string }[] }) {
  const [a, b, c] = rows;
  return (
    <ol class="podium">
      {[b, a, c].map((r) => r && (
        <li key={r.pid}>
          <i style={{ height: r === a ? '16px' : r === b ? '72px' : '108px' }} />
          <Avatar pid={r.pid} size={r === a ? 112 : r === b ? 84 : 72} />
          <b class="cut">{r.place}. {nameOf(r.pid)}</b><span class="soft">{r.note}</span>
        </li>
      ))}
    </ol>
  );
}

export function Ranking() {
  const list = Object.values(results.value);
  const rows = standings(order.value, list);
  const won = badges(order.value, list);
  return (
    <>
      {list.length > 0 && <Podium rows={rows.slice(0, 3).map((r) => ({ ...r, note: `${r.points} puan` }))} />}
      <main class="wrap narrow main">
        <h1>Gecenin sıralaması</h1>
        {list.length === 0 ? (
          <div class="empty"><Icon name="rank" size={40} /><h2>Henüz oyun oynanmadı</h2><p class="soft">İlk oyun bitince puanlar burada görünecek.</p></div>
        ) : (
          <ol class="list">
            {rows.slice(3).map((r) => (
              <li key={r.pid}><span class="n">{r.place}</span><Avatar pid={r.pid} size={40} /><span class="who cut">{nameOf(r.pid)}</span><span class="pts">{r.points}</span></li>
            ))}
          </ol>
        )}
        {won.length > 0 && (
          <section class="stack"><h2>Başarılar</h2>
            <ul class="badges">{won.map((b) => <li key={b.id}><span><Icon name={badgeIcon[b.id]!} size={30} /></span>{b.name}<small>{b.pids.map(nameOf).join(', ')}</small></li>)}</ul>
          </section>
        )}
      </main>
    </>
  );
}

export function Nav() {
  const here = route.value[0] ?? '';
  const link = (path: string, icon: IconName, text: string) =>
    <a href={`#/${path}`} aria-current={here === path ? 'page' : undefined}><Icon name={icon} />{text}</a>;
  return (
    <nav class="nav" aria-label="Ana menü"><div class="wrap">
      {link('', 'games', 'Oyunlar')}{link('siralama', 'rank', 'Sıralama')}{isAdmin.value && link('oyuncular', 'people', 'Oyuncular')}
    </div></nav>
  );
}
