import { useEffect, useState } from 'preact/hooks';
import type { GameViewProps, Pid } from '../../core/types';
import { Avatar, type Mood } from '../../ui/Avatar';
import { Sheet } from '../../ui/Sheet';
import { Back, Face, Glass, Symbol, rankName } from './art';
import { HAND, MAX_PLAY, closed, fits, gotShot, mustCall, type Action, type State } from './rules';
import './style.css';

type Props = GameViewProps<State, Action>;
const who = (p: Props, pid: Pid) => (pid === p.me ? 'Sen' : p.nameOf(pid));
/** Bu kadar shottan sonra araya su önerilir. */
const EASY = 3;

/** 6'da 1, 5'te 1, 4'te 1, 3'te 1, 2'de 1 */
const odds = (n: number) => (n === 1 ? 'Son bardak, shot kesin' : `Shot ihtimali ${n}'${{ 2: 'de', 3: 'te', 4: 'te', 5: 'te', 6: 'da' }[n]} 1`);

/** Masadaki yerler: ben altta, diğerleri oyun sırasıyla saat yönünde. */
function seats(order: Pid[], me: Pid) {
  const at = order.indexOf(me);
  const others = at < 0 ? order : [...order.slice(at + 1), ...order.slice(0, at)];
  const side = Math.floor(others.length / 2);
  const odd = others.length % 2;
  return { left: others.slice(0, side).reverse(), top: odd ? others[side]! : null, right: others.slice(side + odd) };
}

function Tally({ s, pid }: { s: State; pid: Pid }) {
  return <span class="yb-tally"><span>{s.score[pid] ?? 0} puan</span><span>{s.shots[pid] ?? 0} shot</span></span>;
}

function Seat({ pid, props }: { pid: Pid; props: Props }) {
  const { state: s } = props;
  const left = s.hands[pid]?.length;
  return (
    <div class="yb-seat" data-turn={s.turn === pid}>
      <span class="yb-ava"><Avatar pid={pid} size={52} /><i class="yb-left" data-safe={left === 0} aria-label={left === undefined ? 'sonraki eli bekliyor' : `${left} kart`}>{left === undefined ? '…' : left || '✓'}</i></span>
      <span class="yb-name cut">{props.nameOf(pid)}</span><Tally s={s} pid={pid} />
    </div>
  );
}

function Before(props: Props) {
  const { state: s, nameOf } = props;
  const b = s.before;
  if (!b || s.plays) return null;
  return <p class="yb-before soft">Önceki el: {b.lie ? `${nameOf(b.on)} yalanı yakalandı` : `${nameOf(b.by)} boşuna itiraz etti`}, {b.shot ? 'shot çıktı' : 'bardak boştu'}.</p>;
}

/** Ortadaki masa kartı ve son atılan kapalı kartlar. */
function Center(props: Props) {
  const { state: s } = props;
  return (
    <div class="yb-center">
      <p class="soft">Bu elin kartı</p>
      <div class="yb-target"><Symbol rank={s.table} /><strong>{rankName[s.table]}</strong></div>
      {s.last ? <div class="yb-last" key={s.plays}>
        <div class="yb-thrown">{s.last.cards.map((_, i) => <Back key={i} />)}</div>
        <p><b>{who(props, s.last.pid)}:</b> {s.last.cards.length} {rankName[s.table]}</p>
        <small class="soft">Ortada {s.pile} kart</small>
      </div> : <p class="soft yb-empty">Henüz kart atılmadı</p>}
    </div>
  );
}

function Hand(props: Props) {
  const { state: s, me, canAct, act, nameOf } = props;
  const [picks, setPicks] = useState<number[]>([]);
  const hand = s.hands[me];
  const mine = s.turn === me;
  const must = mustCall(s);
  useEffect(() => setPicks([]), [s.deal, s.plays]);
  if (!hand) return <div class="yb-panel" role="status"><b>{s.players.includes(me) ? 'Sonraki elde sen de varsın' : `Sıra: ${nameOf(s.turn)}`}</b></div>;
  const toggle = (i: number) => setPicks((p) => (p.includes(i) ? p.filter((x) => x !== i) : p.length < MAX_PLAY ? [...p, i] : p));
  const title = !mine ? (hand.length ? `${nameOf(s.turn)} düşünüyor` : 'Elin bitti, bu el güvendesin')
    : must ? 'Kart yalnızca sende kaldı, itiraz etmelisin' : s.last ? 'Sıra sende: at ya da itiraz et' : `Sıra sende: “${rankName[s.table]}” diyerek kart at`;
  return (
    <div class="yb-panel" data-mine={mine}>
      <div class="yb-status" role="status"><b>{title}</b><Tally s={s} pid={me} /></div>
      {hand.length > 0 && <div class="yb-hand">
        {hand.map((c, i) => (
          <button key={`${s.deal}.${hand.length}.${i}`} type="button" class="yb-card" aria-pressed={picks.includes(i)} data-fits={fits(s, c)}
            disabled={must} style={{ '--i': i }} onClick={() => toggle(i)}><Face rank={c} /></button>
        ))}
      </div>}
      {mine && <div class="yb-moves">
        {s.last && <button class="btn red" disabled={!canAct} onClick={() => act({ call: true })}>Yalancı!</button>}
        {!must && <button class="btn gold" disabled={!canAct || !picks.length} onClick={() => act({ play: picks })}>
          {picks.length ? `${picks.length} ${rankName[s.table]} de, at` : `1-${MAX_PLAY} kart seç`}</button>}
      </div>}
    </div>
  );
}

function Playing(props: Props & { help(): void }) {
  const { state: s, me } = props;
  const { left, top, right } = seats(s.players, me);
  return (
    <>
      <div class="yb-table" data-many={s.players.length > 7}>
        <div class="yb-cloth" aria-hidden="true" />
        <button type="button" class="icon yb-help" aria-label="Kurallar" onClick={props.help}>?</button>
        <div class="yb-top">{top && <Seat pid={top} props={props} />}</div>
        <div class="yb-side">{left.map((p) => <Seat key={p} pid={p} props={props} />)}</div>
        <Center {...props} />
        <div class="yb-side">{right.map((p) => <Seat key={p} pid={p} props={props} />)}</div>
      </div>
      <Before {...props} />
      <Hand {...props} />
    </>
  );
}

/** Açılan kartlar ve kimin haksız çıktığı. */
function Verdict({ props, small }: { props: Props; small?: boolean }) {
  const { state: s, nameOf, me } = props;
  const c = s.call!;
  const text = c.lie ? (c.on === me ? 'Yalanın yakalandı' : `${nameOf(c.on)} yalan söylemiş`) : c.on === me ? 'Doğru söylemiştin' : `${nameOf(c.on)} doğru söylemiş`;
  return (
    <div class="yb-verdict" data-small={small}>
      {!small && <p class="yb-shout"><Avatar pid={c.by} size={44} /><span>{who(props, c.by)}: “Yalancı!”</span></p>}
      <div class="yb-reveal">
        {s.last!.cards.map((r, i) => (
          <span key={i} class="yb-flip" data-ok={fits(s, r)} style={{ '--i': i }}><Back /><Face rank={r} /></span>
        ))}
      </div>
      <div class="yb-after"><h1>{text}</h1>
        <p class="soft">{s.last!.cards.length} {rankName[s.table]} denmişti. +1 puan: {who(props, c.lie ? c.by : c.on)}</p></div>
    </div>
  );
}

function Cups({ props, pick }: { props: Props; pick?: (i: number) => void }) {
  const { state: s, canAct } = props;
  const { loser } = s.call!;
  const tray = s.trays[loser]!;
  return (
    <div class="yb-tray">
      {Array.from({ length: s.cups }, (_, i) => {
        const open = tray.open.includes(i);
        const glass = <Glass full={i === tray.shot} state={open ? (i === s.pick ? 'yeni' : 'acik') : 'kapali'} />;
        return pick && !open ? <button key={i} type="button" aria-label={`${i + 1}. bardak`} disabled={!canAct} onClick={() => pick(i)}>{glass}</button> : <span key={i}>{glass}</span>;
      })}
    </div>
  );
}

function Choosing(props: Props) {
  const { state: s, me, nameOf, act } = props;
  const { loser } = s.call!;
  const mine = loser === me;
  return (
    <div class="wrap narrow yb-main">
      <Verdict props={props} />
      <div class="yb-box yb-late">
        <b role="status">{mine ? 'Bir bardak seç' : `${nameOf(loser)} bardak seçiyor`}</b>
        <Cups props={props} pick={mine ? (cup) => act({ cup }) : undefined} />
        <span class="soft">{odds(closed(s, loser).length)}</span>
      </div>
    </div>
  );
}

function Opened(props: Props) {
  const { state: s, me, canAct, act, nameOf, finish } = props;
  const { loser } = s.call!;
  const mine = loser === me;
  const shot = gotShot(s);
  const count = s.shots[loser] ?? 0;
  const mood: Mood = shot ? 'saskin' : 'mutlu';
  const rows = Object.keys(s.score).sort((a, b) => s.score[b]! - s.score[a]! || s.shots[a]! - s.shots[b]!);
  return (
    <div class="wrap narrow yb-main">
      <div class="yb-box" data-shot={shot}>
        <Cups props={props} />
        <div class="yb-out"><Avatar pid={loser} size={72} mood={mood} />
          <div><h1>{shot ? 'Shot!' : 'Boş çıktı'}</h1><p class="soft">{shot ? (mine ? `Bu oyundaki ${count}. shotun` : `${nameOf(loser)} için ${count}. shot`) : mine ? 'Bu sefer kurtuldun' : `${nameOf(loser)} bu sefer kurtuldu`}</p></div></div>
        {shot && !s.dare && count >= EASY && <p class="yb-water">Araya bir bardak su iyi gider. Dilersen shot yerine ceza çek.</p>}
        {s.dare && <p class="yb-dare"><small>Shot yerine ceza</small>{s.dare}</p>}
      </div>
      <Verdict props={props} small />
      <ol class="list yb-score">
        {rows.map((p) => <li key={p}><Avatar pid={p} size={32} /><span class="who cut">{who(props, p)}</span><span class="soft">{s.shots[p]} shot</span><span class="pts">{s.score[p]}</span></li>)}
      </ol>
      <div class="yb-foot">
        {mine ? <>
          {shot && !s.dare && <button class="btn" disabled={!canAct} onClick={() => act({ dare: true })}>İçmeyeceğim, ceza çek</button>}
          <button class="btn gold" disabled={!canAct} onClick={() => act({ deal: true })}>{shot ? (s.dare ? 'Yaptım, kartları dağıt' : 'İçtim, kartları dağıt') : 'Kartları dağıt'}</button>
        </> : <p class="soft yb-mid" role="status">{nameOf(loser)} kartları dağıtınca yeni el başlar</p>}
        {finish && <button class="btn" onClick={finish}>Oyunu bitir</button>}
      </div>
    </div>
  );
}

const Help = ({ onClose, cups }: { onClose(): void; cups: number }) => (
  <Sheet title="Kurallar" onClose={onClose}>
    <div class="stack yb-rules">
      <div><h2>Kart at</h2><p>Herkese {HAND} kart gelir ve elin kartı açılır, örneğin Papaz. Sıran gelince 1-{MAX_PLAY} kartı kapalı atarsın, hepsi Papaz sayılır. Doğru da olabilir, blöf de. Joker her kartın yerine geçer.</p></div>
      <div><h2>Yalancı!</h2><p>Senden önce atana inanmıyorsan itiraz et. Kartlar açılır: içlerinde tek bir yanlış kart varsa atan, hepsi doğruysa itiraz eden haksızdır. Haklı çıkan 1 puan alır.</p></div>
      <div><h2>Bardak seç</h2><p>Haksız çıkan kendi tepsisindeki {cups} kapalı bardaktan birini açar. Yalnızca birinde shot var. Boş açtıkça ihtimal artar, shot çıkınca tepsi yenilenir.</p></div>
      <div><h2>Shot yerine</h2><p>İçmek istemeyen ceza çeker, shot alkolsüz de olabilir. Puanı değiştirmez.</p></div>
      <div><h2>Oyunun sonu</h2><p>Kimse elenmez. Yönetici bitirince en çok puanı olan kazanır, eşitlikte az shot çıkan öndedir.</p></div>
      <button class="btn gold" onClick={onClose}>Anladım</button>
    </div>
  </Sheet>
);

export function View(props: Props) {
  const { state: s, resumed } = props;
  const [help, setHelp] = useState(false);
  // Aşama değişince uzun bir ekranın ortasında kalınmasın.
  useEffect(() => { if (!resumed) window.scrollTo(0, 0); }, [s.phase, s.deal]);
  return (
    <div class="yb-view" data-testid="bar" data-phase={s.phase} data-still={resumed}>
      {s.phase === 'oyun' ? <Playing {...props} help={() => setHelp(true)} /> : s.phase === 'tepsi' ? <Choosing {...props} /> : <Opened {...props} />}
      {help && <Help cups={s.cups} onClose={() => setHelp(false)} />}
    </div>
  );
}
