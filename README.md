# GameNight

Yılbaşı akşamı arkadaşlarımla birlikte çeşitli oyunlar oynayabileceğimiz bir platform.

Sayfa GitHub Pages'te, kullanıcılar ve oyunların anlık hâli Firebase Realtime Database'de durur. İkisi de ücretsiz plandadır.

## Kurulum

1. Firebase'de proje aç. **Realtime Database** (Belgium, locked mode) ve **Authentication > Anonymous** özelliklerini etkinleştir.
2. Web uygulaması ekle, çıkan `firebaseConfig` bloğunu `src/config.ts` içine yaz. Bu blok gizli değildir.
3. `database.rules.json` dosyasının tamamını **Realtime Database > Rules** bölümüne yapıştırıp yayınla.
4. GitHub'da **Settings > Pages > Source** için **GitHub Actions** seç. `main` dalına giren her değişiklik testlerden geçince yayınlanır.
5. Siteyi **ilk açan kişi yönetici olur**. Yayınlanır yayınlanmaz aç, adını yaz, sonra "Oyuncular" bölümünden arkadaşlarını ekleyip kişisel linklerini gönder.

## Nasıl çalışır?

- **Oturum:** Herkesin gizli bir kişisel linki vardır. Link telefonu kişiye bağlar, sonra adres çubuğundan silinir. Telefon değişirse aynı link aynı kişiyi açar.
- **Kilit, arka plan, kopma:** Bilerek ayırt edilmez, hepsi "burada değil" demektir. Oyun yalnızca hamlesi gereken kişiyi bekler. Süreyi yalnızca o kişinin kendi telefonu, ekran açık ve bağlıyken işletir (`src/net/game.ts`).
- **Hamleler:** Oyunun her hâlinin sürüm numarası vardır. Aynı anda yapılan iki hamleden ikincisini kurallar reddeder, telefon güncel hâli alıp yeniden dener. Hamle kimlikleri aynı hamlenin iki kez işlenmesini önler.
- **Geri alma:** Her hamleyle önceki hâl de aynı yazışta kaydedilir.
- **Puan:** Toplamlar saklanmaz, sonuçlardan hesaplanır (`src/core/scores.ts`).

**Bilinen ödün:** Ayrı bir sunucu yoktur. Kullanıcı ve oyun açma/kapatma yetkilerini veritabanı kuralları korur, ama oyunun içindeki hamleleri telefonlar işler. Teknik bilgisi olan bir oyuncu, tarayıcı araçlarıyla oyundaki gizli bilgileri görebilir veya oyunun hâlini değiştirebilir.

## Deneme alanı

Aynı sitenin, kayıtları Firebase yerine tarayıcıda duran kopyasıdır. Kurulum ve link istemez, gerçek siteye karışmaz. Altı hazır oyuncusu vardır ve üstteki düğmeyle aralarında geçilir, böylece bir oyun tek başına denenebilir. Telefonlar arasında paylaşılmaz.

`src/config.ts` içindeki `openForTrials` **true** iken site doğrudan deneme alanını açar; gerçek siteye `?canli` ile ya da kişisel linkle girilir. **false** iken gerçek site açılır, deneme alanına `?dev` ile girilir. Şu an **false**.

## Veritabanını sıfırlamak

Firebase'de **Realtime Database > Data** bölümünde en üstteki kaydı sil. Bütün oyuncular, linkler ve puanlar gider. Ardından siteyi **hemen ilk sen aç**: ilk kurulumu yapan yönetici olur. Yalnızca puanları silmek için `results`, `games` ve `active` kayıtlarını silmek yeterlidir.

## Yeni oyun eklemek

`src/core/types.ts` içindeki `GameRules` arayüzünü ve bir `View` bileşenini yaz, `src/games/index.ts` listesine kartını ekle. Kopma, geri alma, pas geçme, süre ve puan hazır gelir. Kendiliğinden bitmeyen oyunlar `finish` fonksiyonunu da yazar; yönetici "Oyunu bitir" deyince puanlar ondan hesaplanır. Başlatırken sorulacak bir seçenek varsa (ör. süre) karta `choice` yazılır. Örnekler: `src/games/sahtekar`, `src/games/kosedon`, `src/games/kadrokur`, `src/games/bar`, `src/games/ikiarada` ve `tests/fixtures/test-game.tsx` (yalnızca testlerde derlenir).

## Sahtekâr

Bir kişi dışında herkes aynı kelimeyi görür, sahtekâr yalnızca kategoriyi bilir. Herkes sırayla tek kelimelik ipucu verir, sonra oylama yapılır. Çoğunluk isterse aynı elde bir ipucu turu daha oynanır. Eller yönetici bitirene kadar sürer.

- Sahtekârı bilen 2 puan, yakalanmayan sahtekâr 3 puan alır. Eşitlikte sahtekâr kaçar.
- Oyun bitince toplam sıralama gecenin puanına çevrilir (10, 7, 5, 3, 2, 1).
- Kelimeler `src/games/sahtekar/words.ts` içindedir.

## Köşeyi Dön

Zar atılır, sahipsiz şehirler alınır, gelenlerden kira toplanır. Tur sınırı dolunca (ya da yönetici bitirince) en zengin kazanır.

- Almak istemediğin şehir gizli artırmaya çıkar: herkes tek teklif yazar, hepsi birlikte açılır, eşitlikte sırası gelen öndedir.
- Üçlü takımın ikisini alan 2 eve, takımın tamamını alan otele kadar kurar. Sırası gelen takas önerebilir.
- Borcunu ödeyemeyenin önce evleri, sonra tapuları yarı fiyatına satılır. Yine yetmezse 500 ₺ ile döner, kimse elenmez.
- Zarlar oyunun başında çekilen bir sayıdan üretilir, bu yüzden her telefonda aynıdır. Telefonlar tahtayı `log` içindeki olayları sırayla oynatarak canlandırır (`playback.ts`).
- Üç görünümü var: Tahta (2B), Küre ve Masa (3B, Three.js). Herkes kendi telefonunda seçer. 3B dosyaları yalnızca seçilince iner; açılamazsa Tahta'ya dönülür. Sahne `stage3d.ts`, dünya `world.ts`, minyatürler `models.ts`, dokular ve yansımalar `surfaces.ts` içindedir. Kalite telefonun hızına göre kendiliğinden iner.
- Kareler, fiyatlar ve kartlar `src/games/kosedon/board.ts` içindedir. Denge için çok sayıda sanal oyun: `OYUN=1000 npx vitest run tests/unit/kosedon.test.ts`.

## Kadro Kur

Dizi karakterlerinden kadro kurulur, kadrodakiler komik görevlere yollanır, en iyi çözüm oylanır. Dört artırma turu ve dört görev bir sezon eder; sezonlar yönetici bitirene kadar sürer.

- Her turda oyuncu sayısı kadar karakter açılır. Herkes birine gizli teklif verir, en yüksek veren alır. Kaybeden para ödemez, boşta kalan bir karakter ona bedava gelir. Eşitlikte parası az olan alır.
- Her görevde kadrodan bir karakter yollanır ve işi nasıl çözeceği tek cümleyle yazılır. Her karakter sezonda bir kez oynar.
- Her oy 1 puan, görevin birincisine 2 puan daha. Sezonun son görevinde puanlar iki kat. Oyun sonunda eşitliği artan para bozar.
- Süresi dolan ya da pas geçilen kişi bedava karakter alır, görevde cümlesiz karakter yollar.
- Karakterler ve görevler `src/games/kadrokur/cast.ts`, çizimler `art.ts` içindedir. Yeni karakter için eşya (`PROP`) çizimi yeterlidir; 10 kişilik bir sezon 40 karakter ister.

## Yalancının Barı

Liar's Bar tarzı blöf oyunu. Elin kartı açılır (ör. Papaz), sırası gelen 1-3 kartı kapalı atar ve hepsinin o kart olduğunu söylemiş olur. Sonraki kişi ya kart atar ya da "Yalancı!" der.

- Haklı çıkan 1 puan alır. Haksız çıkan kendi tepsisindeki kapalı bardaklardan birini açar, yalnızca birinde shot vardır. Boş açtıkça ihtimal artar, shot çıkınca tepsi yenilenir. Başlatırken 6, 4 ya da 3 bardak seçilir.
- Shot yerine ceza çekilebilir (`src/games/bar/dares.ts`), puanı değiştirmez. Kimse elenmez, eller yönetici bitirene kadar sürer; eşitlikte az shot çıkan öndedir.
- Deste kişi sayısına göre kurulur: kişi başı 5 kart, dört kişide özgün oyundaki gibi 6 papaz, 6 kız, 6 as ve 2 joker.
- Süresi dolan ya da pas geçilen kişi için varsa doğru bir kart atılır.

## İki Arada

Sohbet açan ikilem oyunu ("görünmez olmak mı, zihin okumak mı?"). Herkes gizlice bir taraf seçer ve o ikilemin konuğunun ne seçeceğini tahmin eder. Seçimler açılınca konuşulur, konuşmanın süresi yoktur.

- Konuğu bilen 1 puan alır. Tahmin edenlerin en az yarısı bilirse konuk da 1 puan alır, yani açık sözlü olmak kazandırır.
- Konuşma bitince herkes kendisini en çok etkileyeni seçer, her oy 1 puandır. Yarıdan fazlası bitirince kalanlara bir dakika tanınır.
- Herkes istemediği soruyu geçebilir, konuk soruyu iki kez değiştirebilir.
- Başlatırken deste seçilir: Karışık, İlişkiler ya da Derin. Karışık deste hafif bir soruyla açılır, konular dönüşümlü gelir.
- 96 ikilem `src/games/ikiarada/cards.ts` içindedir: durum, iki seçenek, konuşma durulunca açılan "Peki ya…" sorusu ve varsa gerçek bir anket sonucu.

## Geliştirme

```
npm ci
npm test            # kural motoru
npm run test:e2e    # yerel Firebase + 6 sanal telefon (Java 21 gerekir)
npm run rules       # database.rules.json dosyasını yeniden üretir
```
