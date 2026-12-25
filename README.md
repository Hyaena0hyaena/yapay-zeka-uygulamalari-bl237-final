[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/Hyaena0hyaena/yapay-zeka-uygulamalari-bl237-final/blob/main/backend/bilge_it_destek_colab.ipynb)
# BİLGE Akıllı IT Teknik Destek ve Arıza Eşleştirici

**Çukurova Üniversitesi — Kozan Meslek Yüksekokulu**  
**Ders:** BL237 Yapay Zeka Uygulamaları (Final Projesi)  
**Öğrenci:** Hayri Altan Altay  

**BİLGE Akıllı IT Teknik Destek ve Arıza Eşleştirici**, kurum içi IT yardım masasına günlük dille veya yazım hatalarıyla iletilen arıza bildirimlerini **TÜBİTAK BİLGEM** tarafından geliştirilen Türkçe anlamsal temsil modeli (`BILGEM-AI/Bilge-embedding-1B`) kullanarak teknik çözüm kataloğu ve geçmiş destek kayıtlarıyla eşleştiren uçtan uca bir web uygulamasıdır.

---

## Problem ve Çözüm

### Problem
IT teknik destek birimlerine gelen taleplerin büyük kısmı teknik terimler yerine günlük konuşma diliyle (ör. *"e-imza kartını takıyorum sistem hiç oralı olmuyor"*, *"koridordki kamra siyh ekrna düştü"*) iletilir. Klasik anahtar kelime (`Ctrl+F`) aramaları eş anlamlı ifadeleri, parafrazları ve yazım hatalarını yakalayamaz; aynı arızanın son günlerde tekrarlayıp tekrarlamadığı gözden kaçabilir.

### Çözüm
BİLGE, tüm teknik çözüm kartlarını, 5 ana kategori prototipini ve geçmiş destek kayıtlarını yüksek boyutlu vektör uzayında indeksler. Yeni bir arıza açıklaması geldiğinde kosinüs benzerliği ile en uygun çözüm kartlarını, tahmini kategoriyi, aciliyet düzeyini ve benzer geçmiş kayıtları milisaniyeler içinde sunar.

### Özgün Özellikler
- **Güven Eşiği Kilidi:** En yüksek benzerlik skoru belirlenen eşik değerinin (varsayılan `%45`) altında kalırsa sistem yanlış yönlendirme yapmaz; `dusuk_guven_teknisyene_aktar` kararı vererek kaydı teknisyene aktarır ve şeffaflık amacıyla en yakın adayı *"Düşük Güven Adayı"* etiketiyle gösterir.
- **Kategori Prototip Vektörleri:** 5 ana kategori (*Donanım*, *İşletim Sistemi / İmaj*, *Ağ Yazıcısı*, *E-İmza / Sertifika*, *CCTV / Kamera*) için o kategoriye ait kartların L2-normalize edilmiş ortalama prototip vektörleri hesaplanır ve tüm kategoriler için benzerlik dağılımı saf CSS bar grafiğiyle gösterilir.
- **Tekrarlayan Arıza Tespiti:** Gelen açıklama son 30 güne ait geçmiş kayıtlarla karşılaştırılır; tekrar eşiği (varsayılan `%65`) üzerindeki eşleşmeler turuncu uyarı kutusuyla listelenir. Ayrıca çözülen yeni kayıtlar `POST /ticket-ekle` ile anlık olarak vektör matrisine eklenebilir.
- **Klasik Arama (`Ctrl+F`) vs. BİLGE Karşılaştırması:** Her sorguda Türkçe büyük/küçük harf uyumlu klasik kelime araması da çalıştırılarak anlamsal eşleştirmenin farkı yan yana gösterilir.
- **Etkileşimli Çözüm Adımları:** Önerilen her kartta işaretlenebilir checkbox kontrol adımları ve canlı tamamlanma sayacı (`X/4 adım tamamlandı`) bulunur.
- **Yerel Geçmiş ve Dışa Aktarma:** Çözüldü veya teknisyene aktarıldı olarak işaretlenen kayıtlar tarayıcı `localStorage` üzerinde saklanır; Excel Türkçe karakter uyumlu UTF-8 BOM'lu **CSV** veya **JSON** formatında indirilebilir.

---

## Neden `BILGEM-AI/Bilge-embedding-1B`?

1. **Türkçe Odaklı Anlamsal Temsil:** TÜBİTAK BİLGEM tarafından geliştirilen model, Türkçe ek yapısını, günlük dil ifadelerini ve teknik kavram ilişkilerini yüksek doğrulukla temsil eder.
2. **Halüsinasyon Riskini Azaltan Deterministik Eşleştirme:** Üretken dil modellerinin (LLM) aksine uydurma çözüm adımı üretmez; yalnızca onaylı teknik çözüm kataloğundaki kartlar arasında kosinüs benzerliği ve güven eşiği kuralıyla seçim yapar.
3. **Colab T4 GPU Üzerinde Hızlı Çalışma:** `1B` parametreli mimarisi ücretsiz Google Colab T4 GPU belleğine rahatlıkla sığar ve tekil sorguları düşük gecikme (`ms`) ile yanıtlar.

---

## Sistem Mimarisi

```mermaid
flowchart LR
    U["Kullanıcı / IT Destek Personeli"] --> FE["Web Arayüzü (frontend/index.html)"]
    FE -->|"HTTPS (JSON / CORS)"| CF["Cloudflare HTTPS Tünel (trycloudflare.com)"]
    CF --> API["FastAPI Sunucusu (Google Colab)"]
    API --> EMB["BILGEM-AI/Bilge-embedding-1B & Kosinüs Benzerliği"]
    EMB --> DEC["Güven Eşiği Kararı & Tekrar Analizi"]
    DEC -->|"Çözüm Kartları / Kategori / Tekrar Uyarısı"| FE
    FE --> RES["Sonuç Ekranı & Yerel Kayıt Geçmişi (CSV/JSON)"]
```

---

## Klasör Yapısı

```text
bilge-it-destek/
├── README.md                     # Proje dokümantasyonu ve kurulum rehberi
├── .gitignore                    # Gizli anahtar ve geçici dosya dışlamaları
├── backend/
│   ├── bilge_colab_api.ipynb     # Google Colab FastAPI + BİLGE + Cloudflare Tunnel not defteri
│   └── requirements.txt          # Backend Python bağımlılık listesi
├── frontend/
│   ├── index.html                # Kurulum gerektirmeyen Türkçe yardım masası arayüzü
│   ├── style.css                 # Koyu temalı, duyarlı (responsive) saf CSS tasarım
│   └── app.js                    # API iletişimi, XSS korumalı DOM ve CSV/JSON dışa aktarma
├── data/
│   ├── ariza_katalogu.json       # 5 kategoride 30 anonim/kurgusal çözüm kartı
│   └── gecmis_kayitlar.json      # Son 30 güne ait 15 anonim destek kaydı
├── tests/
│   ├── test_senaryolari.json     # 14 farklı otomatik API test senaryosu (T01..T14)
│   ├── run_tests.py              # Standart kütüphaneli otomatik test ve rapor (CSV/MD) koşucusu
│   ├── test_sonuclari_esik45.csv # Varsayılan eşik (%45) ham test sonuçları (Excel uyumlu CSV)
│   ├── test_sonuclari_esik45.md  # Varsayılan eşik (%45) detaylı Markdown test raporu
│   ├── test_sonuclari.csv        # Kalibre eşik (%35) ham test sonuçları (Excel uyumlu CSV)
│   └── test_sonuclari.md         # Kalibre eşik (%35) detaylı Markdown test raporu
├── screenshots/
│   ├── baglanti_ust_cubuk.png    # Canlı bağlantı doğrulama üst çubuğu
│   ├── 01_dogrudan_eslesme.png   # Doğrudan eşleşme analiz ekranı
│   ├── 02_gunluk_dil_parafraz.png# Günlük dil / parafraz eşleştirme sonucu
│   ├── karsilastirma_kutusu.png  # Klasik Arama (Ctrl+F) vs. BİLGE karşılaştırma kutusu
│   ├── 03_yazim_hatali.png       # Yazım hatalı sorgu ve düşük güven adayı görünümü
│   ├── 04_tekrarlayan_ariza.png  # Tekrarlayan arıza uyarısı ve benzer geçmiş kayıtlar
│   ├── 05_konu_disi.png          # Konu dışı sorguda güven eşiği kilidi
│   ├── cozuldu.png               # Çözüm adımları işaretleme ve sunucuya kayıt onayı
│   ├── gecmis_tablosu.png        # Yerel destek kayıt geçmişi ve CSV/JSON dışa aktarma
│   └── t15_hata_testi.png        # T15 manuel hata yönetimi testi (Türkçe uyarı)
└── docs/                         # Ek proje belgeleri için klasör
```

---

## Kullanılan Teknolojiler ve Kütüphaneler

### Backend (Google Colab)
| Teknoloji / Kütüphane | Kullanım Amacı |
| --- | --- |
| **Python 3** | Backend API ve test betiği geliştirme dili |
| **PyTorch (`torch`) & CUDA** | GPU hızlandırmalı model çıkarımı (Colab'de ön kurulu) |
| **Sentence-Transformers** | `BILGEM-AI/Bilge-embedding-1B` modelini yükleme ve L2-normalize vektör üretme |
| **Hugging Face Hub (`huggingface_hub`)** | Colab Secrets (`HF_TOKEN`) ile güvenli model erişimi |
| **NumPy** | Kosinüs benzerliği (`np.dot`), kategori prototip ortalaması ve dinamik `np.vstack` |
| **FastAPI, Uvicorn & Pydantic** | REST API uç noktaları, CORS yönetimi ve şema doğrulama |
| **Cloudflare Tunnel (`cloudflared`)** | Colab yerel portunu (`127.0.0.1:8000`) geçici HTTPS adresine açma |

### Frontend (Kurulumsuz / Sıfır Bağımlılık)
| Teknoloji | Kullanım Amacı |
| --- | --- |
| **HTML5** | Semantik, erişilebilir yardım masası sayfa yapısı |
| **Saf CSS3** | Sistem fontları, koyu kurumsal tema, duyarlı Grid düzeni ve saf CSS bar grafikleri |
| **Saf JavaScript (ES6+)** | `fetch` (`AbortController` 20 sn zaman aşımı, `credentials` olmadan), XSS korumalı DOM üretimi, `localStorage`, UTF-8 BOM CSV ve JSON dışa aktarma |

---

## API Uç Noktaları

| Metot | Uç Nokta | Girdi Özeti | Çıktı Özeti |
| --- | --- | --- | --- |
| `GET` | `/` | Yok | `{durum, model, cihaz, katalog_sayisi, gecmis_sayisi, varsayilan_esik}` |
| `POST` | `/analiz` | `{aciklama, top_k=3, esik=45.0, tekrar_esigi=65.0}` | `{karar, en_yuksek_skor, esik, tekrar_esigi, gecikme_ms, tahmini_kategori, onerilen_aciliyet, en_yakin_aday, cozum_onerileri, kategori_skorlari, tekrarlayan_ariza, benzer_gecmis_kayitlar, klasik_arama_karsilastirma}` *(3 karakterden kısa girdide HTTP 400 + `{hata}`)* |
| `POST` | `/ticket-ekle` | `{aciklama, kategori, cozum_id, durum="Çözüldü"}` | `{durum: "eklendi", ticket_id: "TCK-XXX", gecmis_sayisi}` *(boş açıklamada HTTP 400 + `{hata}`)* |

---

## Adım Adım Kurulum ve Çalıştırma Rehberi

### 1. Hugging Face Model İzni ve Token Oluşturma
1. Hugging Face hesabınızla oturum açın ve **`BILGEM-AI/Bilge-embedding-1B`** model sayfasından erişim koşullarını onaylayın.
2. Hugging Face **Settings → Access Tokens** bölümünden yalnızca **Read** yetkisine sahip yeni bir erişim anahtarı oluşturup kopyalayın.

### 2. Google Colab Backend Sunucusunu Başlatma
1. [backend/bilge_colab_api.ipynb](backend/bilge_colab_api.ipynb) dosyasını Google Colab'e yükleyin.
2. Üst menüden **Çalışma Zamanı → Çalışma zamanı türünü değiştir → T4 GPU** seçeneğini etkinleştirin.
3. Sol menüdeki **Secrets (Anahtar simgesi)** sekmesine `HF_TOKEN` adıyla kopyaladığınız Hugging Face token'ını ekleyin ve **Not defteri erişimi** anahtarını açın.
4. Hücreleri sırayla çalıştırın:
   - **Hücre 1:** Kütüphaneleri ve `cloudflared` aracını kurar.
   - **Hücre 2:** `HF_TOKEN` ile oturum açar; `/content/data/` altında yoksa dosya yükleme penceresi açarak [data/ariza_katalogu.json](data/ariza_katalogu.json) ve [data/gecmis_kayitlar.json](data/gecmis_kayitlar.json) dosyalarını yüklemenizi ister ve JSON şemasını doğrular.
   - **Hücre 3:** `BILGEM-AI/Bilge-embedding-1B` modelini yükler, 30 kartı, 5 kategori prototipini ve 15 geçmiş kaydı vektörleştirir.
   - **Hücre 4:** FastAPI uygulamasını ve uç noktaları tanımlar.
   - **Hücre 5:** `uvicorn` sunucusunu (`127.0.0.1:8000`) ve Cloudflare Tunnel'ı başlatarak canlı `https://...trycloudflare.com` adresini ekrana yazar.

> **Not:** Sunucuyu yeniden başlatmanız gerekirse port çakışmasını önlemek için **Çalışma Zamanı → Oturumu yeniden başlat** seçeneğini kullanıp hücreleri baştan çalıştırın.

### 3. Web Arayüzünü Açma ve Test Etme
1. Bilgisayarınızda [frontend/index.html](frontend/index.html) dosyasına doğrudan çift tıklayarak tarayıcıda açın (npm, bundler veya yerel sunucu gerekmez).
2. Üst bağlantı çubuğundaki **Colab API Adresi** kutusuna Colab Hücre 5 çıktısında verilen `https://...trycloudflare.com` adresini yapıştırın.
3. **Bağlantıyı Test Et** butonuna tıklayarak yeşil **Bağlı** rozetini, `CUDA` cihaz bilgisini ve katalog/geçmiş sayılarını doğrulayın.
4. Hazır senaryo butonlarından birini seçerek veya kendi arıza açıklamanızı yazarak **Arızayı Analiz Et** butonuna basın.

### 4. Otomatik API Testlerini Çalıştırma
`tests/run_tests.py` yalnızca Python standart kütüphanelerini kullanır.

- **Google Colab içinde (sunucu aynı oturumda çalışırken yerel adresten):**
  ```bash
  python tests/run_tests.py
  ```
- **Dışarıdan canlı Cloudflare Tunnel adresi üzerinden:**
  ```bash
  python tests/run_tests.py --url https://ornek.trycloudflare.com --esik 45.0 --tekrar-esigi 65.0
  ```

Komut tamamlandığında özet metrikler terminale yazdırılır ve `tests/test_sonuclari.csv` ile `tests/test_sonuclari.md` dosyaları oluşturulur.

---

## Ekran Görüntüleri

Uygulamanın canlı Google Colab T4 GPU arka ucu ile gerçekleştirilen testlerinden alınan ekran görüntüleri aşağıda sırasıyla sunulmuştur:

### 1. Canlı Bağlantı Üst Çubuğu
Cloudflare Tunnel adresi doğrulandığında yeşil **Bağlı** rozeti ile model adı, `CUDA` cihazı, katalog (30 kart) ve geçmiş kayıt sayısı görüntülenir.

![Canlı Bağlantı Üst Çubuğu](screenshots/baglanti_ust_cubuk.png)

### 2. Doğrudan Eşleşme
Standart bir ağ yazıcısı arıza bildiriminde yüksek benzerlik skoru, önerilen çözüm kartları, kategori dağılımı ve işaretlenebilir kontrol adımları listelenir.

![Doğrudan Eşleşme Sonucu](screenshots/01_dogrudan_eslesme.png)

### 3. Günlük Dil / Parafraz
Teknik terimler kullanılmadan günlük konuşma diliyle yazılan e-imza arızası anlamsal benzerlik sayesinde doğru çözüm kartlarıyla eşleştirilir.

![Günlük Dil ve Parafraz Eşleştirmesi](screenshots/02_gunluk_dil_parafraz.png)

### 4. Klasik Arama (`Ctrl+F`) vs. BİLGE Karşılaştırması
Birebir kelime aramasının hiç sonuç döndüremediği parafraz/yazım hatalı sorgularda BİLGE'nin doğru kartı öne çıkarması yan yana karşılaştırılır.

![Klasik Arama ve BİLGE Karşılaştırma Kutusu](screenshots/karsilastirma_kutusu.png)

### 5. Yazım Hatalı Sorgu / Düşük Güven Adayı
Yoğun yazım hatalı bir girdide güven eşiğinin altında kalınması durumunda sistem otomatik öneriyi engeller, ancak şeffaflık için en yakın adayı *"Düşük Güven Adayı"* etiketiyle gösterir.

![Yazım Hatalı Sorgu ve Düşük Güven Adayı](screenshots/03_yazim_hatali.png)

### 6. Tekrarlayan Arıza Uyarısı
Son 30 günlük geçmiş destek kayıtlarıyla yüksek benzerlik taşıyan taleplerde turuncu **Tekrarlayan Arıza Uyarısı** ve eşleşen geçmiş ticket kartları gösterilir.

![Tekrarlayan Arıza Uyarısı](screenshots/04_tekrarlayan_ariza.png)

### 7. Konu Dışı Engelleme (Güven Eşiği Kilidi)
IT destek kapsamı dışındaki yemekhane sorusu düşük benzerlik skoruyla güven eşiği kilidine takılır ve hatalı çözüm önerilmeden teknisyene yönlendirilir.

![Konu Dışı Engelleme](screenshots/05_konu_disi.png)

### 8. Çözüm İşaretleme, Sunucuya Kayıt ve Yerel Geçmiş Tablosu
Adımlar işaretlendikçe canlı sayaç güncellenir; **Çözüldü Olarak Kaydet** ile kayıt hem sunucuya (`POST /ticket-ekle`) hem yerel geçmiş tablosuna işlenir ve CSV/JSON olarak dışa aktarılabilir.

![Çözüm Adımları İşaretleme ve Kayıt Onayı](screenshots/cozuldu.png)

![Yerel Destek Kayıt Geçmişi Tablosu](screenshots/gecmis_tablosu.png)

### 9. T15 Hata Yönetimi (Hatalı / Ulaşılamayan API Adresi)
Sunucu kapalıyken veya geçersiz bir API adresi girildiğinde arayüz kırmızı durum rozeti ve anlaşılır Türkçe hata mesajı ile kullanıcıyı bilgilendirir.

![T15 Manuel Hata Yönetimi Testi](screenshots/t15_hata_testi.png)

---

## Test Sonuçları

Testler Google Colab **T4 GPU (`cuda`)** ortamında `BILGEM-AI/Bilge-embedding-1B` modeli, 30 katalog kartı ve 15 geçmiş kayıt üzerinde `tests/run_tests.py` ile çalıştırılmıştır.

### Varsayılan Eşik (`%45`) vs. Kalibre Eşik (`%35`) Karşılaştırması

| Metrik | Varsayılan Eşik (`%45.0`) | Kalibre Eşik (`%35.0`) |
| --- | --- | --- |
| **Genel Otomatik Test Başarısı (`T01`–`T14`)** | **13/14 (`%92.9`)** | **14/14 (`%100.0`)** |
| **Parafraz + Yazım Hatalı (6 Test) — Klasik Arama (`Ctrl+F`)** | 0/6 (`%0.0`) | 0/6 (`%0.0`) |
| **Parafraz + Yazım Hatalı (6 Test) — BİLGE Eşleştirme** | **5/6 (`%83.3`)** | **6/6 (`%100.0`)** |
| **Konu Dışı Engelleme (`T12`: `%26.5`, `T13`: `%24.2`)** | 2/2 (`%100.0`) Engellendi | 2/2 (`%100.0`) Engellendi |
| **Sınır / Boş Girdi (`T14` — `HTTP 400`)** | GEÇTİ (`HTTP 400`) | GEÇTİ (`HTTP 400`) |
| **Ortalama `HTTP 200` Gecikme** | `98.5 ms` | `91.1 ms` |
| **T15 (Manuel Arayüz Hata Testi)** | **GEÇTİ** *(Türkçe hata uyarısı doğrulandı)* | **GEÇTİ** *(Türkçe hata uyarısı doğrulandı)* |

### Eşik Kalibrasyonu ve Mühendislik Değerlendirmesi
- Varsayılan `%45.0` eşiğinde tek kalan senaryo olan yoğun yazım hatalı **`T08`** testi `%41.4` benzerlik skoru üretmiş, buna karşın kategoriyi doğru biçimde **`CCTV / Kamera`** olarak tahmin etmiş ve konu dışı sorguların tavan skoru olan **`%26.5`** (`T12`) değerinin **14.9 puan** üzerinde kalmıştır.
- Eşik `%35.0` düzeyine çekildiğinde tüm 14 otomatik senaryo (`%100.0`) başarıyla geçmekte ve konu dışı sorgular (`%26.5` ve `%24.2`) yine tamamen engellenmektedir.
- Buna karşın gerçek kullanım ortamında teknik terim içeren konu dışı girdilerde yanlış eşleşme riskini düşük tutmak amacıyla sistemin **varsayılan güven eşiği `%45` olarak korunmuş**, arayüzdeki **Güven Eşiği (%)** kaydırıcısı (slider) ile kullanıcının eşiği ihtiyaca göre anlık kalibre edebilmesi sağlanmıştır.

### Detaylı Test Raporları
- Varsayılan Eşik (`%45.0`) Raporu: [tests/test_sonuclari_esik45.md](tests/test_sonuclari_esik45.md) *(CSV: [tests/test_sonuclari_esik45.csv](tests/test_sonuclari_esik45.csv))*
- Kalibre Eşik (`%35.0`) Raporu: [tests/test_sonuclari.md](tests/test_sonuclari.md) *(CSV: [tests/test_sonuclari.csv](tests/test_sonuclari.csv))*
- Manuel Arayüz Testi (`T15`): **GEÇTİ** — Hatalı/ulaşılamayan API adresinde arayüzün Türkçe hata mesajı gösterdiği doğrulandı ([screenshots/t15_hata_testi.png](screenshots/t15_hata_testi.png)).

---

## Güvenlik ve Gizlilik

- **Gizli Anahtar Yönetimi:** Hugging Face erişim anahtarı kaynak kodlara veya depoya kesinlikle yazılmaz; yalnızca Google Colab **Secrets** (`HF_TOKEN`) üzerinden çalışma anında okunur. `.gitignore` dosyası `.env`, `*.token` ve `*secret*` dosyalarını dışlar.
- **Anonim Veri Seti:** `data/ariza_katalogu.json`, `data/gecmis_kayitlar.json` ve `tests/test_senaryolari.json` içindeki tüm kayıtlar tamamen kurgusal ve anonimdir; gerçek kişi adı, kurum bilgisi, IP adresi, şifre veya seri numarası içermez.
- **İstemci Güvenliği:** Web arayüzü harici CDN/betik yüklemez, `fetch` çağrılarında `credentials` göndermez ve tüm API/kullanıcı metinlerini XSS riskine karşı `textContent` ile işler.

---

## Yapay Zekâ Desteği ve Dış Kaynaklar Beyanı

- Bu projenin web arayüzü tasarımı, kod iskeleti, otomatik test betiği ve dokümantasyonunun hazırlanmasında **Antigravity** ve **Gemini** yapay zekâ araçlarından destek alınmıştır.
- Uygulamanın çekirdek anlamsal vektörleştirme ve arıza eşleştirme motoru, **TÜBİTAK BİLGEM** tarafından geliştirilen açık erişimli **`BILGEM-AI/Bilge-embedding-1B`** modeli üzerinde çalışmaktadır.

---

## YouTube Tanıtım Videosu

> Proje tanıtım ve canlı demo videosu yüklendikten sonra bağlantı buraya eklenecektir:  
> **YouTube Bağlantısı:** `[YouTube Video Bağlantısı Eklenecek]`
