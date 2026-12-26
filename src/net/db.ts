import * as fb from 'firebase/database';
import { db } from './firebase';
import * as local from './local';
import { dev } from './mode';

/** Gerçek site ile deneme alanını ayıran tek nokta: kayıtlar Firebase'de mi, bu tarayıcıda mı? */
const at = (path: string) => fb.ref(db, path || undefined);

export const get = (path: string): Promise<local.Snap> => (dev ? local.get(path) : fb.get(at(path)));
export const set = (path: string, value: unknown): Promise<void> => (dev ? local.set(path, value) : fb.set(at(path), value));
/** Verilen yerlerin hepsini tek seferde yazar: ya hepsi ya hiçbiri. */
export const update = (path: string, values: Record<string, unknown>): Promise<void> =>
  (dev ? local.update(path, values) : fb.update(at(path), values));
export const remove = (path: string) => set(path, null);
export const onValue = (path: string, call: (s: local.Snap) => void, fail: () => void): (() => void) =>
  (dev ? local.onValue(path, call) : fb.onValue(at(path), call, fail));
export const serverTimestamp = (): unknown => (dev ? Date.now() : fb.serverTimestamp());
