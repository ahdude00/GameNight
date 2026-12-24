import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { now } from '../net/connection';
import { confirmMe, createFirstAdmin, rejectMe, status } from '../net/identity';
import { Ornament, balls } from './Avatar';
import { PlayerForm } from './People';
import { attempt } from './toast';

const Hang = ({ look = 'b3', ball = balls[0]!, lit = true, size = 180 }) => (
  <div class="hang"><i /><Ornament look={look} ball={ball} size={size} lit={lit} /></div>
);

const Plain = ({ title, children, lit = false }: { title: string; children?: ComponentChildren; lit?: boolean }) => (
  <div class="hello"><Hang lit={lit} /><div class="say"><h1>{title}</h1>{children}</div></div>
);

export const NotReady = () => (
  <Plain title="Site hazırlanıyor"><p>Veritabanı bağlantısı henüz eklenmedi.</p></Plain>
);

export function Hello() {
  const [busy, setBusy] = useState(false);
  const s = status.value;
  const once = (task: () => Promise<unknown>) => async () => { setBusy(true); await attempt(task); setBusy(false); };

  switch (s.at) {
    case 'loading': return <Plain title="Bağlanıyor" lit />;
    case 'nolink': return <Plain title="Sana özel linki aç"><p>GameNight'a kişisel linkinle girilir. Linkin yoksa yöneticiden iste.</p></Plain>;
    case 'nodev': return <Plain title="Önce siteye gir"><p>Deneme alanı yalnızca oyunculara açık. Kişisel linkinle siteye girip yeniden dene.</p><a class="btn gold" href={location.pathname}>Siteye git</a></Plain>;
    case 'badlink': return <Plain title="Bu link artık geçerli değil"><p>Yöneticiden yeni linkini iste. Puanların duruyor.</p></Plain>;
    case 'confirm': return (
      <div class="hello">
        <Hang look={s.player.avatar} ball={s.player.ball} />
        <div class="say">
          <h1>Merhaba {s.player.name}</h1>
          <p>Bu link sana özel. Bir kez onayla, bu telefon seni hatırlasın.</p>
          <button class="btn gold" disabled={busy} onClick={once(confirmMe)}>Evet, benim</button>
          <button class="btn" disabled={busy} onClick={once(rejectMe)}>Ben {s.player.name} değilim</button>
        </div>
      </div>
    );
    case 'setup': return (
      <div class="hello">
        <Hang size={90} />
        <div class="say">
          <h1>İlk kurulum</h1>
          <p>Yönetici sen olacaksın. Arkadaşlarını sonra ekleyeceksin.</p>
          <PlayerForm submit="Siteyi kur" onSubmit={(data) => createFirstAdmin({ ...data, createdAt: now() })} />
        </div>
      </div>
    );
    case 'in': return null;
  }
}
