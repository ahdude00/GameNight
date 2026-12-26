import { localKey } from './mode';

/** Deneme alanının veritabanı: Firebase'in kullandığımız kadarı, bu tarayıcının hafızasında. */
type Tree = { [key: string]: any };
export interface Snap { val(): any; exists(): boolean }

const STORE = localKey('db');
const KEEP_HISTORY = 60;
const load = (): Tree => {
  try { return JSON.parse(localStorage.getItem(STORE) ?? '{}'); } catch { return {}; }
};
let tree = load();

const parts = (path: string) => path.split('/').filter(Boolean);
const at = (path: string) => parts(path).reduce<any>((v, k) => v?.[k], tree);
const snap = (json: string | undefined): Snap => ({ val: () => (json === undefined ? null : JSON.parse(json)), exists: () => json !== undefined });
const jsonAt = (path: string): string | undefined => {
  const v = at(path);
  return v === undefined || v === null ? undefined : JSON.stringify(v);
};

function put(path: string, value: unknown) {
  const keys = parts(path);
  const last = keys.pop();
  if (last === undefined) { tree = (value ?? {}) as Tree; return; }
  let v = tree;
  for (const k of keys) v = v[k] ??= {};
  if (value === null) delete v[last]; else v[last] = value;
}

/** Tarayıcının hafızası küçüktür: yalnızca masadaki oyun ve son hamleleri kalır. */
function trim() {
  for (const gid of Object.keys(tree.games ?? {})) {
    if (gid !== tree.active) { delete tree.games[gid]; continue; }
    const history = tree.games[gid].history ?? {};
    const revs = Object.keys(history).map(Number).sort((a, b) => a - b);
    for (const rev of revs.slice(0, -KEEP_HISTORY)) delete history[rev];
  }
}

interface Watch { path: string; seen: string | undefined; call(s: Snap): void }
const watches = new Set<Watch>();
function notify() {
  for (const w of [...watches]) {
    const json = jsonAt(w.path);
    if (!watches.has(w) || json === w.seen) continue;
    w.seen = json;
    w.call(snap(json));
  }
}
// Aynı tarayıcıda açık başka bir sekme de oynuyor olabilir.
window.addEventListener('storage', (e) => { if (e.key === STORE) { tree = load(); notify(); } });

export async function update(path: string, values: Record<string, unknown>) {
  tree = load();
  for (const [key, value] of Object.entries(values)) {
    // Kurallardaki gibi: sürüm tam bir artmalı, yoksa hamle güncel hâlle yeniden denenir.
    if (/^games\/[^/]+\/state$/.test(key) && (value as { rev: number }).rev !== (at(key)?.rev ?? 0) + 1) throw new Error('permission_denied');
  }
  for (const [key, value] of Object.entries(values)) put(`${path}/${key}`, value);
  trim();
  localStorage.setItem(STORE, JSON.stringify(tree));
  notify();
}
export async function set(path: string, value: unknown) {
  const keys = parts(path);
  const last = keys.pop();
  if (last !== undefined) return update(keys.join('/'), { [last]: value });
  localStorage.setItem(STORE, JSON.stringify(value ?? {}));
  tree = load();
  notify();
}
export const get = async (path: string) => snap(jsonAt(path));
export function onValue(path: string, call: (s: Snap) => void) {
  const w: Watch = { path, seen: undefined, call };
  queueMicrotask(() => {
    if (stopped) return;
    w.seen = jsonAt(path);
    watches.add(w);
    call(snap(w.seen));
  });
  let stopped = false;
  return () => { stopped = true; watches.delete(w); };
}
