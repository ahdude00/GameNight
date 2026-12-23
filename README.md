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

## Yeni oyun eklemek

`src/core/types.ts` içindeki `GameRules` arayüzünü ve bir `View` bileşenini yaz, `src/games/index.ts` listesine kartını ekle. Kopma, geri alma, pas geçme, süre ve puan hazır gelir. Kendiliğinden bitmeyen oyunlar `finish` fonksiyonunu da yazar; yönetici "Oyunu bitir" deyince puanlar ondan hesaplanır. Örnekler: `src/games/sahtekar` ve `tests/fixtures/test-game.tsx` (yalnızca testlerde derlenir).

## Sahtekâr

Bir kişi dışında herkes aynı kelimeyi görür, sahtekâr yalnızca kategoriyi bilir. Herkes sırayla tek kelimelik ipucu verir, sonra oylama yapılır. Çoğunluk isterse aynı elde bir ipucu turu daha oynanır. Eller yönetici bitirene kadar sürer.

- Sahtekârı bilen 2 puan, yakalanmayan sahtekâr 3 puan alır. Eşitlikte sahtekâr kaçar.
- Oyun bitince toplam sıralama gecenin puanına çevrilir (10, 7, 5, 3, 2, 1).
- Kelimeler `src/games/sahtekar/words.ts` içindedir.

## Geliştirme

```
npm ci
npm test            # kural motoru
npm run test:e2e    # yerel Firebase + 6 sanal telefon (Java 21 gerekir)
npm run rules       # database.rules.json dosyasını yeniden üretir
```
