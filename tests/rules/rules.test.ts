import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

// Yerel Firebase'e doğrudan REST ile bağlanır; imzasız belirteç yalnızca orada geçerlidir.
const NS = 'demo-gamenight-rules';
const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url');
const token = (uid: string) => `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: uid, user_id: uid, iat: 1, exp: 9e9, aud: NS, iss: `https://securetoken.google.com/${NS}`, firebase: { sign_in_provider: 'anonymous', identities: {} } })}.`;

async function call(who: string | null, method: string, path: string, body?: unknown): Promise<boolean> {
  const auth = who ? `&auth=${token(who)}` : '';
  const res = await fetch(`http://127.0.0.1:9000/${path}.json?ns=${NS}${auth}`, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  if (!res.ok && !/permission.denied/i.test(text)) throw new Error(`${res.status} ${text}`);
  return res.ok;
}
const owner = async (method: string, path: string, body: string) => {
  const res = await fetch(`http://127.0.0.1:9000/${path}.json?ns=${NS}`, { method, body, headers: { authorization: 'Bearer owner' } });
  if (!res.ok) throw new Error(await res.text());
};

interface Who { uid: string | null }
const as = (uid: string): Who => ({ uid });
const nobody = (): Who => ({ uid: null });
const ref = (who: Who, path = '') => ({ who, path });
type Ref = ReturnType<typeof ref>;
const get = (r: Ref) => call(r.who.uid, 'GET', r.path);
const set = (r: Ref, v: unknown) => call(r.who.uid, 'PUT', r.path, v);
const update = (r: Ref, v: object) => call(r.who.uid, 'PATCH', r.path, v);
const remove = (r: Ref) => call(r.who.uid, 'DELETE', r.path);
const assertSucceeds = async (p: Promise<boolean>) => expect(await p).toBe(true);
const assertFails = async (p: Promise<boolean>) => expect(await p).toBe(false);

const K = (p: string) => `${p}-anahtar-anahtar-anahtar`;
const player = { name: 'Ad', avatar: 'a1', ball: '#fff', createdAt: 1 };
const seed = (data: object | null) => owner('PUT', '', JSON.stringify(data));

beforeAll(() => owner('PUT', '.settings/rules', readFileSync('database.rules.json', 'utf8')));

const base = {
  setup: true,
  players: { yon: player, ali: player, eda: player },
  keys: { yon: K('yon'), ali: K('ali'), eda: K('eda') },
  admins: { yon: true },
  sessions: { uYon: { pid: 'yon', key: K('yon') }, uAli: { pid: 'ali', key: K('ali') }, uEda: { pid: 'eda', key: K('eda') } },
  games: { g1: { meta: { game: 'x', createdAt: 1, players: { yon: true, ali: true } }, state: { rev: 3, data: '{}', at: 1 }, history: { 2: '{}' } } },
};

describe('ilk kurulum', () => {
  const first = {
    'players/p': player, 'keys/p': K('p'), 'admins/p': true, 'sessions/u1': { pid: 'p', key: K('p') }, setup: true,
  };
  beforeEach(() => seed(null));
  it('boş sitede ilk gelen yönetici olur, ikincisi olamaz', async () => {
    await assertSucceeds(update(ref(as('u1')), first));
    await assertFails(update(ref(as('u2')), { 'players/q': player, 'keys/q': K('q'), 'admins/q': true, 'sessions/u2': { pid: 'q', key: K('q') } }));
  });
  it('girişsiz kurulamaz', () => assertFails(update(ref(nobody()), first)));
});

describe('kurulu site', () => {
  beforeEach(() => seed(base));

  it('kişisel linki olmayan hiçbir şey okuyamaz', async () => {
    for (const path of ['players', 'keys', 'admins', 'presence', 'active', 'games/g1/state', 'results', 'sessions/uAli']) {
      await assertFails(get(ref(as('yabanci'), path)));
      await assertFails(get(ref(nobody(), path)));
    }
    await assertSucceeds(get(ref(as('yabanci'), 'setup')));
  });
  it('doğru anahtarla bağlanır, yanlışla bağlanamaz', async () => {
    await assertFails(set(ref(as('u9'), 'sessions/u9'), { pid: 'ali', key: K('eda') }));
    await assertFails(set(ref(as('u9'), 'sessions/u9'), { pid: 'yok', key: K('yok') }));
    await assertFails(set(ref(as('u9'), 'sessions/uAli'), { pid: 'eda', key: K('eda') }));
    await assertSucceeds(set(ref(as('u9'), 'sessions/u9'), { pid: 'ali', key: K('ali') }));
    await assertSucceeds(get(ref(as('u9'), 'players')));
    await assertSucceeds(remove(ref(as('u9'), 'sessions/u9')));
  });
  it('link yenilenince eski telefon düşer', async () => {
    await assertSucceeds(set(ref(as('uYon'), 'keys/ali'), K('yeni')));
    await assertFails(get(ref(as('uAli'), 'players')));
  });
  it('yönetici işlerini yalnızca yönetici yapar', async () => {
    const ali = as('uAli');
    await assertFails(get(ref(ali, 'keys')));
    await assertFails(set(ref(ali, 'admins/ali'), true));
    await assertFails(set(ref(ali, 'players/ali/name'), 'X'));
    await assertFails(set(ref(ali, 'active'), 'g1'));
    await assertFails(set(ref(ali, 'games/g2/meta'), base.games.g1.meta));
    const yon = as('uYon');
    await assertSucceeds(get(ref(yon, 'keys')));
    await assertSucceeds(set(ref(yon, 'active'), 'g1'));
    await assertFails(update(ref(yon, 'players/ali'), { name: 'x'.repeat(21) }));
  });
  it('kişi yalnızca kendi varlığını ve süresini yazar', async () => {
    const ali = as('uAli');
    await assertSucceeds(set(ref(ali, 'presence/ali/c1'), { at: 1, visible: true }));
    await assertFails(set(ref(ali, 'presence/eda/c1'), { at: 1, visible: true }));
    await assertSucceeds(set(ref(ali, 'games/g1/clocks/ali'), { left: 3 }));
    await assertFails(set(ref(ali, 'games/g1/clocks/yon'), { left: 3 }));
  });
  it('sürüm tam bir artmalı; geçmiş değiştirilemez', async () => {
    const ali = as('uAli');
    await assertFails(set(ref(ali, 'games/g1/state'), { rev: 3, data: '{}', at: 1 }));
    await assertFails(set(ref(ali, 'games/g1/state'), { rev: 5, data: '{}', at: 1 }));
    await assertFails(set(ref(ali, 'games/g1/history/2'), 'x'));
    await assertSucceeds(update(ref(ali), { 'games/g1/state': { rev: 4, data: '{}', at: 1 }, 'games/g1/history/3': '{}', 'results/g1': null }));
  });
  it('oyunda olmayan hamle ve sonuç yazamaz', async () => {
    await assertFails(set(ref(as('uEda'), 'games/g1/state'), { rev: 4, data: '{}', at: 1 }));
    await assertFails(set(ref(as('uEda'), 'results/g1'), { game: 'x', at: 1, points: { eda: 10 }, place: { eda: 1 } }));
  });
});

describe('deneme alanı', () => {
  const first = {
    'dev/players/t1': player, 'dev/players/t2': player, 'dev/keys/t1': K('t1'), 'dev/keys/t2': K('t2'), 'dev/admins/t1': true,
    'dev/sessions/uAli': { pid: 't1', key: K('t1') }, 'dev/setup': true,
  };
  beforeEach(() => seed(base));

  it('yalnızca gerçek oyuncular girer ve kurar', async () => {
    for (const who of [as('yabanci'), nobody()]) {
      await assertFails(get(ref(who, 'dev/setup')));
      await assertFails(update(ref(who), first));
      await assertFails(remove(ref(who, 'dev')));
    }
    await assertSucceeds(update(ref(as('uAli')), first));
    await assertFails(get(ref(as('yabanci'), 'dev/keys')));
    await assertFails(get(ref(as('uEda'), 'dev/players')));
  });
  it('oyuncular arasında geçilir ve alanın tamamı silinir', async () => {
    const ali = as('uAli');
    await assertSucceeds(update(ref(ali), first));
    await assertSucceeds(get(ref(ali, 'dev/keys')));
    await assertSucceeds(set(ref(ali, 'dev/active'), 'g9'));
    await assertSucceeds(set(ref(ali, 'dev/sessions/uAli'), { pid: 't2', key: K('t2') }));
    await assertFails(set(ref(ali, 'dev/active'), 'g8'));
    await assertFails(set(ref(ali, 'dev'), { active: 'x' }));
    await assertSucceeds(remove(ref(ali, 'dev')));
  });
  it('deneme yöneticisi gerçek siteye dokunamaz', async () => {
    const ali = as('uAli');
    await assertSucceeds(update(ref(ali), first));
    for (const path of ['active', 'admins/ali', 'players/ali/name', 'results/g2', 'keys/ali']) await assertFails(set(ref(ali, path), 'x'.repeat(20)));
    await assertFails(get(ref(ali, 'keys')));
    await assertFails(remove(ref(ali)));
  });
});
