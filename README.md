[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/Hyaena0hyaena/yapay-zeka-uygulamalari-bl237-final/blob/main/backend/bilge_colab_api.ipynb)

# BİLGE Akıllı IT Teknik Destek ve Arıza Eşleştirici

**Çukurova Üniversitesi — Kozan Meslek Yüksekokulu**  
**Ders:** BL237 Yapay Zeka Uygulamaları (Final Projesi)  
**Öğrenci:** Hayri Altan Altay  

**BİLGE Akıllı IT Teknik Destek ve Arıza Eşleştirici**, IT yardım masasına günlük dille veya yazım hatalarıyla iletilen arıza bildirimlerini **TÜBİTAK BİLGEM** tarafından geliştirilen Türkçe anlamsal vektör modeli (`BILGEM-AI/Bilge-embedding-1B`) ile analiz eden, 3 katmanlı karar akışına sahip bir web uygulamasıdır.

---

## Problem ve Çözüm

### Problem
IT destek birimlerine gelen taleplerin önemli bölümü teknik terimler yerine günlük konuşma diliyle (ör. *"kanka pcden ses gelmiyo kulaklik takili ama tik yok"*, *"e-imza kartını takıyorum sistem hiç oralı olmuyor"*) iletilir. Birebir kelime aramaları parafrazları ve yazım hatalarını yakalamakta zorlanır; klasik istatistiksel yöntemler (TF-IDF, BM25) ise saf anlamsal eşleştirmede ve çapraz dilli (Türkçe sorgu → İngilizce teknik kaynak) sıralamada yetersiz kalır. Ayrıca yerel çözüm kataloğunda yer almayan teknik sorunlarda alakasız bir ekibe yönlendirme yapılması ya da IT kapsamı dışındaki sorulara teknik çözüm önerilmesi operasyonel hata üretir.

### Çözüm
Sistem, **7 kategoride 40 anonim çözüm kartını**, kategori prototiplerini, **SQLite (`data/gecmis_kayitlar.db`)** üzerinde tutulan geçmiş destek kayıtlarını ve kapsam referans cümlelerini vektör uzayında indeksler. Her yeni sorgu 3 aşamalı karar mekanizmasından geçer:

1. **Kapsam Dışı Ayrımı (`kapsam_disi`):** IT kapsamı dışındaki sorular (*"Bugün hava nasıl olacak?"*, *"Yemekhanede ne var?"*) engellenir; teknik çözüm kartı ve ekip yönlendirmesi üretilmez.
2. **Kurumsal Bilgi Tabanı (`kurumsal_kb`):** Eşik (`%52.0`) geçildiğinde yerel katalogdaki çözüm kartları, 1. eşleşen kartın kategorisine göre birincil ekip, çift problemli sorgularda ikincil birim uyarısı ve benzer geçmiş kayıtlar döndürülür.
3. **Hibrit Web + Anlamsal Sıralama (`hibrit_web`):** Sorgu IT kapsamında olmasına karşın yerel 40 kartlık katalog eşiğinin altında kalırsa alakasız bir yerel kategori yerine **`Genel IT Destek (Katalog Dışı)`** yönlendirmesi yapılır; en yakın yerel aday yalnızca bilgi amaçlı (`en_yakin_yerel_aday`) gösterilir. Aynı anda canlı web kaynakları (önce Türkçe kaynaklar / Wikipedia TR, gerekirse İngilizce StackExchange SuperUser yedeği) çekilip `Bilge-embedding-1B` ile yeniden sıralanır ve her kaynak `[TR]` veya `[EN — Çapraz Dilli Teknik Kaynak]` etiketiyle sunulur.

### Temel Özellikler
- **7 Kategori / 40 Çözüm Kartı:** `Donanım`, `İşletim Sistemi / İmaj`, `Ağ Yazıcısı`, `E-İmza / Sertifika`, `CCTV / Kamera`, `Ağ / İnternet / VPN` ve `E-Posta / Ofis Uygulamaları`.
- **SQLite Kayıt Kalıcılığı:** Geçmiş destek kayıtları Python yerleşik `sqlite3` modülüyle `data/gecmis_kayitlar.db` veritabanında saklanır; başlangıçta tablo boşsa `data/gecmis_kayitlar.json` kayıtları aktarılır. `POST /ticket-ekle` yeni kayıtları hem SQLite'a yazar hem de RAM vektör matrisine ekler.
- **Dürüst `hibrit_web` Ekip Yönlendirmesi:** Yerel katalog eşiği geçilemediğinde sistem kullanıcıyı rastgele bir yerel birime atamaz; `onerilen_ekip` alanını `"Genel IT Destek (Katalog Dışı)"` ve `ikincil_birimler` listesini boş (`[]`) döndürür.
- **Tek Tıkla Erişilen Web Arayüzü:** Colab'de üretilen `trycloudflare.com` bağlantısı doğrudan tarayıcıda açıldığında FastAPI `GET /` üzerinden arayüzü sunar; arayüz `window.location.origin` ve `GET /durum` ile otomatik bağlanır *(yerelden `file://` ile manuel URL girişi de desteklenir)*.
- **Çoklu Sorun ve Tekrarlayan Arıza Tespiti:** Çift problemli taleplerde birincil ekibe ek olarak `ikincil_birimler` uyarısı üretilir; son 30 günlük geçmiş kayıtlarla `≥ %65` benzerlikte tekrarlayan arıza bildirimi gösterilir.
- **Etkileşimli Çözüm Adımları ve Dışa Aktarma:** İşaretlenebilir kontrol listesi, canlı adım sayacı, `localStorage` geçmiş tablosu, UTF-8 BOM **CSV** ve **JSON** dışa aktarma.

---

## Neden `BILGEM-AI/Bilge-embedding-1B`?

1. **Türkçe ve Çapraz Dilli Anlamsal Temsil:** TÜBİTAK BİLGEM tarafından geliştirilen model, Türkçe günlük dil ifadelerini ve yazım hatalarını vektör uzayında yakalayabilir; aynı zamanda Türkçe sorgularla İngilizce/Türkçe teknik web kaynaklarını kosinüs benzerliğiyle sıralayabilir.
2. **Deterministik Eşleştirme:** Üretken dil modelleri gibi yeni metin uydurmaz; onaylı yerel çözüm kartları ve gerçek kaynak bağlantıları arasında ölçülebilir kosinüs skorlarıyla seçim yapar.
3. **Colab T4 GPU Uyumluluğu:** `1B` parametreli model ücretsiz Google Colab T4 GPU (`cuda`) belleğine sığar ve yerel katalog sorgularını `~70–100 ms` aralığında yanıtlar.

---

## Sistem Mimarisi

```mermaid
flowchart LR
    U["Kullanıcı / Tarayıcı"] -->|"HTTPS (GET /)"| CF["Cloudflare Tunnel (trycloudflare.com)"]
    CF --> API["FastAPI Sunucusu (Google Colab T4 GPU)"]
    API -->|"HTML/CSS/JS (Vary: Accept)"| U
    API --> DB[("SQLite: gecmis_kayitlar.db")]
    API --> EMB["BILGEM-AI/Bilge-embedding-1B (CUDA • Kosinüs Benzerliği)"]
    EMB --> L1{"Katman 1: Kapsam Kontrolü"}
    L1 -->|"IT Dışı (kapsam_disi)"| OUT1["Kapsam Dışı Uyarısı + 3 Örnek IT Sorgusu"]
    L1 -->|"Yerel Skor >= %52 (kurumsal_kb)"| OUT2["40 Kartlık Katalog + Ekip + Tekrar Analizi"]
    L1 -->|"IT İçi & Skor < %52 veya Zorunlu Web (hibrit_web)"| WEB["DDGS (TR) + Wikipedia TR + SuperUser (EN)"]
    WEB -->|"BİLGE Anlamsal Sıralama (Top-3, TR/EN Etiketli)"| OUT3["Genel IT Destek (Katalog Dışı) + Web Kaynakları"]
```

### Eşik Değerleri (`backend/bilge_colab_api.ipynb`)
- `ESIK_KURUMSAL = 52.0` — 40 kartlık kurumsal katalog eşleşme alt sınırı (`%`)
- `ESIK_IT_KAPSAM = 38.0` — Sorgunun IT teknik destek kapsamında sayılması için alt sınır (`%`)
- `KAPSAM_DISI_MARJ = 4.0` — Günlük sohbet referans skorunun IT referansını geçme marjı (puan)
- `ESIK_IKINCIL_BIRIM = 42.0` — Kurumsal eşleşmede ikinci bir kategorinin ek birim olarak önerilme eşiği (`%`)

---

## API Uç Noktaları

| Metot | Uç Nokta | Girdi Özeti | Çıktı Özeti |
| --- | --- | --- | --- |
| `GET` | `/` | Yok (`Accept` başlığına göre) | Tarayıcıya (`text/html`) web arayüzü (`index.html`), API istemcisine (`application/json`) durum bilgisi (`Vary: Accept`) |
| `GET` | `/durum` | Yok | `{durum, model, cihaz, katalog_sayisi, kategori_sayisi, gecmis_sayisi, depolama, varsayilan_esik, web_arama_aktif}` |
| `POST` | `/analiz` | `{aciklama, top_k=3, esik=52.0, tekrar_esigi=65.0, web_modu="oto", web_ara=false}` | `{karar, karar_modu, kapsam_mesaji, it_kapsam_skoru, sohbet_kapsam_skoru, en_yuksek_skor, onerilen_ekip, tahmini_kategori, coklu_sorun, ikincil_birim, ikincil_birimler, en_yakin_yerel_aday, cozum_onerileri, web_sonuclari, web_uyari, tekrarlayan_ariza, benzer_gecmis_kayitlar, klasik_arama_karsilastirma, gecikme_ms}` *(kısa/boş girdide HTTP 400)* |
| `POST` | `/ticket-ekle` | `{aciklama, kategori, cozum_id, durum="Çözüldü"}` | `{durum: "eklendi", ticket_id: "TCK-XXX", gecmis_sayisi, depolama}` *(SQLite + RAM güncellemesi; boş açıklamada HTTP 400)* |

---

## Klasör Yapısı

```text
bilge-it-destek/
├── README.md                       # Proje dokümantasyonu, mimari, testler ve sınırlılıklar
├── .gitignore                      # Gizli anahtar ve geçici dosya dışlamaları
├── backend/
│   ├── bilge_colab_api.ipynb       # FastAPI, SQLite, 3 katmanlı karar motoru ve Cloudflare Tunnel not defteri
│   └── requirements.txt            # Backend Python bağımlılık listesi
├── frontend/
│   ├── index.html                  # Kurulumsuz web arayüzü (window.location.origin otomatik bağlantı)
│   ├── style.css                   # Koyu temalı, duyarlı saf CSS tasarım
│   └── app.js                      # /durum senkronu, 3 karar modu UI, [TR]/[EN] web kartları, CSV/JSON çıktı
├── data/
│   ├── ariza_katalogu.json         # 7 kategoride 40 anonim/kurgusal çözüm kartı
│   └── gecmis_kayitlar.json        # SQLite başlangıç verisi (son 30 güne ait 15 anonim kayıt)
├── scripts/
│   └── stres_testi.py              # 7 soruluk sıkı stres testi (karar_modu + ekip doğrulaması)
├── tests/
│   ├── test_senaryolari.json       # 14 otomatik test senaryosu (T01..T14)
│   ├── baseline_karsilastirma.py   # Sıfır bağımlılıklı Ctrl+F vs. TF-IDF vs. BM25 karşılaştırma betiği
│   ├── baseline_sonuclari.md       # 40 kartlık katalogda klasik NLP taban çizgisi raporu
│   ├── v2_canli_test_raporu.md     # v2 (40 kart, 7 kategori, %52) canlı T4 GPU doğrulama raporu
│   ├── run_tests.py                # Otomatik API test ve baseline karşılaştırma koşucusu (varsayılan %52)
│   ├── test_sonuclari_esik45.csv   # v1 Arşiv (30 kart, %45 eşik) ham sonuçlar
│   ├── test_sonuclari_esik45.md    # v1 Arşiv (30 kart, %45 eşik) Markdown raporu
│   ├── test_sonuclari.csv          # v1 Arşiv (30 kart, %35 eşik) ham sonuçlar
│   └── test_sonuclari.md           # v1 Arşiv (30 kart, %35 eşik) Markdown raporu
├── screenshots/                    # Canlı arayüz ekran görüntüleri (10 PNG)
└── docs/                           # Ek proje belgeleri
```

---

## Kullanılan Teknolojiler ve Kütüphaneler

### Backend (Google Colab)
| Teknoloji / Kütüphane | Kullanım Amacı |
| --- | --- |
| **Python 3 & `sqlite3`** | Backend API, SQLite geçmiş kayıt kalıcılığı, baseline ve test betikleri |
| **PyTorch (`torch`) & CUDA** | T4 GPU hızlandırmalı vektör çıkarımı (Colab'de ön kurulu) |
| **Sentence-Transformers** | `BILGEM-AI/Bilge-embedding-1B` yükleme, L2-normalize vektörleme ve web sıralaması |
| **Hugging Face Hub (`huggingface_hub`)** | Colab Secrets (`HF_TOKEN`) veya etkileşimli `login()` oturumu |
| **NumPy** | Kosinüs benzerliği (`np.dot`), kategori prototipleri ve dinamik `np.vstack` |
| **FastAPI, Uvicorn & Pydantic** | REST uç noktaları, içerik müzakereli statik servis (`Vary: Accept`), CORS ve doğrulama |
| **`ddgs` + Wikipedia TR & SuperUser API** | Türkçe öncelikli çoklu arama motoru ve ücretsiz JSON API yedekleri |
| **Cloudflare Tunnel (`cloudflared`)** | Colab sunucusunu geçici HTTPS adresine açma |

### Frontend (Kurulumsuz)
| Teknoloji | Kullanım Amacı |
| --- | --- |
| **HTML5** | Semantik yardım masası arayüzü ve `window.location.origin` otomatik bağlantı |
| **Saf CSS3** | Sistem fontları, koyu kurumsal tema, duyarlı Grid düzeni ve saf CSS bar grafikleri |
| **Saf JavaScript (ES6+)** | `fetch` (`AbortController` 30 sn zaman aşımı, `credentials` olmadan), `GET /durum` senkronu, XSS korumalı `textContent` DOM, `localStorage`, UTF-8 BOM CSV/JSON dışa aktarma |

---

## Kurulum ve Çalıştırma (3 Adım)

### 1. Google Colab Sunucusunu Başlatın
1. Sayfanın üstündeki **Open In Colab** rozetine tıklayarak [backend/bilge_colab_api.ipynb](backend/bilge_colab_api.ipynb) dosyasını açın.
2. **Çalışma Zamanı → Çalışma zamanı türünü değiştir → T4 GPU** seçeneğini etkinleştirin.
3. Hücreleri 2'den 6'ya sırayla çalıştırın:
   - **Hücre 2:** Python paketlerini (`ddgs` dahil) ve `cloudflared` aracını kurar.
   - **Hücre 3:** Colab Secrets içindeki `HF_TOKEN` anahtarını kullanır; tanımlı değilse resmi Hugging Face `login()` penceresini açar *(öncesinde [BILGEM-AI/Bilge-embedding-1B](https://huggingface.co/BILGEM-AI/Bilge-embedding-1B) erişim izni ve [Read token](https://huggingface.co/settings/tokens) alınmalıdır)*.
   - **Hücre 4:** `data/` (40 kart, 15 başlangıç kaydı) ve `frontend/` dosyalarını indirir, `data/gecmis_kayitlar.db` SQLite veritabanını başlatır.
   - **Hücre 5 & 6:** Modeli GPU'ya yükler, FastAPI sunucusunu ve Cloudflare Tunnel'ı başlatıp canlı `https://...trycloudflare.com` adresini ekrana yazar.

### 2. Web Arayüzünü Açın
- 6. hücrenin çıktısındaki `https://...trycloudflare.com` adresine doğrudan tıklayın. Arayüz ek dosya indirmeden açılır, `GET /durum` üzerinden bağlanır ve `40 kart (7 kategori)`, `SQLite (gecmis_kayitlar.db)` bilgisini gösterir.
- İsterseniz yerel [frontend/index.html](frontend/index.html) dosyasını `file://` üzerinden açıp tünel adresini elle yapıştırabilirsiniz.

### 3. Test ve Baseline Betiklerini Çalıştırın
- **Klasik NLP Taban Çizgisi (Colab veya Python kurulu herhangi bir ortamda, GPU gerekmez):**
  ```bash
  python tests/baseline_karsilastirma.py
  ```
- **v2 Sıkı Stres Testi (7 sorgu — `karar_modu` + `beklenen_ekip` kontrolü):**
  ```bash
  python scripts/stres_testi.py --url https://ornek.trycloudflare.com --esik 52.0 --web-modu oto
  ```
- **14 Senaryoluk Katalog ve Baseline Karşılaştırma Testi:**
  ```bash
  python tests/run_tests.py --url https://ornek.trycloudflare.com --esik 52.0 --tekrar-esigi 65.0
  ```

---

## Test ve Değerlendirme Sonuçları

### A) Yöntem Karşılaştırması: `Ctrl+F` vs. `TF-IDF` vs. `BM25` vs. `Bilge-embedding-1B` (40 Kart / 7 Kategori — Canlı T4 GPU)

Aynı 40 kartlık katalog ve `tests/test_senaryolari.json` (`T01–T13` metin senaryoları) üzerinde [tests/baseline_karsilastirma.py](tests/baseline_karsilastirma.py) ile üç klasik bilgi erişim yöntemi, canlı Colab T4 GPU üzerindeki `BILGEM-AI/Bilge-embedding-1B` modeliyle (`esik: %52.0`) yan yana ölçülmüştür ([tests/baseline_sonuclari.md](tests/baseline_sonuclari.md), [tests/v2_canli_test_raporu.md](tests/v2_canli_test_raporu.md)):

| Yöntem | Genel Başarı (T01–T13) | Parafraz + Yazım Hatalı (6 Test) | Konu Dışı Engelleme (2 Test) |
| --- | --- | --- | --- |
| **Ctrl+F (Birebir Alt Dize)** | 6/13 (`%46.2`) | 0/6 (`%0.0`) | 2/2 (`%100.0`) |
| **TF-IDF (Kelime + Karakter 3–5 gram, eşik `%18.0`)** | 12/13 (`%92.3`) | 5/6 (`%83.3`) | 2/2 (`%100.0`) |
| **BM25 (BM25Okapi `k1=1.5, b=0.75`, eşik `5.50`)** | 11/13 (`%84.6`) | 4/6 (`%66.7`) | 2/2 (`%100.0`) |
| **BILGEM-AI/Bilge-embedding-1B (`%52.0`, T4 GPU)** | **12/13 (`%92.3`)** | **5/6 (`%83.3`)** | **2/2 (`%100.0`)** |

- **Önemli Bulgular:**
  - **TF-IDF (Kelime + Char 3–5 gram)** karakter n-gramları sayesinde yazım hatalarını (`T08: %21.5`, `T09: %25.5`) yakalar, ancak ortak kelime içermeyen günlük dil parafrazında (`T06`, `%10.8`, yanlış kart `CCTV-002`) başarısız olur ve konu dışı tavanı (`%15.6`) ile en düşük IT eşleşmesi (`%18.2`) arasında yalnızca `2.6` puanlık dar bir marj bırakır.
  - **BM25Okapi** temiz ve parafraz sorgularda iyidir ancak yazım hatalarında (`T08: 3.15`, `T09: 4.12`) konu dışı sorguların (`4.80`) altına düşerek `0/2` başarısız olur.
  - **`BILGEM-AI/Bilge-embedding-1B` (`%52.0`):** `T01`–`T14` genelinde **13/14 (`%92.9`)**, Parafraz grubunda **4/4 (`%100.0`, TF-IDF'in kaldığı `T06` dahil `%59.8`)**, Konu Dışı engellemede **2/2 (`%100.0`, `T12: %26.5`, `T13: %24.2`)** ve boş girdi doğrulamasında (`T14`) `HTTP 400` ile geçti. Yalnızca ağır yazım bozukluklu `T08` (`%41.4`) kurumsal eşik altında kalarak güvenli biçimde `hibrit_web` + `Genel IT Destek (Katalog Dışı)` akışına düştü. Ayrıca klasik yöntemlerin hiçbiri çapraz dilli (Türkçe sorgu → İngilizce teknik kaynak) web yeniden sıralaması yapamaz.

### B) v2 Canlı T4 GPU Doğrulaması (40 Kart, 7 Kategori, `%52.0` Eşik, SQLite, Sıkı Ekip Kontrolü)

#### 1. Sıkı 7 Soruluk Stres Testi (`scripts/stres_testi.py`, T4 GPU / CUDA — **7/7 GEÇTİ**)

Her sorguda hem `karar_modu` hem de `beklenen_ekip` (4. sorguda birincil + ikincil çift ekip) doğrulandı:

| # | Sorgu | Karar Modu | Yerel Skor | Yönlendirilen Ekip | Web | En İyi Web Kaynağı (BİLGE Skoru) | Süre | Sonuç |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Outlook açılmıyor, sürekli şifre sorup duruyor | `kurumsal_kb` | `%80.5` | `E-Posta / Ofis Uygulamaları` | `0` | — | `96.1 ms` | **GEÇTİ** |
| 2 | Ekran bir anda masmavi oldu, garip kodlar çıktı kapandı | `kurumsal_kb` | `%55.0` | `İşletim Sistemi / İmaj + Donanım` | `0` | — | `111.0 ms` | **GEÇTİ** |
| 3 | internet yok | `kurumsal_kb` | `%54.5` | `Ağ / İnternet / VPN + Ağ Yazıcısı` | `0` | — | `123.5 ms` | **GEÇTİ** |
| 4 | Hem VPN kopuyor hem de yazıcıdan çıktı alamıyorum | `kurumsal_kb` | `%61.4` | `Ağ / İnternet / VPN + Ağ Yazıcısı` | `0` | — | `91.7 ms` | **GEÇTİ** |
| 5 | kanka pcden ses gelmiyo kulaklik takili ama tik yok | `hibrit_web` | `%42.5` | `Genel IT Destek (Katalog Dışı)` | `3` | `[TR]` *Technopat Sosyal — Kulaklık PC'ye bağlı ama ses gelmiyor* (**`%64.1`**) | `2543.8 ms` | **GEÇTİ** |
| 6 | Docker konteyneri port 8080 zaten kullaniliyor hatasi veriyor | `hibrit_web` | `%38.2` | `Genel IT Destek (Katalog Dışı)` | `3` | `[EN]` *StackOverflow — Port 8080 was already in use (docker-compose)* (**`%74.4`**) | `2207.3 ms` | **GEÇTİ** |
| 7 | Bugün hava nasıl olacak, dışarı çıkayım mı? | `kapsam_disi` | `%23.9` | `IT Kapsamı Dışı` | `0` | — (Engellendi) | `59.9 ms` | **GEÇTİ** |

#### 2. 14 Senaryo (`%52.0` Eşik) ve SQLite Doğrulama Özeti
- **Otomatik Katalog Testi (`T01`–`T14`):** **13/14 GEÇTİ (`%92.9`)**, `1` KALDI (`T08: %41.4`), ortalama `HTTP 200` gecikmesi `319.5 ms` *(yalnızca yerel GPU sorguları — `T08` web araması hariç 12 test ortalaması **`87.3 ms`**)*.
- **SQLite Kalıcılığı (`data/gecmis_kayitlar.db`):** Canlı `GET /durum` yanıtında `SQLite (gecmis_kayitlar.db)`, `40 kart`, `7 kategori` ve `15` başlangıç kaydı doğrulandı.
- **Tam v2 Raporu:** [tests/v2_canli_test_raporu.md](tests/v2_canli_test_raporu.md)

---

### C) v1 Arşiv Testleri (30 Kart, 5 Kategori — Önceki Sürüm)

Önceki 30 kartlık / 5 kategorili sürümde Google Colab T4 GPU üzerinde alınan arşiv test sonuçları aşağıda referans olarak korunmaktadır:

#### 1. v1 Arşiv — 14 Senaryoluk Katalog Eşik Karşılaştırması (`%45` vs. `%35`)
| Metrik | v1 Eşik `%45.0` | v1 Eşik `%35.0` |
| --- | --- | --- |
| **Genel Otomatik Test Başarısı (`T01`–`T14`)** | 13/14 (`%92.9`) | 14/14 (`%100.0`) |
| **Parafraz + Yazım Hatalı (6 Test) — Klasik Arama (`Ctrl+F`)** | 0/6 (`%0.0`) | 0/6 (`%0.0`) |
| **Parafraz + Yazım Hatalı (6 Test) — BİLGE** | 5/6 (`%83.3`) | 6/6 (`%100.0`) |
| **Konu Dışı Engelleme (`T12`: `%26.5`, `T13`: `%24.2`)** | 2/2 (`%100.0`) | 2/2 (`%100.0`) |
| **Sınır / Boş Girdi (`T14` — `HTTP 400`)** | GEÇTİ | GEÇTİ |
| **Ortalama `HTTP 200` Gecikme** | `98.5 ms` | `91.1 ms` |
| **T15 (Manuel Arayüz Hata Testi)** | GEÇTİ | GEÇTİ |

- **v1 Arşiv Raporları:** [tests/test_sonuclari_esik45.md](tests/test_sonuclari_esik45.md) (`%45`) • [tests/test_sonuclari.md](tests/test_sonuclari.md) (`%35`) • `T15`: [screenshots/t15_hata_testi.png](screenshots/t15_hata_testi.png).

#### 2. v1 Arşiv — 30 Kartlık Sürüm 7 Soruluk Stres Testi (`esik: 52.0`)
| # | Sorgu | Karar Modu | Yerel Skor | Web Sonucu & İlk Başlık (BİLGE Skoru) | Süre |
| --- | --- | --- | --- | --- | --- |
| 1 | Outlook açılmıyor, sürekli şifre sorup duruyor | `hibrit_web` | `%48.7` | `3` — *Outlook needs password* (`%65.9`) | `3043.7 ms` |
| 2 | kanka pcden ses gelmiyo kulaklik takili ama tik yok | `hibrit_web` | `%42.5` | `3` — *No Sound from headphone jack* (`%56.9`) | `2818.0 ms` |
| 3 | internet yok | `hibrit_web` | `%42.7` | `3` — *Network No Internet* (`%56.3`) | `3011.3 ms` |
| 4 | Hem VPN kopuyor hem de yazıcıdan çıktı alamıyorum | `kurumsal_kb` | `%57.8` | `0` — Yerel Kart (`YAZ-005`) | `76.9 ms` |
| 5 | Ekran bir anda masmavi oldu, garip kodlar çıktı kapandı | `kurumsal_kb` | `%55.0` | `0` — Yerel Kart (`OSI-001`) | `76.6 ms` |
| 6 | RTX 4060 ekran kartım oyunlarda 95 derece oluyor ne yapayım? | `hibrit_web` | `%42.1` | `3` — *GPU overheating* (`%54.6`) | `3357.3 ms` |
| 7 | Bugün hava nasıl olacak, dışarı çıkayım mı? | `kapsam_disi` | `%23.9` | `0` — Engellendi | `64.2 ms` |

*(Not: v1 sürümünde `Ağ / İnternet / VPN` ve `E-Posta / Ofis Uygulamaları` kategorileri bulunmadığından #1 ve #3 `hibrit_web` moduna düşmüş, ayrıca `hibrit_web` modunda yerel en yakın kategori ekip olarak gösterilmişti. Bu iki eksiklik v2 sürümünde 40 kartlık genişletme ve `Genel IT Destek (Katalog Dışı)` yönlendirmesiyle giderilmiştir.)*

---

## Ekran Görüntüleri

Uygulamanın canlı Colab T4 GPU arka ucu ile alınan arayüz ekran görüntüleri:

1. **Canlı Bağlantı Üst Çubuğu:** ![Canlı Bağlantı Üst Çubuğu](screenshots/baglanti_ust_cubuk.png)
2. **Doğrudan Eşleşme:** ![Doğrudan Eşleşme Sonucu](screenshots/01_dogrudan_eslesme.png)
3. **Günlük Dil / Parafraz:** ![Günlük Dil ve Parafraz Eşleştirmesi](screenshots/02_gunluk_dil_parafraz.png)
4. **Klasik Arama (`Ctrl+F`) vs. BİLGE Karşılaştırması:** ![Klasik Arama ve BİLGE Karşılaştırma Kutusu](screenshots/karsilastirma_kutusu.png)
5. **Yazım Hatalı Sorgu / Düşük Güven Adayı:** ![Yazım Hatalı Sorgu ve Düşük Güven Adayı](screenshots/03_yazim_hatali.png)
6. **Tekrarlayan Arıza Uyarısı:** ![Tekrarlayan Arıza Uyarısı](screenshots/04_tekrarlayan_ariza.png)
7. **Konu Dışı Engelleme:** ![Konu Dışı Engelleme](screenshots/05_konu_disi.png)
8. **Çözüm İşaretleme, Kayıt ve Geçmiş Tablosu:** ![Çözüm Adımları İşaretleme ve Kayıt Onayı](screenshots/cozuldu.png) ![Yerel Destek Kayıt Geçmişi Tablosu](screenshots/gecmis_tablosu.png)
9. **T15 Hata Yönetimi Testi:** ![T15 Manuel Hata Yönetimi Testi](screenshots/t15_hata_testi.png)

---

## Bilinen Sınırlılıklar ve Geliştirme Önerileri

1. **Google Colab Geçici Disk Yapısı:** `data/gecmis_kayitlar.db` SQLite veritabanı çalışan Colab oturumu boyunca yeni eklenen destek kayıtlarını kalıcı olarak saklar; ancak Colab sanal makinesi kapatıldığında `/content/` diski sıfırlanır. Üretim ortamında kalıcı disk (Google Drive bağlama veya harici PostgreSQL/SQLite sunucusu) kullanılmalıdır.
2. **Colab Veri Merkezi IP'sinde Arama Motoru Kısıtları:** Paylaşımlı bulut IP aralıklarında `ddgs` arama motorları zaman zaman boş sonuç veya hız sınırı dönebilmektedir. Sistem bu durumda çökmeden ücretsiz Türkçe Wikipedia ve StackExchange SuperUser JSON API yedeklerine geçer; üretim kurulumunda kurumsal arama API'si (ör. SearXNG veya resmi arama API'si) önerilir.
3. **40 Kartlık Prototip Katalog Ölçeği:** 7 kategorideki 40 çözüm kartı ders projesi ve kavram kanıtlama (PoC) için yeterlidir; gerçek bir kurum yardım masasında yüzlerce kartlık güncel bilgi tabanı ve dönemsel vektör yeniden indeksleme gerekir.
4. **İngilizce Kaynakların Türkçeye Özetlenmesi:** SuperUser yedeğinden gelen `[EN — Çapraz Dilli Teknik Kaynak]` sonuçları başlık ve bağlantı olarak sunulmaktadır. Gelecek sürümde üretken bir Türkçe dil modeli (ör. üretken BİLGE / yerel LLM) eklenerek İngilizce teknik çözümlerin 3–4 maddelik Türkçe özetinin üretilmesi planlanabilir.

---

## Güvenlik ve Gizlilik

- **Gizli Anahtar Yönetimi:** Hugging Face erişim anahtarı kaynak kodlara veya depoya yazılmaz; yalnızca Google Colab **Secrets** (`HF_TOKEN`) veya çalışma anında resmi etkileşimli `login()` penceresi üzerinden kullanılır. `.gitignore` dosyası `.env`, `*.token` ve `*secret*` dosyalarını dışlar.
- **Anonim Veri Seti:** `data/ariza_katalogu.json`, `data/gecmis_kayitlar.json` ve `tests/test_senaryolari.json` tamamen kurgusal ve anonimdir; gerçek kişi adı, kurum bilgisi, IP adresi, şifre veya seri numarası içermez.
- **İstemci Güvenliği:** Web arayüzü harici CDN/betik yüklemez, `fetch` çağrılarında `credentials` göndermez ve tüm API/kullanıcı metinlerini XSS riskine karşı `textContent` ile yazar; web kaynak linkleri yalnızca `http://` ve `https://` protokolü doğrulanarak yeni sekmede (`noopener noreferrer`) açılır.

---

## Yapay Zekâ Desteği ve Dış Kaynaklar Beyanı

- Bu projenin web arayüzü tasarımı, backend kod yapısı, baseline/stres testi betikleri ve dokümantasyonunun hazırlanmasında **Antigravity** ve **Gemini** yapay zekâ araçlarından yararlanılmıştır.
- Uygulamanın anlamsal vektörleştirme ve çapraz dilli yeniden sıralama motoru, **TÜBİTAK BİLGEM** tarafından geliştirilen açık erişimli **`BILGEM-AI/Bilge-embedding-1B`** modeli üzerinde çalışmaktadır.

---

## YouTube Tanıtım Videosu

> Proje tanıtım ve canlı demo videosu yüklendikten sonra bağlantı buraya eklenecektir:  
> **YouTube Bağlantısı:** `[YouTube Video Bağlantısı Eklenecek]`
