import { fits, type State } from '../../src/games/bar/rules';
import { type Night, type Phone, expect, manage, sixPhones, test } from './phone';

const state = async (night: Night): Promise<State> => (await night.db.env()).game;
const everyone = (night: Night, phase: string, phones = night.phones) => Promise.all(phones.map((p) => expect(p.page.getByTestId('bar')).toHaveAttribute('data-phase', phase)));
const by = (night: Night, pid: string) => night.phones.find((p) => p.pid === pid)!;

async function open(night: Night) {
  await night.admin.page.getByRole('button', { name: 'Yalancının Barı' }).click();
  await night.admin.page.getByRole('button', { name: '6 kişiyle başlat' }).click();
  await everyone(night, 'oyun');
}
/** Sırası gelen, istenen kartları atar. */
async function play(night: Night, count = 1) {
  const s = await state(night);
  const { page } = by(night, s.turn);
  await expect(page.locator('.yb-panel')).toHaveAttribute('data-mine', 'true');
  for (let i = 0; i < count; i++) await page.locator('.yb-card').nth(i).click();
  await page.getByRole('button', { name: /de, at$/ }).click();
  await expect.poll(async () => (await state(night)).plays).toBe(s.plays + 1);
}
async function call(night: Night, phones = night.phones) {
  const s = await state(night);
  await by(night, s.turn).page.getByRole('button', { name: 'Yalancı!' }).click();
  await everyone(night, 'tepsi', phones);
  const now = await state(night);
  expect(now.call).toMatchObject({ by: s.turn, on: s.last!.pid, lie: s.last!.cards.some((c) => !fits(s, c)) });
  return by(night, now.call!.loser);
}
/** Shotlu ya da boş bardağı açar. */
async function cup(night: Night, loser: Phone, shot: boolean, phones = night.phones) {
  const tray = (await state(night)).trays[loser.pid]!;
  const i = shot ? tray.shot : [0, 1, 2, 3, 4, 5].find((x) => x !== tray.shot && !tray.open.includes(x))!;
  await loser.page.getByRole('button', { name: `${i + 1}. bardak` }).click();
  await everyone(night, 'sonuc', phones);
}

test('eller yönetici bitirene kadar sürer; kilitli ve yenilenen telefon kaldığı yerden devam eder', async ({ browser, ns }) => {
  const night = await sixPhones(browser, ns);
  const { admin, phones } = night;
  await open(night);
  await play(night, 2);
  await play(night, 3);
  await by(night, (await state(night)).turn).page.reload();
  let loser = await call(night);
  await cup(night, loser, false);
  await expect(phones[2]!.page.getByRole('heading', { name: 'Boş çıktı' })).toBeVisible();
  await expect(phones[1]!.page.getByRole('button', { name: 'Oyunu bitir' })).toHaveCount(0);
  await loser.page.getByRole('button', { name: 'Kartları dağıt' }).click();
  await everyone(night, 'oyun');
  expect((await state(night)).turn).toBe(loser.pid);

  // Sırası gelmeyen biri kilitliyken el sürer.
  await play(night);
  const s = await state(night);
  const away = phones.find((p) => p !== admin && p.pid !== s.turn && p.pid !== s.last!.pid)!;
  await away.lock();
  const rest = phones.filter((p) => p !== away);
  loser = await call(night, rest);
  await cup(night, loser, true, rest);
  await loser.page.getByRole('button', { name: 'İçmeyeceğim, ceza çek' }).click();
  await expect(admin.page.locator('.yb-dare')).toBeVisible();
  await away.unlock();
  await expect(away.page.getByRole('heading', { name: 'Shot!' })).toBeVisible();
  await expect(away.page.locator('.yb-dare')).toBeVisible();
  await loser.page.getByRole('button', { name: 'Yaptım, kartları dağıt' }).click();
  await everyone(night, 'oyun');
  expect(await state(night)).toMatchObject({ rounds: 2, shots: { [loser.pid]: 1 }, trays: { [loser.pid]: { open: [] } } });

  await manage(admin, /Oyunu bitir/);
  await admin.page.getByRole('dialog').getByRole('button', { name: 'Oyunu bitir' }).click();
  await Promise.all(phones.map((p) => expect(p.page.getByRole('heading', { name: 'Oyun bitti' })).toBeVisible()));
  expect(Object.values(await night.db.get('results'))).toHaveLength(1);
});

const screens = [[320, 568], [360, 740], [390, 844], [430, 932], [844, 390], [820, 1180], [1440, 900]] as const;

test('yalancının barı ekranları her boyuta sığar', async ({ browser, ns }) => {
  test.setTimeout(150_000);
  const night = await sixPhones(browser, ns);
  const { admin } = night;
  const check = async ({ page }: Phone, name: string) => {
    if (process.env.SHOTS) await page.waitForTimeout(2600);
    for (const [width, height] of screens) {
      await page.setViewportSize({ width, height });
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(wide, `${name} ${width}x${height}`).toBeLessThanOrEqual(0);
      const small = await page.evaluate(() => [...document.querySelectorAll('button')]
        .map((e) => [e.textContent || e.ariaLabel, e.getBoundingClientRect()] as const)
        .filter(([, r]) => r.width > 0 && (r.height < 43.5 || r.width < 43.5)).map(([t]) => t));
      expect(small, `${name} ${width}x${height}`).toEqual([]);
      if (process.env.SHOTS) { await page.waitForTimeout(100); await page.screenshot({ path: `${process.env.SHOTS}/yb-${name}-${width}.png` }); }
    }
    await page.setViewportSize({ width: 390, height: 844 });
  };
  await admin.page.getByRole('button', { name: 'Yalancının Barı' }).click();
  await check(admin, 'kur');
  await admin.page.goto('/#/');
  await open(night);
  await admin.page.getByRole('button', { name: 'Kurallar' }).click();
  await check(admin, 'kurallar');
  await admin.page.getByRole('button', { name: 'Anladım' }).click();
  await play(night, 3);
  const turn = by(night, (await state(night)).turn);
  await turn.page.locator('.yb-card').first().click();
  await check(turn, 'sira');
  await check(night.phones.find((p) => p !== turn)!, 'bekleyen');
  const loser = await call(night);
  await check(loser, 'tepsi');
  await cup(night, loser, true);
  await check(loser, 'shot');
  await loser.page.getByRole('button', { name: 'İçmeyeceğim, ceza çek' }).click();
  await expect(admin.page.locator('.yb-dare')).toBeVisible();
  await check(admin, 'ceza');
});
