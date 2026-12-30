import type { State } from '../../src/games/ikiarada/rules';
import { type Night, type Phone, expect, manage, sixPhones, test } from './phone';

const state = async (night: Night): Promise<State> => (await night.db.env()).game;
const game = (p: Phone) => p.page.getByTestId('ikiarada');
const everyone = (night: Night, phase: string, phones = night.phones) => Promise.all(phones.map((p) => expect(game(p)).toHaveAttribute('data-phase', phase)));
const by = (night: Night, pid: string) => night.phones.find((p) => p.pid === pid)!;

async function open(night: Night, pack = 'Karışık') {
  await night.admin.page.getByRole('button', { name: 'İki Arada' }).click();
  await night.admin.page.getByRole('button', { name: pack }).click();
  await night.admin.page.getByRole('button', { name: '6 kişiyle başlat' }).click();
  await everyone(night, 'secim');
}
/** Herkes A'yı seçer, konuğun da A seçeceğini tahmin eder. */
async function pick(p: Phone, guest: string) {
  await p.page.locator('.ia-door').first().click();
  if (p.pid !== guest) await p.page.getByRole('button', { name: 'Tahmin A' }).click();
  await p.page.getByRole('button', { name: 'Kilitle' }).click();
}
async function heard(p: Phone, name: string, moved = false) {
  await p.page.getByRole('button', { name: 'Konuştuk' }).click();
  const sheet = p.page.getByRole('dialog');
  await sheet.getByRole('button', { name, exact: true }).click();
  if (moved) await sheet.getByRole('switch').click();
  await sheet.getByRole('button', { name: 'Gönder' }).click();
}

test('ikilem baştan sona oynanır; kilitli telefon beklenir, soru geçilebilir, puanlar doğru', async ({ browser, ns }) => {
  const night = await sixPhones(browser, ns);
  const { admin, phones } = night;
  await open(night);

  // Konuk soruyu değiştirir.
  const first = await state(night);
  await by(night, first.guest).page.getByRole('button', { name: 'Başka soru gelsin' }).click();
  await expect.poll(async () => (await state(night)).drawn).toBe(first.drawn + 1);
  const { guest } = await state(night);
  const others = phones.filter((p) => p.pid !== guest);
  const [late, shy, ...rest] = others as [Phone, Phone, ...Phone[]];

  await late.lock();
  await shy.page.getByRole('button', { name: 'Bunu cevaplamam' }).click();
  for (const p of [by(night, guest), ...rest]) await pick(p, guest);
  await expect(game(by(night, guest))).toHaveAttribute('data-phase', 'secim');
  await late.unlock();
  await pick(late, guest);
  await everyone(night, 'konus');
  await expect(admin.page.locator('.ia-door[data-side=a] li')).toHaveCount(5);
  // Dört kişi konuğu bildi, konuk da puan aldı.
  expect((await state(night)).gains).toMatchObject({ [guest]: 1, [late.pid]: 1, [shy.pid]: 0 });

  // Konuşurken yenilenen telefon aynı yere döner.
  await late.page.reload();
  await expect(game(late)).toHaveAttribute('data-phase', 'konus');
  await late.page.getByRole('button', { name: /Peki ya/ }).click();
  await expect(late.page.locator('p.ia-more')).toContainText((await state(night)).card.more);

  const star = by(night, guest);
  for (const p of others) await heard(p, star.name, p === late);
  await heard(star, 'Kimse');
  await everyone(night, 'ozet');
  await expect(admin.page.getByRole('heading', { name: `En çok etkileyen: ${star.name}` })).toBeVisible();
  await expect(admin.page.getByText(`Fikri değişen: ${late.name}`)).toBeVisible();
  expect((await state(night)).score[guest]).toBe(6);

  // Dört kişi yeter; yeni ikilemin konuğu başkasıdır.
  for (const p of phones.slice(0, 4)) await p.page.getByRole('button', { name: 'Sıradaki ikilem' }).click();
  await everyone(night, 'secim');
  expect((await state(night)).guest).not.toBe(guest);

  await manage(admin, /Oyunu bitir/);
  await admin.page.getByRole('dialog').getByRole('button', { name: 'Oyunu bitir' }).click();
  await Promise.all(phones.map((p) => expect(p.page.getByRole('heading', { name: 'Oyun bitti' })).toBeVisible()));
  const [result] = Object.values(await night.db.get('results')) as any[];
  expect(result.place[guest]).toBe(1);
});

const screens = [[320, 568], [360, 740], [390, 844], [430, 932], [844, 390], [820, 1180], [1440, 900]] as const;

test('iki arada ekranları her boyuta sığar', async ({ browser, ns }) => {
  const night = await sixPhones(browser, ns);
  const { admin, phones } = night;
  const check = async (page: Phone['page'], name: string) => {
    for (const [width, height] of screens) {
      await page.setViewportSize({ width, height });
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(wide, `${name} ${width}x${height}`).toBeLessThanOrEqual(0);
      const small = await page.evaluate(() => [...document.querySelectorAll('button')]
        .map((e) => [e.textContent, e.getBoundingClientRect()] as const)
        .filter(([, r]) => r.width > 0 && (r.height < 43.5 || r.width < 43.5)).map(([t]) => t));
      expect(small, `${name} ${width}x${height}`).toEqual([]);
      if (process.env.SHOTS) { await page.waitForTimeout(width === 320 ? 1200 : 100); await page.screenshot({ path: `${process.env.SHOTS}/ia-${name}-${width}.png` }); }
    }
    await page.setViewportSize({ width: 390, height: 844 });
  };
  await open(night, 'İlişkiler');
  // En uzun yazılar bile taşmamalı.
  const gid = await night.db.get('active');
  const old = await night.db.get(`games/${gid}/state`);
  const env = JSON.parse(old.data);
  env.game.guest = admin.pid;
  env.game.card = { topic: 'vicdan', q: 'Yolda içinde yüz bin lira olan bir çanta buldun. Sahibi çok zengin ve kötü biri.', a: 'Her gün bir kişinin gününü güzelleştirecek bir güç', b: 'Partnerimin benim aklımdan geçenleri duyması',
    more: 'Sevdiklerinin seni üzmemek için söylediği yalanları da duyacaksın. Hâlâ ister misin?', fact: 'İngilizlerin %53’ü arkadaşına söylerdi. Ama %75’i kendisine söylenmesini isterdi. (YouGov, 2017)' };
  await night.db.set(`games/${gid}/state`, { rev: old.rev + 1, data: JSON.stringify(env), at: Date.now() });
  await Promise.all(phones.map((p) => expect(p.page.getByRole('heading', { name: /çanta buldun/ })).toBeVisible()));
  await check(admin.page, 'konuk');
  await phones[1]!.page.locator('.ia-door').first().click();
  await check(phones[1]!.page, 'secim');
  await phones[1]!.page.getByRole('button', { name: 'Kurallar' }).click();
  await check(phones[1]!.page, 'kurallar');
  await phones[1]!.page.getByRole('button', { name: 'Anladım' }).click();
  await pick(admin, admin.pid);
  await check(admin.page, 'secim-bekleyen');
  for (const p of phones.slice(1)) await pick(p, admin.pid);
  await everyone(night, 'konus');
  await admin.page.getByRole('button', { name: /Peki ya/ }).click();
  await check(admin.page, 'konus');
  await admin.page.getByRole('button', { name: 'Konuştuk' }).click();
  await check(admin.page, 'etkileyen');
  await admin.page.getByRole('button', { name: 'Kapat', exact: true }).click();
  for (const p of phones) await heard(p, p === admin ? 'Ece' : 'Can');
  await everyone(night, 'ozet');
  await check(admin.page, 'ozet');
});
