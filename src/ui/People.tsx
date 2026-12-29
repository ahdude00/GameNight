import { useState } from 'preact/hooks';
import type { Pid, Player } from '../core/types';
import { linkFor } from '../net/identity';
import { dev } from '../net/mode';
import { addPlayer, admins, editPlayer, here, keyOf, me, nameOf, order, players, removePlayer, renewKey } from '../net/store';
import { Avatar, Ornament, balls, looks } from './Avatar';
import { Icon } from './icons';
import { Sheet } from './Sheet';
import { attempt, toast } from './toast';

export const MAX_PLAYERS = 10;
type Form = Pick<Player, 'name' | 'avatar' | 'ball'>;

export function PlayerForm({ start, submit, onSubmit }: { start?: Player; submit: string; onSubmit(data: Form): Promise<unknown> }) {
  const taken = Object.values(players.value);
  const [name, setName] = useState(start?.name ?? '');
  const [avatar, setAvatar] = useState(start?.avatar ?? Object.keys(looks).find((l) => !taken.some((p) => p.avatar === l)) ?? 'a1');
  const [busy, setBusy] = useState(false);
  const ball = start?.ball ?? balls.find((b) => !taken.some((p) => p.ball === b)) ?? balls[0]!;
  const clean = name.trim().replace(/\s+/g, ' ');
  return (
    <form class="stack" onSubmit={async (e) => {
      e.preventDefault();
      if (!clean || busy) return;
      setBusy(true);
      await attempt(() => onSubmit({ name: clean, avatar, ball }));
      setBusy(false);
    }}>
      <label class="field">Kullanıcı adı
        <input value={name} maxLength={14} autocomplete="off" autocapitalize="words" enterkeyhint="done"
          onInput={(e) => setName(e.currentTarget.value)} />
      </label>
      <div class="pick" role="group" aria-label="Avatar">
        {Object.entries(looks).map(([l, { name: job }], i) => (
          <button type="button" key={l} aria-pressed={avatar === l} aria-label={job ?? `Avatar ${i + 1}`} onClick={() => setAvatar(l)}>
            <Ornament look={l} ball={ball} size={job ? 72 : 56} />{job && <small>{job}</small>}
          </button>
        ))}
      </div>
      <button class="btn gold" disabled={!clean || busy}>{submit}</button>
    </form>
  );
}

async function share(pid: Pid, key: string) {
  const url = linkFor(pid, key);
  const text = `${nameOf(pid)}, GameNight linkin. Sana özel, kimseyle paylaşma:`;
  if (navigator.share) {
    try { await navigator.share({ text, url }); return; } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  await copy(url);
}

async function copy(url: string) {
  await navigator.clipboard.writeText(url);
  toast('Link kopyalandı');
}

function Person({ pid, onClose }: { pid: Pid; onClose(): void }) {
  const [mode, setMode] = useState<'menu' | 'edit' | 'renew' | 'remove'>('menu');
  const p = players.value[pid];
  if (!p) return null;
  const done = async (task: () => Promise<unknown>, message: string) => {
    if (await attempt(task)) { toast(message); onClose(); }
  };
  return (
    <Sheet title={p.name} onClose={onClose}>
      {mode === 'edit' && <PlayerForm start={p} submit="Kaydet" onSubmit={async (data) => { await editPlayer(pid, data); onClose(); }} />}
      {mode === 'renew' && (
        <div class="stack">
          <p>Eski link çalışmaz olur. {p.name} yeni linkle girer, puanları durur.</p>
          <div class="row">
            <button class="btn" onClick={() => setMode('menu')}>Vazgeç</button>
            <button class="btn red" onClick={() => done(async () => {
              const key = await renewKey(pid);
              await copy(linkFor(pid, key)).catch(() => {});
            }, 'Yeni link hazır')}>Yenile</button>
          </div>
        </div>
      )}
      {mode === 'remove' && (
        <div class="stack">
          <p>{p.name} siteden silinir ve sıralamada görünmez.</p>
          <div class="row">
            <button class="btn" onClick={() => setMode('menu')}>Vazgeç</button>
            <button class="btn red" onClick={() => done(() => removePlayer(pid), 'Silindi')}>Sil</button>
          </div>
        </div>
      )}
      {mode === 'menu' && (
        <div>
          {!dev && <>
            <button class="act" onClick={() => attempt(async () => share(pid, await keyOf(pid)))}><Icon name="chat" size={26} /><span><b>Kişisel linkini gönder</b><small>WhatsApp veya başka bir uygulamayla</small></span></button>
            <button class="act" onClick={() => attempt(async () => copy(linkFor(pid, await keyOf(pid))))}><Icon name="copy" size={26} /><span><b>Linki kopyala</b></span></button>
          </>}
          <button class="act" onClick={() => setMode('edit')}><Icon name="people" size={26} /><span><b>Adını veya avatarını değiştir</b></span></button>
          {pid !== me.value && <>
            {!dev && <button class="act" onClick={() => setMode('renew')}><Icon name="restart" size={26} /><span><b>Linki yenile</b><small>Link başkasının eline geçtiyse</small></span></button>}
            <button class="act" onClick={() => setMode('remove')}><Icon name="close" size={26} /><span><b>Kişiyi sil</b></span></button>
          </>}
        </div>
      )}
    </Sheet>
  );
}

export function People() {
  const [open, setOpen] = useState<Pid | 'new' | null>(null);
  const full = order.value.length >= MAX_PLAYERS;
  return (
    <main class="wrap narrow main">
      <div class="stack" style={{ gap: '6px' }}><h1>Oyuncular</h1><p class="soft">{dev ? 'Deneme oyuncuları, linkleri yoktur.' : 'Birine dokunup kişisel linkini gönder.'}</p></div>
      <ul class="list">
        {order.value.map((pid) => (
          <li key={pid} style={{ padding: 0 }}>
            <button class="act" style={{ border: 0 }} onClick={() => setOpen(pid)}>
              <Avatar pid={pid} size={44} lit={here.value.has(pid)} />
              <span class="cut"><b class="cut">{nameOf(pid)}</b><small>{[admins.value[pid] && 'yönetici', here.value.has(pid) ? 'sitede' : 'uzakta'].filter(Boolean).join(', ')}</small></span>
            </button>
          </li>
        ))}
      </ul>
      <button class="btn gold" disabled={full} onClick={() => setOpen('new')}><Icon name="plus" />{full ? 'En fazla 10 kişi' : 'Oyuncu ekle'}</button>
      {!dev && <a class="act" href="?dev"><Icon name="games" size={26} /><span><b>Deneme alanı</b><small>Hazır oyuncularla dene, gerçek puanlara karışmaz</small></span></a>}
      {open === 'new' && (
        <Sheet title="Oyuncu ekle" onClose={() => setOpen(null)}>
          <PlayerForm submit="Ekle" onSubmit={async (data) => setOpen(await addPlayer(data))} />
        </Sheet>
      )}
      {open && open !== 'new' && <Person pid={open} key={open} onClose={() => setOpen(null)} />}
    </main>
  );
}
