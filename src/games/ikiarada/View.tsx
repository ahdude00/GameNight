import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { GameViewProps, Pid } from '../../core/types';
import { Avatar } from '../../ui/Avatar';
import { Sheet } from '../../ui/Sheet';
import { SWAPS, enough, knew, on, rules, topicOf, votesFor, type Action, type Side, type State } from './rules';
import './style.css';

type Props = GameViewProps<State, Action> & { help(): void };
const SIDES = ['a', 'b'] as const;
const letter = { a: 'A', b: 'B' } as const;
const list = (names: string[]) => new Intl.ListFormat('tr').format(names);

function Head({ state: s, help }: Props) {
  const topic = topicOf(s);
  return (
    <div class="ia-head">
      <span class="ia-topic" style={{ '--c': topic.color }}>{topic.name}</span>
      <span class="soft">{s.rounds + (s.phase === 'ozet' ? 0 : 1)}. ikilem</span>
      <button type="button" class="icon" aria-label="Kurallar" onClick={help}>?</button>
    </div>
  );
}

const Waiting = ({ state, nameOf, children }: Props & { children?: ComponentChildren }) => (
  <div class="ia-wait" role="status">{children}<p class="soft">Bekleniyor: {list(rules.waiting(state).map(nameOf))}</p></div>
);

const Or = () => <span class="ia-or" aria-hidden="true">ya da</span>;

function Choosing(props: Props) {
  const { state: s, me, canAct, act, nameOf } = props;
  const [pick, setPick] = useState<Side | null>(null);
  const [guess, setGuess] = useState<Side | null>(null);
  const inside = s.order.includes(me);
  const open = inside && !(me in s.picks);
  const guest = s.guest === me;
  const mine = open ? pick : s.picks[me];
  const send = () => act(guest ? { pick: pick! } : { pick: pick!, guess: guess! });
  return (
    <>
      <div class="wrap narrow ia-main">
        <Head {...props} />
        <h1 class="ia-q">{s.card.q ?? 'Hangisini seçerdin?'}</h1>
        <div class="ia-doors">
          {SIDES.map((side) => (
            <button type="button" key={side} class="ia-door" data-side={side} aria-pressed={mine === side} data-off={!!mine && mine !== side} disabled={!open} onClick={() => setPick(side)}>
              <i>{letter[side]}</i><b>{s.card[side]}</b>
            </button>
          ))}
          <Or />
        </div>
        {open && guest && <p class="ia-guest" data-me="true"><Avatar pid={me} size={44} /><span><b>Bu ikilemin konuğu sensin</b>Herkes ne seçeceğini tahmin ediyor. İçinden geleni seç.</span></p>}
        {open && !guest && (
          <div class="ia-guest" role="group" aria-label={`${nameOf(s.guest)} hangisini seçer?`}><Avatar pid={s.guest} size={44} />
            <span><b>Konuk: {nameOf(s.guest)}</b>Sence hangisini seçer?</span>
            {SIDES.map((side) => <button type="button" key={side} class="ia-guess" data-side={side} aria-label={`Tahmin ${letter[side]}`} aria-pressed={guess === side} onClick={() => setGuess(side)}>{letter[side]}</button>)}
          </div>
        )}
      </div>
      <div class="ia-foot">
        {open ? <>
          <button class="btn gold" disabled={!canAct || !pick || (!guest && !guess)} onClick={send}>{!pick ? 'Birini seç' : !guest && !guess ? 'Konuğu da tahmin et' : 'Kilitle'}</button>
          <div class="row">
            {guest && s.swaps < SWAPS && <button class="btn small" disabled={!canAct} onClick={() => act({ swap: true })}>Başka soru gelsin</button>}
            <button class="btn small" disabled={!canAct} onClick={() => act({ pass: true })}>Bunu cevaplamam</button>
          </div>
        </> : <Waiting {...props}>{!inside ? <b>Bu ikilem sürüyor, sonrakinde sen de varsın</b> : <b>{mine ? 'Seçimin kilitlendi' : 'Bu soruyu geçtin'}</b>}</Waiting>}
      </div>
    </>
  );
}

function Closing(props: Props & { onClose(): void }) {
  const { state: s, me, canAct, act, nameOf, onClose } = props;
  const [to, setTo] = useState<Pid | 'kimse' | null>(null);
  const [moved, setMoved] = useState(false);
  return (
    <Sheet title="Seni en çok kim etkiledi?" sub="Söylediğiyle düşündüren, güldüren ya da ikna eden. 1 puan alır." onClose={onClose}>
      <div class="stack">
        <div class="ia-people">
          {s.order.filter((p) => p !== me).map((p) => <button type="button" key={p} aria-pressed={to === p} onClick={() => setTo(p)}><Avatar pid={p} size={52} /><span class="cut">{nameOf(p)}</span></button>)}
          <button type="button" aria-pressed={to === 'kimse'} onClick={() => setTo('kimse')}><em aria-hidden="true">–</em><span>Kimse</span></button>
        </div>
        {s.picks[me] && <button type="button" class="ia-moved" role="switch" aria-checked={moved} onClick={() => setMoved(!moved)}><i /><span>Bu konuşmada fikrim değişti</span></button>}
        <button class="btn gold" disabled={!canAct || !to} onClick={() => { act({ heard: to === 'kimse' ? null : to, moved }); onClose(); }}>{to ? 'Gönder' : 'Birini seç'}</button>
      </div>
    </Sheet>
  );
}

function Talking(props: Props) {
  const { state: s, me, nameOf } = props;
  const [more, setMore] = useState(false);
  const [closing, setClosing] = useState(false);
  const right = knew(s);
  const quiet = s.order.filter((p) => !s.picks[p]);
  const chose = s.picks[s.guest];
  const open = s.order.includes(me) && !(me in s.heard);
  const who = (p: Pid) => (p === me ? 'sen' : nameOf(p));
  return (
    <>
      <div class="wrap narrow ia-main">
        <Head {...props} />
        <h1 class="ia-q">{s.card.q ?? 'Hangisini seçerdin?'}</h1>
        <div class="ia-doors ia-open">
          {SIDES.map((side) => {
            const here = on(s, side);
            return (
              <div key={side} class="ia-door" data-side={side} style={{ '--n': here.length }}>
                <i>{here.length}</i><b>{s.card[side]}</b>
                <ul>{here.map((p) => <li key={p} data-guest={p === s.guest}><Avatar pid={p} size={38} /><span class="cut">{p === me ? 'Sen' : nameOf(p)}</span></li>)}{!here.length && <li class="ia-none">Kimse seçmedi</li>}</ul>
              </div>
            );
          })}
        </div>
        <div class="ia-guest"><Avatar pid={s.guest} size={44} /><span><b class="cut">{s.guest === me ? 'İlk söz sende' : `İlk söz: ${nameOf(s.guest)}`}</b>
          {!chose ? 'Konuk bu soruyu geçti, isteyen başlasın.' : right.length ? `Doğru bilen: ${list(right.map(who))}` : 'Kimse bilemedi. Neden bunu seçtin?'}</span></div>
        {more ? <p class="ia-more"><b>Peki ya…</b>{s.card.more}</p> : <button type="button" class="ia-more" onClick={() => setMore(true)}><b>Peki ya…</b>Konuşma durulunca dokun, soru zorlaşsın</button>}
        {s.card.fact && <p class="ia-fact"><b>Dünya ne demiş?</b> {s.card.fact}</p>}
        {quiet.length > 0 && <p class="soft ia-mid">Bu soruyu geçen: {list(quiet.map(who))}</p>}
      </div>
      <div class="ia-foot">
        {open ? <><p class="soft ia-mid">Acele yok, konuşma bitince basın.</p><button class="btn gold" onClick={() => setClosing(true)}>Konuştuk</button></>
          : <Waiting {...props}>{s.order.includes(me) && <b>Cevabın alındı</b>}</Waiting>}
      </div>
      {closing && open && <Closing {...props} onClose={() => setClosing(false)} />}
    </>
  );
}

function Summary(props: Props) {
  const { state: s, me, canAct, act, nameOf, finish } = props;
  const most = Math.max(0, ...s.order.map((p) => votesFor(s, p)));
  const stars = most ? s.order.filter((p) => votesFor(s, p) === most) : [];
  const moved = s.order.filter((p) => s.heard[p]?.moved);
  const rows = Object.entries(s.score).sort((a, b) => b[1] - a[1]);
  const open = s.order.includes(me) && !s.ready.includes(me);
  return (
    <>
      <div class="wrap narrow ia-main">
        <Head {...props} />
        <div class="ia-star">
          {stars.length > 0 && <div>{stars.map((p) => <Avatar key={p} pid={p} size={stars.length > 2 ? 72 : 104} />)}</div>}
          <h1>{stars.length ? `En çok etkileyen: ${list(stars.map(nameOf))}` : 'Bu sefer kimse kimseyi etkilemedi'}</h1>
          <p class="soft">{moved.length ? `Fikri değişen: ${list(moved.map(nameOf))}` : 'Herkes ilk seçiminin arkasında durdu.'}</p>
        </div>
        <ol class="list ia-score">
          {rows.map(([p, total]) => (
            <li key={p}><span class="n">{1 + rows.filter((r) => r[1] > total).length}</span><Avatar pid={p} size={36} /><span class="who cut">{p === me ? 'Sen' : nameOf(p)}</span>
              {!!s.gains[p] && <span class="ia-gain">+{s.gains[p]}</span>}<span class="pts">{total}</span></li>
          ))}
        </ol>
      </div>
      <div class="ia-foot">
        {open ? <button class="btn gold" disabled={!canAct} onClick={() => act({ ready: true })}>Sıradaki ikilem</button>
          : <p class="soft ia-mid" role="status">Sıradaki ikilem için {enough(s) - s.ready.length} kişi daha bekleniyor</p>}
        {finish && <button class="btn" onClick={finish}>Oyunu bitir</button>}
      </div>
    </>
  );
}

const Help = ({ onClose }: { onClose(): void }) => (
  <Sheet title="Kurallar" onClose={onClose}>
    <div class="stack ia-help">
      <div><h2>Seç</h2><p>Herkes gizlice bir taraf seçer. Her ikilemin bir konuğu vardır, onun ne seçeceğini de tahmin edersin.</p></div>
      <div><h2>Konuş</h2><p>Seçimler birlikte açılır, ilk söz konuğundur. Süre yok. Konuşma durulursa “Peki ya…” soruyu zorlaştırır.</p></div>
      <div><h2>Puan</h2><p>Konuğu bilen 1 puan alır. Tahmin edenlerin en az yarısı bilirse konuk da 1 puan alır. Konuşma bitince herkes kendisini en çok etkileyeni seçer, seçilen her oy için 1 puan alır.</p></div>
      <div><h2>Zor gelirse</h2><p>İstemediğin soruyu “Bunu cevaplamam” ile geçebilirsin, puan kaybetmezsin. Konuk soruyu {SWAPS} kez değiştirebilir. Doğru cevap yoktur.</p></div>
      <button class="btn gold" onClick={onClose}>Anladım</button>
    </div>
  </Sheet>
);

const phases = { secim: Choosing, konus: Talking, ozet: Summary };

export function View(props: GameViewProps<State, Action>) {
  const [help, setHelp] = useState(false);
  const step = rules.step(props.state);
  // Aşama değişince uzun bir ekranın ortasında kalınmasın.
  useEffect(() => { if (!props.resumed) window.scrollTo(0, 0); }, [step]);
  const Phase = phases[props.state.phase];
  return (
    <div class="ia-view" data-testid="ikiarada" data-phase={props.state.phase} data-still={props.resumed}>
      <Phase key={step} {...props} help={() => setHelp(true)} />
      {help && <Help onClose={() => setHelp(false)} />}
    </div>
  );
}
