# BİLGE Akıllı IT Teknik Destek — Otomatik API Test Sonuçları

## Test Ortamı ve Özet Metrikler

- **API Adresi:** `https://fame-renew-values-any.trycloudflare.com`
- **Model:** `BILGEM-AI/Bilge-embedding-1B` | **Cihaz:** `cuda`
- **Katalog / Geçmiş:** 30 kart / 15 kayıt
- **Kullanılan Güven Eşiği:** `%45.0` | **Tekrar Eşiği:** `%65.0`
- **Toplam Test:** 14 | **Geçen:** 13 | **Kalan:** 1 | **Başarı Oranı:** `%92.9`
- **Ortalama Gecikme:** `98.5 ms`
- **Parafraz + Yazım Hatalı Grubu (6 test) Karşılaştırması:**
  - **Klasik Arama (`eslesen_sayisi > 0`) Yakalama Oranı:** 0/6 (`%0.0`)
  - **BİLGE Anlamsal Eşleştirme Yakalama Oranı:** 5/6 (`%83.3`)

## Detaylı Test Tablosu

| Test ID | Grup | Girdi | HTTP Kodu | Beklenen Karar | Alınan Karar | En Yüksek Skor (%) | Ham Kosinüs | Beklenen Kategori | Tahmini Kategori | Klasik Arama Eşleşme Sayısı | Tekrarlayan Arıza | Gecikme (ms) | Başarı | Sebep |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T01 | Doğrudan / Temiz | Bilgisayar yoğun işlem yaparken çok yüksek fan sesi çıkarıyor, aşırı ısınıyor ve bir süre sonra aniden kapanıyor. | 200 | eslesme_bulundu | eslesme_bulundu | 85.8 | 0.8576 | Donanım | Donanım | 1 | Hayır | 124.5 | GEÇTİ | - |
| T02 | Doğrudan / Temiz | Bilgisayar her açılışta güncellemeler yapılandırılıyor ekranında uzun süre bekliyor, sonra değişiklikler geri alınıyor deyip tekrar başlıyor. | 200 | eslesme_bulundu | eslesme_bulundu | 75.2 | 0.7515 | İşletim Sistemi / İmaj | İşletim Sistemi / İmaj | 1 | Hayır | 91.1 | GEÇTİ | - |
| T03 | Doğrudan / Temiz | Ağ yazıcısında baskı başlatıldığında kağıt tepsiden düzgün çekilmiyor, yarıda buruşuyor ve yazıcı ekranında kağıt sıkıştı uyarısı çıkıyor. | 200 | eslesme_bulundu | eslesme_bulundu | 83.4 | 0.8342 | Ağ Yazıcısı | Ağ Yazıcısı | 1 | Hayır | 90.4 | GEÇTİ | - |
| T04 | Günlük Dil / Parafraz | Üç kez yanlış şifre tuşlayınca resmi yazıları onayladığımız dijital anahtar tamamen kilitlendi, artık hiçbir işlem yapamıyoruz. | 200 | eslesme_bulundu | eslesme_bulundu | 60.5 | 0.6047 | E-İmza / Sertifika | E-İmza / Sertifika | 0 | Evet | 91.2 | GEÇTİ | - |
| T05 | Günlük Dil / Parafraz | Bina girişindeki gözetleme lensi gündüz pırıl pırıl gösteriyor ama hava karardığında hiçbir şey seçilmiyor, her yer bembeyaz parlıyor. | 200 | eslesme_bulundu | eslesme_bulundu | 58.5 | 0.585 | CCTV / Kamera | CCTV / Kamera | 0 | Hayır | 88.5 | GEÇTİ | - |
| T06 | Günlük Dil / Parafraz | Masadaki kasanın açma tuşuna defalarca basmamıza rağmen ne bir lamba yanıyor ne de en ufak bir çıt sesi çıkıyor, cihaz tamamen ölü. | 200 | eslesme_bulundu | eslesme_bulundu | 59.8 | 0.598 | Donanım | Donanım | 0 | Evet | 83.3 | GEÇTİ | - |
| T07 | Günlük Dil / Parafraz | Sabah parolayı girdikten sonra masaüstünün gelmesi neredeyse beş dakika sürüyor, klasörlere tıklayınca saatlerce bekliyorum. | 200 | eslesme_bulundu | eslesme_bulundu | 65.8 | 0.6584 | İşletim Sistemi / İmaj | İşletim Sistemi / İmaj | 0 | Hayır | 80.2 | GEÇTİ | - |
| T08 | Yazım Hatalı / Günlük | guvenlk kayt cihzi canli izleniyo ama gecms gunlern kaytlari bulunmyo disk hatas veriyo | 200 | eslesme_bulundu | dusuk_guven_teknisyene_aktar | 41.4 | 0.4141 | CCTV / Kamera | CCTV / Kamera | 0 | Hayır | 81.2 | KALDI | Karar uyumsuz (beklenen=eslesme_bulundu, alınan=dusuk_guven_teknisyene_aktar) |
| T09 | Yazım Hatalı / Günlük | yazcidan ckan sayflar cok sluk cikiyo uzernde siyah cizgler ve lekelr var tonr bitms olablr | 200 | eslesme_bulundu | eslesme_bulundu | 57.2 | 0.5719 | Ağ Yazıcısı | Ağ Yazıcısı | 0 | Hayır | 235.3 | GEÇTİ | - |
| T10 | Tekrarlayan Arıza | Koridordaki ortak ağ yazıcısı açık ve kabloları bağlı olmasına rağmen bilgisayarlardan yazdır dediğimizde çevrimdışı görünüyor, belge çıkmıyor. | 200 | eslesme_bulundu | eslesme_bulundu | 74.4 | 0.7445 | Ağ Yazıcısı | Ağ Yazıcısı | 0 | Evet | 78.0 | GEÇTİ | - |
| T11 | Tekrarlayan Arıza | USB akıllı kart e-imza okuyucusunu bilgisayara taktım fakat ışık yanmıyor, imza uygulaması kartı algılamıyor ve bulunamadı uyarısı veriyor. | 200 | eslesme_bulundu | eslesme_bulundu | 86.7 | 0.8674 | E-İmza / Sertifika | E-İmza / Sertifika | 1 | Evet | 79.2 | GEÇTİ | - |
| T12 | Konu Dışı / Düşük Güven | Bugün yemekhanede öğle menüsünde hangi yemekler çıkacak ve servis saat kaçta başlıyor? | 200 | dusuk_guven_teknisyene_aktar | dusuk_guven_teknisyene_aktar | 26.5 | 0.2645 | - | İşletim Sistemi / İmaj | 0 | Hayır | 78.4 | GEÇTİ | - |
| T13 | Konu Dışı / Düşük Güven | Kampüs önünden şehir merkezine giden belediye otobüsü akşam saat kaçta kalkıyor? | 200 | dusuk_guven_teknisyene_aktar | dusuk_guven_teknisyene_aktar | 24.2 | 0.2424 | - | İşletim Sistemi / İmaj | 0 | Hayır | 78.9 | GEÇTİ | - |
| T14 | Sınır / Boş Girdi | `"   "` (boşluk) | 400 | - | - | - | - | - | - | - | - | 151.0 | GEÇTİ | - |

---

> **T15 (Manuel Arayüz Testi):** Sunucu kapalıyken veya yanlış URL girildiğinde arayüz Türkçe hata mesajı verir.
