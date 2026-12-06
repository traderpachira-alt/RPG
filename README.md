# Ruh Avcısı — 3D mobil RPG prototipi

Three.js ile tarayıcıda çalışan, third-person kameralı, mobilde **yatay** ve **iki başparmakla** oynanan RPG prototipi.

## Oynanış
- Tek karakter: **Nekromant**. Uzaktan ruh büyüsü atar, yerden iskelet diriltir. Seviye atladıkça yeni yetenekler açılır:
  | Yetenek | Seviye | Etki |
  |---|---|---|
  | ⚔ Ruh Büyüsü | 1 | Güdümlü ruh küresi, çarptığı yerde alan hasarı (12 m) |
  | ☠ Ölü Dirilt | 1 | Topraktan iskelet; aynı anda 2→5, Sv.5'ten itibaren tek seferde 2 |
  | ⛨ Kemik Kalkanı | 2 | Etrafında dönen kemikler 10 sn boyunca hasar emer |
  | ✸ Ruh Patlaması | 4 | Çevredeki tüm düşmanlara hasar + geri itme |
  | ❦ Hayat Emme | 6 | Hedefin canını ışınla emer, hasarın %60'ı kadar iyileştirir |
  | ♜ Kemik Devi | 8 | 30 sn yaşayan dev iskelet savaşçı (sınırdan sayılmaz) |
- **En üst seviye 20.** İskeletler oyuncunun seviyesinde doğar ve her 5 seviyede görünüşleri büyür:
  Sv.5 göz çukurlarında ruh ateşi + kafatası omuzluk · Sv.10 boynuzlu kemik miğfer + kafatası kalkan · Sv.15 sırtta yırtık pelerin + parlayan kılıç · Sv.20 kemik taç, ayaklarında ruh alevi, daha iri gövde.
- Dost yakalama yok: ordun yalnızca diriltilen iskeletlerdir. Tek bir **⚑ Saldır ↔ ↩ Geri** tuşuyla yönetilir: ordu boştayken basınca saldırır, savaştayken basınca geri çağırılır.
- **Haritalar** (geçitlerden geçilir, geçidin yanında 🌀 tuşu çıkar):
  - **Başlangıç Vadisi** — üs, Yaşlı Bekçi + Usta Doran; Arı, Yengeç, Yaban Domuzu
  - **Lanetli Mezarlık** (Sv.3) — mor sisli gece; kampta Fısıldayan Elva + Kemikçi Mort; İskelet, Zombi, Hayalet
  - **Kızıl Orman** (Sv.6) — sonbahar; kampta Avcı Lera + Demirci Grul; Ork kampları, Kaplan, Vampir kripti
- **Üs (base):** Vadinin ortasındaki çitli kamp. Binaya yaklaşınca ⚒ tuşuyla üs paneli açılır. Her bina 3 seviye, bedeli Altın + Kemik + Maden + **Ruh Taşı** (+ seviye şartı). Her seviyede bina görsel olarak büyür.
  - **Nekromant Kulesi:** Can +20, büyü hasarı +%5 (seviye başına)
  - **Ruh Sunağı:** İskelet hasar/can +%15; Sv.3'te iskelet sınırı +1
  - **Mezar Bahçesi:** İskelet ömrü +10 sn, Dirilt bekleme -1 sn
  - **Kemik Demircisi:** Ekipman güçlendirme şansı +%5 (bütün ada demircilerinde geçerli)
- **Ada kampları:** Her adada bir **görevci** ve bir **demirci** vardır. Üs binaları yalnızca vadide.
  - Görevler adaya bağlıdır: her görevi kendi adasının görevcisi verir ve teslim alır (ada geçiş görevleri varılan adada teslim edilir). Başka adanın görevcisi seni doğru kişiye yönlendirir. `!` yeni görev, `?` teslim.
  - Zincir: Vadi 8 görev (aralarında *Demirin Sesi*: demircide bir eşya güçlendir) → Mezarlık 4 → Kızıl Orman 3.
- **Demirci (⚒):** Güçlendirme envanterden yapılamaz, yalnızca ada demircilerinde.
  - **Güçlendir:** kuşanılı ya da çantadaki eşya; mevcut → sonraki istatistik, bedel, şans. Bedel aşama aşama büyür: Altın + Kemik + Maden, +3'ten itibaren **Ruh Taşı**, +6'dan itibaren **Lanetli Öz**. +0…+6 arası başarısızlıkta yalnızca malzemeler gider; **+7 ve üstü denemelerde başarısızlık eşyayı 1 seviye düşürür**, elinde **Kutsama Parşömeni** varsa (kutucuk) seviye korunur.
  - **Efsun:** **Efsun Parşömeni** ile eşyaya rastgele ek özellik ekle (en fazla 3) ya da hepsini yeniden belirle: büyü gücü, can, büyü hasarı %, iskelet gücü %, kritik, bekleme, savunma. Değerler eşya seviyesiyle büyür. Düşen eşyalar zaten 0–2 efsunla gelebilir.
  - **Taş:** Silah ve cübbede 1 taş yuvası (+7'de 2). Kan Yakutu (+büyü hasarı), Zümrüt (+iskelet gücü), Safir (−bekleme), Oniks (+can). Dolu yuvaya takılan taş eskisini kırar.
  - **Satın al:** adanın stoğundan oyuncu seviyesinin en fazla 1 üstüne kadar eşya (seviyesi yetmeyenler kilitli) + can iksiri.
  - **Sat / Parçala:** çantadaki eşyayı altına sat ya da parçalayıp kemik, maden, Ruh Taşı, Lanetli Öz, Efsun Parşömeni gibi malzemeye çevir (kuşanılı olanlar satılmaz).
- **Setler:** Ruh Avcısı, Kan Ayini, Uçurum, Ölüler Kralı. Aynı setten 2 ve 3 parça kuşanınca ek bonuslar açılır (eşya kartında görünür).
- **Lanetli Dikilitaşlar:** Adalara ara ara dikilitaş düşer. Vurdukça %75/50/25'te yaratık dalgaları çağırır; kırılınca bol ganimet (taş, öz, efsun, mücevher, eşya).
- **Elitler ve patronlar:** Normal yaratıkların bir kısmı elit doğar (Hızlı, Zırhlı, Vampir, Öfkeli). Her adada bir bölge patronu: Kovan Kraliçesi, Kemik Lordu, Kan Lordu; patronlar yere vurmadan önce kırmızı alanla uyarır ve yardımcı çağırır.
- **Karanlık Kule (Sv.10):** 5 katlı zindan, günde 3 giriş. Her katta 2 dalga, son katta Lich ve vampir muhafızları. Işınlanma taşından girilir.
- **Karakter paneli (portre ya da C):** Her seviyede 3 **stat puanı** (Zekâ, Ruh, Dayanıklılık, Çeviklik). Yetenek puanlarıyla yetenekler 10. seviyeye; **Yetenek Kitabı** ile 11–14 Usta, 15 Büyük Usta. **Biyolog** görevi: yaratık parçalarını teslim et, kalıcı bonus kazan. Statlar altınla sıfırlanabilir.
- **Kamp yapıları:** **Işınlanma Taşı** (kamplar ve zindan arası yolculuk) ve **Günlük Görevler** tahtası (her gün 3 görev + üçü bitince bonus sandık).
- **Otomatik yürüme:** Görev yönlendirmesinin yanındaki **Oto** tuşu (G) karakteri hedefe ya da haritadaki işarete yürütür; gerekirse geçitten geçer. Joystick'e dokununca durur.
- **Binek — Kemik Küheylan (Sv.8):** Lanetli Mezarlık kampındaki **Ölü Ahırı**'nda görevi al; mezarlık yaratıklarından 6 **Küheylan Kemiği**, bir elit/patron/dikilitaştan **Gölge Yelesi** topla, ayini yap. Dirilen iskelet ata sağ üstteki at tuşu ya da **H** ile binilir: %60 daha hızlı. Saldırınca ya da büyü yapınca otomatik inilir; zindanda kullanılmaz.
- Kamera önündeki ağaç, kaya ve binalar yarı saydam olur.
- **Kayıt:** İlerleme tarayıcıda (localStorage) otomatik saklanır. Başlangıçta **Devam Et / Yeni Oyun**.
- Metin2 tarzı **spawn bölgeleri**: bölgeye giren olunca bütün grup saldırır, uzaklaşınca geri dönüp iyileşirler.
- **Ekipman + güçlendirme (+0…+9):** Asa / Cübbe / Takı. **+4 / +7 / +9** eşiklerinde eşyanın görünümü değişir (Sıradan → Büyülü → Nadir → Efsanevi):
  - Asa: +4 parlayan rün halkaları, +7 kemik kanatlar, +9 etrafında dönen ruh kristalleri; uçtaki ışık her kademede büyür.
  - Cübbe: +4 ışıyan kenar şeritleri ve göz halesi, +7 omuzlarda kafatası ve kemik dikenler, +9 sırtta dönen kemik halesi, taç altın ışıltılı.
  - Takılar: ışıltı halesi, +7/+9'da çevresinde ışık halkaları. İkonlar da kademeye göre değişir.
- **Nekromant görünümü:** iskelet kafatasından yapılmış **kemik taç** (kemik dikenler, önde kafatası, mücevher), başın arkasında yelpaze gibi açılan sivri, yüksek yaka, göğüste kaburga kafesi, kafatası kemer tokası.
- **Envanter:** dokun = bilgi kartı, **sürükle-bırak** = taşı. Çanta içinde yer değiştir / yığınları birleştir, eşyayı ekipman yuvasına sürükleyip kuşan, kuşanılanı çantadaki bir yuvaya sürükleyip çıkar. Ruh Mücevheri yetenek bekleme sürelerini %15 kısaltır, Kemik Muska iskelet sınırını artırır.

## Kontroller
Sol başparmak **yalnızca hareket**; bütün komutlar sağ başparmağın altında, büyük saldırı tuşunun çevresinde iki halkada.
| | Mobil (yatay) | PC |
|---|---|---|
| Hareket | Sol yarıda dokunduğun yerde joystick | WASD / ok tuşları |
| Kamera (16,5 m) | Sağ tarafta boş yere sürükle: serbest döndür. İleri koşarken kendiliğinden arkaya geçer | Sol tık sürükle |
| Saldırı | ⚔ (basılı tut = sürekli) | Space / sol tık |
| Ölü Dirilt | ☠ | R / F |
| Yetenekler | ⛨ ✸ ❦ ♜ | 1 / 2 / 3 / 4 |
| İksir | ✚ | Q |
| İskelet: Saldır ↔ Geri (tek tuş) | ⚑ / ↩ | Z veya X |
| Konuş / demirci / üs / geçit | Beliren mor tuş | E |
| Envanter | 🎒 (sağ üst) | I / B / Tab |
| Karakter paneli | Portre | C |
| Binek | At tuşu (sağ üst) | H |
| Otomatik yürüme | Oto | G |
| Harita | Mini harita | M |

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
- **Kamera:** serbest bakış yok; yürürken kamera karakterin arkasına geçer, dururken ve savaşırken sabit kalır. Engellerin yanından geçerken yaklaşmaz, mesafe sabit. Görüş biraz yukarıda, önü daha çok gösterir.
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
- `src/quests.js` — ada görevcileri, diyalog ve adaya bağlı görev zinciri
- `src/smith.js` — ada demircileri: güçlendirme, efsun, taş, alım, satım, parçalama
- `src/items.js` — efsunlar, taşlar, setler, güçlendirme bedelleri, parçalama
- `src/camp.js` — ışınlanma taşı ve günlük görevler
- `src/hunt.js` — dikilitaşlar, elitler, patron yapay zekâsı
- `src/dungeon.js` — Karanlık Kule zindanı
- `src/progress.js` — stat puanları, yetenek ustalığı, biyolog
- `src/mount.js` — Kemik Küheylan binek görevi ve prosedürel at modeli
- `src/necro.js` — nekromant kostümü (kemik taç, kaburga, omuz kafatasları), asa modeli ve kademe görselleri
- `src/input.js` — sanal joystick, kamera sürükleme, tuşlar, klavye
- `src/ui.js` — HUD, can barları, hasar yazıları, mini harita, envanter paneli
- `src/world.js` — harita tanımından zemin, gök, ışık, doğa, bölge süsleri, geçitler, çarpışma
- `src/assets.js` — GLB yükleme, ölçek normalizasyonu, ikon üretimi

Modeller: Kenney (CC0) — bkz. [CREDITS.md](CREDITS.md)

`npm run build:artifact` — modelleri gömülü glTF `.json` dosyalarına çeviren çıktı (yalnızca `.glb` sunmayan barındırmalar için).
