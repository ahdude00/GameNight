import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { GameViewProps, Pid } from '../../core/types';
import { Avatar, MaskPath } from '../../ui/Avatar';
import { useDraft } from '../../ui/draft';
import { CLUE_MAX, MORE, enough, type Action, type State } from './rules';
import './style.css';

type Props = GameViewProps<State, Action>;

/** Emre'ymiş, Can'mış, Ahmet'miş, Uğur'muş */
export function wasSuffix(name: string): string {
  const vowels = name.toLocaleLowerCase('tr').match(/[aâeıiîoöuûü]/g);
  const last = vowels?.at(-1) ?? 'i';
  const i = /[aâı]/.test(last) ? 'ı' : /[ouû]/.test(last) ? 'u' : /[öü]/.test(last) ? 'ü' : 'i';
  return `${name}'${/[aâeıiîoöuûü]$/i.test(name) ? 'y' : ''}m${i}ş`;
}

/** Basılı tutulduğu sürece açık kalır; parmak çekilince, odak veya ekran gidince kapanır. */
function useHold() {
  const [open, setOpen] = useState(false);
  const hide = () => setOpen(false);
  useEffect(() => {
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, []);
  return {
    open,
    hold: {
      onPointerDown: () => setOpen(true), onPointerUp: hide, onPointerLeave: hide, onPointerCancel: hide,
      onKeyDown: (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setOpen(true); } },
      onKeyUp: hide, onBlur: hide, onContextMenu: (e: Event) => e.preventDefault(),
    },
  };
}

const Flake = () => (
  <svg aria-hidden="true" width="130" height="130" viewBox="-75 -75 150 150" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round">
    {[0, 60, 120, 180, 240, 300].map((a) => <path key={a} transform={`rotate(${a})`} d="M0 0V-64M0 -34l-14 -13M0 -34l14 -13M0 -50l-10 -9M0 -50l10 -9" />)}
  </svg>
);
const Mask = ({ width }: { width: number }) => <svg aria-hidden="true" width={width} viewBox="24 52 52 24"><MaskPath /></svg>;

function BigCard({ state, me, onSeen }: { state: State; me: Pid; onSeen(): void }) {
  const { open, hold } = useHold();
  useEffect(() => { if (open) onSeen(); }, [open]);
  const impostor = state.impostor === me;
  const longest = Math.max(...state.card.word.split(' ').map((w) => w.length));
  return (
    <button type="button" class="s-card" aria-label="Kelimeni görmek için basılı tut" {...hold}>
      <div class="s-turn" data-open={open}>
        <div class="s-face s-back"><Flake /><b>Basılı tut</b></div>
        <div class="s-face s-front" aria-hidden={!open}>
          {impostor ? <>
            <Mask width={130} /><strong style={{ fontSize: '36px' }}>Sahtekâr sensin</strong>
            <span>Kelimeyi bilmiyorsun, çaktırma.</span>
          </> : <><span>Kelimen</span><strong style={{ fontSize: `${Math.min(50, 400 / longest)}px` }}>{state.card.word}</strong></>}
          <span class="s-cat">{state.card.category}</span>
        </div>
      </div>
    </button>
  );
}

/** Oyun sürerken kartına yeniden bakmak için. */
function Peek({ state, me }: { state: State; me: Pid }) {
  const { open, hold } = useHold();
  if (!state.order.includes(me)) return null;
  return (
    <button type="button" class="s-peek" data-open={open} {...hold}>
      {open ? <><b>{state.impostor === me ? 'Sahtekâr sensin' : state.card.word}</b><small>{state.card.category}</small></>
        : <><b>Kartına bak</b><small>Basılı tut</small></>}
    </button>
  );
}

function Faces({ pids, nameOf, label }: { pids: Pid[]; nameOf(p: Pid): string; label: string }) {
  return (
    <div class="s-faces"><span class="soft">{label}</span>
      <ul>{pids.map((p) => <li key={p}><Avatar pid={p} size={38} /><span class="cut">{nameOf(p)}</span></li>)}</ul>
    </div>
  );
}

function Before({ state, nameOf }: Props) {
  const b = state.before;
  if (!b) return null;
  return <p class="soft s-center">{b.void ? 'Biri oyundan çıkınca el yenilendi.' : `Önceki elde sahtekâr ${nameOf(b.impostor)}, kelime “${b.word}” idi.`}</p>;
}

function Cards(props: Props) {
  const { state: s, me, canAct, act, nameOf } = props;
  const [seen, setSeen] = useState(false);
  const inHand = s.order.includes(me);
  const ready = s.ready.includes(me);
  const waiting = s.order.filter((p) => !s.ready.includes(p));
  return (
    <div class="wrap narrow s-main">
      <h1 class="s-center">{inHand ? 'Kartına kimse bakmasın' : 'Kartlar dağıtıldı'}</h1>
      {inHand ? <BigCard state={s} me={me} onSeen={() => setSeen(true)} /> : <p class="soft s-center">Bu el sürüyor, sonraki elde sen de varsın.</p>}
      <Before {...props} />
      <div class="s-foot">
        {inHand && !ready ? <button class="btn gold" disabled={!canAct || !seen} onClick={() => act({ ready: true })}>{seen ? 'Kartımı gördüm' : 'Önce kartına bak'}</button>
          : <Faces pids={waiting} nameOf={nameOf} label="Kartına bakması beklenenler" />}
      </div>
    </div>
  );
}

function cluesOf(s: State, pid: Pid) { return s.clues.filter((c) => c.pid === pid); }

/** Masadaki yerler: ben altta, diğerleri ipucu sırasıyla saat yönünde. */
function seats(order: Pid[], me: Pid) {
  const at = order.indexOf(me);
  const others = at < 0 ? order : [...order.slice(at + 1), ...order.slice(0, at)];
  const side = Math.floor(others.length / 2);
  const odd = others.length % 2;
  return { left: others.slice(0, side).reverse(), top: odd ? others[side]! : null, right: others.slice(side + odd) };
}

function Seat({ pid, side, props }: { pid: Pid; side: 'left' | 'right' | 'top' | 'me'; props: Props }) {
  const { state: s, nameOf, me } = props;
  const turn = s.order[s.turn] === pid;
  const said = cluesOf(s, pid).slice(-2);
  const now = said.at(-1)?.lap === s.lap;
  return (
    <div class={`s-seat s-${side}`} data-turn={turn}>
      <div class="s-who"><Avatar pid={pid} size={side === 'me' ? 72 : 58} /><span class="cut">{pid === me ? 'Sen' : nameOf(pid)}</span></div>
      {(said.length > 0 || turn) && (
        <div class="s-say" data-new={now} key={`${said.length}${turn}`}>
          {said.map((c) => <span key={c.lap} class={c.lap === s.lap ? '' : 's-old'}>{c.text ?? 'pas'}</span>)}
          {turn && <span class="s-dots" aria-label="düşünüyor"><i /><i /><i /></span>}
        </div>
      )}
    </div>
  );
}

function ClueForm({ state: s, canAct, act }: Props) {
  // Yarım kalan yazı yalnızca aynı elin aynı turunda geri gelir.
  const key = `${s.seed}.${s.deal}.${s.lap}`;
  const [draft, setDraft] = useDraft('sahtekar', { key: '', text: '' });
  const text = draft.key === key ? draft.text : '';
  return (
    <form class="s-panel" onSubmit={(e) => { e.preventDefault(); if (canAct && text.trim()) act({ clue: text }); }}>
      <label for="ipucu">Sıra sende, tek kelimelik ipucu ver</label>
      <div class="s-write">
        <input id="ipucu" type="text" placeholder="İpucun" autocomplete="off" autocapitalize="none" enterkeyhint="send" maxLength={CLUE_MAX}
          value={text} onInput={(e) => setDraft({ key, text: e.currentTarget.value })} />
        <button class="btn gold" disabled={!canAct || !text.trim()}>Gönder</button>
      </div>
    </form>
  );
}

function Clues(props: Props) {
  const { state: s, me, nameOf } = props;
  const { left, top, right } = seats(s.order, me);
  const turn = s.order[s.turn]!;
  const nextUp = s.order[s.turn + 1];
  return (
    <>
      <div class="s-table">
        <div class="s-cloth" aria-hidden="true" />
        {top && <Seat pid={top} side="top" props={props} />}
        <div class="s-sides">
          <div>{left.map((p) => <Seat key={p} pid={p} side="left" props={props} />)}</div>
          <div>{right.map((p) => <Seat key={p} pid={p} side="right" props={props} />)}</div>
        </div>
        {s.order.includes(me) && <Seat pid={me} side="me" props={props} />}
      </div>
      <div class="s-bottom">
        <div class="wrap narrow s-peekrow"><span class="soft">{s.hands + 1}. el, {s.lap}. ipucu turu</span><Peek state={s} me={me} /></div>
        {turn === me ? <ClueForm {...props} />
          : <div class="s-panel" role="status"><b>{nameOf(turn)} ipucu düşünüyor</b><span class="soft">{nextUp === me ? 'Sıradaki sensin, hazırlan.' : nextUp ? `Sonra: ${nameOf(nextUp)}` : 'Bu turun son ipucu, ardından oylama var.'}</span></div>}
      </div>
    </>
  );
}

function Votes({ state: s, me, canAct, act, nameOf }: Props) {
  const [pick, setPick] = useState<string | null>(null);
  const voter = s.order.includes(me) && !(me in s.votes);
  const text = (p: Pid) => cluesOf(s, p).map((c) => c.text ?? 'pas').join(', ');
  const chosen = pick === MORE || (pick && s.order.includes(pick)) ? pick : null;
  return (
    <div class="wrap narrow s-main">
      <h1 class="s-center">Sahtekâr kim?</h1>
      <p class="soft s-center">Oylar aynı anda açılacak.</p>
      <div class="s-people">
        {s.order.filter((p) => p !== me).map((p) => (
          <button key={p} type="button" aria-pressed={chosen === p} disabled={!voter} onClick={() => setPick(chosen === p ? null : p)}>
            <Avatar pid={p} size={64} mood={chosen === p ? 'saskin' : 'mutlu'} /><b class="cut">{nameOf(p)}</b><small>{text(p)}</small>
          </button>
        ))}
      </div>
      <div class="s-foot">
        <div class="row">
          <Peek state={s} me={me} />
          {voter && <button type="button" class="s-more" aria-pressed={chosen === MORE} onClick={() => setPick(chosen === MORE ? null : MORE)}>Bir tur daha ipucu</button>}
        </div>
        {voter ? <>
          <button class="btn gold" disabled={!canAct || !chosen} onClick={() => act({ vote: chosen! })}>
            {!chosen ? 'Şüphelendiğin kişiye dokun' : chosen === MORE ? 'Bir tur daha iste' : `Oyumu ver: ${nameOf(chosen)}`}</button>
        </> : <Faces pids={s.order.filter((p) => !(p in s.votes))} nameOf={nameOf} label="Oyu beklenenler" />}
      </div>
    </div>
  );
}

const colors = ['#FFC857', '#F0953A', '#D8344A', '#79BBD0', '#F1F5F3'];
const Confetti = () => (
  <div class="s-confetti" aria-hidden="true">
    {Array.from({ length: 36 }, (_, i) => (
      <i key={i} style={{ left: `${(i * 37) % 100}%`, background: colors[i % 5], width: `${7 + (i % 3) * 2}px`, height: i % 2 ? '14px' : '6px', animationDelay: `${(i * 53) % 700}ms`, '--spin': `${200 + ((i * 97) % 500)}deg` }} />
    ))}
  </div>
);

function Result({ state: s, me, canAct, act, nameOf, resumed, finish }: Props) {
  const need = enough(s) - s.ready.length;
  const right = Object.values(s.votes).filter((v) => v === s.impostor).length;
  const rows = Object.entries(s.score).sort((a, b) => b[1] - a[1]);
  const vote = (p: Pid): ComponentChildren => {
    if (p === s.impostor) return 'sahtekâr';
    if (!(p in s.votes)) return null;
    const v = s.votes[p];
    return v === MORE ? 'bir tur daha istedi' : v ? `oyu: ${nameOf(v)}` : 'oy vermedi';
  };
  return (
    <div class={`wrap narrow s-main s-result${resumed ? ' s-still' : ''}`}>
      {s.caught && <Confetti />}
      <div class="s-reveal" data-caught={s.caught}>
        <Avatar pid={s.impostor} size={150} mood={s.caught ? 'saskin' : 'mutlu'} />
        <Mask width={92} />
      </div>
      <h1 class="s-center">Sahtekâr {wasSuffix(nameOf(s.impostor))}</h1>
      <p class="soft s-center">{s.caught ? `Yakalandı! ${right} kişi doğru bildi.` : right ? `Kaçmayı başardı, yalnızca ${right} kişi bildi.` : 'Kaçmayı başardı, kimse bilemedi.'} Kelime “{s.card.word}” idi.</p>
      <ol class="list s-score">
        {rows.map(([p, total]) => (
          <li key={p}><span class="n">{1 + rows.filter((r) => r[1] > total).length}</span><Avatar pid={p} size={36} mood={p === s.impostor && s.caught ? 'uzgun' : 'mutlu'} />
            <span class="who"><span class="cut">{p === me ? 'Sen' : nameOf(p)}</span><small class="soft">{vote(p)}</small></span>
            {!!s.gains[p] && <span class="s-gain">+{s.gains[p]}</span>}<span class="pts">{total}</span></li>
        ))}
      </ol>
      <div class="s-foot">
        {s.order.includes(me) && !s.ready.includes(me)
          ? <button class="btn gold" disabled={!canAct} onClick={() => act({ ready: true })}>Sonraki el</button>
          : <p class="soft s-center" role="status">Sonraki el için {need} kişi daha bekleniyor</p>}
        {finish && <button class="btn" onClick={finish}>Oyunu bitir</button>}
      </div>
    </div>
  );
}

export function View(props: Props) {
  const { phase, deal, lap } = props.state;
  // Aşama değişince uzun bir ekranın ortasında kalınmasın.
  useEffect(() => { if (!props.resumed) window.scrollTo(0, 0); }, [phase, deal]);
  const Phase = { kart: Cards, ipucu: Clues, oy: Votes, sonuc: Result }[phase];
  return <div class="s-view" data-testid="sahtekar" data-phase={phase}><Phase key={`${deal}${phase}${lap}`} {...props} /></div>;
}
