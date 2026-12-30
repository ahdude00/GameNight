import { readFileSync } from 'node:fs';
import { expect, test as base, type Browser, type BrowserContext, type Page, type WebSocketRoute } from '@playwright/test';

const rules = readFileSync('database.rules.json', 'utf8');
const names = ['Can', 'Ece', 'Mert', 'Defne', 'Emre', 'Zeynep'];

export class Db {
  constructor(readonly ns: string) {}
  private async req(method: string, path: string, body?: string) {
    const res = await fetch(`http://127.0.0.1:9000/${path}.json?ns=${this.ns}`, { method, body, headers: { authorization: 'Bearer owner' } });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  }
  get = (path: string) => this.req('GET', path);
  set = (path: string, value: unknown) => this.req('PUT', path, JSON.stringify(value));
  rules = () => this.req('PUT', '.settings/rules', rules);
  async env() {
    const gid = await this.get('active');
    return JSON.parse((await this.get(`games/${gid}/state`)).data);
  }
}

/** Kilitlenebilen, bağlantısı kesilebilen sanal telefon. */
export class Phone {
  page!: Page;
  private sockets = new Set<WebSocketRoute>();
  private cut = false;
  /** Açıkken sunucudan gelen yanıtlar telefona ulaşmaz (hamle gitti, onayı kayboldu). */
  deaf = false;
  /** Doluysa, buna uyan ilk sunucu iletisi telefona hiç ulaşmaz (bağlantı açık kalır ama telefon eski hâlde takılır). */
  swallow: RegExp | null = null;
  /** Yavaş internet: bağlantı hemen kurulur ama veriler bu kadar (ms) geç gelir. */
  lag = 0;
  constructor(readonly name: string, readonly pid: string, readonly ctx: BrowserContext, readonly link: string) {}

  static async make(browser: Browser, db: Db, name: string, pid: string, link: string, seconds = 60) {
    const ctx = await browser.newContext();
    await ctx.addInitScript(([ns, sec]) => {
      if (location.protocol !== 'http:') return; // sekmenin ilk boş sayfası
      localStorage.setItem('gn.ns', ns!);
      localStorage.setItem('gn.testSeconds', sec!);
      let hidden = false;
      Object.defineProperty(document, 'visibilityState', { get: () => (hidden ? 'hidden' : 'visible') });
      (window as any).__hide = (v: boolean) => { hidden = v; document.dispatchEvent(new Event('visibilitychange')); };
    }, [db.ns, String(seconds)]);
    const phone = new Phone(name, pid, ctx, link);
    await phone.newPage();
    return phone;
  }
  async newPage() {
    await this.page?.close();
    this.sockets.clear();
    this.page = await this.ctx.newPage();
    this.page.on('pageerror', (e) => { throw e; });
    await this.page.routeWebSocket(/:9000/, (ws) => {
      if (this.cut) { void ws.close(); return; }
      const server = ws.connectToServer();
      this.sockets.add(ws);
      ws.onMessage((m) => { if (!this.cut) server.send(m); });
      const pass = (m: string | Buffer) => { if (!this.cut && !this.deaf) ws.send(m); };
      server.onMessage((m) => {
        if (this.swallow?.test(String(m))) { this.swallow = null; return; }
        const hello = String(m).startsWith('{"t":"c"');
        if (this.lag && !hello) setTimeout(pass, this.lag, m); else pass(m);
      });
    });
    await this.page.route(/:9000/, (r) => (this.cut ? r.abort() : r.continue()));
  }
  open = (path = '') => this.page.goto(path || '/');
  async enter() {
    await this.page.goto(this.link);
    await this.page.getByRole('button', { name: 'Evet, benim' }).click();
    await expect(this.page.getByText('Sen', { exact: true })).toBeVisible();
  }
  /** Ekran kilitlenir: sayfa gizlenir, sonra işletim sistemi bağlantıyı keser. */
  async lock() {
    await this.page.evaluate(() => (window as any).__hide(true));
    await this.page.waitForTimeout(150);
    await this.drop();
  }
  async unlock() {
    this.cut = false;
    await this.page.evaluate(() => (window as any).__hide(false));
  }
  /** İnternet haber vermeden gider. */
  async drop() {
    this.cut = true;
    for (const s of this.sockets) await s.close().catch(() => {});
    this.sockets.clear();
  }
  restore() { this.cut = false; this.deaf = false; }
}

export interface Night { db: Db; phones: Phone[]; admin: Phone }

/** 6 kişilik kurulu site; herkes linkine dokunup girmiş. */
export async function sixPhones(browser: Browser, ns: string, seconds = 60): Promise<Night> {
  const db = new Db(ns);
  await db.rules();
  const key = (i: number) => `anahtar${'abcdefgh'[i]}kkkkkkkkkkkkkkkkkk`;
  const pid = (i: number) => `kisi${'abcdefgh'[i]}`;
  const each = <T,>(f: (i: number) => T) => Object.fromEntries(names.map((_, i) => [pid(i), f(i)]));
  const look = ['b1', 'a1', 'b2', 'a2', 'b3', 'a3'];
  const ball = ['#2F8F6E', '#D8344A', '#8A5AA6', '#F0953A', '#E7D3A6', '#79BBD0'];
  await db.set('', {
    setup: true, admins: { [pid(0)]: true }, keys: each(key),
    players: each((i) => ({ name: names[i], avatar: look[i], ball: ball[i], createdAt: i + 1 })),
  });
  const phones = await Promise.all(names.map((n, i) => Phone.make(browser, db, n, pid(i), `/#/k/${pid(i)}/${key(i)}`, seconds)));
  await Promise.all(phones.map((p) => p.enter()));
  return { db, phones, admin: phones[0]! };
}

export async function startTestGame({ admin, phones }: Night) {
  await admin.page.getByRole('button', { name: 'Deneme' }).click();
  await admin.page.getByRole('button', { name: '6 kişiyle başlat' }).click();
  await Promise.all(phones.map((p) => expect(p.page.getByTestId('phase')).toHaveText('turn')));
}

export const manage = async (admin: Phone, item: string | RegExp) => {
  await admin.page.getByRole('button', { name: 'Oyunu yönet' }).click();
  await admin.page.getByRole('dialog').getByRole('button', { name: item }).click();
};

export const test = base.extend<{ ns: string }>({
  ns: async ({}, use, info) => { await use(`demo-${info.testId.replace(/\W/g, '')}-${info.retry}-${info.repeatEachIndex}`.toLowerCase()); },
});
export { expect };
