import type { State } from '../../src/games/kadrokur/rules';
import { type Night, type Phone, expect, manage, sixPhones, test } from './phone';

const state = async (night: Night): Promise<State> => (await night.db.env()).game;
const inPhase = (p: Phone, phase: string) => expect(p.page.getByTestId('kadrokur')).toHaveAttribute('data-phase', phase);
const everyone = (night: Night, phase: string) => Promise.all(night.phones.map((p) => inPhase(p, phase)));

async function open(night: Night) {
  await night.admin.page.getByRole('button', { name: 'Kadro Kur' }).click();
  await night.admin.page.getByRole('button', { name: '6 kişiyle başlat' }).click();
  await everyone(night, 'artirma');
}
async function bid(p: Phone, lot: number) {
  await p.page.locator('.kk-card').nth(lot).click();
  await p.page.getByRole('button', { name: '+5', exact: true }).click();
  await p.page.getByRole('button', { name: 'Teklifi gönder' }).click();
}
/** Dört kişi devam deyince geçilir. */
async function next(night: Night, name: string, phase: string) {
  for (const p of night.phones.slice(0, 4)) await p.page.getByRole('button', { name }).click();
  await everyone(night, phase);
}
async function team(night: Night) {
  for (let r = 0; r < 4; r++) {
    // İlk iki telefon hep aynı karakteri ister.
    await Promise.all(night.phones.map((p, i) => bid(p, Math.max(0, i - 1))));
    await everyone(night, 'zarf');
    await next(night, r < 3 ? 'Sonraki tur' : 'Kadroları gör', r < 3 ? 'artirma' : 'kadro');
  }
  await next(night, 'İlk göreve geç', 'gorev');
}
async function send(p: Phone, text: string) {
  await p.page.locator('.kk-card:enabled').first().click();
  await p.page.getByLabel(/bu işi nasıl çözer/).fill(text);
  await p.page.getByRole('button', { name: 'Göreve yolla' }).click();
}
async function vote(night: Night) {
  await Promise.all(night.phones.map(async (p, i) => {
    await p.page.locator('.kk-entry', { hasText: i ? 'cümle Can' : 'cümle Ece' }).click();
    await p.page.getByRole('button', { name: 'Oyumu ver' }).click();
  }));
  await everyone(night, 'sonuc');
}

test('bir sezon baştan sona oynanır; kilitli ve yenilenen telefon kaldığı yerden sürer', async ({ browser, ns }) => {
  test.setTimeout(180_000);
  const night = await sixPhones(browser, ns);
  const { admin, phones } = night;
  await open(night);
  await team(night);
  const s = await state(night);
  for (const p of phones) expect(s.team[p.pid]).toHaveLength(4);

  // Yarım kalan cümle, sayfa yenilense de durur.
  const ece = phones[1]!;
  await ece.page.locator('.kk-card:enabled').first().click();
  await ece.page.getByLabel(/bu işi nasıl çözer/).fill('Yarım kalan');
  await ece.page.reload();
  await expect(ece.page.getByLabel(/bu işi nasıl çözer/)).toHaveValue('Yarım kalan');

  for (let r = 0; r < 4; r++) {
    const last = phones[5]!;
    if (r === 1) await last.lock();
    await Promise.all(phones.filter((p) => r !== 1 || p !== last).map((p) => send(p, `<b>cümle ${p.name}</b>`)));
    if (r === 1) { await last.unlock(); await send(last, 'cümle geç kalan'); }
    await everyone(night, 'oy');
    await vote(night);
    await expect(admin.page.locator('.kk-entry').first()).toContainText('<b>cümle Can</b>');
    await next(night, r < 3 ? 'Sonraki görev' : 'Sezonu bitir', r < 3 ? 'gorev' : 'sezon');
  }
  // Can her görevde 5 oy ve birincilik (7), sonuncusunda iki katı; Ece 1 oy.
  expect((await state(night)).points).toMatchObject({ [admin.pid]: 35, [ece.pid]: 5 });
  await expect(phones[2]!.page.getByRole('button', { name: 'Oyunu bitir' })).toHaveCount(0);
  await next(night, 'Yeni sezon', 'artirma');
  expect(await state(night)).toMatchObject({ season: 2, score: { [admin.pid]: 35 } });

  await manage(admin, /Oyunu bitir/);
  await admin.page.getByRole('dialog').getByRole('button', { name: 'Oyunu bitir' }).click();
  await Promise.all(phones.map((p) => expect(p.page.getByRole('heading', { name: 'Oyun bitti' })).toBeVisible()));
  expect(Object.values(await night.db.get('results'))).toHaveLength(1);
});

const screens = [[320, 568], [360, 740], [390, 844], [430, 932], [844, 390], [820, 1180], [1440, 900]] as const;

test('kadro kur ekranları her boyuta sığar', async ({ browser, ns }) => {
  test.setTimeout(180_000);
  const night = await sixPhones(browser, ns);
  const { admin, phones } = night;
  const check = async (page: Phone['page'], name: string) => {
    for (const [width, height] of screens) {
      await page.setViewportSize({ width, height });
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(wide, `${name} ${width}x${height}`).toBeLessThanOrEqual(0);
      const small = await page.evaluate(() => [...document.querySelectorAll('button, textarea')]
        .map((e) => [e.textContent, e.getBoundingClientRect()] as const)
        .filter(([, r]) => r.width > 0 && (r.height < 43.5 || r.width < 43.5)).map(([t]) => t));
      expect(small, `${name} ${width}x${height}`).toEqual([]);
      if (process.env.SHOTS) { await page.waitForTimeout(width === 320 ? 2200 : 100); await page.screenshot({ path: `${process.env.SHOTS}/kk-${name}-${width}.png` }); }
    }
    await page.setViewportSize({ width: 390, height: 844 });
  };
  await open(night);
  await admin.page.locator('.kk-card').first().click();
  await check(admin.page, 'artirma');
  await admin.page.getByRole('button', { name: 'Kurallar' }).click();
  await check(admin.page, 'kurallar');
  await admin.page.getByRole('button', { name: 'Anladım' }).click();
  await bid(admin, 0);
  await check(admin.page, 'artirma-bekleyen');
  await Promise.all(phones.slice(1).map((p) => bid(p, 0)));
  await everyone(night, 'zarf');
  await check(admin.page, 'zarf');
  await next(night, 'Sonraki tur', 'artirma');
  for (let r = 1; r < 4; r++) {
    await Promise.all(phones.map((p, i) => bid(p, i)));
    await everyone(night, 'zarf');
    await next(night, r < 3 ? 'Sonraki tur' : 'Kadroları gör', r < 3 ? 'artirma' : 'kadro');
  }
  await check(admin.page, 'kadro');
  await next(night, 'İlk göreve geç', 'gorev');
  await admin.page.locator('.kk-card').first().click();
  await check(admin.page, 'gorev');
  // En uzun cümle ve boşluksuz yazı bile taşmamalı.
  await Promise.all(phones.map((p, i) => send(p, i === 1 ? 'Ş'.repeat(120) : `cümle ${p.name} `.padEnd(118, 'uzun söz '))));
  await everyone(night, 'oy');
  await check(admin.page, 'oy');
  await Promise.all(phones.map(async (p, i) => {
    await p.page.locator('.kk-entry:enabled').first().click();
    await p.page.getByRole('button', { name: 'Oyumu ver' }).click();
    if (i === 0) await expect(p.page.getByText(/^Bekleniyor|görev bitti/)).toBeVisible();
  }));
  await everyone(night, 'sonuc');
  await check(admin.page, 'sonuc');
  await next(night, 'Sonraki görev', 'gorev');
  // Kalan üç görev de oynanır, sezon sonuna gelinir.
  for (let r = 1; r < 4; r++) {
    await Promise.all(phones.map((p) => send(p, `cümle ${p.name}`)));
    await everyone(night, 'oy');
    await vote(night);
    await next(night, r < 3 ? 'Sonraki görev' : 'Sezonu bitir', r < 3 ? 'gorev' : 'sezon');
  }
  await check(admin.page, 'sezon');
});
