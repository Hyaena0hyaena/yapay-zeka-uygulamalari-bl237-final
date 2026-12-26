# BİLGE v2 Canlı T4 GPU Doğrulama Raporu (40 Kart, 7 Kategori, %52 Eşik)

Bu rapor, güncellenen **v2** mimarisinin (**7 kategori, 40 çözüm kartı, SQLite `gecmis_kayitlar.db` kalıcılığı, dürüst `Genel IT Destek (Katalog Dışı)` yönlendirmesi ve `[TR]`/`[EN]` dil etiketli hibrit web sıralaması**) Google Colab **T4 GPU (`cuda`)** arka ucu üzerinde gerçekleştirilen canlı doğrulama sonuçlarını içerir.

---

## 1. Canlı Ortam ve Sağlık Kontrolü (`GET /durum`)

- **Model:** `BILGEM-AI/Bilge-embedding-1B`
- **Donanım:** Google Colab **T4 GPU (`cuda`)**
- **Katalog:** `40 kart` (`7 kategori`: `Donanım`, `İşletim Sistemi / İmaj`, `Ağ Yazıcısı`, `E-İmza / Sertifika`, `CCTV / Kamera`, `Ağ / İnternet / VPN`, `E-Posta / Ofis Uygulamaları`)
- **Geçmiş Kayıtlar / Depolama:** `15 kayıt` • `SQLite (gecmis_kayitlar.db)`
- **Varsayılan Eşik:** `%52.0` (`tekrar_esigi: %65.0`, `web_modu: "oto"`)
- **Tek Tık Canlı Arayüz (`GET /`):** Otomatik yeşil **Bağlı** durumu, `40 kart (7 kategori)`, `SQLite (gecmis_kayitlar.db)`, `%52` kaydırıcı senkronu, `[TR]` / `[EN — Çapraz Dilli Teknik Kaynak]` web rozetleri ve `0` konsol/arayüz hatası doğrulandı.

---

## 2. Yöntem Karşılaştırması (`Ctrl+F` vs. `TF-IDF` vs. `BM25` vs. `Bilge-embedding-1B`)

Aynı 40 kartlık katalog ve `tests/test_senaryolari.json` (`T01–T13` metin senaryoları) üzerinde klasik taban çizgileri ([tests/baseline_sonuclari.md](baseline_sonuclari.md)) ile canlı T4 GPU üzerindeki `Bilge-embedding-1B` sonuçları:

| Yöntem | Genel Başarı (T01–T13) | Parafraz + Yazım Hatalı (6 Test) | Konu Dışı Engelleme (2 Test) |
| --- | --- | --- | --- |
| **Ctrl+F (Birebir Alt Dize)** | 6/13 (`%46.2`) | 0/6 (`%0.0`) | 2/2 (`%100.0`) |
| **TF-IDF (Kelime + Karakter 3–5 gram, eşik `%18.0`)** | 12/13 (`%92.3`) | 5/6 (`%83.3`) | 2/2 (`%100.0`) |
| **BM25 (BM25Okapi `k1=1.5, b=0.75`, eşik `5.50`)** | 11/13 (`%84.6`) | 4/6 (`%66.7`) | 2/2 (`%100.0`) |
| **BILGEM-AI/Bilge-embedding-1B (`%52.0`, T4 GPU)** | **12/13 (`%92.3`)** | **5/6 (`%83.3`)** | **2/2 (`%100.0`)** |

---

## 3. Sıkı 7 Soruluk Stres Testi (`scripts/stres_testi.py` — **7/7 GEÇTİ**)

Her sorguda hem `karar_modu` hem de `beklenen_ekip` (4. sorguda birincil + ikincil çift ekip `{Ağ / İnternet / VPN, Ağ Yazıcısı}`) birlikte doğrulanmıştır (`esik: 52.0`, `web_modu: "oto"`):

| # | Sorgu | Karar Modu | Yerel Skor | Kapsam (`IT` / `Sohbet`) | Yönlendirilen Ekip | Web | En İyi Web Kaynağı (BİLGE Skoru) | Süre | Sonuç |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **1** | Outlook açılmıyor, sürekli şifre sorup duruyor | `kurumsal_kb` | `%80.5` | `IT: %76.3` / `Sohbet: %28.9` | `E-Posta / Ofis Uygulamaları` | `0` | — | `96.1 ms` | **GEÇTİ** |
| **2** | Ekran bir anda masmavi oldu, garip kodlar çıktı kapandı | `kurumsal_kb` | `%55.0` | `IT: %58.3` / `Sohbet: %28.1` | `İşletim Sistemi / İmaj + Donanım` | `0` | — | `111.0 ms` | **GEÇTİ** |
| **3** | internet yok | `kurumsal_kb` | `%54.5` | `IT: %63.5` / `Sohbet: %41.1` | `Ağ / İnternet / VPN + Ağ Yazıcısı` | `0` | — | `123.5 ms` | **GEÇTİ** |
| **4** | Hem VPN kopuyor hem de yazıcıdan çıktı alamıyorum | `kurumsal_kb` | `%61.4` | `IT: %66.6` / `Sohbet: %20.1` | `Ağ / İnternet / VPN + Ağ Yazıcısı` | `0` | — | `91.7 ms` | **GEÇTİ** |
| **5** | kanka pcden ses gelmiyo kulaklik takili ama tik yok | `hibrit_web` | `%42.5` | `IT: %63.5` / `Sohbet: %28.5` | `Genel IT Destek (Katalog Dışı)` | `3` | `[TR \| DDGS (yahoo)]` *Çözüldü: Kulaklık PC'ye bağlı ama ses gelmiyor \| Technopat Sosyal* (**`%64.1`**) | `2543.8 ms` | **GEÇTİ** |
| **6** | Docker konteyneri port 8080 zaten kullaniliyor hatasi veriyor | `hibrit_web` | `%38.2` | `IT: %85.9` / `Sohbet: %20.9` | `Genel IT Destek (Katalog Dışı)` | `3` | `[EN \| DDGS (bing)]` *Getting Port 8080 was already in use error from docker-compose* (**`%74.4`**) | `2207.3 ms` | **GEÇTİ** |
| **7** | Bugün hava nasıl olacak, dışarı çıkayım mı? | `kapsam_disi` | `%23.9` | `IT: %26.7` / `Sohbet: %92.4` | `IT Kapsamı Dışı` | `0` | — (Engellendi) | `59.9 ms` | **GEÇTİ** |

---

## 4. 14 Senaryoluk Otomatik Katalog Testi (`tests/test_senaryolari.json`, `esik: 52.0`, `tekrar_esigi: 65.0`)

- **Genel Başarı:** **13/14 GEÇTİ (`%92.9`)**, `1` KALDI (`T08`)
- **Parafraz Grubu (`T04`–`T07`):** **4/4 (`%100.0`)** *(TF-IDF'in `%10.8` ile kaldığı `T06` BİLGE ile `%59.8` geçti)*
- **Tekrarlayan Arıza (`T10`–`T11`):** **2/2 (`%100.0`)**
- **Konu Dışı Engelleme (`T12`–`T13`):** **2/2 (`%100.0`)** (`T12: %26.5`, `T13: %24.2`)
- **Sınır / Boş Girdi (`T14`):** **GEÇTİ (`HTTP 400`)**
- **Ortalama Gecikme (`HTTP 200`, 13 test):** `319.5 ms` *(yalnızca yerel GPU sorguları — `T08` web araması hariç 12 test ortalaması: **`87.3 ms`**)*

| Test ID | Grup | HTTP | Karar | Karar Modu | Skor (%) | Ham Kosinüs | Tahmini Kategori / Ekip | Klasik | Tekrar | Gecikme | Sonuç |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T01 | Doğrudan / Temiz | 200 | `eslesme_bulundu` | `kurumsal_kb` | `%85.8` | `0.8576` | Donanım | 1 | Hayır | `166.9 ms` | **GEÇTİ** |
| T02 | Doğrudan / Temiz | 200 | `eslesme_bulundu` | `kurumsal_kb` | `%75.2` | `0.7515` | İşletim Sistemi / İmaj | 1 | Hayır | `103.5 ms` | **GEÇTİ** |
| T03 | Doğrudan / Temiz | 200 | `eslesme_bulundu` | `kurumsal_kb` | `%83.4` | `0.8342` | Ağ Yazıcısı | 1 | Hayır | `106.1 ms` | **GEÇTİ** |
| T04 | Günlük Dil / Parafraz | 200 | `eslesme_bulundu` | `kurumsal_kb` | `%60.5` | `0.6047` | E-İmza / Sertifika | 0 | Evet | `107.0 ms` | **GEÇTİ** |
| T05 | Günlük Dil / Parafraz | 200 | `eslesme_bulundu` | `kurumsal_kb` | `%58.5` | `0.5850` | CCTV / Kamera | 0 | Hayır | `86.7 ms` | **GEÇTİ** |
| T06 | Günlük Dil / Parafraz | 200 | `eslesme_bulundu` | `kurumsal_kb` | `%59.8` | `0.5980` | Donanım | 0 | Evet | `85.2 ms` | **GEÇTİ** |
| T07 | Günlük Dil / Parafraz | 200 | `eslesme_bulundu` | `kurumsal_kb` | `%65.8` | `0.6584` | İşletim Sistemi / İmaj | 0 | Hayır | `84.7 ms` | **GEÇTİ** |
| T08 | Yazım Hatalı / Günlük | 200 | `dusuk_guven_teknisyene_aktar` | `hibrit_web` | `%41.4` | `0.4141` | Genel IT Destek (Katalog Dışı) | 0 | Hayır | `3106.4 ms` | KALDI *(eşik `%52.0` altında)* |
| T09 | Yazım Hatalı / Günlük | 200 | `eslesme_bulundu` | `kurumsal_kb` | `%57.2` | `0.5719` | Ağ Yazıcısı | 0 | Hayır | `57.4 ms` | **GEÇTİ** |
| T10 | Tekrarlayan Arıza | 200 | `eslesme_bulundu` | `kurumsal_kb` | `%74.4` | `0.7445` | Ağ Yazıcısı | 0 | Evet | `58.3 ms` | **GEÇTİ** |
| T11 | Tekrarlayan Arıza | 200 | `eslesme_bulundu` | `kurumsal_kb` | `%86.7` | `0.8674` | E-İmza / Sertifika | 1 | Evet | `56.2 ms` | **GEÇTİ** |
| T12 | Konu Dışı / Düşük Güven | 200 | `dusuk_guven_teknisyene_aktar` | `kapsam_disi` | `%26.5` | `-` | IT Kapsamı Dışı | 0 | Hayır | `55.4 ms` | **GEÇTİ** |
| T13 | Konu Dışı / Düşük Güven | 200 | `dusuk_guven_teknisyene_aktar` | `kapsam_disi` | `%24.2` | `-` | IT Kapsamı Dışı | 0 | Hayır | `79.7 ms` | **GEÇTİ** |
| T14 | Sınır / Boş Girdi | 400 | `-` | `-` | `-` | `-` | `-` | `-` | `-` | `282.8 ms` | **GEÇTİ** |

---

## 5. Değerlendirme Özeti

1. **Dürüst Ekip Yönlendirmesi:** Katalog dışı teknik sorgular (`#5` kulaklık/ses ve `#6` Docker port 8080) yerel `%52.0` eşiğinin altında kaldığında alakasız bir kategoriye zorlanmadan `Genel IT Destek (Katalog Dışı)` olarak işaretlendi ve canlı web sonuçlarıyla desteklendi.
2. **Türkçe ve Çapraz Dilli Web Sıralaması:** `#5` sorgusunda Türkçe Technopat Sosyal çözümü (`[TR]`, `%64.1`), `#6` sorgusunda İngilizce StackOverflow çözümü (`[EN]`, `%74.4`) ilk sıraya yerleşti.
3. **Eşik Dengesi (`T08`):** Ağır yazım bozukluklu `T08` (`%41.4`) varsayılan `%52.0` eşiğinin altında kalarak güvenli biçimde `hibrit_web` + `Genel IT Destek (Katalog Dışı)` akışına düştü; `T12` (`%26.5`) ve `T13` (`%24.2`) konu dışı tavanının belirgin şekilde üzerinde olduğu için kullanıcı gerektiğinde arayüz kaydırıcısından eşiği düşürebilir.
