import type { Locator } from '@playwright/test';
import { Phone, expect, sixPhones, test } from './phone';

test('deneme alanında tek kişi herkesin yerine oynar, gerçek siteye bir şey karışmaz', async ({ browser, ns }) => {
  const { db, admin } = await sixPhones(browser, ns);
  const p = admin.page;
  await p.getByRole('link', { name: 'Oyuncular' }).click();
  const real = async () => JSON.stringify([await db.get('players'), await db.get('keys'), await db.get('admins'), await db.get('games'), await db.get('results'), await db.get('active')]);
  const before = await real();
  await p.getByRole('link', { name: 'Deneme alanı' }).click();
  const bar = p.getByRole('button', { name: /^Deneme alanı, şu an/ });
  await expect(bar).toHaveText('Deneme: Can');

  await p.getByRole('button', { name: 'Sahtekâr' }).click();
  await p.getByRole('button', { name: '6 kişiyle başlat' }).click();
  // Tek sekmede altı kişinin kartına bakılır, sonra altı ipucu yazılır. Sıra bizde değilse "ol" düğmesi çıkar.
  const jump = p.getByRole('button', { name: / ol$/ });
  const inTurn = async (target: Locator, play: () => Promise<void>) => {
    const seen = new Set<string>();
    for (let i = 0; i < 6; i++) {
      await expect(target.or(jump).first()).toBeVisible();
      if (await jump.isVisible()) await jump.click();
      await expect(target).toBeVisible();
      seen.add(await bar.innerText());
      await play();
      await expect(target).toHaveCount(0);
    }
    expect(seen.size).toBe(6);
  };
  await inTurn(p.getByRole('button', { name: /Önce kartına bak|Kartımı gördüm/ }), async () => {
    await p.getByRole('button', { name: 'Kelimeni görmek için basılı tut' }).hover();
    await p.mouse.down();
    await expect(p.locator('.s-turn')).toHaveAttribute('data-open', 'true');
    await p.mouse.up();
    await p.getByRole('button', { name: 'Kartımı gördüm' }).click();
  });
  const field = p.getByLabel(/tek kelimelik ipucu/);
  const words = ['Buharlı', 'Tarçın', 'Fincan', 'Tatlı', 'Kış', 'Köpük'];
  await inTurn(field, async () => {
    await expect(field).toHaveValue('');
    await field.fill(words.pop()!);
    await p.getByRole('button', { name: 'Gönder' }).click();
  });

  // Başka bir oyuncunun yerine listeden geçilir, sayfa yenilenince aynı kişi kalır.
  await bar.click();
  await expect(p.getByRole('dialog')).toBeVisible();
  await p.getByRole('dialog').getByRole('button', { name: 'Ece' }).click();
  await expect(p.getByRole('dialog')).toHaveCount(0);
  // Pencere kapandıktan sonra eski ad bir an daha görünür.
  await expect(bar).toHaveText('Deneme: Ece');
  await p.reload();
  await expect(bar).toHaveText('Deneme: Ece');

  // Sıfırlama yalnızca deneme alanını siler ve yeniden kurar.
  await bar.click();
  await p.getByRole('button', { name: 'Deneme alanını sıfırla' }).click();
  await p.getByRole('button', { name: 'Emin misin?' }).click();
  await expect(bar).toHaveText('Deneme: Can');
  await expect(p.getByText('Oyunlar', { exact: true })).toBeVisible();
  expect(await p.locator('.garland li').count()).toBe(6);
  expect(await real()).toBe(before);

  await bar.click();
  await p.getByRole('link', { name: 'Gerçek siteye dön' }).click();
  await expect(p.getByText('Sen', { exact: true })).toBeVisible();
  await expect(bar).toHaveCount(0);
});

test('site denemeye açıkken kurulum ve link sorulmaz, kişisel link yine gerçek siteyi açar', async ({ browser, ns }) => {
  const { db, phones } = await sixPhones(browser, ns);
  const link = phones[1]!.link;
  const p = await Phone.make(browser, db, 'x', '', '');
  await p.ctx.addInitScript(() => { if (location.protocol === 'http:') localStorage.setItem('gn.open', '1'); });
  // Deneme alanı veritabanına hiç bağlanmaz.
  let calls = 0;
  p.page.on('request', (r) => { if (/:9000|:9099/.test(r.url())) calls++; });
  await p.open();
  const bar = p.page.getByRole('button', { name: /^Deneme alanı, şu an/ });
  await expect(bar).toHaveText('Deneme: Can');
  await expect(p.page.getByRole('button', { name: 'Sahtekâr' })).toBeEnabled();
  expect(calls).toBe(0);

  await p.open(link);
  await p.page.getByRole('button', { name: 'Evet, benim' }).click();
  await expect(p.page.getByText('Sen', { exact: true })).toBeVisible();
  await expect(bar).toHaveCount(0);
  expect(p.page.url()).toContain('?canli');
  await p.page.reload();
  await expect(p.page.getByText('Sen', { exact: true })).toBeVisible();
  await expect(bar).toHaveCount(0);
  await p.open();
  await expect(bar).toBeVisible();
});

test('veritabanı sıfırlanınca site açık ya da kapalı telefonda yeniden kurulabilir', async ({ browser, ns }) => {
  const { db, admin, phones } = await sixPhones(browser, ns);
  const closed = phones[1]!;
  await closed.page.goto('about:blank');
  await db.set('', null);
  await expect(admin.page.getByText('İlk kurulum')).toBeVisible();
  await closed.open();
  await expect(closed.page.getByText('İlk kurulum')).toBeVisible();
  await admin.page.getByLabel('Kullanıcı adı').fill('Ahmet');
  await admin.page.getByRole('button', { name: 'Siteyi kur' }).click();
  await expect(admin.page.getByText('Sen', { exact: true })).toBeVisible();
  await closed.page.reload();
  await expect(closed.page.getByText('Sana özel linki aç')).toBeVisible();
});
