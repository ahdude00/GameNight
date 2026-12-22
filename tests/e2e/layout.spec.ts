import { expect, manage, sixPhones, startTestGame, test } from './phone';

const screens = [[320, 568], [360, 740], [390, 844], [430, 932], [844, 390], [820, 1180], [1440, 900]] as const;

test('hiçbir ekran boyutunda yana taşma yok, düğmeler dokunulacak kadar büyük', async ({ browser, ns }) => {
  const night = await sixPhones(browser, ns);
  const page = night.admin.page;
  const check = async (name: string) => {
    for (const [width, height] of screens) {
      await page.setViewportSize({ width, height });
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(wide, `${name} ${width}x${height}`).toBeLessThanOrEqual(0);
      const small = await page.evaluate(() => [...document.querySelectorAll('button, nav a, a.btn, input')]
        .map((e) => [e.textContent, e.getBoundingClientRect()] as const)
        .filter(([, r]) => r.width > 0 && (r.height < 43.5 || r.width < 43.5)).map(([t]) => t));
      expect(small, `${name} ${width}x${height}`).toEqual([]);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}.png` });
    }
    await page.setViewportSize({ width: 390, height: 844 });
  };
  await check('ana-sayfa');
  await page.goto('/#/siralama'); await check('siralama-bos');
  await page.goto('/#/oyuncular'); await check('oyuncular');
  await page.getByRole('button', { name: /Ece/ }).click(); await check('kisi');
  await page.getByRole('button', { name: /avatarını değiştir/ }).click(); await check('avatar');
  await page.getByRole('button', { name: 'Kapat' }).click();
  await page.goto('/#/kur/test'); await check('oyun-kur');
  await page.goto('/#/');
  await startTestGame(night); await check('masa');
  await page.getByRole('button', { name: 'Oyunu yönet' }).click(); await check('yonetici');
  await page.getByRole('button', { name: 'Kapat', exact: true }).click();
  await night.phones[1]!.lock();
  await manage(night.admin, /^Pas geç/);
  await expect(page.getByRole('heading', { name: 'Sıra: Ece' })).toBeVisible(); await check('bekleme');
  await page.getByRole('button', { name: 'Pas geç' }).click();
  for (const p of night.phones.slice(2)) await p.page.getByRole('button', { name: 'Ekle', exact: true }).click();
  await night.phones[1]!.unlock();
  await Promise.all(night.phones.map((p) => p.page.getByRole('button', { name: 'Bas', exact: true }).click()));
  await expect(page.getByRole('heading', { name: 'Oyun bitti' })).toBeVisible(); await check('bitti');
  await page.getByRole('button', { name: 'Ana sayfa' }).click();
  await page.goto('/#/siralama'); await expect(page.getByText('Başarılar')).toBeVisible(); await check('siralama');
});
