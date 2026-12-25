/** Karakterler ve görevler. Tanımlar bilgi amaçlı değil, oyunu renklendirmek içindir. */
export interface Char {
  /** Adı, dizisi, kısa tanımı. */
  n: string; s: string; t: string;
  /** Çizim: zemin, saç, saç rengi, kıyafet ve iki rengi, eşya. */
  bg: string; hair: string; hc: string; w: string; c1: string; c2: string; prop: string;
  skin?: string; f?: 1; br?: 'up' | 'mad'; mo?: 'smirk' | 'grin' | 'none'; bc?: string;
  /** Yüze (H: saç rengi) ve en üste eklenen çizimler. */
  face?: string; top?: string;
}

const MO = '<path d="M46 76C50 69 57 70 60 73C63 70 70 69 74 76C69 80 63 78 60 77C57 78 51 80 46 76Z" fill="H"/>';
const BEARD = '<path d="M40 64C40 86 50 92 60 92S80 86 80 64C77 74 72 73 67 71C62 69 58 69 53 71C48 73 43 74 40 64Z" fill="H"/>';
const STUB = '<path d="M41 68C43 84 51 90 60 90S77 84 79 68C75 77 70 75 60 74C50 75 45 77 41 68Z" fill="H" opacity=".32"/>';
const GLASS = '<g fill="#fff" fill-opacity=".2" stroke="#1c1a22" stroke-width="2.200"><circle cx="51" cy="61" r="8"/><circle cx="69" cy="61" r="8"/><path d="M59 60h2"/></g>';

export const chars: Record<string, Char> = {
  burhan: { n: 'Burhan Altıntop', s: 'Avrupa Yakası', t: 'Kendine hayran, utanması yok', bg: '#E0568C', hair: 'slick', hc: '#241a1c', w: 'shirt', c1: '#7B3FA0', c2: '#FFC857', br: 'up', mo: 'smirk', prop: 'ayna' },
  ramiz: { n: 'Ramiz Dayı', s: 'Ezel', t: 'Her duruma bir hikâyesi var', bg: '#8C2F39', hair: 'slick', hc: '#D9D6D0', w: 'suit', c1: '#23262F', c2: '#8C2F39', face: MO, prop: 'tespih' },
  behzat: { n: 'Behzat Ç.', s: 'Behzat Ç.', t: 'Kuralla arası yok, vicdanı sağlam', bg: '#3E6A8A', hair: 'messy', hc: '#3a2c26', w: 'coat', c1: '#2B2724', c2: '#8B9AA3', face: STUB, br: 'mad', prop: 'rozet' },
  cakir: { n: 'Süleyman Çakır', s: 'Kurtlar Vadisi', t: 'Gözü kara, dostuna düşkün', bg: '#C2472B', hair: 'short', hc: '#1c1718', w: 'coat', c1: '#1A1A20', c2: '#fff', br: 'mad', mo: 'smirk', prop: 'ates' },
  polat: { n: 'Polat Alemdar', s: 'Kurtlar Vadisi', t: 'Soğukkanlı, hep bir planı var', bg: '#4A5568', hair: 'slick', hc: '#17151a', w: 'suit', c1: '#12141A', c2: '#2B2F3A', br: 'mad', prop: 'satranc' },
  bihter: { n: 'Bihter', s: 'Aşk-ı Memnu', t: 'Yasak aşkın en tehlikeli hâli', bg: '#5B2A5E', hair: 'long', hc: '#3B1F1A', w: 'dress', c1: '#B3152E', c2: '#FFC857', f: 1, prop: 'kalp' },
  firdevs: { n: 'Firdevs Hanım', s: 'Aşk-ı Memnu', t: 'Entrikanın profesörü', bg: '#2E7C86', hair: 'updo', hc: '#D8A657', w: 'dress', c1: '#14323A', c2: '#fff', f: 1, br: 'up', prop: 'kadeh' },
  behlul: { n: 'Behlül', s: 'Aşk-ı Memnu', t: 'Çapkın, zorda kalınca kaçar', bg: '#E59A3C', hair: 'messy', hc: '#8A5A34', w: 'shirt', c1: '#F4F1E8', c2: '#A9C4DB', face: STUB, mo: 'smirk', prop: 'ayakkabi' },
  ismail: { n: 'İsmail Abi', s: 'Leyla ile Mecnun', t: 'Gemisini bekler, umudunu kesmez', bg: '#3C9CC4', hair: 'messy', hc: '#4a3a30', w: 'shirt', c1: '#24507F', c2: '#fff', face: MO, mo: 'smirk', prop: 'gemi' },
  erdal: { n: 'Erdal Bakkal', s: 'Leyla ile Mecnun', t: 'Veresiyesi sağlam, çıkarı daha sağlam', bg: '#4F9A5B', hair: 'sides', hc: '#4d4038', w: 'apron', c1: '#7A9CC2', c2: '#F4F1E8', face: MO, prop: 'bakkal' },
  afet: { n: 'Afet Hoca', s: 'Hayat Bilgisi', t: 'Sınıfı bakışıyla susturur', bg: '#C9473F', hair: 'bob', hc: '#8E2F1E', w: 'suit', c1: '#3B2E5A', c2: '#FFC857', f: 1, br: 'mad', face: '', top: GLASS, prop: 'tahta' },
  fiko: { n: 'Fiko', s: 'Süper Baba', t: 'Mahallenin en fedakâr babası', bg: '#6B8E3D', hair: 'short', hc: '#4a3728', w: 'shirt', c1: '#B5482F', c2: '#F4E3C1', mo: 'grin', prop: 'ev' },
  kuscu: { n: 'Kuşçu', s: 'Deli Yürek', t: 'Güvercinleri ve dostları için yaşar', bg: '#5C7FA8', hair: 'messy', hc: '#8d8780', w: 'coat', c1: '#5A4632', c2: '#D9C39A', face: BEARD, prop: 'kus', top: '<path d="M37 48C36 32 48 26 62 27C78 27 86 36 83 47C70 42 50 42 37 48Z" fill="#4A3A2C"/><path d="M35 49C48 42 70 42 86 47L88 52C70 46 50 47 36 53Z" fill="#33271d"/>' },
  dilber: { n: 'Dilber Hala', s: 'Avrupa Yakası', t: 'Lafını kimseden esirgemez', bg: '#D98A2B', hair: 'bob', hc: '#5a2f22', w: 'dress', c1: '#7A3B69', c2: '#FFC857', f: 1, br: 'up', prop: 'cay', top: '<path d="M40 46C46 32 74 32 80 46L78 51C72 40 48 40 42 51Z" fill="#2F8F6E"/>' },
  hurrem: { n: 'Hürrem Sultan', s: 'Muhteşem Yüzyıl', t: 'Saraya köle girdi, sultan oldu', bg: '#1F6B52', hair: 'wavy', hc: '#C2481F', w: 'dress', c1: '#0F4A8A', c2: '#FFC857', f: 1, prop: 'yuzuk', top: '<path d="M40 38L44 20L52 31L60 14L68 31L76 20L80 38Q60 30 40 38Z" fill="#FFC857"/><circle cx="60" cy="26" r="3.500" fill="#C21F30"/>' },
  ferhunde: { n: 'Ferhunde', s: 'Yaprak Dökümü', t: 'Girdiği evi karıştırır', bg: '#7A5C2E', hair: 'long', hc: '#17131a', w: 'dress', c1: '#2A2A33', c2: '#E3364A', f: 1, br: 'mad', prop: 'yaprak' },
  pembe: { n: 'Pembe', s: 'Cennet Mahallesi', t: 'Kavgada da düğünde de en önde', bg: '#8B3FA8', hair: 'wavy', hc: '#2a1a18', w: 'dress', c1: '#FF5F9A', c2: '#FFC857', skin: '#D9A074', f: 1, mo: 'grin', br: 'up', prop: 'cicek', top: '<g transform="translate(70 26) scale(.42)"><g fill="#E3364A"><circle cx="22" cy="10" r="8"/><circle cx="33" cy="18" r="8"/><circle cx="29" cy="31" r="8"/><circle cx="15" cy="31" r="8"/><circle cx="11" cy="18" r="8"/></g><circle cx="22" cy="21" r="7" fill="#FFC857"/></g>' },
  selena: { n: 'Selena', s: 'Selena', t: 'Elinde sihir, aklında iyilik', bg: '#6C6FD0', hair: 'long', hc: '#F0C765', w: 'dress', c1: '#F4F1FF', c2: '#B7A6F5', f: 1, mo: 'grin', prop: 'asa' },
  husnu: { n: 'Hüsnü Çoban', s: 'Arka Sokaklar', t: 'Çocuk çok, maaş az, görev bitmez', bg: '#2F5FA8', hair: 'short', hc: '#33302e', w: 'coat', c1: '#394B3A', c2: '#C9D4E0', face: MO, prop: 'siren' },
  vartolu: { n: 'Vartolu', s: 'Çukur', t: 'Bir gün düşman, bir gün kardeş', bg: '#3F3A46', hair: 'slick', hc: '#241d1c', w: 'suit', c1: '#6E1F2B', c2: '#17131a', face: BEARD, br: 'up', prop: 'maske' },
  kuzey: { n: 'Kuzey', s: 'Kuzey Güney', t: 'Öfkesi burnunda, kalbi yerinde', bg: '#1F8A8C', hair: 'short', hc: '#A9793F', w: 'coat', c1: '#3A3F47', c2: '#fff', face: STUB, br: 'mad', prop: 'pusula' },
  perihan: { n: 'Perihan Abla', s: 'Perihan Abla', t: 'Bütün mahallenin derdi onda', bg: '#E2785A', hair: 'bob', hc: '#4a2a1c', w: 'shirt', c1: '#F4E3C1', c2: '#2F8F6E', f: 1, mo: 'grin', prop: 'saksi' },
  nusret: { n: 'Nusret Baba', s: 'Ekmek Teknesi', t: 'Fırını sıcak, nasihati bol', bg: '#B5722F', hair: 'sides', hc: '#E4E0D8', w: 'apron', c1: '#8FA9BF', c2: '#fff', face: BEARD, mo: 'none', prop: 'ekmek' },
  heredot: { n: 'Heredot Cevdet', s: 'Ekmek Teknesi', t: 'Tarihi kendine göre anlatır', bg: '#7E8C3A', hair: 'messy', hc: '#bdb6aa', w: 'suit', c1: '#6B4A2E', c2: '#C2472B', br: 'up', top: GLASS, prop: 'tomar' },
  poyraz: { n: 'Poyraz Karayel', s: 'Poyraz Karayel', t: 'Yanlış yerde, doğru adam', bg: '#4F7C8A', hair: 'messy', hc: '#4a3426', w: 'coat', c1: '#2E3B44', c2: '#D9E2E8', face: STUB, mo: 'smirk', prop: 'ruzgar' },
  memoli: { n: 'Memoli', s: 'Yılan Hikâyesi', t: 'Polis, ama kuralı kendi yazar', bg: '#3B7A57', hair: 'long', hc: '#2a1d18', w: 'coat', c1: '#24211f', c2: '#fff', face: STUB, prop: 'yilan' },
  mukremin: { n: 'Mükremin Çıtır', s: 'Bir Demet Tiyatro', t: 'Her işe bir bahanesi var', bg: '#C98A2E', hair: 'sides', hc: '#2b2220', w: 'shirt', c1: '#4C7BD9', c2: '#fff', br: 'up', mo: 'grin', prop: 'papatya' },
  memnun: { n: 'Memnun Kaygısız', s: 'Kaygısızlar', t: 'Adı gibi, hiç derdi yok', bg: '#4AA3A0', hair: 'short', hc: '#6b6560', w: 'shirt', c1: '#E9823A', c2: '#FFE7B0', face: MO, mo: 'grin', prop: 'semsiye' },
  ezel: { n: 'Ezel Bayraktar', s: 'Ezel', t: 'İntikamını sabırla bekler', bg: '#2C4A6B', hair: 'short', hc: '#1f1a1a', w: 'suit', c1: '#1B1E28', c2: '#51607A', face: STUB, prop: 'iskambil' },
  eysan: { n: 'Eyşan', s: 'Ezel', t: 'Sevdi, sattı, pişman oldu', bg: '#8A4B6E', hair: 'long', hc: '#5a3320', w: 'dress', c1: '#1d1a22', c2: '#8FE0F0', f: 1, prop: 'elmas' },
  memati: { n: 'Memati', s: 'Kurtlar Vadisi', t: 'Polat’ın yanında, lafı kısa', bg: '#6A4A3A', hair: 'short', hc: '#1b1718', w: 'coat', c1: '#2b2b30', c2: '#8C2F39', face: STUB, br: 'mad', prop: 'eldiven' },
  lazziya: { n: 'Laz Ziya', s: 'Kurtlar Vadisi', t: 'Karadenizli, sinirli, hesapçı', bg: '#2A7F9E', hair: 'sides', hc: '#a7a39c', w: 'suit', c1: '#3a3f47', c2: '#24507F', face: MO, br: 'mad', prop: 'balik' },
  iskender: { n: 'İskender Büyük', s: 'Kurtlar Vadisi Pusu', t: 'Gücün peşinde, gözü doymaz', bg: '#7A2E3A', hair: 'slick', hc: '#8d8780', w: 'suit', c1: '#20242E', c2: '#FFC857', br: 'up', mo: 'smirk', prop: 'dunya' },
  adnan: { n: 'Adnan Bey', s: 'Aşk-ı Memnu', t: 'Olanı en son o öğrenir', bg: '#3F6F63', hair: 'slick', hc: '#6e655c', w: 'suit', c1: '#7A8794', c2: '#24425F', prop: 'mektup' },
  nihal: { n: 'Nihal', s: 'Aşk-ı Memnu', t: 'Derdini piyanosuna anlatır', bg: '#9B8AD0', hair: 'long', hc: '#8A5A34', w: 'dress', c1: '#F4E9F4', c2: '#C98AB0', f: 1, prop: 'piyano' },
  alirizabey: { n: 'Ali Rıza Bey', s: 'Yaprak Dökümü', t: 'Gururundan ödün vermez', bg: '#A5663A', hair: 'sides', hc: '#cfcac0', w: 'suit', c1: '#5C5346', c2: '#8C2F39', face: MO, top: GLASS, prop: 'agac' },
  mecnun: { n: 'Mecnun', s: 'Leyla ile Mecnun', t: 'Leyla’dan başka planı yok', bg: '#D9695A', hair: 'messy', hc: '#2f2420', w: 'shirt', c1: '#5B8C5A', c2: '#F4F1E8', face: STUB, br: 'up', prop: 'ok' },
  yavuz: { n: 'Hırsız Yavuz', s: 'Leyla ile Mecnun', t: 'Hırsız, ama vicdanlı', bg: '#39406B', hair: 'short', hc: '#17131a', w: 'coat', c1: '#1f2025', c2: '#6E7B8F', face: MO, prop: 'fener' },
  volkan: { n: 'Volkan Sütçüoğlu', s: 'Avrupa Yakası', t: 'Anne kuzusu, sofraya hayır demez', bg: '#5AA0D0', hair: 'short', hc: '#2d2320', w: 'shirt', c1: '#C21F30', c2: '#fff', mo: 'grin', prop: 'tabak' },
  sahika: { n: 'Şahika', s: 'Avrupa Yakası', t: 'Hayatı lüks, lafı iğneli', bg: '#C04A9A', hair: 'bob', hc: '#E3B457', w: 'dress', c1: '#5B2A8E', c2: '#fff', f: 1, br: 'up', prop: 'canta' },
  haluk: { n: 'Haluk', s: 'Çocuklar Duymasın', t: 'Taş fırın erkeği', bg: '#B5532A', hair: 'short', hc: '#3a2c26', w: 'shirt', c1: '#2F5FA8', c2: '#D9E2E8', face: MO, br: 'mad', prop: 'mangal' },
  selami: { n: 'Light Selami', s: 'Çocuklar Duymasın', t: 'Her şeye anlayışlı, light erkek', bg: '#7FB88A', hair: 'slick', hc: '#5b4636', w: 'shirt', c1: '#F7C6D0', c2: '#fff', top: GLASS, br: 'up', mo: 'grin', prop: 'tuy' },
  rizababa: { n: 'Rıza Baba', s: 'Arka Sokaklar', t: 'Ekibin babası, sesi gür', bg: '#33557A', hair: 'short', hc: '#a19b92', w: 'coat', c1: '#4A3B2E', c2: '#fff', face: MO, br: 'mad', prop: 'megafon' },
  feriha: { n: 'Feriha', s: 'Adını Feriha Koydum', t: 'Kapıcının kızı, yalanı büyük', bg: '#D07A8E', hair: 'wavy', hc: '#4a2a1c', w: 'dress', c1: '#24507F', c2: '#fff', f: 1, prop: 'anahtar' },
  yamac: { n: 'Yamaç Koçovalı', s: 'Çukur', t: 'Kaçtı, baba ocağına döndü', bg: '#54705A', hair: 'messy', hc: '#33261f', w: 'coat', c1: '#3b2b22', c2: '#17131a', face: BEARD, prop: 'gitar' },
  suleyman: { n: 'Sultan Süleyman', s: 'Muhteşem Yüzyıl', t: 'Cihana hükmeder, evine zor', bg: '#9A2F3F', hair: '', hc: '#4a2f1f', w: 'coat', c1: '#B98A2E', c2: '#F4F1E8', face: BEARD, prop: 'kilic', top: '<path d="M37 50C28 22 46 10 60 10S92 22 83 50C70 42 50 42 37 50Z" fill="#F4F1E8"/><path d="M39 40Q60 24 81 40M37 47Q60 33 83 47" fill="none" stroke="#D9D2BE" stroke-width="2.500"/><path d="M60 28q-6-10 0-20q6 10 0 20Z" fill="#C21F30"/><circle cx="60" cy="29" r="4" fill="#FFC857"/>' },
  maraz: { n: 'Maraz Ali', s: 'Adanalı', t: 'Belası kendinden önce gelir', bg: '#C96A1F', hair: 'slick', hc: '#1d1718', w: 'suit', c1: '#4B1F2A', c2: '#17131a', face: STUB, br: 'mad', mo: 'smirk', prop: 'biber' },
  bedis: { n: 'Bediş', s: 'Çılgın Bediş', t: 'Lisenin en çılgını', bg: '#E8A33A', hair: 'wavy', hc: '#7a3a1e', w: 'shirt', c1: '#3C9CC4', c2: '#fff', f: 1, mo: 'grin', br: 'up', prop: 'kaset' },
  ruhsar: { n: 'Ruhsar', s: 'Ruhsar', t: 'Öldü, kocasını yine bırakmadı', bg: '#7D90B8', hair: 'bob', hc: '#2a2024', w: 'dress', c1: '#fff', c2: '#A9C4DB', skin: '#F4DCCB', f: 1, prop: 'hayalet' },
  sidika: { n: 'Sıdıka', s: 'Sıdıka', t: 'Hayalleri eve sığmaz', bg: '#5D8F4A', hair: 'long', hc: '#17131a', w: 'dress', c1: '#C9473F', c2: '#FFE7B0', f: 1, br: 'up', prop: 'pencere' },
  cafer: { n: 'Kapıcı Cafer', s: 'Bizimkiler', t: 'Kapıcılığı ticarete çevirdi', bg: '#8A7A3A', hair: 'sides', hc: '#2d2624', w: 'shirt', c1: '#5C6F7A', c2: '#D9C39A', face: MO, br: 'up', mo: 'smirk', prop: 'zil' },
  hizir: { n: 'Hızır Çakırbeyli', s: 'Eşkıya Dünyaya Hükümdar Olmaz', t: 'Önce ailesi, sonra racon', bg: '#4D5A3A', hair: 'slick', hc: '#4b4642', w: 'suit', c1: '#17191F', c2: '#5B2A2E', face: STUB, prop: 'direksiyon' },
};

export const charIds = Object.keys(chars);

/** `s`: art.ts içindeki sahne. */
export const tasks: { s: string; n: string; t: string }[] = [
  { s: 'kahve', n: 'Kız istemeye gidiliyor', t: 'Kızın babası bu işe baştan karşı.' },
  { s: 'kahve', n: 'Kayınvalide habersiz geldi', t: 'Ev dağınık, buzdolabı boş, zil çalıyor.' },
  { s: 'kasa', n: 'Bankanın kasası açılacak', t: 'Güvenlik nöbet değişimine üç dakika var.' },
  { s: 'kasa', n: 'Müzedeki elmas çalındı', t: 'Kapılar kilitli, hırsız hâlâ içeride.' },
  { s: 'ada', n: 'Issız adaya düşüldü', t: 'Yanında yalnızca bir terlik kaldı.' },
  { s: 'ada', n: 'Her şey dahil otel dolu çıktı', t: 'Rezervasyon yok, şezlongların hepsi havlulu.' },
  { s: 'bina', n: 'Apartman toplantısı karıştı', t: 'Yönetici istifa etti, aidatlar kayıp.' },
  { s: 'bina', n: 'Üst komşu gece üçte matkap çalıştırıyor', t: 'Kapıyı açmıyor, zile de basılmıyor.' },
  { s: 'mum', n: 'Yılbaşı gecesi elektrik kesildi', t: 'Evde kırk misafir var, hindi hâlâ çiğ.' },
  { s: 'mum', n: 'Asansörde mahsur kalındı', t: 'İçeride altı kişi var, biri şarkı söylüyor.' },
  { s: 'ufo', n: 'Uzaylılar Galata’ya indi', t: 'Dünya adına biriyle konuşmak istiyorlar.' },
  { s: 'ufo', n: 'Mars’a ilk Türk gidiyor', t: 'Yolculuk yedi ay, araçta tek koltuk boş.' },
  { s: 'dugun', n: 'Damat düğünden kaçtı', t: 'Salon dolu, orkestra aynı şarkıyı üçüncü kez çalıyor.' },
  { s: 'dugun', n: 'Takı torbası kayboldu', t: 'Bütün akrabalar birbirinden şüpheleniyor.' },
  { s: 'araba', n: 'Köprü trafiği kilitlendi', t: 'Arkada doğum yapmak üzere bir yolcu var.' },
  { s: 'araba', n: 'Araba dağ başında bozuldu', t: 'Telefon çekmiyor, kurt sesleri yaklaşıyor.' },
  { s: 'zombi', n: 'Mahalleyi zombiler bastı', t: 'Bakkal kapanmadan ekmek alınması gerek.' },
  { s: 'zombi', n: 'Mezarlıkta bir gece geçirilecek', t: 'İddiayı kaybeden sabaha kadar çıkamaz.' },
  { s: 'mac', n: 'Derbide kaleci sakatlandı', t: 'Son dakika, penaltı var, yedek kaleci yok.' },
  { s: 'mac', n: 'Tribünde yanlış takıma oturuldu', t: 'Bizim gol geldi ve ayağa kalkıldı.' },
  { s: 'mutfak', n: 'Yemek yarışmasında final', t: 'Malzemeler yalnızca bamya, muz ve ketçap.' },
  { s: 'mutfak', n: 'Lokantaya denetim geldi', t: 'Aşçı kaçtı, mutfaktan duman çıkıyor.' },
  { s: 'okul', n: 'Veli toplantısı isyana döndü', t: 'Müdür odasına kilitlendi, kantin yağmalanıyor.' },
  { s: 'okul', n: 'Yıl sonu müsameresi başlıyor', t: 'Başrol hasta, salonda beş yüz veli var.' },
  { s: 'kar', n: 'Uludağ’da mahsur kalındı', t: 'Telesiyej durdu, sıcak salep aşağıda kaldı.' },
  { s: 'kar', n: 'Noel Baba İstanbul’da kayboldu', t: 'Geyikler otoparka çekildi, hediyeler taksiye binmiş.' },
];
