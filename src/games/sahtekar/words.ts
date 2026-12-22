/** Kategori sahtekâra da gösterilir; kelimeyi yalnızca diğerleri görür. */
const lists: Record<string, string> = {
  'Yılbaşı': 'Kardan adam, Noel Baba, Geri sayım, Havai fişek, Çam ağacı, Hediye paketi, Konfeti, Piyango bileti, Kar tanesi, Ren geyiği, Kızak, Takvim, Şömine, Zencefilli kurabiye, Atkı, Eldiven, Kartopu, Hindi dolması, Yeni yıl dileği, Maske, Balon, Fotoğraf albümü',
  'İçecek': 'Salep, Boza, Ayran, Türk kahvesi, Limonata, Şalgam, Sıcak çikolata, Ihlamur, Kola, Maden suyu, Portakal suyu, Şampanya, Şarap, Milkshake, Soğuk çay, Rakı, Bira, Enerji içeceği, Süt, Espresso, Smoothie, Nane limon',
  'Yemek': 'Mantı, Lahmacun, İskender, Çiğ köfte, Karnıyarık, Kuru fasulye, Menemen, Kokoreç, Midye dolma, Hamburger, Pizza, Suşi, Makarna, Mercimek çorbası, Yaprak sarma, Kumpir, Gözleme, Su böreği, Tantuni, Balık ekmek, İçli köfte, Tarhana, Simit, Hamsi tava',
  'Tatlı ve atıştırmalık': 'Baklava, Künefe, Sütlaç, Lokum, Dondurma, Aşure, Tiramisu, Kazandibi, Pamuk şeker, Leblebi, Patlamış mısır, Çekirdek, Waffle, Lokma, Cips, Kestane, Tulumba, Cheesecake, Güllaç, Helva, Sakız, Profiterol',
  'Hayvan': 'Penguen, Zürafa, Ahtapot, Kirpi, Bukalemun, Kaplumbağa, Yarasa, Deve, Papağan, Kanguru, Timsah, Tavus kuşu, Sincap, Yunus, Baykuş, Tembel hayvan, Akrep, Flamingo, Karınca, Zebra, Kutup ayısı, Horoz, Örümcek, Deniz anası',
  'Meslek': 'Berber, Dişçi, Pilot, Astronot, Garson, İtfaiyeci, Falcı, Cerrah, Öğretmen, Taksici, Hâkim, Fırıncı, Arkeolog, Sihirbaz, Polis, Mimar, Kasap, Cankurtaran, Postacı, Sunucu, Tamirci, Veteriner, Hostes, Dedektif',
  'Mekân': 'Hamam, Kapalıçarşı, Havalimanı, Lunapark, Kütüphane, Hastane, Düğün salonu, Müze, Sinema, Stadyum, Plaj, Kuaför, Mezarlık, Asansör, Hapishane, Nikâh dairesi, Çiftlik, Akvaryum, Benzinlik, Metro, Spor salonu, Deniz feneri, Sirk, Karaoke bar',
  'Şehir ve ülke': 'İstanbul, Kapadokya, Trabzon, İzmir, Antalya, Gaziantep, Bodrum, Pamukkale, Paris, Venedik, New York, Tokyo, Mısır, Brezilya, Hollanda, İzlanda, Dubai, Londra, Hindistan, Avustralya, Roma, İspanya',
  'Eşya': 'Şemsiye, Ütü, Tava, Çalar saat, Kumanda, Bavul, Ayna, Diş fırçası, Yorgan, Anahtar, Elektrikli süpürge, Termos, Tornavida, Gözlük, Tespih, Çaydanlık, Mikrodalga, Powerbank, Kulaklık, Cüzdan, Merdiven, Mum, Nazar boncuğu, Terlik',
  'Etkinlik ve spor': 'Kamp yapmak, Halay, Dalış, Kayak, Tavla, Yoga, Paraşütle atlama, Balık tutmak, Voleybol, Satranç, Bowling, Buz pateni, Güreş, Mangal yapmak, Sörf, Karaoke, Okey, Bisiklet, Boks, Maraton, Dağcılık, Bilardo, Saklambaç, Uçurtma uçurmak',
  'Günlük hayat': 'Trafik, Kira, Diyet, Pazartesi sendromu, Horlamak, Toplantı, Selfie, Dedikodu, Uykusuzluk, İlk buluşma, Mezuniyet, Fatura, Sınav, Kahve falı, Düğün, Alışveriş, Taşınmak, Şifreyi unutmak, Tatil, Grip, Doğum günü, Kayıp bavul, İndirim, Diş ağrısı',
  'Karakter ve kahraman': 'Nasreddin Hoca, Keloğlan, Süpermen, Harry Potter, Karagöz, Batman, Vampir, Külkedisi, Sherlock Holmes, Pinokyo, Örümcek Adam, Deniz kızı, Zombi, Şirinler, Kırmızı Başlıklı Kız, Robin Hood, Shrek, Uzaylı, Korsan, Mumya, Ejderha, Hayalet',
};

/** Bir sonraki sayıyı üreten, her telefonda aynı sonucu veren rastgelelik (mulberry32). */
export function random(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Word { category: string; word: string }

/** Bütün kelimeler, kategorileri karışık ve değişmeyen bir sırayla. */
export const deck: Word[] = Object.entries(lists).flatMap(([category, list]) => list.split(', ').map((word) => ({ category, word })));
const next = random(2027);
for (let i = deck.length - 1; i > 0; i--) {
  const j = Math.floor(next() * (i + 1));
  [deck[i], deck[j]] = [deck[j]!, deck[i]!];
}
