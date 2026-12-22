import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase, type Database } from 'firebase/database';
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

if (config) {
  const app = initializeApp(config);
  auth = getAuth(app);
  db = getDatabase(app);
  if (local) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectDatabaseEmulator(db, '127.0.0.1', 9000);
  }
}
