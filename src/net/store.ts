import { computed, signal } from '@preact/signals';
import * as fb from 'firebase/database';
import { randomId } from '../core/ids';
import { BEAT_MS, isHere, type Conns } from '../core/presence';
import type { GameResult, Pid, Player } from '../core/types';
import { connected, now, serverNow, visible } from './connection';
import { get, onValue, set, update } from './db';
import { db } from './firebase';
import { dev } from './mode';

export const me = signal<Pid>('');
export const players = signal<Record<Pid, Player>>({});
export const admins = signal<Record<Pid, true>>({});
export const results = signal<Record<string, GameResult>>({});
export const active = signal<string | null>(null);
/** İlk veriler geldi mi? Gelmeden boş ekran gösterme. */
export const loaded = signal(false);
const presence = signal<Record<Pid, Conns>>({});

export const isAdmin = computed(() => admins.value[me.value] === true);
/** Ekrana bakanlar. Deneme alanında herkesin yerine aynı kişi oynar, bu yüzden herkes buradadır. */
export const here = computed(() => {
  const t = serverNow.value;
  return new Set(Object.keys(players.value).filter((p) => dev || p === me.value || isHere(presence.value[p], t)));
});
/** Eklenme sırası: herkesin ekranında aynı. */
export const order = computed(() =>
  Object.keys(players.value).sort((a, b) => players.value[a]!.createdAt - players.value[b]!.createdAt));
export const nameOf = (pid: Pid) => players.value[pid]?.name ?? 'Eski oyuncu';

function watchPresence(pid: Pid) {
  const conns = fb.ref(db, `presence/${pid}`);
  let mine: ReturnType<typeof fb.push> | null = null;
  const write = () => {
    if (mine && connected.value) void fb.set(mine, { at: fb.serverTimestamp(), visible: visible.value }).catch(() => {});
  };
  const offConnected = connected.subscribe((on) => {
    if (!on) return;
    // Her bağlantı kendi kaydını açar; eski bağlantının geç gelen kopuşu yenisini silemez.
    mine = fb.push(conns);
    void fb.onDisconnect(mine).remove().catch(() => {});
    write();
  });
  const offVisible = visible.subscribe(write);
  const beat = setInterval(() => { if (visible.value) write(); }, BEAT_MS);
  return () => {
    offConnected(); offVisible(); clearInterval(beat);
    if (mine) void fb.remove(mine).catch(() => {});
  };
}

export function openStore(pid: Pid): () => void {
  me.value = pid;
  const need = new Set(['players', 'admins', 'active', 'results']);
  const got = (name: string) => { need.delete(name); if (!need.size) loaded.value = true; };
  const quiet = () => {};
  const stops = [
    onValue('players', (s) => { players.value = s.val() ?? {}; got('players'); }, quiet),
    onValue('admins', (s) => { admins.value = s.val() ?? {}; got('admins'); }, quiet),
    onValue('active', (s) => { active.value = s.val(); got('active'); }, quiet),
    onValue('results', (s) => { results.value = s.val() ?? {}; got('results'); }, quiet),
    onValue('presence', (s) => { presence.value = s.val() ?? {}; }, quiet),
    dev ? () => {} : watchPresence(pid),
  ];
  return () => { stops.forEach((stop) => stop()); loaded.value = false; };
}

// ---- Yönetici işlemleri (veritabanı kuralları da yalnızca yöneticiye izin verir) ----

export async function addPlayer(data: Pick<Player, 'name' | 'avatar' | 'ball'>): Promise<Pid> {
  const pid = randomId(8);
  await update('', {
    [`players/${pid}`]: { ...data, createdAt: now() },
    [`keys/${pid}`]: randomId(26),
  });
  return pid;
}

export const editPlayer = (pid: Pid, data: Pick<Player, 'name' | 'avatar' | 'ball'>) =>
  update(`players/${pid}`, data);

export const removePlayer = (pid: Pid) =>
  update('', {
    [`players/${pid}`]: null, [`keys/${pid}`]: null, [`admins/${pid}`]: null, [`presence/${pid}`]: null,
  });

export const keyOf = async (pid: Pid): Promise<string> => (await get(`keys/${pid}`)).val();

export async function renewKey(pid: Pid): Promise<string> {
  const key = randomId(26);
  await set(`keys/${pid}`, key);
  return key;
}
