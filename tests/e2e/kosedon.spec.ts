import { expect, manage, sixPhones, test, type Night, type Phone } from './phone';
import type { State } from '../../src/games/kosedon/rules';

// Rastgele zarlarla uçtan uca oynanır; her adımda ekranın söylediği düğmeye basılır.
const state = async (night: Night): Promise<State> => (await night.db.env()).game;
const game = (p: Phone) => p.page.getByTestId('kosedon');
const panel = (p: Phone) => p.page.getByTestId('karar');
const by = (night: Night, pid: string) => night.phones.find((p) => p.pid === pid)!;
const turn = (s: State) => s.players[s.turn]!;
const idle = (p: Phone) => expect(game(p)).toHaveAttribute('data-busy', 'false', { timeout: 20_000 });

async function open(night: Night, length = '40 tur') {
  const { page } = night.admin;
  await page.getByRole('button', { name: 'Köşeyi Dön' }).click();
  await page.getByRole('button', { name: length }).click();
  await page.getByRole('button', { name: '6 kişiyle başlat' }).click();
  await Promise.all(night.phones.map((p) => expect(game(p)).toBeVisible()));
}

/** Zar beklemeden belirli bir ekranı göstermek için kaydı değiştirir. */
async function put(night: Night, change: (s: State) => void) {
  const gid = await night.db.get('active');
  const old = await night.db.get(`games/${gid}/state`);
  const env = JSON.parse(old.data);
  change(env.game);
  env.game.k++;
  await night.db.set(`games/${gid}/state`, { rev: old.rev + 1, data: JSON.stringify(env), at: Date.now() });
  const key = `${env.game.phase}`;
  await Promise.all(night.phones.map((p) => expect(game(p)).toHaveAttribute('data-phase', key)));
}

/** Beklenen kişi ekrandaki ilk uygun düğmeye basar. */
async function step(night: Night) {
  const s = await state(night);
  if (s.phase === 'auction') {
    await Promise.all(night.phones.map((p) => panel(p).getByRole('button', { name: s.turn % 2 ? 'Teklifi gönder' : 'İstemiyorum' }).click({ timeout: 20_000 })));
  } else {
    const label = { roll: 'Zar at', buy: s.k % 3 ? /ver, al$/ : 'Artırmaya çıkar', rent: /öde$/, tax: /öde$/, storm: 'Tamam', card: 'Tamam', manage: /^(Sırayı ver|Tekrar zar at)$/, offer: '' }[s.phase];
    await panel(by(night, turn(s))).getByRole('button', { name: label }).click({ timeout: 20_000 });
  }
  await expect.poll(async () => { const n = await state(night); return n.k > s.k || n.phase !== s.phase; }).toBe(true);
}

test('köşeyi dön: tur tamamlanır, kilitli telefon geri gelince aynı tahtayı görür, bitince puan verilir', async ({ browser, ns }) => {
  test.setTimeout(240_000);
  const night = await sixPhones(browser, ns);
  const { admin, phones } = night;
  await open(night, 'Sınırsız');
  expect((await state(night)).limit).toBeNull();
  await admin.page.getByRole('button', { name: 'Oyunu yönet' }).click();
  await expect(admin.page.getByRole('button', { name: /Oyunu bitir/ })).toBeDisabled();
  await admin.page.getByRole('button', { name: 'Kapat', exact: true }).click();

  // Sırası gelmeyen bir telefon kilitlenir; oyun onsuz akar.
  const sleeper = by(night, (await state(night)).players[5]!);
  const later = async () => (await state(night)).turn < 5;
  await step(night);
  await sleeper.lock();
  while (await later() && (await state(night)).turn < 2) {
    if ((await state(night)).phase === 'auction') await sleeper.unlock();
    await step(night);
  }
  await sleeper.unlock();
  const now = await state(night);
  for (const p of phones) {
    await idle(p);
    for (const pid of now.players) {
      const cash = `${now.cash[pid]!.toLocaleString('tr-TR')} ₺`;
      await expect(p.page.getByRole('button', { name: `${by(night, pid).name}, ${cash}` })).toBeVisible();
    }
    await expect(p.page.locator('.k-owner')).toHaveCount(Object.keys(now.own).length);
  }
  // Yönetici pas geçince oyun ilerler, geri alınca aynen döner.
  const before = await state(night);
  await manage(admin, /^Pas geç/);
  if (before.phase === 'auction') await admin.page.getByRole('dialog').getByRole('button').nth(1).click();
  await expect.poll(async () => JSON.stringify(await state(night))).not.toBe(JSON.stringify(before));
  await manage(admin, 'Son hamleyi geri al');
  await expect.poll(async () => JSON.stringify(await state(night))).toBe(JSON.stringify(before));

  while ((await state(night)).round < 2) await step(night);
  await manage(admin, /Oyunu bitir/);
  await admin.page.getByRole('dialog').getByRole('button', { name: 'Oyunu bitir' }).click();
  await Promise.all(phones.map((p) => expect(p.page.getByRole('heading', { name: 'Oyun bitti' })).toBeVisible()));
  expect(Object.values(await night.db.get('results'))).toHaveLength(1);
});

/** Oyunun ortası: herkesin şehirleri ve evleri var. */
const middle = (s: State) => {
  const [a, b, c, d, e, f] = s.players as [string, string, string, string, string, string];
  const own: Record<string, number[]> = { [a]: [1, 10, 12, 13, 5], [b]: [3, 15, 16, 14, 23], [c]: [19, 20, 22, 11], [d]: [24, 25, 29, 32], [e]: [28, 30, 6], [f]: [33, 35, 8] };
  s.own = Object.fromEntries(Object.entries(own).flatMap(([p, list]) => list.map((i) => [i, p])));
  s.houses = { 10: 3, 12: 3, 13: 3, 15: 1, 16: 1, 19: 5, 20: 5, 22: 5, 33: 1 };
  s.pos = { [a]: 17, [b]: 17, [c]: 17, [d]: 31, [e]: 9, [f]: 0 };
  s.cash = { [a]: 2450, [b]: 860, [c]: 12_340, [d]: 95, [e]: 1310, [f]: 540 };
  s.snow = {}; s.doubles = 0; s.offer = null; s.offers = 0; s.round = 12; s.turn = 0;
};
const set = (more: (s: State) => void) => (s: State) => { middle(s); more(s); };

test('takas ve gizli artırma altı telefonda da işler', async ({ browser, ns }) => {
  const night = await sixPhones(browser, ns);
  await open(night);
  await put(night, set((s) => { s.phase = 'manage'; }));
  const s = await state(night);
  const [me, other] = [by(night, s.players[0]!), by(night, s.players[4]!)];
  await panel(me).getByRole('button', { name: 'Takas' }).click();
  const sheet = me.page.getByRole('dialog');
  await sheet.getByRole('button', { name: new RegExp(`^${other.name}`) }).click();
  await sheet.getByRole('button', { name: /^Kars/ }).click();
  await sheet.getByRole('button', { name: /^Mardin/ }).click();
  await sheet.getByRole('button', { name: '50 ₺ daha ver' }).click();
  await sheet.getByRole('button', { name: 'Teklifi gönder' }).click();
  await panel(other).getByRole('button', { name: 'Teklife bak' }).click();
  await expect(other.page.getByRole('dialog')).toContainText('Kars');
  await other.page.getByRole('button', { name: 'Kabul et' }).click();
  await expect.poll(async () => (await state(night)).own).toMatchObject({ 1: other.pid, 6: me.pid });
  expect((await state(night)).cash).toMatchObject({ [me.pid]: 2400, [other.pid]: 1360 });
  await expect(panel(me).getByRole('button', { name: 'Sırayı ver' })).toBeEnabled();

  // Ev kurma penceresi açık kalır, art arda kurulur.
  await panel(me).getByRole('button', { name: 'Ev kur' }).click();
  await me.page.getByRole('dialog').getByRole('button', { name: /Trabzon, 4. ev/ }).click();
  await me.page.getByRole('dialog').getByRole('button', { name: /Rize, 4. ev/ }).click();
  await expect.poll(async () => (await state(night)).houses).toMatchObject({ 10: 4, 13: 4 });
  await me.page.getByRole('button', { name: 'Kapat', exact: true }).click();

  await put(night, set((x) => { x.phase = 'buy'; }));
  await panel(me).getByRole('button', { name: 'Artırmaya çıkar' }).click();
  // Altısı aynı anda teklif verir; hiçbiri kaybolmaz.
  await Promise.all(night.phones.map(async (p) => {
    await panel(p).getByRole('button', { name: '10 ₺ artır' }).click();
    await panel(p).getByRole('button', { name: 'Teklifi gönder' }).click();
  }));
  await expect.poll(async () => (await state(night)).own[17]).toBe(me.pid);
  await expect(panel(other)).toContainText('Teklifler açıldı');
  await expect(panel(me).getByRole('button', { name: 'Sırayı ver' })).toBeEnabled();
});

const screens = [[320, 568], [360, 740], [390, 844], [430, 932], [844, 390], [820, 1180], [1440, 900]] as const;

/** Taşma, üst üste binme ve küçük düğme arar. */
const check = async (page: Phone['page'], name: string) => {
  for (const [width, height] of screens) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(width === 320 ? 900 : 120);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/k-${name}-${width}.png` });
    const at = `${name} ${width}x${height}`;
    const found = await page.evaluate(() => {
      const box = (e: Element) => e.getBoundingClientRect();
      const hole = document.querySelector('.k-hole, .k-card');
      const h = hole && box(hole);
      const parts = hole ? [...hole.querySelectorAll('.k-panel > *, .k-panel button, .k-panel h2')] : [];
      const tools = hole ? box(document.querySelector('.k-tools')!) : null;
      const what = hole ? box(hole.querySelector('.k-panel')!) : null;
      return {
        wide: document.documentElement.scrollWidth - innerWidth,
        outside: parts.filter((e) => { const r = box(e); return r.left < h!.left - 1 || r.right > h!.right + 1 || r.top < h!.top - 1 || r.bottom > h!.bottom + 1 || e.scrollWidth > e.clientWidth + 1; }).map((e) => e.textContent),
        overlap: !!tools && !(what!.right < innerWidth / 2) && what!.top < tools.bottom - 14 && innerHeight > 500,
        // Kareler bilgi içindir, 36'sı küçük ekrana 44 pikselden küçük sığar; kararların düğmeleri büyüktür.
        small: [...document.querySelectorAll('button:not(.k-tile), input')].map((e) => [e.textContent, box(e)] as const)
          .filter(([, r]) => r.width > 0 && (r.height < 43.5 || r.width < 43.5)).map(([t]) => t),
      };
    });
    expect.soft(found, at).toEqual({ wide: expect.any(Number), outside: [], overlap: false, small: [] });
    expect.soft(found.wide, at).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
};

test('köşeyi dön ekranları her boyuta sığar', async ({ browser, ns }) => {
  test.setTimeout(240_000);
  const night = await sixPhones(browser, ns);
  await night.admin.page.getByRole('button', { name: 'Köşeyi Dön' }).click();
  await expect(night.admin.page.getByText('Ne kadar sürsün?')).toBeVisible();
  await night.admin.page.goto('/#/');
  await open(night);
  const me = by(night, (await state(night)).players[0]!);
  const { page } = me;
  await idle(me);
  await check(page, 'zar');
  await put(night, set((s) => { s.phase = 'manage'; }));
  await check(page, 'hamle');
  await page.getByRole('button', { name: 'Ev kur' }).click(); await check(page, 'ev');
  await page.getByRole('button', { name: 'Kapat', exact: true }).click();
  await page.getByRole('button', { name: 'Takas' }).click();
  await page.getByRole('dialog').getByRole('button').nth(1).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Kars/ }).click(); await check(page, 'takas');
  await page.getByRole('button', { name: 'Kapat', exact: true }).click();
  await page.getByRole('button', { name: /^Rize/ }).click(); await check(page, 'tapu');
  await page.getByRole('button', { name: 'Kapat', exact: true }).click();
  await page.getByRole('button', { name: /12\.340/ }).click(); await check(page, 'oyuncu');
  await page.getByRole('button', { name: 'Kapat', exact: true }).click();
  await page.getByRole('button', { name: 'Nasıl oynanır?' }).click(); await check(page, 'nasil');
  await page.getByRole('button', { name: 'Kapat', exact: true }).click();
  const a = me.pid;
  for (const [name, more] of [
    ['al', (s) => { s.phase = 'buy'; }],
    ['artirma', (s) => { s.phase = 'auction'; s.bids = {}; }],
    ['kira', (s) => { s.phase = 'rent'; s.pos[a] = 32; }],
    ['kart', (s) => { s.phase = 'card'; s.pos[a] = 2; s.card = 2; }],
    ['firtina', (s) => { s.phase = 'storm'; s.pos[a] = 27; }],
    ['vergi', (s) => { s.phase = 'tax'; s.pos[a] = 4; }],
    ['kar', (s) => { s.phase = 'roll'; s.pos[a] = 9; s.snow = { [a]: 1 }; }],
    ['cift', (s) => { s.phase = 'manage'; s.doubles = 1; }],
    ['teklif', (s) => { s.phase = 'offer'; s.turn = 1; s.offer = { to: a, give: [3, 14], take: [1, 5], cash: 150 }; }],
  ] as [string, (s: State) => void][]) {
    await put(night, set(more));
    await check(page, name);
  }
  await page.getByRole('button', { name: 'Teklife bak' }).click();
  await check(page, 'teklif-pencere');
});

const look = async (p: Phone, name: 'Tahta' | 'Küre' | 'Masa') => {
  await p.page.getByRole('button', { name: 'Görünümü değiştir' }).click();
  await p.page.getByRole('dialog').getByRole('button', { name }).click();
  if (name !== 'Tahta') await expect(p.page.locator('.k-3d')).toHaveAttribute('data-ready', 'true', { timeout: 60_000 });
};

// Ekran kartı olmayan makinede 3B bütün işlemciyi ister; bu testler birbirini beklesin.
test.describe('3B', () => {
  test.describe.configure({ mode: 'default' });

  test('3B görünümler: aynı oyun oynanır, seçim kalır, ekran kartı bırakınca toparlanır', async ({ browser, ns }) => {
    test.setTimeout(240_000);
    const night = await sixPhones(browser, ns);
    await open(night);
    const s = await state(night);
    const [globe, desk] = [by(night, s.players[0]!), by(night, s.players[1]!)];
    await Promise.all([look(globe, 'Küre'), look(desk, 'Masa')]);
    // İki kişinin sırası 3B ekranlardan oynanır; diğer dört telefon Tahta'da kalır.
    while ((await state(night)).turn < 2) await step(night);
    await Promise.all(night.phones.map(idle));
    await expect(by(night, s.players[2]!).page.locator('.k-3d')).toHaveCount(0);

    // Seçim telefonda durur.
    await globe.page.reload();
    await expect(globe.page.locator('.k-3d[data-kind=kure]')).toHaveAttribute('data-ready', 'true', { timeout: 60_000 });
    // Kareye dokununca bilgisi açılır.
    await globe.page.getByRole('button', { name: 'Tümü' }).click();
    await expect(async () => {
      const box = (await globe.page.locator('.k-3d canvas').boundingBox())!;
      for (let k = 0; k < 8; k++) {
        await globe.page.mouse.click(box.x + box.width * 0.5, box.y + box.height * (0.4 + k * 0.05));
        if (await globe.page.getByRole('dialog').isVisible()) return;
      }
      throw new Error('kare açılmadı');
    }).toPass({ timeout: 30_000 });
    await globe.page.getByRole('button', { name: 'Kapat', exact: true }).click();

    // Telefon belleği geri alırsa görünüm yeniden kurulur; hemen yine alırsa Tahta'ya döner.
    const lose = (p: Phone) => p.page.locator('.k-3d canvas').evaluate((c: HTMLCanvasElement) => c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
    await desk.page.locator('.k-3d canvas').evaluate((c) => c.setAttribute('data-old', ''));
    await lose(desk);
    await expect(desk.page.locator('.k-3d canvas:not([data-old])')).toHaveCount(1, { timeout: 60_000 });
    await expect(desk.page.locator('.k-3d')).toHaveAttribute('data-ready', 'true', { timeout: 60_000 });
    await lose(desk);
    await expect(desk.page.locator('.k-tile')).toHaveCount(36);
    await expect(desk.page.getByText('Tahta açıldı')).toBeVisible();

    // 3B'yi hiç açamayan telefon da oyunda kalır.
    await desk.page.evaluate(() => { HTMLCanvasElement.prototype.getContext = ((get) => function (this: HTMLCanvasElement, ...a: any[]) { return a[0].startsWith('webgl') ? null : (get as any).apply(this, a); })(HTMLCanvasElement.prototype.getContext) as any; });
    await desk.page.getByRole('button', { name: 'Görünümü değiştir' }).click();
    await desk.page.getByRole('dialog').getByRole('button', { name: 'Küre' }).click();
    await expect(desk.page.locator('.k-tile')).toHaveCount(36, { timeout: 60_000 });
  });

  for (const [name, kind] of [['Küre', 'kure'], ['Masa', 'masa']] as const) {
    test(`3B ${name} ekranları her boyuta sığar`, async ({ browser, ns }) => {
      test.setTimeout(240_000);
      const night = await sixPhones(browser, ns);
      await open(night);
      const me = by(night, (await state(night)).players[0]!);
      await idle(me);
      await look(me, name);
      for (const [phase, more] of [
        ['hamle', (s) => { s.phase = 'manage'; }], ['artirma', (s) => { s.phase = 'auction'; s.bids = {}; }], ['kira', (s) => { s.phase = 'rent'; s.pos[me.pid] = 32; }],
      ] as [string, (s: State) => void][]) {
        await put(night, set(more));
        await check(me.page, `${kind}-${phase}`);
      }
      await me.page.getByRole('button', { name: 'Tümü' }).click();
      await check(me.page, `${kind}-tumu`);
      await me.page.getByRole('button', { name: 'Görünümü değiştir' }).click();
      await check(me.page, `${kind}-secim`);
    });
  }
});
