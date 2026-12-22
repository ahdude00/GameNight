import { signal } from '@preact/signals';
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { get, onValue, ref, remove, set, update } from 'firebase/database';
import { randomId } from '../core/ids';
import type { Pid, Player } from '../core/types';
import { auth, db } from './firebase';

interface Identity { pid: Pid; key: string }

export type Status =
  | { at: 'loading' }
  | { at: 'setup' }                                 // site boş: ilk yönetici oluşturulacak
  | { at: 'nolink' }                                // bu telefon kimseye bağlı değil
  | { at: 'badlink' }                               // link yenilenmiş ya da kişi silinmiş
  | { at: 'confirm'; pid: Pid; player: Player }     // "Merhaba Can, sen misin?"
  | { at: 'in'; pid: Pid };

export const status = signal<Status>({ at: 'loading' });

const STORE = 'gn.me';
let uid = '';
let pending: Identity | null = null;

const parse = (text: string | null): Identity | null => {
  try {
    const v = JSON.parse(text ?? 'null');
    return typeof v?.pid === 'string' && typeof v?.key === 'string' ? v : null;
  } catch { return null; }
};
const stored = () => parse(localStorage.getItem(STORE));

/** Kişisel linkin # sonrası sunuculara gönderilmez. */
export const linkFor = (pid: Pid, key: string) => `${location.origin}${location.pathname}#/k/${pid}/${key}`;

function takeLink(): Identity | null {
  const m = /^#\/k\/([a-z0-9]+)\/([a-z0-9]+)$/.exec(location.hash);
  if (!m) return null;
  // Anahtar adres çubuğunda kalmasın: sayfayı paylaşan kişi kimliğini paylaşmış olmasın.
  history.replaceState(null, '', `${location.pathname}#/`);
  dispatchEvent(new HashChangeEvent('hashchange')); // replaceState bunu kendisi haber vermez
  return { pid: m[1]!, key: m[2]! };
}

const isDenied = (e: unknown) => /permission.?denied/i.test(String((e as Error)?.message ?? e));

/** Bu telefonu kişiye bağlar. Anahtar yanlışsa kurallar reddeder. */
async function bind(id: Identity): Promise<boolean> {
  try {
    await set(ref(db, `sessions/${uid}`), id);
    return true;
  } catch (e) {
    if (isDenied(e)) return false;
    throw e;
  }
}

let stopWatch: (() => void) | null = null;
function enter(id: Identity) {
  localStorage.setItem(STORE, JSON.stringify(id));
  status.value = { at: 'in', pid: id.pid };
  // Kişi silinirse hemen, linki yenilenirse bir sonraki bağlantıda bu telefon da düşer.
  stopWatch?.();
  stopWatch = onValue(ref(db, `players/${id.pid}`), (s) => { if (!s.exists()) kickOut(); }, () => kickOut());
}

function kickOut() {
  stopWatch?.();
  stopWatch = null;
  localStorage.removeItem(STORE);
  status.value = { at: 'badlink' };
}

async function resolve() {
  const link = takeLink();
  const mine = stored();
  if (link && link.pid !== mine?.pid) {
    if (!await bind(link)) {
      if (mine && await bind(mine)) return enter(mine);
      status.value = { at: 'badlink' };
      return;
    }
    const player = (await get(ref(db, `players/${link.pid}`))).val() as Player | null;
    if (!player) { status.value = { at: 'badlink' }; return; }
    pending = link;
    status.value = { at: 'confirm', pid: link.pid, player };
    return;
  }
  // Aynı kişinin yenilenmiş linki de buradan girer.
  for (const id of [link, mine]) {
    if (id && await bind(id)) return enter(id);
  }
  if (link || mine) { status.value = { at: 'badlink' }; return; }
  const ready = (await get(ref(db, 'setup'))).val() === true;
  status.value = ready ? { at: 'nolink' } : { at: 'setup' };
}

export async function confirmMe() {
  if (!pending) return;
  enter(pending);
  pending = null;
}

export async function rejectMe() {
  pending = null;
  const mine = stored();
  if (mine && await bind(mine)) return enter(mine);
  await remove(ref(db, `sessions/${uid}`));
  status.value = { at: 'nolink' };
}

export async function createFirstAdmin(player: Player) {
  const id = { pid: randomId(8), key: randomId(26) };
  await update(ref(db), {
    [`players/${id.pid}`]: player,
    [`keys/${id.pid}`]: id.key,
    [`admins/${id.pid}`]: true,
    [`sessions/${uid}`]: id,
    setup: true,
  });
  enter(id);
}

async function retry(task: () => Promise<void>) {
  for (let wait = 500; ; wait = Math.min(wait * 2, 8000)) {
    try { return await task(); } catch (e) {
      console.warn('Giriş yeniden denenecek', e);
      await new Promise((r) => setTimeout(r, wait));
    }
  }
}

export function startIdentity() {
  onAuthStateChanged(auth, (user) => {
    if (!user) { void retry(async () => { await signInAnonymously(auth); }); return; }
    if (user.uid === uid) return;
    uid = user.uid;
    void retry(resolve);
  });
  // Site açıkken bir kişisel linke dokunulursa.
  window.addEventListener('hashchange', () => {
    if (uid && location.hash.startsWith('#/k/')) void retry(resolve);
  });
}
