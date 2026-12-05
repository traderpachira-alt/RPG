# Ruh Avcısı — 3D mobil RPG prototipi

Three.js ile tarayıcıda çalışan, third-person kameralı, mobilde **yatay** ve **iki başparmakla** oynanan RPG prototipi.

## Oynanış
- Tek karakter: **Nekromant** (kapüşonlu, parlayan gözlü, kafatası asalı ölü çağırıcı).
  - **Ruh Büyüsü** (⚔): asanın ucundan güdümlü ruh küresi atar, çarptığı yerde alan hasarı verir (12 m).
  - **Ölü Dirilt** (☠): yerde mezar çemberi açar, topraktan **iskelet asker** yükselir. İskeletler 45 sn yaşar, hedefine saldırır, seni takip eder. Aynı anda en fazla 2 (seviyeyle 5'e kadar çıkar); sınırdayken yeni dirilen en eskisinin yerini alır. Sv.5'ten itibaren tek seferde 2 iskelet.
  - **Ruh Bağla** (◈): yaralı yaratığın ruhunu Ruh Taşı ile kalıcı dost yapar.
- Haritada **spawn bölgeleri** var (yerdeki halkalar). Yaratıklar bölgelerinde dolaşıp bekler; sen ya da dostun bölgeye girince **bütün grup saldırır** (Metin2 tarzı). Bölgeden uzaklaşırsan geri dönüp iyileşirler. Ölen/yakalanan yaratıklar bir süre sonra yeniden doğar.
- Yerde ve yaratıklardan düşen **eşyalar** üzerinden geçince otomatik toplanır: Altın, Can İksiri, **Ruh Taşı**, Kemik, Maden.
- **Yakalama:** Yaratığın canı **%30 altına** düşünce yakalanabilir olur (can barı mavi parlar, ◈ tuşu yanar). Her deneme **1 Ruh Taşı** harcar. Başarı şansı eşikte %25, can sıfıra yaklaştıkça %90'a çıkar. Başarısız olursa taş kırılır.
- Yakalanan yaratık **dost** olur (yeşil halka): seni takip eder, senin hedefine ve sana saldıranlara saldırır, savaş dışında iyileşir. En fazla 3 dost.
- Öldürmeler XP verir, seviye atlayınca can ve hasar artar.
- **Dost komutları:** ⚔ Saldır (dostlar hedefine kilitlenir) · ↩ Geri gel (her şeyi bırakıp yanına döner, 4 sn düşmanları yok sayar).
- **Ekipman:** Asa / Cübbe / Takı slotları. Yaratıklardan ekipman düşer (mor ışık), seviye şartı vardır. Asalar büyü rengini değiştirir (Kemik, Ruh, Mezar, Lich). Cübbeler karakterin renklerini değiştirir (Çırak: mor, Gölge: turkuaz, Kan: kırmızı-altın). Kemik Muska iskelet sınırını artırır.
- **Güçlendirme:** +0'dan +9'a kadar. Altın + Kemik + Maden harcar, başarı şansı %100'den %30'a düşer. Başarısızlıkta eşya korunur, malzeme gider. İşine yaramayan ekipmanı altına satabilirsin.

## Kontroller
| | Mobil (yatay) | PC |
|---|---|---|
| Hareket | Sol başparmak: ekranın sol yarısında dokunduğun yerde joystick | WASD / ok tuşları |
| Kamera | Sağ başparmak: ekranın sağ yarısında sürükle | Fare ile sürükle |
| Saldırı | ⚔ (basılı tut = sürekli; hedef uzaktaysa otomatik yürür) | Space / sol tık |
| Atılma (hasar almaz) | ⤼ | Shift |
| Ölü Dirilt | ☠ (yeşil tuş) | R / F |
| Ruh Bağla (yakala) | ◈ | E |
| İksir | ✚ | Q |
| Envanter / ekipman | 🎒 | I / B / Tab |
| Dost: Saldır / Geri gel | Sol ortadaki yeşil tuşlar | 1 / 2 |

## Tarayıcıda oyna
**https://traderpachira-alt.github.io/RPG/** — her push'ta GitHub Actions ile otomatik yayınlanır (`.github/workflows/pages.yml`).

## Çalıştırma
```bash
npm install
npm run dev      # http://localhost:5173 — telefondan aynı ağda IP:5173 ile açılabilir
npm run build    # dist/ klasörüne statik çıktı (herhangi bir statik sunucuda yayınlanabilir)
```

## Kod yapısı
- `src/config.js` — yaratık türleri, bölgeler, eşyalar, denge ayarları (oyunu buradan ayarla)
- `src/entities.js` — Oyuncu, Yaratık (düşman/dost yapay zekâsı), yerdeki eşya
- `src/main.js` — oyun döngüsü, savaş, ganimet, yakalama, kamera
- `src/input.js` — sanal joystick, kamera sürükleme, tuşlar, klavye
- `src/ui.js` — HUD, can barları, hasar yazıları, mini harita, envanter paneli
- `src/world.js` — zemin, ışık, ağaçlar/kayalar, çarpışma
- `src/assets.js` — GLB yükleme, ölçek normalizasyonu, ikon üretimi

Modeller: Kenney (CC0) — bkz. [CREDITS.md](CREDITS.md)

`npm run build:artifact` — modelleri gömülü glTF `.json` dosyalarına çeviren çıktı (yalnızca `.glb` sunmayan barındırmalar için).
