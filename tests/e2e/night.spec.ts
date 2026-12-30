import { Db, Phone, expect, manage, sixPhones, startTestGame, test } from './phone';

const add = (p: Phone) => p.page.getByRole('button', { name: 'Ekle', exact: true });
const press = (p: Phone) => p.page.getByRole('button', { name: 'Bas', exact: true });

test('ilk kurulum, oyuncu ekleme, kişisel link ve oturumun kalıcılığı', async ({ browser, ns }) => {
  const db = new Db(ns);
  await db.rules();
  await db.set('', null);
  const admin = await Phone.make(browser, db, 'Ahmet', '', '');
  await admin.open();
  await admin.page.getByLabel('Kullanıcı adı').fill('Ahmet');
  await admin.page.getByRole('button', { name: 'Siteyi kur' }).click();
  await expect(admin.page.getByText('Oyunlar', { exact: true })).toBeVisible();
  await admin.page.getByRole('link', { name: 'Oyuncular' }).click();
  await admin.page.getByRole('button', { name: 'Oyuncu ekle' }).click();
  await admin.page.getByLabel('Kullanıcı adı').fill('Ayşe');
  await admin.page.getByRole('button', { name: 'Ekle', exact: true }).click();
  await expect(admin.page.getByRole('dialog', { name: 'Ayşe' })).toBeVisible();

  const keys = await db.get('keys');
  const players = await db.get('players');
  const pid = Object.keys(players).find((p) => players[p].name === 'Ayşe')!;
  const guest = await Phone.make(browser, db, 'Ayşe', pid, `/#/k/${pid}/${keys[pid]}`);

  await guest.open();
  await expect(guest.page.getByText('Sana özel linki aç')).toBeVisible();
  await guest.open(guest.link);
  await expect(guest.page.getByText('Merhaba Ayşe')).toBeVisible();
  expect(guest.page.url()).not.toContain(keys[pid]);
  await guest.page.getByRole('button', { name: 'değilim' }).click();
  await expect(guest.page.getByText('Sana özel linki aç')).toBeVisible();
  await guest.newPage();
  await guest.enter();
  await expect(guest.page.getByRole('link', { name: 'Oyuncular' })).toHaveCount(0);

  // Sayfa kapanıp açılınca linke gerek kalmaz.
  await guest.newPage();
  await guest.open();
  await expect(guest.page.getByText('Sen', { exact: true })).toBeVisible();

  // Tarayıcı verisi silinse bile (yeni telefon) aynı link aynı kişiyi açar.
  const other = await Phone.make(browser, db, 'Ayşe', pid, guest.link);
  await other.enter();

  // Link yenilenince eski link çalışmaz, kişi silinince telefonu düşer.
  await db.set(`keys/${pid}`, 'yenianahtaryenianahtaryeni');
  const thief = await Phone.make(browser, db, 'x', pid, guest.link);
  await thief.open(thief.link);
  await expect(thief.page.getByText('Bu link artık geçerli değil')).toBeVisible();
  await db.set(`players/${pid}`, null);
  await expect(guest.page.getByText('Bu link artık geçerli değil')).toBeVisible();
});

test('sırasını beklerken kilitlenen kişi oyunu etkilemez, dönünce son hâli görür', async ({ browser, ns }) => {
  const night = await sixPhones(browser, ns);
  const [can, ece, mert, defne] = night.phones as [Phone, Phone, Phone, Phone];
  await startTestGame(night);
  await defne.lock();
  for (const p of [can, ece]) await add(p).click();
  await expect(mert.page.getByTestId('sum')).toHaveText('1,2,0,0,0,0');
  await expect(add(mert)).toBeEnabled();
  await defne.unlock();
  await expect(defne.page.getByTestId('sum')).toHaveText('1,2,0,0,0,0');
  await expect(defne.page.getByText('Sen yokken 2 hamle oynandı')).toBeVisible();
  await expect(add(defne)).toBeDisabled();
});

test('yavaş internette de kaçırılan hamleler sayılır, dönüşten sonraki hamle sayılmaz', async ({ browser, ns }) => {
  const night = await sixPhones(browser, ns);
  const [can, ece, mert, defne] = night.phones as [Phone, Phone, Phone, Phone];
  await startTestGame(night);
  await defne.lock();
  for (const p of [can, ece]) await add(p).click();
  await expect(mert.page.getByTestId('sum')).toHaveText('1,2,0,0,0,0');
  defne.lag = 2000;
  await defne.unlock();
  await expect(defne.page.getByText('Sen yokken 2 hamle oynandı')).toBeVisible();
  defne.lag = 0;
  await defne.page.getByRole('button', { name: 'Tamam' }).click();
  await defne.lock();
  await defne.unlock();
  await expect(defne.page.getByText('Bağlanıyor')).toHaveCount(0);
  await mert.page.waitForTimeout(1500);
  await add(mert).click();
  await expect(add(defne)).toBeEnabled();
  await defne.page.waitForTimeout(1500);
  await expect(defne.page.getByText(/Sen yokken/)).toHaveCount(0);
});

test('sırası kilitliyken gelen kişi beklenir, süresi işlemez, dönünce oynar', async ({ browser, ns }) => {
  const night = await sixPhones(browser, ns, 8);
  const [can, ece, mert] = night.phones as [Phone, Phone, Phone];
  await startTestGame(night);
  await ece.lock();
  await add(can).click();
  await expect(mert.page.getByRole('heading', { name: 'Sıra: Ece' })).toBeVisible();
  await expect(mert.page.getByRole('link', { name: "WhatsApp'tan haber ver" })).toHaveAttribute('href', /wa\.me.*Ece/);
  await expect(mert.page.getByRole('button', { name: 'Pas geç' })).toHaveCount(0);
  // Süre 8 saniye; 10 saniye kilitli kalmak sırasını kaybettirmez.
  await mert.page.waitForTimeout(10_000);
  expect((await night.db.env()).game.turn).toBe(1);
  await ece.unlock();
  await expect(mert.page.getByRole('heading', { name: 'Sıra: Ece' })).toHaveCount(0);
  await add(ece).click();
  await expect(mert.page.getByTestId('sum')).toHaveText('1,2,0,0,0,0');
});

test('ekranı açık olan süresini doldurursa oyun ilerler', async ({ browser, ns }) => {
  const night = await sixPhones(browser, ns, 3);
  await startTestGame(night);
  await expect(night.phones[5]!.page.getByTestId('time')).toHaveText(/saniye/);
  await expect(night.phones[2]!.page.getByRole('button', { name: 'Ekle', exact: true })).toBeEnabled({ timeout: 12_000 });
  const env = await night.db.env();
  expect(env.last.kind).toBe('timeout');
});

test('altı kişi aynı anda basar, hiçbir hamle kaybolmaz; geri alınca puan da silinir', async ({ browser, ns }) => {
  const night = await sixPhones(browser, ns);
  await startTestGame(night);
  for (const p of night.phones) await add(p).click();
  await Promise.all(night.phones.map((p) => expect(press(p)).toBeEnabled()));
  await Promise.all(night.phones.map((p) => press(p).click()));
  await Promise.all(night.phones.map((p) => expect(p.page.getByRole('heading', { name: 'Oyun bitti' })).toBeVisible()));
  const env = await night.db.env();
  expect(env.players.map((p: string) => env.game.sum[p])).toEqual([2, 3, 4, 5, 6, 7]);
  const results = Object.values(await night.db.get('results')) as any[];
  expect(results).toHaveLength(1);
  expect(results[0].points[night.phones[5]!.pid]).toBe(10);

  // Ana sayfaya geçmiş olan da bitiş geri alınınca masaya döner, yeniden bitince sonucu görür.
  const left = night.phones[1]!;
  await left.page.getByRole('button', { name: 'Ana sayfa' }).click();
  await expect(left.page.getByRole('link', { name: 'Sıralama' })).toBeVisible();
  await manage(night.admin, 'Son hamleyi geri al');
  await expect(night.admin.page.getByTestId('phase')).toHaveText('all');
  await expect(left.page.getByTestId('phase')).toHaveText('all');
  // Ekran hamleyi hemen gösterir, sunucuya yazılması bir an sonra olur.
  await expect.poll(() => night.db.get('results')).toBeNull();
  const last = night.phones.find((p) => p.pid === env.last.pid)!;
  await press(last).click();
  await expect(night.admin.page.getByRole('heading', { name: 'Oyun bitti' })).toBeVisible();
  await expect(left.page.getByRole('heading', { name: 'Oyun bitti' })).toBeVisible();
  await night.admin.page.getByRole('button', { name: 'Ana sayfa' }).click();
  await night.phones[1]!.page.getByRole('link', { name: 'Sıralama' }).click();
  await expect(night.phones[1]!.page.getByText('1. Zeynep')).toBeVisible();
});

test('yönetici pas geçer, çıkarır, geri alır, baştan başlatır, kapatır', async ({ browser, ns }) => {
  const night = await sixPhones(browser, ns);
  const [can, ece, mert] = night.phones as [Phone, Phone, Phone];
  await startTestGame(night);
  await expect(ece.page.getByRole('button', { name: 'Oyunu yönet' })).toHaveCount(0);
  await manage(can, /^Pas geç/);
  await expect(add(ece)).toBeEnabled();
  await ece.lock();
  await can.page.getByRole('button', { name: 'Onsuz devam et' }).click();
  await expect(add(mert)).toBeEnabled();
  await ece.unlock();
  await expect(ece.page.getByText('Şu an izliyorsun')).toBeVisible();
  await manage(can, /Ece geri dönsün/);
  await expect(ece.page.getByText('Şu an izliyorsun')).toHaveCount(0);
  for (let i = 0; i < 3; i++) await manage(can, 'Son hamleyi geri al');
  await expect(add(can)).toBeEnabled();
  await add(can).click();
  await manage(can, /baştan başlat/);
  await can.page.getByRole('button', { name: 'Baştan başlat', exact: true }).click();
  await expect(mert.page.getByTestId('sum')).toHaveText('0,0,0,0,0,0');
  await manage(can, 'Oyunu kapat');
  await can.page.getByRole('button', { name: 'Kapat', exact: true }).last().click();
  await expect(mert.page.getByRole('link', { name: 'Sıralama' })).toBeVisible();
  expect(await night.db.get('results')).toBeNull();
});

test('hamle sırasında kopma: hamle ne kaybolur ne iki kez işlenir', async ({ browser, ns }) => {
  const night = await sixPhones(browser, ns);
  const [can, ece, mert] = night.phones as [Phone, Phone, Phone];
  await startTestGame(night);
  // Hamle sunucuya ulaştı ama onayı gelmeden bağlantı gitti.
  can.deaf = true;
  await add(can).click();
  await expect(add(ece)).toBeEnabled();
  await can.drop();
  await can.page.waitForTimeout(500);
  can.restore();
  await expect(can.page.getByTestId('sum')).toHaveText('1,0,0,0,0,0');
  // Basıldığı anda bağlantı zaten yok: gelince gider.
  await ece.page.evaluate(() => { (window as any).__btn = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Ekle'); });
  await ece.drop();
  await ece.page.evaluate(() => (window as any).__btn.click());
  await ece.page.waitForTimeout(500);
  ece.restore();
  // Basış ya kuyrukta bekleyip gitti ya da hiç alınmadı; alınmadıysa düğme yeniden açılır.
  await expect(async () => {
    if ((await night.db.env()).moves < 2) await add(ece).click({ timeout: 300 });
    await expect(add(mert)).toBeEnabled({ timeout: 500 });
  }).toPass({ timeout: 20_000 });
  await can.page.waitForTimeout(1500);
  expect((await night.db.env()).moves).toBe(2);
  await expect(mert.page.getByTestId('sum')).toHaveText('1,2,0,0,0,0');
});

test('bir güncelleme telefona hiç ulaşmazsa hamle yine de kaybolmaz', async ({ browser, ns }) => {
  const night = await sixPhones(browser, ns);
  await startTestGame(night);
  for (const p of night.phones) await add(p).click();
  await Promise.all(night.phones.map((p) => expect(press(p)).toBeEnabled()));
  const [can, ece] = night.phones as [Phone, Phone];
  ece.swallow = /"p":"games[^"]*state"/;
  await press(can).click();
  await expect.poll(() => ece.swallow).toBeNull();
  await press(ece).click();
  await expect.poll(async () => (await night.db.env()).game.pressed).toEqual([can.pid, ece.pid]);
});

test('oyun sırasında sayfa kapanıp açılınca aynı yere dönülür', async ({ browser, ns }) => {
  const night = await sixPhones(browser, ns);
  const [can, ece] = night.phones as [Phone, Phone];
  await startTestGame(night);
  await ece.newPage();
  await add(can).click();
  await ece.open();
  await expect(add(ece)).toBeEnabled();
  await add(ece).click();
  await expect(can.page.getByTestId('sum')).toHaveText('1,2,0,0,0,0');
});

test('karışık gece: rastgele kilit, kopma, yenileme ve çift dokunma', async ({ browser, ns }, info) => {
  const night = await sixPhones(browser, ns, 600);
  await startTestGame(night);
  let seed = 20261231 + info.repeatEachIndex;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const over = (p: Phone) => p.page.getByRole('heading', { name: 'Oyun bitti' }).isVisible().catch(() => false);
  const tap = async (p: Phone) => {
    for (const b of [add(p), press(p)]) {
      if (await b.isEnabled({ timeout: 100 }).catch(() => false)) await b.dblclick({ timeout: 500 }).catch(() => {});
    }
  };
  // Önce 25 saniye karışıklık, sonra herkes sakin: oyun mutlaka doğru bitmeli.
  const until = Date.now() + 25_000;
  await Promise.all(night.phones.map(async (p) => {
    while (Date.now() < until && !await over(p)) {
      const dice = rnd();
      if (dice < 0.2) { await p.lock(); await nap(300 + rnd() * 4000); await p.unlock(); }
      else if (dice < 0.35) { await p.drop(); await nap(200 + rnd() * 2500); p.restore(); }
      else if (dice < 0.45) { await p.page.reload(); }
      await tap(p);
      await nap(150);
    }
  }));
  for (const p of night.phones) { p.restore(); await p.unlock(); }
  await Promise.all(night.phones.map((p) => expect(async () => {
    await tap(p);
    expect(await over(p)).toBe(true);
  }).toPass({ timeout: 30_000, intervals: [300] })));
  const env = await night.db.env();
  // Herkes tam bir kez ekledi ve tam bir kez bastı.
  expect(env.players.map((p: string) => env.game.sum[p])).toEqual([2, 3, 4, 5, 6, 7]);
  expect(env.moves).toBe(12);
});

test('dönünce bağlantı hiç kurulamazsa sayfa kendini yeniler ve oyuna döner', async ({ browser, ns }) => {
  const night = await sixPhones(browser, ns);
  const [can, ece] = night.phones as [Phone, Phone];
  await startTestGame(night);
  await ece.page.evaluate(() => { (window as any).__eski = true; });
  await ece.drop(); // yalnızca Firebase bağlantısı ölü, internet var
  await expect(ece.page.getByText('Bağlanıyor')).toBeVisible();
  await expect.poll(() => ece.page.evaluate(() => (window as any).__eski ?? false).catch(() => true), { timeout: 30_000 }).toBe(false);
  ece.restore();
  await add(can).click();
  await expect(add(ece)).toBeEnabled({ timeout: 20_000 });
});
