import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { GameViewProps, Pid } from '../../core/types';
import { Avatar } from '../../ui/Avatar';
import { useDraft } from '../../ui/draft';
import { Sheet } from '../../ui/Sheet';
import { portrait, sceneSvg } from './art';
import { chars } from './cast';
import { MONEY, ROUNDS, TEXT_MAX, enough, free, isFinal, rules, task, type Action, type State } from './rules';
import './style.css';

type Props = GameViewProps<State, Action>;
const who = (p: Props, pid: Pid) => (pid === p.me ? 'Sen' : p.nameOf(pid));

/** Çizimler art.ts içindeki sabit metinlerdir; oyuncuların yazdığı hiçbir şey buradan geçmez. */
const Portrait = ({ c }: { c: string }) => <span class="kk-pic" style={{ background: chars[c]!.bg }} dangerouslySetInnerHTML={{ __html: portrait(c) }} />;

function Head({ title, sub, onHelp }: { title: string; sub: string; onHelp(): void }) {
  return <div class="kk-head"><div><p class="soft">{sub}</p><h1>{title}</h1></div><button type="button" class="icon" aria-label="Kurallar" onClick={onHelp}>?</button></div>;
}

/** Üstteki oyuncular: para ya da puan, hamlesini yapanlarda onay işareti. */
function Strip({ props, value }: { props: Props; value(p: Pid): string | number }) {
  const s = props.state;
  const wait = rules.waiting(s);
  const secret = s.phase === 'artirma' || s.phase === 'gorev' || s.phase === 'oy';
  return (
    <ul class="kk-strip" data-many={s.players.length > 6}>
      {s.players.map((p) => (
        <li key={p} data-me={p === props.me}><span class="kk-face"><Avatar pid={p} size={34} />{secret && !wait.includes(p) && <i aria-label="hazır">✓</i>}</span>
          <span class="cut">{who(props, p)}</span><b>{value(p)}</b></li>
      ))}
    </ul>
  );
}

const Waiting = ({ props, children }: { props: Props; children?: ComponentChildren }) => (
  <div class="kk-wait" role="status">{children}<p class="soft">Bekleniyor: {rules.waiting(props.state).map(props.nameOf).join(', ')}</p></div>
);

/** Sonuç ekranlarındaki devam düğmesi. Yarıdan fazlası basınca geçilir. */
function Next({ props, label }: { props: Props; label: string }) {
  const { state: s, me, canAct, act } = props;
  if (s.players.includes(me) && !s.ready.includes(me)) return <button class="btn gold" disabled={!canAct} onClick={() => act({ ready: true })}>{label}</button>;
  return <p class="soft kk-mid" role="status">Devam için {enough(s) - s.ready.length} kişi daha bekleniyor</p>;
}

function Bidding(props: Props & { help(): void }) {
  const { state: s, me, canAct, act } = props;
  const [pick, setPick] = useState<string | null>(null);
  const money = s.money[me] ?? 0;
  const [value, setValue] = useState(Math.min(10, money));
  const playing = s.players.includes(me);
  const mine = s.bids[me];
  const open = playing && !(me in s.bids);
  const chosen = mine?.c ?? pick;
  const step = (d: number) => (
    <button type="button" key={d} disabled={!pick || (d < 0 ? value === 0 : value === money)} onClick={() => setValue(Math.max(0, Math.min(money, value + d)))}>{d > 0 ? '+' : '−'}{Math.abs(d)}</button>
  );
  return (
    <>
      <div class="wrap narrow kk-main">
        <Head sub={`${s.season > 1 ? `${s.season}. sezon, ` : ''}${s.round + 1}. tur, toplam ${ROUNDS} tur`} title="Kimi istiyorsun?" onHelp={props.help} />
        <Strip props={props} value={(p) => `${s.money[p]} ₺`} />
        <div class="kk-grid">
          {s.lots.map((c, i) => (
            <button type="button" key={c} class="kk-card" style={{ '--i': i }} aria-pressed={chosen === c} data-off={!open && chosen !== c} disabled={!open} onClick={() => setPick(c)}>
              <Portrait c={c} /><span class="kk-text"><b>{chars[c]!.n}</b><small>{chars[c]!.s}</small></span>
            </button>
          ))}
        </div>
      </div>
      <div class="kk-foot">
        {open ? <>
          <div class="kk-line">{pick ? <><b>{chars[pick]!.n}</b><span class="soft">{chars[pick]!.t}</span></> : <><b>Bir karaktere dokun</b><span class="soft">Teklifini kimse görmez</span></>}</div>
          <div class="kk-bid">{step(-10)}{step(-5)}<output>{value} ₺</output>{step(5)}{step(10)}</div>
          <button class="btn gold" disabled={!canAct || !pick} onClick={() => act({ bid: pick!, v: value })}>Teklifi gönder</button>
        </> : <Waiting props={props}>{mine && <b>Teklifin: {chars[mine.c]!.n}, {mine.v} ₺</b>}{!playing && <b>Teklifler veriliyor</b>}</Waiting>}
      </div>
    </>
  );
}

function Sold(props: Props & { help(): void }) {
  const { state: s, me, nameOf } = props;
  const mine = s.lots.find((c) => s.sales[c]?.p === me);
  const sale = mine && s.sales[mine];
  const names = (list: Pid[]) => new Intl.ListFormat('tr').format(list.map(nameOf));
  const story = !sale ? null : sale.free ? 'Para ödemedin. Boşta kalan bu karakter bedava senin.'
    : sale.lost.length ? `${sale.v} ₺ verdin ve ${names(sale.lost.map(([p]) => p))} ile yarışı kazandın.` : `${sale.v} ₺ verdin. Başka isteyen yoktu.`;
  return (
    <>
      <div class="wrap narrow kk-main">
        <Head sub={`${s.round + 1}. tur, teklifler açıldı`} title={mine ? `${chars[mine]!.n} senin` : 'Kim kimi aldı?'} onHelp={props.help} />
        <Strip props={props} value={(p) => `${s.money[p]} ₺`} />
        <div class="kk-grid kk-sold">
          {s.lots.map((c, i) => {
            const x = s.sales[c];
            return (
              <div key={c} class="kk-card" style={{ '--i': i }} data-mine={x?.p === me} data-off={!x}>
                <Portrait c={c} />
                <span class="kk-own">{x ? <><Avatar pid={x.p} size={26} /><b>{x.free ? 'Bedava' : `${x.v} ₺`}</b></> : <b>Boşta</b>}</span>
                <span class="kk-text"><b>{chars[c]!.n}</b><small class="cut">{x ? who(props, x.p) : 'Kimse almadı'}</small>
                  {!!x?.lost.length && <small class="kk-lost">{x.lost.map(([p, v]) => `${who(props, p)} ${v}`).join(', ')}</small>}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div class="kk-foot">{story && <p class="soft">{story}</p>}<Next props={props} label={s.round < ROUNDS - 1 ? 'Sonraki tur' : 'Kadroları gör'} /></div>
    </>
  );
}

function Teams(props: Props & { help(): void }) {
  const { state: s, me } = props;
  const own = s.players.includes(me) ? s.team[me]! : [];
  return (
    <>
      <div class="wrap narrow kk-main">
        <Head sub="Kadrolar tamam" title={own.length ? 'İşte kadron' : 'Kadrolar'} onHelp={props.help} />
        {own.length > 0 && <div class="kk-grid kk-two">
          {own.map((c, i) => <div key={c} class="kk-card" style={{ '--i': i }}><Portrait c={c} /><span class="kk-text"><b>{chars[c]!.n}</b><small>{chars[c]!.t}</small></span></div>)}
        </div>}
        <ul class="kk-rows">{s.players.filter((p) => p !== me).map((p) => (
          <li key={p}><Avatar pid={p} size={40} /><div><b class="cut">{props.nameOf(p)}</b><small class="soft">{s.team[p]!.map((c) => chars[c]!.n).join(', ')}</small></div></li>
        ))}</ul>
      </div>
      <div class="kk-foot"><Next props={props} label="İlk göreve geç" /></div>
    </>
  );
}

function Mission({ s, mini }: { s: State; mini?: boolean }) {
  const t = task(s);
  return (
    <div class="kk-task" data-mini={mini}><span class="kk-pic" dangerouslySetInnerHTML={{ __html: sceneSvg(t.s) }} />
      <div><h2>{t.n}</h2><p>{t.t}</p>{isFinal(s) && !mini && <span class="kk-twice">Sezon finali: puanlar iki kat</span>}</div></div>
  );
}

function Sending(props: Props & { help(): void }) {
  const { state: s, me, canAct, act } = props;
  // Yarım kalan yazı yalnızca aynı görevde geri gelir.
  const key = `${s.seed}.${rules.step(s)}`;
  const [draft, setDraft] = useDraft<{ key: string; c: string | null; text: string }>('kadrokur', { key: '', c: null, text: '' });
  const now = draft.key === key ? draft : { key, c: null, text: '' };
  const playing = s.players.includes(me);
  const sent = s.sent[me];
  const left = playing ? free(s, me) : [];
  const pick = sent?.c ?? (now.c && left.includes(now.c) ? now.c : null);
  const text = now.text;
  const go = () => { if (canAct && pick && text.trim()) act({ send: pick, text }); };
  return (
    <>
      <div class="wrap narrow kk-main">
        <Head sub={`${s.round + 1}. görev, toplam ${ROUNDS} görev`} title={!playing || sent ? 'Görev sürüyor' : 'Kimi yolluyorsun?'} onHelp={props.help} />
        <Strip props={props} value={(p) => s.points[p] ?? 0} />
        <Mission s={s} />
        {playing && <div class="kk-grid kk-four">
          {s.team[me]!.map((c, i) => {
            const gone = !left.includes(c);
            return (
              <button type="button" key={c} class="kk-card" style={{ '--i': i }} aria-pressed={pick === c} data-off={gone || (!!sent && pick !== c)} disabled={gone || !!sent} onClick={() => setDraft({ ...now, c })}>
                <Portrait c={c} /><span class="kk-text"><b lang="tr">{chars[c]!.n}</b>{gone && <small>Oynadı</small>}</span>
              </button>
            );
          })}
        </div>}
      </div>
      {playing && !sent ? (
        <form class="kk-foot" onSubmit={(e) => { e.preventDefault(); go(); }}>
          <label for="cumle"><b>{pick ? `${chars[pick]!.n} bu işi nasıl çözer?` : 'Önce kadrondan birini seç'}</b></label>
          <textarea id="cumle" rows={2} maxLength={TEXT_MAX} placeholder="Tek cümle yaz" enterkeyhint="send" value={text} disabled={!pick}
            onInput={(e) => setDraft({ ...now, text: e.currentTarget.value })}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); go(); } }} />
          <button class="btn gold" disabled={!canAct || !pick || !text.trim()}>Göreve yolla</button>
        </form>
      ) : <div class="kk-foot"><Waiting props={props}>{sent && <b>{chars[sent.c]!.n} yola çıktı</b>}</Waiting></div>}
    </>
  );
}

const Said = ({ text }: { text: string | null }) => <span class="kk-said">{text ?? <em>Tek kelime etmeden gitti.</em>}</span>;

function Voting(props: Props & { help(): void }) {
  const { state: s, me, canAct, act } = props;
  const [choice, setChoice] = useState<Pid | null>(null);
  const open = s.players.includes(me) && !(me in s.votes);
  const pick = open ? (choice && s.show.includes(choice) ? choice : null) : s.votes[me];
  return (
    <>
      <div class="wrap narrow kk-main">
        <Head sub="Kimin yazdığı oylamadan sonra açılır" title="En iyisi hangisi?" onHelp={props.help} />
        <Mission s={s} mini />
        <div class="stack">
          {s.show.map((p, i) => (
            <button type="button" key={p} class="kk-entry" style={{ '--i': i }} aria-pressed={pick === p} disabled={!open || p === me} onClick={() => setChoice(p)}>
              <Portrait c={s.sent[p]!.c} /><span><b>{chars[s.sent[p]!.c]!.n}</b><Said text={s.sent[p]!.text} />{p === me && <small class="soft">Bu senin</small>}</span>
            </button>
          ))}
        </div>
      </div>
      <div class="kk-foot">
        {open ? <button class="btn gold" disabled={!canAct || !pick} onClick={() => act({ vote: pick! })}>{pick ? 'Oyumu ver' : 'Beğendiğine dokun'}</button>
          : <Waiting props={props} />}
      </div>
    </>
  );
}

function Scored(props: Props & { help(): void }) {
  const { state: s } = props;
  const rows = [...s.show].sort((a, b) => s.gains[b]! - s.gains[a]!);
  const top = s.gains[rows[0]!] ?? 0;
  const best = top ? rows.filter((p) => s.gains[p] === top) : [];
  const voters = (p: Pid) => Object.keys(s.votes).filter((v) => s.votes[v] === p);
  return (
    <>
      <div class="wrap narrow kk-main">
        <Head sub={`${s.round + 1}. görev bitti`} title={!best.length ? 'Kimse oy vermedi' : best.length > 1 ? 'Birincilik paylaşıldı' : `Görevi ${chars[s.sent[best[0]!]!.c]!.n} çözdü`} onHelp={props.help} />
        <Strip props={props} value={(p) => s.points[p] ?? 0} />
        <Mission s={s} mini />
        <div class="stack">
          {rows.map((p, i) => (
            <div key={p} class="kk-entry" style={{ '--i': i }} data-best={best.includes(p)}>
              <Portrait c={s.sent[p]!.c} />
              <span><b>{chars[s.sent[p]!.c]!.n}</b><Said text={s.sent[p]!.text} />
                <span class="kk-by"><span class="cut">{who(props, p)}</span><i>+{s.gains[p]} puan</i>{voters(p).map((v) => <Avatar key={v} pid={v} size={24} />)}</span></span>
            </div>
          ))}
        </div>
      </div>
      <div class="kk-foot"><Next props={props} label={isFinal(s) ? 'Sezonu bitir' : 'Sonraki görev'} /></div>
    </>
  );
}

const colors = ['#FFC857', '#C21F30', '#79BBD0', '#F1F5F3'];
function Season(props: Props & { help(): void }) {
  const { state: s, finish } = props;
  const rows = [...s.players].sort((a, b) => s.points[b]! - s.points[a]! || s.money[b]! - s.money[a]!);
  const first = rows[0]!;
  return (
    <>
      <div class="kk-confetti" aria-hidden="true">{Array.from({ length: 36 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: colors[i % 4], animationDelay: `${(i * 53) % 1500}ms` }} />)}</div>
      <div class="wrap narrow kk-main">
        <Head sub={`${s.season}. sezon bitti`} title={first === props.me ? 'Bu sezon senin' : `Sezonun birincisi ${props.nameOf(first)}`} onHelp={props.help} />
        <div class="kk-star"><Avatar pid={first} size={104} /></div>
        <ol class="kk-rows kk-rank">
          {rows.map((p) => (
            <li key={p}><Avatar pid={p} size={40} /><div><b class="cut">{who(props, p)}</b>
              {s.season > 1 && <small>Toplam {s.score[p] ?? 0}</small>}
              <span class="kk-minis">{s.team[p]!.map((c) => <Portrait key={c} c={c} />)}</span></div><b class="kk-pts">{s.points[p]}</b></li>
          ))}
        </ol>
      </div>
      <div class="kk-foot"><Next props={props} label="Yeni sezon" />{finish && <button class="btn" onClick={finish}>Oyunu bitir</button>}</div>
    </>
  );
}

const Help = ({ onClose }: { onClose(): void }) => (
  <Sheet title="Kurallar" onClose={onClose}>
    <div class="stack kk-help">
      <div><h2>Kadro kurma</h2><p>Herkesin {MONEY} ₺ parası var, dört tura yetmeli. Her turda bir karakter seçip gizli teklif verirsin, en yüksek veren alır. Kaybeden para ödemez, boşta kalan bir karakter ona bedava gelir. Eşitlikte parası az olan alır.</p></div>
      <div><h2>Görevler</h2><p>Kadrondan birini yolla, işi nasıl çözeceğini tek cümleyle yaz. Her karakter sezonda bir kez oynar, o yüzden iyisini doğru göreve sakla.</p></div>
      <div><h2>Puan</h2><p>Aldığın her oy 1 puan, görevin birincisine 2 puan daha. Son görevde puanlar iki kat. Kendine oy veremezsin.</p></div>
      <div><h2>Oyunun sonu</h2><p>Dört görev bir sezon eder. Yönetici bitirene kadar yeni sezonlarla sürer ve puanlar toplanır. Eşitliği artan para bozar.</p></div>
      <button class="btn gold" onClick={onClose}>Anladım</button>
    </div>
  </Sheet>
);

const phases = { artirma: Bidding, zarf: Sold, kadro: Teams, gorev: Sending, oy: Voting, sonuc: Scored, sezon: Season };

export function View(props: Props) {
  const [help, setHelp] = useState(false);
  const step = rules.step(props.state);
  // Aşama değişince uzun bir ekranın ortasında kalınmasın.
  useEffect(() => { if (!props.resumed) window.scrollTo(0, 0); }, [step]);
  const Phase = phases[props.state.phase];
  return (
    <div class="kk-view" data-testid="kadrokur" data-phase={props.state.phase} data-still={props.resumed}>
      <Phase key={step} {...props} help={() => setHelp(true)} />
      {help && <Help onClose={() => setHelp(false)} />}
    </div>
  );
}
