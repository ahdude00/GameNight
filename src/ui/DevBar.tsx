import { useState } from 'preact/hooks';
import type { Pid } from '../core/types';
import { awaited } from '../net/game';
import { playAs, resetDev } from '../net/identity';
import { liveHome } from '../net/mode';
import { loaded, me, nameOf, order } from '../net/store';
import { Avatar } from './Avatar';
import { Icon } from './icons';
import { Sheet } from './Sheet';
import { attempt } from './toast';

/** Deneme alanının düğmeleri: tek kişi bütün oyuncuların yerine oynayabilsin. */
export function DevBar() {
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!loaded.value) return null;
  const wait = awaited.value;
  const next = wait.includes(me.value) ? undefined : wait[0];
  const close = () => { setOpen(false); setSure(false); };
  const run = async (task: () => Promise<unknown>) => { setBusy(true); if (await attempt(task)) close(); setBusy(false); };
  const become = (pid: Pid) => run(() => playAs(pid));
  return (
    <>
      <div class="dev">
        <button class="cut" aria-label={`Deneme alanı, şu an ${nameOf(me.value)}`} onClick={() => setOpen(true)}>Deneme: {nameOf(me.value)}</button>
        {next && <button class="cut" disabled={busy} onClick={() => become(next)}>{nameOf(next)} ol</button>}
      </div>
      {open && (
        <Sheet title="Deneme alanı" sub="Her şey bu tarayıcıda kalır, gerçek siteye karışmaz." onClose={close}>
          {order.value.map((pid) => (
            <button class="act" key={pid} disabled={busy || pid === me.value} onClick={() => become(pid)}>
              <Avatar pid={pid} size={40} />
              <span><b>{nameOf(pid)}</b><small>{[pid === me.value && 'şu an sensin', wait.includes(pid) && 'hamlesi bekleniyor'].filter(Boolean).join(', ') || 'Yerine geç'}</small></span>
            </button>
          ))}
          <button class="act" disabled={busy} onClick={() => (sure ? run(resetDev) : setSure(true))}><Icon name="restart" size={26} />
            <span><b>{sure ? 'Emin misin? Sıfırlamak için yeniden dokun' : 'Deneme alanını sıfırla'}</b><small>Deneme puanları ve oyunları silinir, altı oyuncu yeniden kurulur</small></span></button>
          <a class="act" href={liveHome}><Icon name="leave" size={26} /><span><b>Gerçek siteye dön</b></span></a>
        </Sheet>
      )}
    </>
  );
}
