import { liveHome } from '../net/mode';
import { useEffect, useRef, useState } from 'preact/hooks';
import { inGame, stepKey } from '../core/engine';
import { score } from '../core/scores';
import type { Pid } from '../core/types';
import { findGame } from '../games';
import { connected, keepAwake } from '../net/connection';
import { act, awaited, closeGame, finish, join, leave, live, missed, restart, sending, skip, startGame, timeLeft, undoLast, type Live } from '../net/game';
import { here, isAdmin, me, nameOf } from '../net/store';
import { Avatar } from './Avatar';
import { Podium } from './Home';
import { Icon, type IconName } from './icons';
import { Sheet } from './Sheet';
import { attempt } from './toast';

const names = (pids: Pid[]) => new Intl.ListFormat('tr').format(pids.map(nameOf));

/** Kalan süreyi gösteren ışık dizisi. Süre durunca maviye döner. */
function Bulbs({ share, running }: { share: number; running: boolean }) {
  const n = 13;
  return (
    <svg class="bulbs" aria-hidden="true" viewBox="0 0 390 46" preserveAspectRatio="xMidYMin slice">
      <path d="M0 6 Q195 36 390 6" fill="none" stroke="#4E7A6E" stroke-width="2" />
      {Array.from({ length: n }, (_, i) => {
        const x = 15 + i * 30;
        const y = 6 + 60 * (x / 390) * (1 - x / 390);
        return <g key={i}><path d={`M${x} ${y}v5`} stroke="#4E7A6E" stroke-width="3" /><circle cx={x} cy={y + 9} r="5.5" fill={i < Math.ceil(share * n) ? (running ? '#FFC857' : '#79BBD0') : '#2A5449'} /></g>;
      })}
    </svg>
  );
}

const lastMove = (g: Live) => {
  const last = g.env.last;
  if (!last) return 'Önceki hâle döner';
  const who = nameOf(last.pid);
  return { act: `${who} son hamleyi yaptı`, skip: `${who} pas geçildi`, timeout: `${who} için süre doldu`, leave: `${who} çıkarıldı`, join: `${who} geri alındı`, finish: `${who} oyunu bitirdi` }[last.kind];
};

export type ManageMode = 'menu' | 'skip' | 'leave' | 'finish' | 'restart' | 'stop';

/** Yöneticinin oyun sırasındaki düğmeleri. */
export function Manage({ onClose, initial = 'menu' }: { onClose(): void; initial?: ManageMode }) {
  const [mode, setMode] = useState<ManageMode>(initial);
  const g = live.value;
  // Yalnızca ekranda görülen hamle geri alınsın.
  if (!g) return null;
  const busy = !connected.value || sending.value > 0;
  const run = async (task: () => Promise<unknown>) => { if (await attempt(task)) onClose(); };
  const item = (icon: IconName, title: string, sub: string, onClick: () => void, off = false) => (
    <button class="act" disabled={busy || off} onClick={onClick}><Icon name={icon} size={26} /><span><b>{title}</b><small>{sub}</small></span></button>
  );
  const who = (pids: Pid[], pick: (p: Pid) => Promise<unknown>) => (
    <div>{pids.map((p) => <button key={p} class="act" disabled={busy} onClick={() => run(() => pick(p))}><Avatar pid={p} size={44} lit={here.value.has(p)} /><b>{nameOf(p)}</b></button>)}</div>
  );
  const sure = (text: string, yes: string, task: () => Promise<unknown>) => (
    <div class="stack"><p>{text}</p><div class="row"><button class="btn" onClick={() => setMode('menu')}>Vazgeç</button><button class="btn red" disabled={busy} onClick={() => run(task)}>{yes}</button></div></div>
  );
  const wait = awaited.value;
  const endless = !!g.module.rules.finish && !g.env.ranking;
  const countable = endless && !!g.module.rules.finish!(g.env.game);
  return (
    <Sheet title={{ menu: 'Oyunu yönet', skip: 'Kim pas geçilsin?', leave: 'Kim çıkarılsın?', finish: 'Oyun bitsin mi?', restart: 'Baştan başlasın mı?', stop: 'Oyun kapansın mı?' }[mode]} onClose={onClose}>
      {mode === 'menu' && <div>
        {item('undo', 'Son hamleyi geri al', lastMove(g), () => run(() => undoLast(g.rev)), g.env.undoTo === null)}
        {item('skip', 'Pas geç', wait.length ? `Beklenen: ${names(wait)}` : 'Şu an beklenen yok', () => (wait.length === 1 ? run(() => skip(wait[0]!)) : setMode('skip')), !wait.length)}
        {item('leave', 'Birini oyundan çıkar', 'Oyun onsuz devam eder', () => setMode('leave'), inGame(g.env).length <= 2)}
        {g.env.out.map((p) => item('join', `${nameOf(p)} geri dönsün`, 'Kaldığı yerden katılır', () => run(() => join(p))))}
        {endless && item('crown', 'Oyunu bitir', countable ? 'Puanlar verilir, sıralama açılır' : 'Önce ilk el ya da tur tamamlanmalı', () => setMode('finish'), !countable)}
        {item('restart', 'Oyunu baştan başlat', 'Bu oyundaki hamleler silinir', () => setMode('restart'))}
        {item('stop', 'Oyunu kapat', 'Herkes ana sayfaya döner', () => setMode('stop'))}
      </div>}
      {mode === 'skip' && who(wait, skip)}
      {mode === 'leave' && who(inGame(g.env), leave)}
      {mode === 'finish' && sure('Kazananlar açıklanır ve puanlar gecenin sıralamasına eklenir. Yarım kalan el varsa sayılmaz.', 'Oyunu bitir', finish)}
      {mode === 'restart' && sure('Bu oyundaki bütün hamleler silinir. Yanlışlıkla olursa geri alabilirsin.', 'Baştan başlat', restart)}
      {mode === 'stop' && sure(countable ? 'Bu oyundaki puanlar silinir. Puanlar sayılsın istiyorsan vazgeçip “Oyunu bitir”i seç.' : 'Yarım kalan oyun puan vermez.', 'Kapat', closeGame)}
    </Sheet>
  );
}

/** Beklenen herkes uzaktaysa çıkar. Kısa kilitlenmelerde ekran zıplamasın diye biraz bekler. */
function useAbsent(): Pid[] {
  const absent = awaited.value.filter((p) => !here.value.has(p));
  const all = absent.length > 0 && absent.length === awaited.value.length;
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!all) { setShow(false); return; }
    const t = setTimeout(() => setShow(true), 3000);
    return () => clearTimeout(t);
  }, [all]);
  return show && all ? absent : [];
}

const Nudge = ({ pids }: { pids: Pid[] }) => {
  const text = `${names(pids)}, sıra sende! GameNight'ı aç: ${location.origin}${liveHome}`;
  return <a class="btn gold" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(text)}`}><Icon name="chat" />WhatsApp'tan haber ver</a>;
};

function Waiting({ absent, g }: { absent: Pid[]; g: Live }) {
  const one = absent[0]!;
  return (
    <main class="wrap narrow main wait">
      <Avatar pid={one} size={150} lit={false} />
      <h1>{absent.length === 1 ? `Sıra: ${nameOf(one)}` : 'Beklenenler var'}</h1>
      <p class="soft">{absent.length === 1 ? 'Şu an burada değil.' : `${names(absent)} şu an burada değil.`} Ekranını açınca oyun kaldığı yerden devam eder.</p>
      <div class="stack">
        <Nudge pids={absent} />
        {isAdmin.value && absent.length === 1 && <div class="row">
          <button class="btn small" disabled={sending.value > 0} onClick={() => attempt(() => skip(one))}>Pas geç</button>
          <button class="btn small" disabled={sending.value > 0 || inGame(g.env).length <= 2} onClick={() => attempt(() => leave(one))}>Onsuz devam et</button>
        </div>}
      </div>
    </main>
  );
}

function Finished({ g, onLeave }: { g: Live; onLeave(): void }) {
  const [busy, setBusy] = useState(false);
  const { place, points } = score(g.env.ranking!);
  const again = inGame(g.env);
  const min = findGame(g.meta.game)?.min ?? 0;
  const rows = g.env.ranking!.flat().map((pid) => ({ pid, place: place[pid]!, note: `+${points[pid]} puan` }));
  const run = async (task: () => Promise<unknown>) => { setBusy(true); await attempt(task); setBusy(false); };
  return (
    <>
      <Podium rows={rows.slice(0, 3)} />
      <main class="wrap narrow main">
        <h1>Oyun bitti</h1>
        <ol class="list">{rows.slice(3).map((r) => <li key={r.pid}><span class="n">{r.place}</span><Avatar pid={r.pid} size={40} /><span class="who cut">{nameOf(r.pid)}</span><span class="pts">{r.note}</span></li>)}</ol>
        <div class="stack" style={{ marginTop: 'auto' }}>
          {isAdmin.value && <button class="btn gold" disabled={busy || again.length < min} onClick={() => run(() => startGame(g.meta.game, again, g.env.option))}>{again.length < min ? `Tekrar oynamak için en az ${min} kişi gerek` : 'Tekrar oyna'}</button>}
          <button class="btn" disabled={busy} onClick={() => (isAdmin.value ? run(closeGame) : onLeave())}>Ana sayfa</button>
        </div>
      </main>
    </>
  );
}

export function Table({ onLeave }: { onLeave(): void }) {
  const [manage, setManage] = useState<ManageMode | null>(null);
  const g = live.value!;
  const absent = useAbsent();
  useEffect(() => keepAwake(), []);
  // Ekran bu hamleyle birlikte mi açıldı, yoksa oyun gözümüzün önünde mi ilerledi?
  const first = useRef(g.rev);
  const wait = awaited.value;
  const mine = wait.includes(me.value);
  const time = wait.map(timeLeft).filter((t) => t !== null).sort((a, b) => a.left - b.left)[0];
  const { View, rules, compact } = g.module;
  const step = stepKey(rules, g.env);
  const away = wait.filter((p) => !here.value.has(p));

  return (
    <div class="page dark">
      {!(compact && !g.env.ranking && !absent.length) && <Bulbs share={time ? time.left / time.total : 1} running={time ? time.running : true} />}
      <header class="wrap top" style={{ minHeight: '56px', justifyContent: 'space-between' }}>
        <div><strong>{findGame(g.meta.game)?.name}</strong>{time && <div class="soft" data-testid="time">{time.running ? `${Math.ceil(time.left)} saniye` : 'Süre durdu'}</div>}</div>
        {isAdmin.value && <button class="icon" aria-label="Oyunu yönet" onClick={() => setManage('menu')}><Icon name="crown" /></button>}
      </header>
      {missed.value > 0 && <div class="wrap"><div class="note" role="status"><span>Sen yokken {missed.value} hamle oynandı</span><button onClick={() => { missed.value = 0; }}>Tamam</button></div></div>}
      {g.env.out.includes(me.value) && <div class="wrap"><div class="note"><span>Şu an izliyorsun. Yönetici seni oyuna geri alabilir.</span></div></div>}
      {g.env.ranking ? <Finished g={g} onLeave={onLeave} />
        : absent.length ? <Waiting absent={absent} g={g} />
          : <>
            <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              <View state={g.env.game} me={me.value} players={inGame(g.env)} nameOf={nameOf} resumed={first.current === g.rev}
                canAct={mine && connected.value && sending.value === 0} act={(a) => { void attempt(() => act(step, a)); }}
                finish={isAdmin.value && rules.finish?.(g.env.game) ? () => setManage('finish') : undefined} />
            </main>
            {away.length > 0 && <div class="wrap" style={{ paddingBottom: '20px' }}><div class="note"><span>{names(away)} şu an burada değil</span></div></div>}
          </>}
      {manage && <Manage initial={manage} onClose={() => setManage(null)} />}
    </div>
  );
}
