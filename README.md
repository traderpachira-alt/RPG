# Ruh Avcısı — 3D mobil RPG prototipi

Three.js ile tarayıcıda çalışan, third-person kameralı, mobilde **yatay** ve **iki başparmakla** oynanan RPG prototipi.

## Oynanış
- Tek karakter: **Nekromant**. Uzaktan ruh büyüsü atar, yerden iskelet diriltir. Seviye atladıkça yeni yetenekler açılır:
  | Yetenek | Seviye | Etki |
  |---|---|---|
  | ⚔ Ruh Büyüsü | 1 | Güdümlü ruh küresi, çarptığı yerde alan hasarı (12 m) |
  | ☠ Ölü Dirilt | 1 | Topraktan iskelet asker; aynı anda 2→5, Sv.5'ten itibaren tek seferde 2 |
  | ⛨ Kemik Kalkanı | 2 | Etrafında dönen kemikler 10 sn boyunca hasar emer |
  | ✸ Ruh Patlaması | 4 | Çevredeki tüm düşmanlara hasar + geri itme |
  | ❦ Hayat Emme | 6 | Hedefin canını ışınla emer, hasarın %60'ı kadar iyileştirir |
  | ♜ Kemik Devi | 8 | 30 sn yaşayan dev iskelet savaşçı (sınırdan sayılmaz) |
- Dost yakalama yok: ordun yalnızca diriltilen iskeletlerdir. **Saldır / Geri** komutlarıyla yönetilir.
- **Haritalar** (geçitlerden geçilir, geçidin yanında 🌀 tuşu çıkar):
  - **Başlangıç Vadisi** — üs, Yaşlı Bekçi; Arı, Yengeç, Yaban Domuzu
  - **Lanetli Mezarlık** (Sv.3) — mor sisli gece; İskelet, Zombi, Hayalet
  - **Kızıl Orman** (Sv.6) — sonbahar; Ork kampları, Kaplan, Vampir kripti
- **Üs (base):** Vadinin ortasındaki çitli kamp. Binaya yaklaşınca ⚒ tuşuyla üs paneli açılır. Her bina 3 seviye, bedeli Altın + Kemik + Maden + **Ruh Taşı** (+ seviye şartı). Her seviyede bina görsel olarak büyür.
  - **Nekromant Kulesi:** Can +20, büyü hasarı +%5 (seviye başına)
  - **Ruh Sunağı:** İskelet hasar/can +%15; Sv.3'te iskelet sınırı +1
  - **Mezar Bahçesi:** İskelet ömrü +10 sn, Dirilt bekleme -1 sn
  - **Kemik Demircisi:** Ekipman güçlendirme şansı +%5
- **Yaşlı Bekçi (görev NPC'si):** Başının üstünde `!` (yeni görev) / `?` (teslim) işareti. 15 görevlik zincir: avlar, inşa, harita keşfi. Ödüller: TP, altın, iksir, malzeme.
- **Kayıt:** İlerleme tarayıcıda (localStorage) otomatik saklanır. Başlangıçta **Devam Et / Yeni Oyun**.
- Metin2 tarzı **spawn bölgeleri**: bölgeye giren olunca bütün grup saldırır, uzaklaşınca geri dönüp iyileşirler.
- **Ekipman + güçlendirme (+0…+9):** Asa / Cübbe / Takı. Ruh Mücevheri yetenek bekleme sürelerini %15 kısaltır, Kemik Muska iskelet sınırını artırır.

## Kontroller
Sol başparmak **yalnızca hareket**; bütün komutlar sağ başparmağın altında, büyük saldırı tuşunun çevresinde iki halkada.
| | Mobil (yatay) | PC |
|---|---|---|
| Hareket | Sol yarıda dokunduğun yerde joystick | WASD / ok tuşları |
| Kamera (15 m) | Sağ yarıda sürükle | Fare ile sürükle |
| Saldırı | ⚔ (basılı tut = sürekli) | Space / sol tık |
| Atılma | ⤼ | Shift |
| Ölü Dirilt | ☠ | R / F |
| Yetenekler | ⛨ ✸ ❦ ♜ | 1 / 2 / 3 / 4 |
| İksir | ✚ | Q |
| İskelet: Saldır / Geri | ⚑ / ↩ | Z / X |
| Konuş / üs / geçit | Beliren mor tuş | E |
| Envanter | 🎒 (sağ üst) | I / B / Tab |

## Arayüz (UI/UX)

Mobil ARPG düzeni temel alınarak tasarlandı; tüm çizimler özgün CSS/SVG'dir.

- **Sağ alt:** büyük saldırı tuşu, etrafında yay şeklinde yetenekler (kilitliler "Sv.X" gösterir), dairesel bekleme süpürmesi + saniye sayacı, hazır olunca parlama. Kırmızı **can küresi** (kemik kalkanı aktifken üstünde ışıltı) ve iksir tuşu.
- **Sol üst:** karakter madalyonu (canlı 3D portre + seviye elması), aktif etkiler, katlanabilir görev takibi, ganimet akışı (nadirlik renkli).
- **Sağ üst:** altın, çanta (yeni ekipman noktası), tam ekran, dönen mini harita.
- **Üst orta:** hedef çerçevesi (gecikmeli hasar şeridi). **Alt kenar:** TP çubuğu.
- **Başlıklar:** seviye atlama / yeni yetenek, bölgeye giriş, görev; düşük canda kırmızı kenar, hasar alınca titreşim, ölüm ekranı.
- **Envanter:** karakter bebeği + ekipman slotları, istatistik tablosu, nadirlik çerçeveleri (Sıradan / Büyülü / Nadir / Efsanevi), daha iyi eşyada ▲ işareti, kuşanılanla karşılaştırmalı eşya kartı.
- **Diyalog:** NPC portreli alt çekmece. **Üs paneli:** bina ikonları ve seviye noktaları.
- **Harita:** mini haritaya dokununca tüm ada açılır (bölgeler, geçitler, görev hedefi). Haritaya dokunarak **işaret** konur; zemindeki oklar ve ışık sütunu oraya götürür (tekrar dokun / ✕ ile kalkar). Kısayol: M.
- **Yön gösterici:** aktif görevin hedefi (bölge, bina, NPC ya da başka haritaya giden geçit) zeminde akan altın oklar, hedefte ışık sütunu ve görev kutusunun altında yön oku + mesafe ile gösterilir.
- **Yetenek kartı:** bir yetenek tuşunu basılı tutunca hasar, süre, bekleme gibi ayrıntılar açılır; bırakınca kapanır (basılı tutunca yetenek harcanmaz, kısa dokunuş kullanır).
- **Kamera:** bir süre koşunca kamera karakterin arkasına geçer ve sen kamerayı sürükleyene kadar orada kalır.
- **Adalar:** her harita denizle çevrili bir ada; kıyıda kumsal ve köpüren dalgalar var.
- Yerdeki ekipman nadirlik renginde ışık sütunu yayar. Başlık yazı tipi: Cinzel (OFL).

## Tarayıcıda oyna
**https://traderpachira-alt.github.io/RPG/** — her push'ta GitHub Actions ile otomatik yayınlanır (`.github/workflows/pages.yml`).

## Çalıştırma
```bash
npm install
npm run dev      # http://localhost:5173 — telefondan aynı ağda IP:5173 ile açılabilir
npm run build    # dist/ klasörüne statik çıktı (herhangi bir statik sunucuda yayınlanabilir)
```

## Kod yapısı
- `src/config.js` — yaratıklar, haritalar (MAPS), yetenekler, binalar, görevler, eşyalar, denge ayarları
- `src/entities.js` — Oyuncu, Yaratık (düşman/dost yapay zekâsı), yerdeki eşya
- `src/main.js` — oyun döngüsü, savaş, ganimet, harita geçişi, kayıt, kamera
- `src/skills.js` — seviyeyle açılan yetenekler
- `src/base.js` — üs binaları, seviyeleri, panel
- `src/quests.js` — Yaşlı Bekçi, diyalog ve görev zinciri
- `src/input.js` — sanal joystick, kamera sürükleme, tuşlar, klavye
- `src/ui.js` — HUD, can barları, hasar yazıları, mini harita, envanter paneli
- `src/world.js` — harita tanımından zemin, gök, ışık, doğa, bölge süsleri, geçitler, çarpışma
- `src/assets.js` — GLB yükleme, ölçek normalizasyonu, ikon üretimi

Modeller: Kenney (CC0) — bkz. [CREDITS.md](CREDITS.md)

`npm run build:artifact` — modelleri gömülü glTF `.json` dosyalarına çeviren çıktı (yalnızca `.glb` sunmayan barındırmalar için).
