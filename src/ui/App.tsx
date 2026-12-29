import { useEffect, useState } from 'preact/hooks';
import { inGame } from '../core/engine';
import { connected, tick, visible } from '../net/connection';
import { configured } from '../net/firebase';
import { live, loadError, watchGame } from '../net/game';
import { status } from '../net/identity';
import { dev } from '../net/mode';
import { active, isAdmin, loaded, me, openStore } from '../net/store';
import { DevBar } from './DevBar';
import { Hello, NotReady } from './Hello';
import { Home, Nav, Ranking, SetUpGame } from './Home';
import { People } from './People';
import { route } from './route';
import { Manage, Table } from './Table';
import { Toast } from './toast';

/** Kısa kesintilerde yanıp sönmesin diye iki saniye sonra çıkar. */
function Linking() {
  const [since, setSince] = useState(0);
  const lost = !connected.value && visible.value;
  useEffect(() => { setSince(lost ? Date.now() : 0); }, [lost]);
  void tick.value;
  return since && Date.now() - since > 2000 ? <div class="linking" role="status">Bağlanıyor</div> : null;
}

function Site() {
  const [manage, setManage] = useState(false);
  const [left, setLeft] = useState('');
  const g = live.value;
  const over = !!g?.env.ranking;
  // Biten oyun geri alınır ya da baştan başlarsa ana sayfaya geçmiş olan da masaya döner.
  useEffect(() => { if (g && !over) setLeft(''); }, [g?.gid, over]);
  const mine = g && (inGame(g.env).includes(me.value) || g.env.out.includes(me.value));
  if (!loaded.value || (active.value && !g && !loadError.value)) return <div class="page" aria-busy="true" />;
  if (g && mine && !(over && g.gid === left)) return <Table key={g.gid} onLeave={() => setLeft(g.gid)} />;

  const [page, arg] = route.value;
  return (
    <div class="page">
      {loadError.value && <div class="wrap"><div class="note" style={{ marginTop: '12px' }}><span>Sitenin yeni sürümü var.</span><button onClick={() => location.reload()}>Yenile</button></div></div>}
      {page === 'siralama' ? <Ranking />
        : page === 'oyuncular' && isAdmin.value ? <People />
          : page === 'kur' && arg ? <SetUpGame id={arg} />
            : <Home manage={isAdmin.value && <button onClick={() => setManage(true)}>Yönet</button>} />}
      {page !== 'kur' && <div style={{ marginTop: 'auto', position: 'sticky', bottom: 0 }}><Nav /></div>}
      {manage && g && <Manage onClose={() => setManage(false)} />}
    </div>
  );
}

export function App() {
  const s = status.value;
  const pid = s.at === 'in' ? s.pid : null;
  useEffect(() => {
    if (!pid) return;
    const stops = [openStore(pid), watchGame()];
    return () => stops.reverse().forEach((stop) => stop());
  }, [pid]);
  if (!configured) return <NotReady />;
  return <>{pid ? <Site /> : <Hello />}{dev && pid && <DevBar />}<Linking /><Toast /></>;
}
