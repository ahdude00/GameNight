import { computed, signal } from '@preact/signals';
import { goOffline, goOnline, onValue, ref } from 'firebase/database';
import { db } from './firebase';
import { dev } from './mode';

export const connected = signal(dev);
export const visible = signal(document.visibilityState === 'visible');
/** Cihaz saatleri farklı olabilir; ortak saat Firebase'inkidir. */
const offset = signal(0);
export const now = () => Date.now() + offset.value;
/** Saniyede bir artar; süre ve "burada mı" yazılarını tazeler. */
export const tick = signal(0);
export const serverNow = computed(() => (tick.value, now()));

const REFRESH_AFTER_HIDDEN = 3_000;
const RETRY_AFTER = 7_000;
const RELOAD_AFTER = 15_000;
const RELOAD_EVERY = 60_000;

let hiddenAt = 0;
let waitingSince = 0;
let retried = false;

/** Bağlantıyı tazeler: izlenen kayıtlar sunucudan yeniden istenir. */
export function reconnect() {
  if (dev) return;
  goOffline(db);
  goOnline(db);
}

function setVisible(value: boolean) {
  if (value === visible.value) return;
  visible.value = value;
  if (!value) {
    hiddenAt = Date.now();
    return;
  }
  waitingSince = Date.now();
  retried = false;
  // Kilitten dönünce eski bağlantı canlı görünüp ölü olabilir; beklemeden tazele.
  if (Date.now() - hiddenAt > REFRESH_AFTER_HIDDEN) reconnect();
}

/** iOS Safari bazen arka plandan dönünce yeni bağlantıyı hiç kuramaz; tek çare yenilemektir. */
export async function reloadIfOnline(needed: () => boolean) {
  const last = Number(sessionStorage.getItem('gn.reload') ?? 0);
  if (Date.now() - last < RELOAD_EVERY) return;
  try {
    // İnternet yoksa yenileme: tarayıcının hata sayfasında kalırdık.
    const res = await fetch(`${location.pathname}?ping=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
  } catch {
    return;
  }
  if (!needed()) return;
  sessionStorage.setItem('gn.reload', String(Date.now()));
  location.reload();
}

function watchdog() {
  tick.value++;
  if (connected.value || !visible.value) {
    waitingSince = Date.now();
    retried = false;
    return;
  }
  const waited = Date.now() - waitingSince;
  if (waited > RETRY_AFTER && !retried) {
    retried = true;
    reconnect();
  } else if (waited > RELOAD_AFTER) {
    waitingSince = Date.now();
    retried = false;
    void reloadIfOnline(() => !connected.value && visible.value);
  }
}

export function startConnection() {
  waitingSince = Date.now();
  if (!dev) onValue(ref(db, '.info/connected'), (s) => { connected.value = s.val() === true; });
  if (!dev) onValue(ref(db, '.info/serverTimeOffset'), (s) => { offset.value = Number(s.val() ?? 0); });
  document.addEventListener('visibilitychange', () => setVisible(document.visibilityState === 'visible'));
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) { reconnect(); setVisible(true); }
  });
  window.addEventListener('online', () => { if (!connected.value) reconnect(); });
  setInterval(watchdog, 1000);
}

/** Oyun ekranı açıkken telefonun kendiliğinden kilitlenmesini engeller. */
export function keepAwake(): () => void {
  let lock: WakeLockSentinel | null = null;
  let stopped = false;
  const request = async () => {
    if (stopped || document.visibilityState !== 'visible' || (lock && !lock.released)) return;
    try {
      lock = await navigator.wakeLock?.request('screen') ?? null;
      if (stopped) void lock?.release();
    } catch {
      // Pil tasarrufu gibi nedenlerle reddedilebilir; oyun onsuz da doğru çalışır.
    }
  };
  void request();
  document.addEventListener('visibilitychange', request);
  document.addEventListener('pointerdown', request);
  return () => {
    stopped = true;
    document.removeEventListener('visibilitychange', request);
    document.removeEventListener('pointerdown', request);
    void lock?.release();
  };
}
