import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase, ref, type Database } from 'firebase/database';
import { firebaseConfig } from '../config';

const local = import.meta.env.VITE_EMULATOR === '1';
// Testler aynı anda koşabilsin diye her biri kendi veritabanını kullanır.
const space = local ? localStorage.getItem('gn.ns') ?? 'demo-gamenight' : '';
const config = local
  ? { apiKey: 'demo', projectId: 'demo-gamenight', databaseURL: `http://127.0.0.1:9000?ns=${space}` }
  : firebaseConfig;

export const configured = config !== null;
export let db: Database;
export let auth: Auth;

/** Deneme alanı (`?dev`): aynı site, veritabanında `dev` altındaki ayrı kayıtlarla. */
export const dev = new URLSearchParams(location.search).has('dev');
export const home = location.pathname + (dev ? '?dev' : '');
/** Telefondaki kayıtların adı; deneme alanınınkiler gerçek siteninkilere karışmaz. */
export const localKey = (name: string) => (dev ? `gn.dev.${name}` : `gn.${name}`);
/** Veritabanındaki yer. Gerçek site ile deneme alanını ayıran tek nokta burasıdır. */
export const node = (path = '') => ref(db, dev ? `dev/${path}` : path || undefined);

if (config) {
  const app = initializeApp(config);
  auth = getAuth(app);
  db = getDatabase(app);
  if (local) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectDatabaseEmulator(db, '127.0.0.1', 9000);
  }
}
