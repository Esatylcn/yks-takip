# 🎯 YKS Takip — Kişisel YKS Çalışma Asistanı (PWA)

> **Canlı Uygulama:** [https://esatylcn.github.io/yks-takip/](https://esatylcn.github.io/yks-takip/)

Telefon, tablet (iPad / Android) ve bilgisayarda **çevrimdışı (offline)** çalışabilen, modern koyu temalı, sunucusuz ve tamamen ücretsiz bir **YKS çalışma takip uygulaması (PWA)**. Tüm veriler cihazın kendi tarayıcısında (`localStorage` + `IndexedDB`) saklanır; hesap açma veya bulut sunucu gerektirmez.

> 🤖 **Yapay Zekâ Notu:** Bu proje, fikir aşamasından tasarım sistemine, tüm modüllerin kodlanmasından tarayıcı testlerine ve GitHub Pages yayınına kadar **tamamen yapay zekâ (AI) desteğiyle** geliştirilmiştir.

---

## ✨ Özellikler

### ⏱ Kronometre, Pomodoro & Odak Modu
- **Zaman damgası tabanlı kronometre:** Süre `Date.now()` farkı üzerinden hesaplanır; ekran kilitlense veya sekme kapansa bile süre kaymaz.
- **Pomodoro modu:** Özelleştirilebilir odak / mola süreleri, tur sayacı, süre bitiminde sesli uyarı, titreşim ve bildirim desteği.
- **Tam Ekran Odak (Zen) Modu:** Tablet veya masaüstü için dikkat dağıtmayan dev saat görünümü, ekranın kapanmasını engelleyen **Wake Lock** desteği ve klavye kısayolları (`Space` başlat/duraklat, `Esc` çık).
- **İnternetsiz Odak Sesleri:** Web Audio API ile sıfır dış dosya kullanarak anlık üretilen **Yağmur**, **Kahverengi Gürültü (Brown Noise)** ve **Pembe Gürültü** + ses seviyesi kontrolü.
- **Manuel Süre & Soru Sayısı Girişi:** Kronometreyi başlatmayı unuttuğun oturumları sonradan saat/dakika ve çözülen soru sayısıyla ekleme.

### 📊 İstatistikler, Günlük Hedef & Çalışma Takvimi
- **Canlı Günlük Hedef Halkası & Seri (Streak):** Günlük saat hedefin doldukça canlanan SVG halka ve üst üste hedef tutturulan gün sayısı.
- **Kapsamlı Süre & Soru Özeti:** Bugün, bu hafta, geçen hafta, geçen haftaya göre fark (hem toplam hem aynı güne kadar adil kıyas), bu ay, tüm zamanlar toplamı ve çözülen soru sayıları.
- **Grafikler (Chart.js):** Son 7 günün günlük süre grafiği ve bu hafta / geçen hafta ders bazlı karşılaştırma.
- **YKS Geri Sayım & Ders Bazlı Haftalık Hedefler:** Sınav tarihine kalan gün/hafta, son 14 günlük tempoya göre sınava kadar tahmini toplam çalışma saati, her ders için haftalık saat hedefi ve **son 26 haftalık ısı haritası (çalışma takvimi)**.

### ✅ TYT & AYT Konu Takibi + Aralıklı Tekrar (SRS)
- Güncel YKS müfredatına göre hazır **TYT ve AYT** ders ve alt konu listeleri + kendi özel konunu ekleme.
- Ders bazlı ve genel ilerleme çubukları, arama ve *Tümü / Bitirilenler / Kalanlar* filtresi.
- **1–3–7–21 Gün Aralıklı Tekrar:** Tamamlanan konular otomatik olarak 1, 3, 7 ve 21 gün sonra **Ajanda** ve **Bugünün Görevleri** bölümüne tekrar hatırlatması olarak düşer.

### 📅 Haftalık Program, Ajanda & Günlük Notlar
- **Haftalık Program:** Pazartesi'den Pazar'a 7 günlük planlayıcı (geniş ekranda 7 sütun, mobilde kart görünümü), hedef süre, düzenleme/silme ve yeni hafta için sadece tikleri kaldıran *"Haftayı Sıfırla"* butonu.
- **Ajanda:** Günlük yapılacaklar listesi, tarihler arası geçiş, geçmiş günde yapılmayan görevleri tek tıkla bugüne taşıma ve menü üzerinde bekleyen görev rozeti.
- **Notlar:** Tarih bazlı gruplanmış günlük tarzı not alma ve arama.

### 📈 Deneme Analizi & Gerçek YKS Sınav Kronometresi
- **Gerçek YKS Sınav Modu:** TYT (165 dk) ve AYT (180 dk) geri sayım, dersler arası geçişle her derste harcanan süreyi (split) ölçme ve son 30 / 15 dakika uyarıları.
- **TYT & AYT (SAY / EA / SÖZ) Net Takibi:** Doğru/yanlış girişiyle anında net hesabı, toplam net ve ders bazlı net dalgalanma grafikleri, standart sapma (±) analizi ve grafikte kesikli **Hedef Net** çizgisi.

### 📷 Hata Defteri (Soru Havuzu) & Kişisel Test Modu
- **Fotoğraflı Hata Defteri:** Kamera ile fotoğraf çekme veya galeriden yükleme, otomatik sıkıştırma ve **IndexedDB** üzerinde çevrimdışı saklama.
- **Dahili Fotoğraf Editörü:** Fotoğraf üzerinde 5 renk / 3 kalınlıkta serbest kalem çizimi, dikdörtgen kırpma ve geri alma.
- **Hata Analizi:** *"Hataların %X'i ... kaynaklı"* özetiyle nedene, derse ve konuya göre dağılım.
- **Rastgele Test Oluşturma:** Havuzdaki sorulardan derse ve çözülmüş/çözülmemiş durumuna göre rastgele test üretme; cevaplar gizli kalır, test sonunda doğrular tek tıkla çözüldü olarak işaretlenebilir.

### 💾 Tam Yedekleme & Cihazlar Arası Taşıma
- **Tek Dosya Tam Yedek (`.json`):** Tüm çalışma oturumları, konular, haftalık program, denemeler, ajanda, notlar, hedefler ve **Hata Defteri fotoğrafları** dahil her şeyi indirip başka bir cihaza geri yükleme.
- Çalışma oturumları için ayrıca **JSON** ve Excel uyumlu (UTF-8 BOM, `;` ayraçlı) **CSV** dışa aktarma.

---

## 📱 Tablete veya Telefona Uygulama Olarak Kurma (PWA)

1. [https://esatylcn.github.io/yks-takip/](https://esatylcn.github.io/yks-takip/) adresini açın.
2. **iPad / iPhone (Safari):** **Paylaş (↑)** → **"Ana Ekrana Ekle"**.
3. **Android (Chrome):** Sağ üst **⋮** → **"Uygulamayı yükle"** (veya *"Ana ekrana ekle"*).

Kurulumdan sonra tam ekran, kendi ikonuyla ve internet bağlantısı olmadan çalışır.

---

## 🛠 Teknik Yapı

- **Teknoloji:** Saf HTML5, CSS3 (Obsidian/Bento koyu tema tasarım sistemi, responsive sidebar + floating glass dock), Vanilla JavaScript (sıfır build aracı, sıfır framework bağımlılığı).
- **Grafikler:** Yerel olarak paketlenmiş [Chart.js](https://www.chartjs.org/) (`chart.umd.min.js`).
- **Depolama:** Yapısal veriler için `localStorage`, soru fotoğrafları için `IndexedDB`.
- **Çevrimdışı Destek:** `manifest.webmanifest` ve Service Worker (`sw.js`).

### Dosya Yapısı
| Dosya | Açıklama |
| :--- | :--- |
| `index.html` | Uygulama iskeleti, sekmeler, modallar ve SVG ikonlar |
| `style.css` | Obsidian koyu tema, masaüstü kenar çubuğu, mobil dock ve Zen modu stilleri |
| `app.js` | Kronometre, Pomodoro, Zen modu, odak sesleri, manuel kayıt, istatistikler ve CSV/JSON dışa aktarma |
| `curriculum.js` | Hazır TYT & AYT müfredat konu listeleri |
| `modules.js` | Sekme yönetimi, Konu Takibi, Aralıklı Tekrar (SRS) ve Haftalık Program |
| `exams.js` | Gerçek YKS sınav kronometresi, TYT/AYT (SAY/EA/SÖZ) deneme analizi ve hedef net grafiği |
| `agenda.js` | Günlük Ajanda ve Notlar modülü |
| `pool.js` | Hata Defteri (IndexedDB), fotoğraf editörü (çiz/kırp), hata analizi ve rastgele test modu |
| `goals.js` | YKS geri sayım, ders bazlı haftalık hedefler ve 26 haftalık çalışma ısı haritası |
| `backup.js` | Tüm veriler ve fotoğraflar için tek dosya tam yedekleme / geri yükleme |
| `sw.js` & `manifest.webmanifest` | PWA kurulumu ve çevrimdışı önbellekleme |

---

## 🔒 Gizlilik

Uygulama hiçbir sunucuya veri göndermez. Girdiğiniz tüm çalışma süreleri, deneme netleri, notlar ve soru fotoğrafları yalnızca kendi cihazınızın tarayıcı hafızasında tutulur.
