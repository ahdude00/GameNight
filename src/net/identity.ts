import { signal } from '@preact/signals';
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { get, onValue, remove, set, update } from 'firebase/database';
import { randomId } from '../core/ids';
import type { Pid, Player } from '../core/types';
import { auth, dev, home, localKey, node } from './firebase';

interface Identity { pid: Pid; key: string }

export type Status =
  | { at: 'loading' }
  | { at: 'setup' }                                 // site boş: ilk yönetici oluşturulacak
  | { at: 'nolink' }                                // bu telefon kimseye bağlı değil
  | { at: 'badlink' }                               // link yenilenmiş ya da kişi silinmiş
  | { at: 'nodev' }                                 // deneme alanına girmek için önce gerçek siteye girilmeli
  | { at: 'confirm'; pid: Pid; player: Player }     // "Merhaba Can, sen misin?"
  | { at: 'in'; pid: Pid };

export const status = signal<Status>({ at: 'loading' });

const STORE = localKey('me');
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
export const linkFor = (pid: Pid, key: string) => `${location.origin}${home}#/k/${pid}/${key}`;

function takeLink(): Identity | null {
  const m = /^#\/k\/([a-z0-9]+)\/([a-z0-9]+)$/.exec(location.hash);
  if (!m) return null;
  // Anahtar adres çubuğunda kalmasın: sayfayı paylaşan kişi kimliğini paylaşmış olmasın.
  history.replaceState(null, '', `${home}#/`);
  dispatchEvent(new HashChangeEvent('hashchange')); // replaceState bunu kendisi haber vermez
  return { pid: m[1]!, key: m[2]! };
}

const isDenied = (e: unknown) => /permission.?denied/i.test(String((e as Error)?.message ?? e));

/** Bu telefonu kişiye bağlar. Anahtar yanlışsa kurallar reddeder. */
async function bind(id: Identity): Promise<boolean> {
  try {
    await set(node(`sessions/${uid}`), id);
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
  stopWatch = onValue(node(`players/${id.pid}`), (s) => { if (!s.exists()) kickOut(); }, () => kickOut());
}

function kickOut() {
  stopWatch?.();
  stopWatch = null;
  localStorage.removeItem(STORE);
  status.value = dev ? { at: 'loading' } : { at: 'badlink' };
  // Veritabanı sıfırlandıysa link eskimemiştir, site yeniden kurulacaktır.
  void retry(async () => {
    if (dev) await resolve();
    else if (!await isSetUp()) status.value = { at: 'setup' };
  });
}

const isSetUp = async () => (await get(node('setup'))).val() === true;

async function resolve() {
  if (dev) return resolveDev();
  const link = takeLink();
  const mine = stored();
  if (link && link.pid !== mine?.pid) {
    if (!await bind(link)) {
      if (mine && await bind(mine)) return enter(mine);
      status.value = { at: 'badlink' };
      return;
    }
    const player = (await get(node(`players/${link.pid}`))).val() as Player | null;
    if (!player) { status.value = { at: 'badlink' }; return; }
    pending = link;
    status.value = { at: 'confirm', pid: link.pid, player };
    return;
  }
  // Aynı kişinin yenilenmiş linki de buradan girer.
  for (const id of [link, mine]) {
    if (id && await bind(id)) return enter(id);
  }
  if (!await isSetUp()) {
    localStorage.removeItem(STORE);
    status.value = { at: 'setup' };
    return;
  }
  status.value = { at: link || mine ? 'badlink' : 'nolink' };
}

// ---- Deneme alanı: linksiz girilir, hazır oyuncularla kurulur, oyuncular arasında geçilir ----

const testPlayers = ['Can', 'Ece', 'Mert', 'Defne', 'Emre', 'Zeynep'];
const testLooks = ['b1', 'a1', 'b2', 'a2', 'b3', 'a3'];
const testBalls = ['#2F8F6E', '#D8344A', '#8A5AA6', '#F0953A', '#E7D3A6', '#79BBD0'];

async function resolveDev() {
  const link = takeLink();
  try {
    if (!await isSetUp()) await seedDev();
  } catch (e) {
    if (!isDenied(e)) throw e;
    // Başka bir telefon aynı anda kurduysa sorun yok; okunamıyorsa bu telefon gerçek sitede oyuncu değildir.
    const ready = await isSetUp().catch((err) => { if (isDenied(err)) return false; throw err; });
    if (!ready) { status.value = { at: 'nodev' }; return; }
  }
  const keys = (await get(node('keys'))).val() as Record<Pid, string>;
  const pid = [link?.pid, stored()?.pid, ...Object.keys(keys)].find((p) => p && keys[p])!;
  await playAs(pid);
}

async function seedDev() {
  const at = Date.now();
  const people = testPlayers.map((name, i) => ({
    pid: randomId(8), key: randomId(26), player: { name, avatar: testLooks[i]!, ball: testBalls[i]!, createdAt: at + i },
  }));
  const first = { pid: people[0]!.pid, key: people[0]!.key };
  await update(node(), {
    ...Object.fromEntries(people.flatMap((p) => [[`players/${p.pid}`, p.player], [`keys/${p.pid}`, p.key]])),
    [`admins/${first.pid}`]: true,
    [`sessions/${uid}`]: first,
    setup: true,
  });
  localStorage.setItem(STORE, JSON.stringify(first));
}

/** Deneme alanında başka bir oyuncunun yerine geçer. */
export async function playAs(pid: Pid) {
  const id = { pid, key: (await get(node(`keys/${pid}`))).val() as string };
  if (!await bind(id)) throw new Error('Bu oyuncuya geçilemedi.');
  enter(id);
}

/** Deneme alanını siler; oyuncu kaydı silinince kickOut onu yeniden kurar. */
export const resetDev = () => remove(node());

export async function confirmMe() {
  if (!pending) return;
  enter(pending);
  pending = null;
}

export async function rejectMe() {
  pending = null;
  const mine = stored();
  if (mine && await bind(mine)) return enter(mine);
  await remove(node(`sessions/${uid}`));
  status.value = { at: 'nolink' };
}

export async function createFirstAdmin(player: Player) {
  const id = { pid: randomId(8), key: randomId(26) };
  await update(node(), {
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
