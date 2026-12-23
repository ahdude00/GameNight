import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { GameViewProps, Pid } from '../../core/types';
import { toast } from '../../ui/toast';
import { Board3d } from './Board3d';
import { GROUPS, N, TILES } from './board';
import { Panel } from './Panel';
import { Cube, Dice, Face, Houses, Night, TilePicture, ballOf, lira } from './parts';
import { usePlayback, type Scene } from './playback';
import { current, rules, type Action, type State } from './rules';
import { BuildSheet, HowSheet, LookSheet, OfferSheet, PersonSheet, TileSheet, TradeSheet, type Look } from './sheets';
import './style.css';

const GAP = 3;
/** Geniş ekranda 3B tahtanın solunda karar kartına ayrılan yer. */
const SIDE = 344;
const px = (n: number) => `${n}px`;
interface Geo { cols: number; rows: number; w: number; h: number; x: number; y: number }

/** Tahta dikey ekranda 7x13, yatayda 13x7. Kareler kalan yere göre büyür. */
function measure(width: number, height: number): Geo {
  const tall = width < height;
  const cols = tall ? 7 : 13;
  const rows = tall ? 13 : 7;
  let w = (width - 10 - GAP * (cols - 1)) / cols;
  let h = (height - 8 - GAP * (rows - 1)) / rows;
  w = Math.min(w, h * 1.45);
  h = Math.min(h, w * 1.12);
  return { cols, rows, w, h, x: (width - w * cols - GAP * (cols - 1)) / 2, y: (height - h * rows - GAP * (rows - 1)) / 2 };
}
/** Başla sağ altta, yön saat yönü. */
function cell({ cols, rows }: Geo, i: number): [number, number] {
  if (i < cols) return [cols - 1 - i, rows - 1];
  i -= cols - 1;
  if (i < rows) return [0, rows - 1 - i];
  i -= rows - 1;
  if (i < cols) return [i, 0];
  return [cols - 1, i - (cols - 1)];
}

function Board({ geo, scene, order, onTile }: { geo: Geo; scene: Scene; order: Pid[]; onTile(i: number): void }) {
  const at = (i: number) => { const [c, r] = cell(geo, i); return [geo.x + c * (geo.w + GAP), geo.y + r * (geo.h + GAP)] as const; };
  const { now, busy } = scene;
  const bump = busy && now && 'i' in now && now.e !== 'rent' ? now.i : -1;
  return (
    <div style={{ '--fs': px(Math.max(9.5, Math.min(15, geo.w / 5))), '--is': px(Math.min(geo.w * 0.7, geo.h * 0.56)), '--hs': px(geo.h * 0.21) }}>
      {TILES.map((t, i) => {
        const [left, top] = at(i);
        const owner = scene.own[i];
        return (
          <button key={i} class="k-tile" data-plain={!t.price} data-lit={scene.pos[scene.turn] === i} data-bump={bump === i} aria-label={`${t.name}${owner ? ', sahipli' : ''}`} onClick={() => onTile(i)}
            style={{ left: px(left), top: px(top), width: px(geo.w), height: px(geo.h), '--oc': owner && ballOf(owner), '--z': px(Math.max(15, geo.w * 0.32)) }}>
            {t.group && <span class="k-bar" style={{ background: GROUPS[t.group].color }}><Houses n={scene.houses[i] ?? 0} /></span>}
            <span class="k-art"><TilePicture i={i} /></span><span class="k-name">{t.short}</span>
            {owner && <span class="k-owner"><Face pid={owner} /></span>}
          </button>
        );
      })}
      {order.map((p) => {
        const i = scene.pos[p]!;
        const here = order.filter((q) => scene.pos[q] === i);
        const n = here.length;
        const k = here.indexOf(p);
        const [left, top] = at(i);
        const z = Math.min(geo.w, geo.h) * (n > 1 ? 0.48 : 0.6);
        const dx = n > 1 ? (k % 2 ? 0.27 : -0.27) * geo.w * (n === 2 ? 0.8 : 1) : 0;
        const lines = Math.ceil(n / 2);
        const dy = (Math.floor(k / 2) - (lines - 1) / 2) * z * 0.62;
        return <span key={p} class="k-pawn" data-turn={p === scene.turn} style={{ '--z': px(z), transform: `translate(${left + geo.w / 2 - z / 2 + dx}px, ${top + geo.h * 0.43 - z / 2 + dy}px)` }}><Face pid={p} /></span>;
      })}
    </div>
  );
}

type Open = { kind: 'tile'; i: number } | { kind: 'person'; pid: Pid } | { kind: 'trade'; to?: Pid } | { kind: 'build' | 'offer' | 'how' | 'look' };

/** Görünüm her telefonun kendi seçimidir, oyunu ve diğerlerini etkilemez. */
const SAVED = 'gn.kosedon.gorunum';
const savedLook = (): Look => { const v = localStorage.getItem(SAVED); return v === 'kure' || v === 'masa' ? v : 'tahta'; };

export function View({ state, me, canAct, act, nameOf }: GameViewProps<State, Action>) {
  const scene = usePlayback(state);
  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number; panel: number } | null>(null);
  const [look, setLook] = useState(savedLook);
  const [wide, setWide] = useState(false);
  const [open, setOpen] = useState<Open | null>(null);
  const close = () => setOpen(null);

  useLayoutEffect(() => {
    const fit = () => {
      const r = stage.current!.getBoundingClientRect();
      if (r.width) setSize({ w: r.width, h: r.height, panel: panel.current?.offsetHeight ?? 0 });
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(stage.current!);
    if (panel.current) watch.observe(panel.current);
    return () => watch.disconnect();
  }, [look === 'tahta', !size]);

  const waiting = rules.waiting(state);
  const mine = current(state) === me && canAct && !scene.busy;
  const managing = current(state) === me && state.phase === 'manage';
  // Sırası geçenin açık kalan penceresi eski duruma göre hamle yaptırmasın.
  useEffect(() => {
    if (open && ((open.kind === 'offer' && !(state.phase === 'offer' && state.offer?.to === me)) || ((open.kind === 'build' || open.kind === 'trade') && !managing))) close();
  }, [state]);

  const order = state.players.filter((p) => !state.gone.includes(p));
  const geo = size && look === 'tahta' ? measure(size.w, size.h) : null;
  const across = geo ? (geo.w + GAP) * (geo.cols - 2) - GAP * 3 : 0;
  const high = geo ? (geo.h + GAP) * (geo.rows - 2) - GAP * 3 : 0;
  const tall = !!geo && geo.cols < geo.rows;

  const side = !!size && size.w >= 640;
  const choose = (next: Look) => { localStorage.setItem(SAVED, next); setLook(next); setWide(false); };
  const tools = (
    <div class="k-tools"><span>Tur {state.round}{state.limit ? `/${state.limit}` : ''}</span>
      {look !== 'tahta' && <button class="k-wide" aria-pressed={wide} onClick={() => setWide(!wide)}>Tümü</button>}
      <button aria-label="Görünümü değiştir" onClick={() => setOpen({ kind: 'look' })}><Cube /></button>
      <button aria-label="Nasıl oynanır?" onClick={() => setOpen({ kind: 'how' })}>?</button>
    </div>
  );
  const decision = <Panel state={state} scene={scene} me={me} waiting={waiting} canAct={canAct && !scene.busy} act={act} nameOf={nameOf} open={(kind) => setOpen({ kind })} />;

  return (
    <div class="k-game" data-look={look} data-testid="kosedon" data-phase={state.phase} data-round={state.round} data-busy={scene.busy}>
      <ul class="k-people">{order.map((p) => (
        <li key={p}><button data-turn={p === scene.turn} aria-label={`${nameOf(p)}, ${lira(scene.cash[p]!)}`} onClick={() => setOpen({ kind: 'person', pid: p })}>
          <Face pid={p} /><span class="cut">{nameOf(p)}</span><b>{lira(scene.cash[p]!)}</b>
        </button>{scene.gains[p] ? <i key={scene.now!.n} data-minus={scene.gains[p]! < 0}>{scene.gains[p]! > 0 ? '+' : '−'}{lira(Math.abs(scene.gains[p]!))}</i> : null}</li>
      ))}</ul>
      <div class="k-stage" ref={stage}>
        {geo && <>
          <div class="k-hole" data-tall={tall} style={{ left: px(geo.x + geo.w + GAP * 2), top: px(geo.y + geo.h + GAP * 2), width: px(across), height: px(high), '--d': px(Math.min(58, high * 0.14, across * 0.2)) }}>
            <Night />
            {tools}
            <Dice d={scene.dice} spin={scene.spin} />
            {decision}
          </div>
          <Board geo={geo} scene={scene} order={order} onTile={(i) => setOpen({ kind: 'tile', i })} />
        </>}
        {size && look !== 'tahta' && <>
          <Board3d kind={look} scene={scene} order={order} width={size.w} height={size.h} cover={side ? { left: SIDE, bottom: 0 } : { left: 0, bottom: size.panel }} wide={wide}
            onTile={(i) => setOpen({ kind: 'tile', i })} onFail={() => { choose('tahta'); toast('Bu telefon 3B görünümü açamadı, Tahta açıldı.'); }} />
          {tools}
          <div class="k-card" ref={panel} data-tall={!side} data-side={side} style={side ? { width: px(SIDE - 24) } : undefined}>{decision}</div>
        </>}
      </div>
      {open?.kind === 'look' && <LookSheet look={look} onPick={(l) => { choose(l); close(); }} onClose={close} />}
      {open?.kind === 'how' && <HowSheet limit={state.limit} onClose={close} />}
      {open?.kind === 'tile' && <TileSheet i={open.i % N} state={state} me={me} canSell={mine && !['roll', 'auction', 'offer'].includes(state.phase)} act={act} nameOf={nameOf} onClose={close} />}
      {open?.kind === 'person' && <PersonSheet pid={open.pid} state={state} nameOf={nameOf} onTile={(i) => setOpen({ kind: 'tile', i })} onTrade={managing && mine && open.pid !== me ? () => setOpen({ kind: 'trade', to: open.pid }) : undefined} onClose={close} />}
      {open?.kind === 'build' && managing && <BuildSheet state={state} me={me} canAct={mine} act={act} onClose={close} />}
      {open?.kind === 'trade' && managing && <TradeSheet state={state} me={me} first={open.to} canAct={mine} act={act} nameOf={nameOf} onClose={close} />}
      {open?.kind === 'offer' && state.phase === 'offer' && <OfferSheet state={state} from={current(state)} canAct={canAct} act={act} nameOf={nameOf} onClose={close} />}
    </div>
  );
}
