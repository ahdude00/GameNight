import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase, type Database } from 'firebase/database';
import { firebaseConfig } from '../config';
import { dev, emulator } from './mode';

// Testler aynı anda koşabilsin diye her biri kendi veritabanını kullanır.
const space = emulator ? localStorage.getItem('gn.ns') ?? 'demo-gamenight' : '';
const config = emulator
  ? { apiKey: 'demo', projectId: 'demo-gamenight', databaseURL: `http://127.0.0.1:9000?ns=${space}` }
  : firebaseConfig;

export const configured = dev || config !== null;
export let db: Database;
export let auth: Auth;

if (config && !dev) {
  const app = initializeApp(config);
  auth = getAuth(app);
  db = getDatabase(app);
  if (emulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectDatabaseEmulator(db, '127.0.0.1', 9000);
  }
}
