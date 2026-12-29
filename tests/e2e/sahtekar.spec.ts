import type { State } from '../../src/games/sahtekar/rules';
import { type Night, type Phone, expect, manage, sixPhones, test } from './phone';

const state = async (night: Night): Promise<State> => (await night.db.env()).game;
const inPhase = (p: Phone, phase: string) => expect(p.page.getByTestId('sahtekar')).toHaveAttribute('data-phase', phase);
const everyone = (night: Night, phase: string) => Promise.all(night.phones.map((p) => inPhase(p, phase)));
const by = (night: Night, pid: string) => night.phones.find((p) => p.pid === pid)!;

async function open(night: Night) {
  await night.admin.page.getByRole('button', { name: 'Sahtekâr' }).click();
  await night.admin.page.getByRole('button', { name: '6 kişiyle başlat' }).click();
  await everyone(night, 'kart');
}
async function look(p: Phone, expected: string) {
  const card = p.page.getByRole('button', { name: 'Kelimeni görmek için basılı tut' });
  await card.hover();
  await p.page.mouse.down();
  await expect(p.page.locator('.s-turn')).toHaveAttribute('data-open', 'true');
  await expect(p.page.locator('.s-front')).toContainText(expected);
  await p.page.mouse.up();
  await expect(p.page.locator('.s-turn')).toHaveAttribute('data-open', 'false');
  await p.page.getByRole('button', { name: 'Kartımı gördüm' }).click();
}
const lookAll = async (night: Night) => {
  const s = await state(night);
  await Promise.all(night.phones.map((p) => look(p, p.pid === s.impostor ? 'Sahtekâr sensin' : s.card.word)));
  await everyone(night, 'ipucu');
};
async function clue(night: Night, text: string) {
  const s = await state(night);
  const p = by(night, s.order[s.turn]!);
  await p.page.getByLabel(/tek kelimelik ipucu/).fill(text);
  await p.page.getByRole('button', { name: 'Gönder' }).click();
  await expect(night.admin.page.locator('.s-say', { hasText: text }).or(night.admin.page.locator('.s-people'))).toBeVisible();
}
// Hiçbiri oyundaki bir kelimeyle (ör. Kütüphane, Sıcak çikolata) başlamamalı: o kart çıkınca oyun ipucunu reddeder.
const words = ['Buharlı', 'Tarçın', 'Fincan', 'Tatlı', 'Kış', 'Köpük'];
const clues = async (night: Night, list = words) => { for (const w of list) await clue(night, w); await everyone(night, 'oy'); };
async function vote(night: Night) {
  const s = await state(night);
  const name = (pid: string) => by(night, pid).name;
  await Promise.all(night.phones.map(async (p) => {
    const target = p.pid === s.impostor ? s.order.find((x) => x !== p.pid)! : s.impostor;
    await p.page.locator('.s-people').getByText(name(target), { exact: true }).click();
    await p.page.getByRole('button', { name: /^Oyumu ver/ }).click();
  }));
  await everyone(night, 'sonuc');
}

test('eller yönetici bitirene kadar sürer; kilitli telefon yeni eli bekletmez', async ({ browser, ns }) => {
  const night = await sixPhones(browser, ns);
  const { admin, phones } = night;
  await open(night);
  await admin.page.getByRole('button', { name: 'Oyunu yönet' }).click();
  await expect(admin.page.getByRole('button', { name: /Oyunu bitir/ })).toBeDisabled();
  await admin.page.getByRole('button', { name: 'Kapat', exact: true }).click();

  await lookAll(night);
  // Yarım kalan ipucu, sayfa yenilense de durur.
  const first = by(night, (await state(night)).order[0]!);
  await first.page.getByLabel(/tek kelimelik ipucu/).fill('Yarım');
  await first.page.reload();
  await expect(first.page.getByLabel(/tek kelimelik ipucu/)).toHaveValue('Yarım');
  await clues(night);

  // Çoğunluk isterse aynı elde bir tur daha.
  await Promise.all(phones.map(async (p) => {
    await p.page.getByRole('button', { name: 'Bir tur daha ipucu' }).click();
    await p.page.getByRole('button', { name: 'Bir tur daha iste' }).click();
  }));
  await everyone(night, 'ipucu');
  expect((await state(night)).lap).toBe(2);
  await clues(night, words.map((w) => `${w}2`));
  await vote(night);
  const one = await state(night);
  expect(one).toMatchObject({ hands: 1, caught: true });
  await expect(phones[1]!.page.getByRole('heading', { name: /^Sahtekâr .+(mış|miş|muş|müş)$/ })).toBeVisible();
  await expect(phones[1]!.page.getByRole('button', { name: 'Oyunu bitir' })).toHaveCount(0);

  await phones[4]!.lock();
  await phones[5]!.lock();
  for (const p of phones.slice(0, 4)) await p.page.getByRole('button', { name: 'Sonraki el' }).click();
  await inPhase(admin, 'kart');
  await phones[4]!.unlock();
  await phones[5]!.unlock();
  await expect(phones[5]!.page.getByText(`kelime “${one.card.word}” idi`)).toBeVisible();
  await lookAll(night);
  await clues(night);
  await vote(night);
  const two = await state(night);
  expect(two.hands).toBe(2);
  expect(two.card.word).not.toBe(one.card.word);

  await admin.page.getByRole('button', { name: 'Oyunu bitir' }).click();
  await admin.page.getByRole('dialog').getByRole('button', { name: 'Oyunu bitir' }).click();
  await Promise.all(phones.map((p) => expect(p.page.getByRole('heading', { name: 'Oyun bitti' })).toBeVisible()));
  expect(Object.values(await night.db.get('results'))).toHaveLength(1);
  // Yanlışlıkla bitirilirse geri alınır, puan da silinir.
  await manage(admin, 'Son hamleyi geri al');
  await everyone(night, 'sonuc');
  expect(await night.db.get('results')).toBeNull();
});

const screens = [[320, 568], [360, 740], [390, 844], [430, 932], [844, 390], [820, 1180], [1440, 900]] as const;

test('kişi sayısı yetmiyorsa biten oyun yeniden başlatılamaz', async ({ browser, ns }) => {
  const night = await sixPhones(browser, ns);
  await open(night);
  const gid = await night.db.get('active');
  const finish = async (out: string[]) => {
    const { rev, data } = await night.db.get(`games/${gid}/state`);
    const env = { ...JSON.parse(data), out, ranking: [night.phones.map((p) => p.pid)] };
    await night.db.set(`games/${gid}/state`, { rev: rev + 1, data: JSON.stringify(env), at: Date.now() });
  };
  const pids = night.phones.map((p) => p.pid);
  await finish(pids.slice(2));
  await expect(night.admin.page.getByRole('button', { name: 'Tekrar oynamak için en az 3 kişi gerek' })).toBeDisabled();
  await finish(pids.slice(3));
  await expect(night.admin.page.getByRole('button', { name: 'Tekrar oyna', exact: true })).toBeEnabled();
});

test('sahtekâr ekranları her boyuta sığar', async ({ browser, ns }) => {
  const night = await sixPhones(browser, ns);
  const check = async (page: Phone['page'], name: string) => {
    for (const [width, height] of screens) {
      await page.setViewportSize({ width, height });
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(wide, `${name} ${width}x${height}`).toBeLessThanOrEqual(0);
      const small = await page.evaluate(() => [...document.querySelectorAll('button, input')]
        .map((e) => [e.textContent, e.getBoundingClientRect()] as const)
        .filter(([, r]) => r.width > 0 && (r.height < 43.5 || r.width < 43.5)).map(([t]) => t));
      expect(small, `${name} ${width}x${height}`).toEqual([]);
      if (process.env.SHOTS) { await page.waitForTimeout(width === 320 ? 2200 : 100); await page.screenshot({ path: `${process.env.SHOTS}/s-${name}-${width}.png` }); }
    }
    await page.setViewportSize({ width: 390, height: 844 });
  };
  const { admin } = night;
  await check(admin.page, 'ana-sayfa');
  await open(night);
  await check(admin.page, 'kart');
  await lookAll(night);
  // En uzun ipuçları bile taşmamalı.
  const long = ['Afyonkarahisarlıyı', 'Muvaffakiyetsizlik', 'Çekoslovakyalıları', 'Karşılaştırmacılar', 'Kış'];
  for (const w of long) await clue(night, w);
  const s = await state(night);
  await check(by(night, s.order[5]!).page, 'ipucu');
  await check(by(night, s.order[2]!).page, 'ipucu-bekleyen');
  await clue(night, 'Köpük');
  await everyone(night, 'oy');
  await check(admin.page, 'oy');
  await vote(night);
  await check(admin.page, 'sonuc');
});
