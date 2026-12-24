import { computed, signal } from '@preact/signals';
import { get, onDisconnect, onValue, push, remove, serverTimestamp, set, update } from 'firebase/database';
import { randomId } from '../core/ids';
import { BEAT_MS, isHere, type Conns } from '../core/presence';
import type { GameResult, Pid, Player } from '../core/types';
import { connected, now, serverNow, visible } from './connection';
import { node } from './firebase';

export const me = signal<Pid>('');
export const players = signal<Record<Pid, Player>>({});
export const admins = signal<Record<Pid, true>>({});
export const results = signal<Record<string, GameResult>>({});
export const active = signal<string | null>(null);
/** İlk veriler geldi mi? Gelmeden boş ekran gösterme. */
export const loaded = signal(false);
const presence = signal<Record<Pid, Conns>>({});

export const isAdmin = computed(() => admins.value[me.value] === true);
export const here = computed(() => {
  const t = serverNow.value;
  return new Set(Object.keys(players.value).filter((p) => p === me.value || isHere(presence.value[p], t)));
});
/** Eklenme sırası: herkesin ekranında aynı. */
export const order = computed(() =>
  Object.keys(players.value).sort((a, b) => players.value[a]!.createdAt - players.value[b]!.createdAt));
export const nameOf = (pid: Pid) => players.value[pid]?.name ?? 'Eski oyuncu';

function watchPresence(pid: Pid) {
  const conns = node(`presence/${pid}`);
  let mine: ReturnType<typeof push> | null = null;
  const write = () => {
    if (mine && connected.value) void set(mine, { at: serverTimestamp(), visible: visible.value }).catch(() => {});
  };
  const offConnected = connected.subscribe((on) => {
    if (!on) return;
    // Her bağlantı kendi kaydını açar; eski bağlantının geç gelen kopuşu yenisini silemez.
    mine = push(conns);
    void onDisconnect(mine).remove().catch(() => {});
    write();
  });
  const offVisible = visible.subscribe(write);
  const beat = setInterval(() => { if (visible.value) write(); }, BEAT_MS);
  return () => {
    offConnected(); offVisible(); clearInterval(beat);
    if (mine) void remove(mine).catch(() => {});
  };
}

export function openStore(pid: Pid): () => void {
  me.value = pid;
  const need = new Set(['players', 'admins', 'active', 'results']);
  const got = (name: string) => { need.delete(name); if (!need.size) loaded.value = true; };
  const quiet = () => {};
  const stops = [
    onValue(node('players'), (s) => { players.value = s.val() ?? {}; got('players'); }, quiet),
    onValue(node('admins'), (s) => { admins.value = s.val() ?? {}; got('admins'); }, quiet),
    onValue(node('active'), (s) => { active.value = s.val(); got('active'); }, quiet),
    onValue(node('results'), (s) => { results.value = s.val() ?? {}; got('results'); }, quiet),
    onValue(node('presence'), (s) => { presence.value = s.val() ?? {}; }, quiet),
    watchPresence(pid),
  ];
  return () => { stops.forEach((stop) => stop()); loaded.value = false; };
}

// ---- Yönetici işlemleri (veritabanı kuralları da yalnızca yöneticiye izin verir) ----

export async function addPlayer(data: Pick<Player, 'name' | 'avatar' | 'ball'>): Promise<Pid> {
  const pid = randomId(8);
  await update(node(), {
    [`players/${pid}`]: { ...data, createdAt: now() },
    [`keys/${pid}`]: randomId(26),
  });
  return pid;
}

export const editPlayer = (pid: Pid, data: Pick<Player, 'name' | 'avatar' | 'ball'>) =>
  update(node(`players/${pid}`), data);

export const removePlayer = (pid: Pid) =>
  update(node(), {
    [`players/${pid}`]: null, [`keys/${pid}`]: null, [`admins/${pid}`]: null, [`presence/${pid}`]: null,
  });

export const keyOf = async (pid: Pid): Promise<string> => (await get(node(`keys/${pid}`))).val();

export async function renewKey(pid: Pid): Promise<string> {
  const key = randomId(26);
  await set(node(`keys/${pid}`), key);
  return key;
}
