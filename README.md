[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/Hyaena0hyaena/yapay-zeka-uygulamalari-bl237-final/blob/main/backend/bilge_colab_api.ipynb)

# BİLGE Akıllı IT Teknik Destek ve Arıza Eşleştirici

**Çukurova Üniversitesi — Kozan Meslek Yüksekokulu**  
**Ders:** BL237 Yapay Zeka Uygulamaları (Final Projesi)  
**Öğrenci:** Hayri Altan Altay  

**BİLGE Akıllı IT Teknik Destek ve Arıza Eşleştirici**, kurum içi IT yardım masasına günlük dille veya yazım hatalarıyla iletilen arıza bildirimlerini **TÜBİTAK BİLGEM** tarafından geliştirilen Türkçe anlamsal temsil modeli (`BILGEM-AI/Bilge-embedding-1B`) kullanarak **3 Katmanlı Hibrit Anlamsal Arama ve Web Yeniden Sıralama (BİLGE Rerank)** mimarisiyle çözen, tek tıkla açılabilen uçtan uca bir web uygulamasıdır.

---

## Problem ve Çözüm

### Problem
IT teknik destek birimlerine gelen taleplerin büyük kısmı teknik terimler yerine günlük konuşma diliyle (ör. *"kanka pcden ses gelmiyo kulaklik takili ama tik yok"*, *"e-imza kartını takıyorum sistem hiç oralı olmuyor"*) iletilir. Klasik anahtar kelime (`Ctrl+F`) aramaları eş anlamlı ifadeleri, parafrazları ve yazım hatalarını yakalayamaz. Öte yandan yerel bilgi tabanında bulunmayan teknik sorunlar (ör. *"RTX 4060 oyunlarda 95 derece"*, *"Outlook sürekli şifre soruyor"*) cevapsız kalabilir veya IT kapsamı dışındaki sorular (*"bugün hava nasıl"*) yanlış birimlere yönlendirilebilir.

### Çözüm
BİLGE, tüm çözüm kartlarını (30 kart), 5 ana kategori prototipini, son 30 güne ait geçmiş destek kayıtlarını (15 kayıt) ve kapsam referans cümlelerini vektör uzayında indeksler. Her yeni sorguyu **3 katmanlı karar motorundan** geçirerek kapsam dışı soruları ayırır, kurumsal havuzdaki arızalara anında çözüm kartı ve tekrarlayan arıza uyarısı sunar, havuz dışındaki gerçek IT sorunlarında ise canlı internet kaynaklarını çekip `Bilge-embedding-1B` ile yeniden sıralar.

### Özgün Özellikler
- **3 Katmanlı Karar Motoru (`kapsam_disi` / `kurumsal_kb` / `hibrit_web`):** IT dışı sorguları engeller, kurumsal arızaları katalogla eşleştirir, katalog dışı teknik sorunları canlı web + BİLGE anlamsal sıralama ile destekler.
- **Tek Tıkla Çalışan Canlı Arayüz:** Colab'de üretilen `trycloudflare.com` adresine doğrudan tıklanarak ek dosya indirmeden koyu temalı arayüz açılır ve `window.location.origin` + `GET /durum` üzerinden otomatik bağlanır.
- **Çoklu Sorun / İkincil Birim Algılama:** Çift problemli taleplerde (ör. *"Hem VPN kopuyor hem de yazıcıdan çıktı alamıyorum"*) birincil ekibe ek olarak `ikincil_birim` uyarısı üretilir.
- **Tekrarlayan Arıza Tespiti:** Son 30 güne ait geçmiş ticket'larla benzerlik (`≥ %65`) taraması yapılır; çözülen yeni kayıtlar `POST /ticket-ekle` ile anlık olarak vektör matrisine eklenir.
- **Klasik Arama (`Ctrl+F`) vs. BİLGE Karşılaştırması:** Her sorguda Türkçe büyük/küçük harf uyumlu klasik kelime araması ile anlamsal eşleştirmenin farkı yan yana gösterilir.
- **Etkileşimli Adımlar ve Dışa Aktarma:** İşaretlenebilir checkbox çözüm adımları, canlı tamamlanma sayacı, `localStorage` geçmiş tablosu ve Excel Türkçe karakter uyumlu UTF-8 BOM **CSV** / **JSON** dışa aktarma.

---

## Neden `BILGEM-AI/Bilge-embedding-1B`?

1. **Türkçe Odaklı ve Çapraz Dilli Anlamsal Temsil:** TÜBİTAK BİLGEM tarafından geliştirilen model, Türkçe günlük dil ifadelerini ve yazım hatalarını yüksek doğrulukla temsil ederken, Türkçe sorgularla İngilizce/Türkçe teknik web kaynaklarını da çapraz dilli kosinüs benzerliğiyle başarıyla sıralar.
2. **Halüsinasyon Riskini Azaltan Deterministik Eşleştirme:** Üretken dil modellerinin (LLM) aksine uydurma çözüm adımı üretmez; yalnızca onaylı teknik çözüm kartları ve gerçek kaynak bağlantıları arasında şeffaf skorlarla seçim yapar.
3. **Colab T4 GPU Üzerinde Hızlı Çalışma:** `1B` parametreli mimarisi ücretsiz Google Colab T4 GPU (`cuda`) belleğine rahatlıkla sığar ve yerel katalog sorgularını `~60–90 ms` aralığında yanıtlar.

---

## Sistem Mimarisi (3 Katmanlı Hibrit Karar Motoru)

```mermaid
flowchart LR
    U["Kullanıcı / Tarayıcı"] -->|"Tek Tık HTTPS (GET /)"| CF["Cloudflare HTTPS Tünel (trycloudflare.com)"]
    CF --> API["FastAPI Sunucusu (Google Colab T4 GPU)"]
    API -->|"HTML/CSS/JS + Vary: Accept"| U
    API --> EMB["BILGEM-AI/Bilge-embedding-1B (CUDA • Kosinüs Benzerliği)"]
    EMB --> L1{"Katman 1: Kapsam Kontrolü"}
    L1 -->|"IT Dışı (kapsam_disi)"| OUT1["Turuncu Uyarı + 3 Örnek IT Sorgusu"]
    L1 -->|"Yerel Skor >= %52 (kurumsal_kb)"| OUT2["Kurumsal Kartlar + Birincil/İkincil Ekip + Tekrar Analizi"]
    L1 -->|"IT İçi & Skor < %52 veya Zorunlu Web (hibrit_web)"| WEB["Çoklu DDGS + SuperUser + Wikipedia TR"]
    WEB -->|"BİLGE Anlamsal Rerank (Top-3)"| OUT3["İnternet Kaynakları + Yerel Özet"]
```

### Karar Motoru Katmanları ve Kalibre Sabitler
- **Model ve Donanım:** `BILGEM-AI/Bilge-embedding-1B` (Google Colab **T4 GPU / CUDA**, L2-normalize vektörler ve kosinüs benzerliği).
- **Katman 1 — Kapsam Dışı Koruması (`kapsam_disi`):** Başlangıçta bir kez vektörleştirilen IT destek referans cümleleri ile günlük sohbet referans cümleleri karşılaştırılır (`ESIK_IT_KAPSAM = 38.0`, `KAPSAM_DISI_MARJ = 4.0`). Yerel bilgi tabanında düşük skor alan ve IT kapsamı dışında kalan sorgular (*"Bugün hava nasıl olacak?"*, *"Yemekhanede ne var?"*) engellenir; uydurma çözüm kartı veya yanıltıcı ekip yönlendirmesi yapılmaz.
- **Katman 2 — Kurumsal Bilgi Tabanı (`kurumsal_kb`):** Sorgu `ESIK_KURUMSAL = 52.0` eşiğini geçtiğinde 30 kartlık katalog ve 15 geçmiş destek kaydı üzerinden en uygun çözüm kartları, tekrarlayan arıza uyarıları ve **1. eşleşen kartın kategorisine göre birincil ekip yönlendirmesi** döndürülür. İkinci bir farklı kategori de yüksek benzerlik gösteriyorsa (`ESIK_IKINCIL_BIRIM = 42.0`) `coklu_sorun` / `ikincil_birim` uyarısı eklenir.
- **Katman 3 — Hibrit Web + BİLGE Anlamsal Yeniden Sıralama (`hibrit_web`):** IT kapsamında olup yerel 30 kart eşiğinin altında kalan teknik sorgularda (ör. *"RTX 4060 95 derece"*, *"Outlook sürekli şifre soruyor"*) veya kullanıcı `web_modu: "zorunlu"` seçtiğinde çoklu **DDGS** motorları (`bing`, `yahoo`, `brave`, `duckduckgo`) ile Colab veri merkezi IP engellerine karşı ücretsiz JSON API yedeklerinden (**StackExchange SuperUser** + **Türkçe Wikipedia**) aday kaynaklar toplanır. Tüm adaylar `Bilge-embedding-1B` ile çapraz dilli (Türkçe sorgu → İngilizce/Türkçe teknik kaynak) anlamsal olarak yeniden sıralanır ve en alakalı ilk **3** kaynak döndürülür.

---

## Tek Tıkla Çalışan Canlı Arayüz ve API Uç Noktaları

- **Sıfır Kurulum Canlı Arayüz:** Colab 6. hücrenin ürettiği `https://...trycloudflare.com` adresine doğrudan tarayıcıda tıklandığında FastAPI `GET /` rotası `Accept` başlığına göre içerik müzakeresi yapar (`Vary: Accept`): tarayıcılara doğrudan koyu temalı BİLGE web arayüzünü (`index.html`, `style.css`, `app.js`), API istemcilerine ise durum JSON'unu döndürür.
- **Otomatik Bağlantı ve Eşik Senkronu:** Arayüz `http://` veya `https://` üzerinden açıldığında `window.location.origin` değerini adres kutusuna otomatik yazar, `GET /durum` üzerinden yeşil **"Bağlı"** durumuna geçer ve sunucudaki `%52` varsayılan eşiği kaydırıcıya senkronlar *(yerelden `file://` ile açıldığında manuel URL girişi de aynen desteklenir)*.
- **Güvenli ve Zengin Kontroller:** **Canlı Web Destekli Ara** seçicisi (`oto`: Otomatik Yedek / `zorunlu`: Her Zaman Web'de de Ara / `kapali`: Yalnızca Yerel), renkli Karar Modu rozetleri (`kurumsal_kb` yeşil, `hibrit_web` mavi, `kapsam_disi` turuncu) ve XSS korumalı saf DOM (`textContent`) yapısı.

### API Uç Noktaları
| Metot | Uç Nokta | Girdi Özeti | Çıktı Özeti |
| --- | --- | --- | --- |
| `GET` | `/` | Yok (`Accept` başlığına göre) | Tarayıcıda (`text/html`) BİLGE web arayüzü (`index.html`); API istemcisinde (`application/json`) durum JSON'u (`Vary: Accept`) |
| `GET` | `/durum` | Yok | `{durum, model, cihaz, katalog_sayisi, gecmis_sayisi, varsayilan_esik, web_arama_aktif}` |
| `POST` | `/analiz` | `{aciklama, top_k=3, esik=52.0, tekrar_esigi=65.0, web_modu="oto", web_ara=false}` | `{karar, karar_modu, kapsam_mesaji, it_kapsam_skoru, sohbet_kapsam_skoru, en_yuksek_skor, onerilen_ekip, tahmini_kategori, coklu_sorun, ikincil_birim, cozum_onerileri, web_sonuclari, web_uyari, tekrarlayan_ariza, benzer_gecmis_kayitlar, klasik_arama_karsilastirma, gecikme_ms}` *(kısa/boş girdide HTTP 400)* |
| `POST` | `/ticket-ekle` | `{aciklama, kategori, cozum_id, durum="Çözüldü"}` | `{durum: "eklendi", ticket_id: "TCK-XXX", gecmis_sayisi}` *(boş açıklamada HTTP 400)* |

---

## Klasör Yapısı

```text
bilge-it-destek/
├── README.md                     # Proje dokümantasyonu, mimari ve test sonuçları
├── .gitignore                    # Gizli anahtar ve geçici dosya dışlamaları
├── backend/
│   ├── bilge_colab_api.ipynb     # 3 Katmanlı Hibrit BİLGE FastAPI + Cloudflare Tunnel Colab not defteri
│   └── requirements.txt          # Backend Python bağımlılık listesi (ddgs dahil)
├── frontend/
│   ├── index.html                # Kurulumsuz web arayüzü (window.location.origin otomatik bağlantı)
│   ├── style.css                 # Koyu temalı, duyarlı (responsive) saf CSS tasarım
│   └── app.js                    # /durum bağlantısı, 3 karar modu UI, web rerank kartları ve CSV/JSON çıktı
├── data/
│   ├── ariza_katalogu.json       # 5 kategoride 30 anonim/kurgusal çözüm kartı
│   └── gecmis_kayitlar.json      # Son 30 güne ait 15 anonim destek kaydı
├── scripts/
│   └── stres_testi.py            # 7 zorlayıcı sorgu için standart kütüphaneli canlı stres testi aracı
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
| **Python 3** | Backend API, otomatik test ve stres testi betikleri |
| **PyTorch (`torch`) & CUDA** | T4 GPU hızlandırmalı çıkarım (Colab'de ön kurulu) |
| **Sentence-Transformers** | `BILGEM-AI/Bilge-embedding-1B` yükleme, L2-normalize vektörleme ve web rerank |
| **Hugging Face Hub (`huggingface_hub`)** | Colab Secrets (`HF_TOKEN`) veya resmi etkileşimli `login()` oturumu |
| **NumPy** | Kosinüs benzerliği (`np.dot`), kategori prototipleri ve dinamik `np.vstack` |
| **FastAPI, Uvicorn & Pydantic** | REST API uç noktaları, içerik müzakereli statik servis (`Vary: Accept`), CORS ve doğrulama |
| **`ddgs` + SuperUser & Wikipedia TR API** | Çoklu arama motoru ve Colab IP dostu ücretsiz JSON API yedekleri |
| **Cloudflare Tunnel (`cloudflared`)** | Colab yerel sunucusunu tek tıkla erişilen geçici HTTPS adresine açma |

### Frontend (Kurulumsuz / Sıfır Bağımlılık)
| Teknoloji | Kullanım Amacı |
| --- | --- |
| **HTML5** | Semantik yardım masası arayüzü ve `window.location.origin` otomatik bağlantı |
| **Saf CSS3** | Sistem fontları, koyu kurumsal tema, duyarlı Grid düzeni ve saf CSS bar grafikleri |
| **Saf JavaScript (ES6+)** | `fetch` (`AbortController` 30 sn zaman aşımı, `credentials` olmadan), `GET /durum` senkronu, XSS korumalı DOM, `localStorage`, UTF-8 BOM CSV ve JSON dışa aktarma |

---

## Kurulum ve Hızlı Başlangıç (3 Adım)

### 1. Google Colab'de Başlatın
1. Sayfanın en üstündeki **Open In Colab** rozetine tıklayarak [backend/bilge_colab_api.ipynb](backend/bilge_colab_api.ipynb) not defterini açın.
2. Üst menüden **Çalışma Zamanı → Çalışma zamanı türünü değiştir → T4 GPU** seçin.
3. Hücreleri 2'den 6'ya sırayla çalıştırın:
   - **Hücre 2:** Python paketlerini (`ddgs` dahil) ve `cloudflared` aracını kurar.
   - **Hücre 3:** Colab Secrets içinde `HF_TOKEN` varsa otomatik giriş yapar; yoksa resmi Hugging Face **`login()`** kutusunu açar *(öncesinde [BILGEM-AI/Bilge-embedding-1B](https://huggingface.co/BILGEM-AI/Bilge-embedding-1B) model sayfasından erişim izni ve [Read token](https://huggingface.co/settings/tokens) alınmış olmalıdır)*.
   - **Hücre 4:** `data/` (30 kart, 15 kayıt) ve `frontend/` (`index.html`, `style.css`, `app.js`) dosyalarını GitHub'dan otomatik indirip doğrular.
   - **Hücre 5 & 6:** Modeli GPU'ya yükler, 3 Katmanlı Hibrit API'yi ve Cloudflare Tunnel'ı başlatarak canlı `https://...trycloudflare.com` adresini ekrana yazar.

### 2. Tek Tıkla Arayüzü Kullanın
- 6. hücrenin çıktısındaki `https://...trycloudflare.com` bağlantısına tarayıcınızda doğrudan tıklayın.
- BİLGE web arayüzü hiçbir dosya indirmeden açılır, kendi adresini otomatik doldurur ve `GET /durum` üzerinden yeşil **"Bağlı"** durumuna (`CUDA`, `30 kart`, `15 kayıt`, `%52` eşik) geçer.
- İsterseniz yerel bilgisayarınızdaki [frontend/index.html](frontend/index.html) dosyasını `file://` üzerinden açıp tünel adresini elle yapıştırarak da kullanabilirsiniz.

### 3. Canlı Stres Testi ve Katalog Testlerini Çalıştırın (İsteğe Bağlı)
- **7 soruluk 3 Katmanlı Hibrit Stres Testi ([scripts/stres_testi.py](scripts/stres_testi.py)):**
  ```bash
  python scripts/stres_testi.py --url https://ornek.trycloudflare.com --esik 52.0 --web-modu oto
  ```
- **14 senaryoluk katalog test koşucusu ([tests/run_tests.py](tests/run_tests.py)):**
  ```bash
  python tests/run_tests.py --url https://ornek.trycloudflare.com --esik 45.0 --tekrar-esigi 65.0
  ```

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

### A) Canlı 7 Soruluk 3 Katmanlı Hibrit Stres Testi (`T4 GPU / CUDA`, `esik: 52.0`, `web_modu: "oto"`)

[scripts/stres_testi.py](scripts/stres_testi.py) içindeki 7 zorlayıcı sorgunun tamamı canlı Colab T4 GPU arka ucunda doğrulanmıştır (**7/7 beklenen karar modu, 0 `web_uyari` hatası**):

| # | Sorgu | Karar Modu | Yerel Skor | Kapsam (`IT` / `Sohbet`) | Yönlendirilen Ekip (+ `ikincil_birim`) | Web Sonucu & İlk Başlık (BİLGE Skoru) | Süre |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **1** | Outlook açılmıyor, sürekli şifre sorup duruyor | `hibrit_web` | `%48.7` | `IT: %76.3` / `Sohbet: %28.9` | İşletim Sistemi / İmaj `+ E-İmza / Sertifika` | `3` — `[SuperUser]` *Outlook needs password* (**%65.9**) | `3043.7 ms` |
| **2** | kanka pcden ses gelmiyo kulaklik takili ama tik yok | `hibrit_web` | `%42.5` | `IT: %63.5` / `Sohbet: %28.5` | Donanım | `3` — `[SuperUser]` *No Sound from headphone jack* (**%56.9**) | `2818.0 ms` |
| **3** | internet yok | `hibrit_web` | `%42.7` | `IT: %63.5` / `Sohbet: %41.1` | Ağ Yazıcısı | `3` — `[SuperUser]` *Network No Internet* (**%56.3**) | `3011.3 ms` |
| **4** | Hem VPN kopuyor hem de yazıcıdan çıktı alamıyorum | `kurumsal_kb` | `%57.8` | `IT: %66.6` / `Sohbet: %20.1` | Ağ Yazıcısı `+ E-İmza / Sertifika` | `0` — Kurumsal Kart (`YAZ-005`) | `76.9 ms` |
| **5** | Ekran bir anda masmavi oldu, garip kodlar çıktı kapandı | `kurumsal_kb` | `%55.0` | `IT: %58.3` / `Sohbet: %28.1` | **İşletim Sistemi / İmaj** `+ Donanım` | `0` — Kurumsal Kart (`OSI-001` BSOD) | `76.6 ms` |
| **6** | RTX 4060 ekran kartım oyunlarda 95 derece oluyor ne yapayım? | `hibrit_web` | `%42.1` | `IT: %47.1` / `Sohbet: %25.0` | Donanım | `3` — `[SuperUser]` *GPU overheating* (**%54.6**) | `3357.3 ms` |
| **7** | Bugün hava nasıl olacak, dışarı çıkayım mı? | `kapsam_disi` | `%23.9` | `IT: %26.7` / `Sohbet: %92.4` | `IT Kapsamı Dışı` | `0` — Engellendi | `64.2 ms` |

- **Öne Çıkan Çıkarım:** `BILGEM-AI/Bilge-embedding-1B` modeli, Türkçe günlük dildeki katalog dışı teknik soruları (*"kanka pcden ses gelmiyo kulaklik takili ama tik yok"*, *"RTX 4060 95 derece"*) İngilizce SuperUser teknik başlıklarıyla (`%54.6–%65.9`) çapraz dilli olarak doğru biçimde eşleştirip yeniden sıralamış; gerçek kurumsal arızaları (`#4`, `#5`) `~77 ms` içinde çözmüş ve IT dışı hava durumu sorusunu (`#7`) `%92.4` sohbet sinyaliyle engellemiştir.

---

### B) 14 Senaryoluk Katalog Karşılaştırma Testi (`tests/run_tests.py` — `%45` vs. `%35`)

30 kartlık kurumsal katalog ve 15 geçmiş kayıt üzerinde `tests/run_tests.py` ile yapılan eşik karşılaştırması:

| Metrik | Eşik `%45.0` | Kalibre Eşik `%35.0` |
| --- | --- | --- |
| **Genel Otomatik Test Başarısı (`T01`–`T14`)** | **13/14 (`%92.9`)** | **14/14 (`%100.0`)** |
| **Parafraz + Yazım Hatalı (6 Test) — Klasik Arama (`Ctrl+F`)** | 0/6 (`%0.0`) | 0/6 (`%0.0`) |
| **Parafraz + Yazım Hatalı (6 Test) — BİLGE Eşleştirme** | **5/6 (`%83.3`)** | **6/6 (`%100.0`)** |
| **Konu Dışı Engelleme (`T12`: `%26.5`, `T13`: `%24.2`)** | 2/2 (`%100.0`) Engellendi | 2/2 (`%100.0`) Engellendi |
| **Sınır / Boş Girdi (`T14` — `HTTP 400`)** | GEÇTİ (`HTTP 400`) | GEÇTİ (`HTTP 400`) |
| **Ortalama `HTTP 200` Gecikme** | `98.5 ms` | `91.1 ms` |
| **T15 (Manuel Arayüz Hata Testi)** | **GEÇTİ** *(Türkçe hata uyarısı doğrulandı)* | **GEÇTİ** *(Türkçe hata uyarısı doğrulandı)* |

- **Detaylı Raporlar:** [tests/test_sonuclari_esik45.md](tests/test_sonuclari_esik45.md) *(CSV: [tests/test_sonuclari_esik45.csv](tests/test_sonuclari_esik45.csv))* • [tests/test_sonuclari.md](tests/test_sonuclari.md) *(CSV: [tests/test_sonuclari.csv](tests/test_sonuclari.csv))* • `T15`: [screenshots/t15_hata_testi.png](screenshots/t15_hata_testi.png).

---

## Güvenlik ve Gizlilik

- **Gizli Anahtar Yönetimi:** Hugging Face erişim anahtarı kaynak kodlara veya depoya kesinlikle yazılmaz; yalnızca Google Colab **Secrets** (`HF_TOKEN`) veya çalışma anında resmi etkileşimli `login()` penceresi üzerinden kullanılır. `.gitignore` dosyası `.env`, `*.token` ve `*secret*` dosyalarını dışlar.
- **Anonim Veri Seti:** `data/ariza_katalogu.json`, `data/gecmis_kayitlar.json` ve `tests/test_senaryolari.json` içindeki tüm kayıtlar tamamen kurgusal ve anonimdir; gerçek kişi adı, kurum bilgisi, IP adresi, şifre veya seri numarası içermez.
- **İstemci Güvenliği:** Web arayüzü harici CDN/betik yüklemez, `fetch` çağrılarında `credentials` göndermez ve tüm API/kullanıcı metinlerini XSS riskine karşı `textContent` ile işler; web kaynak linkleri yalnızca `http://` ve `https://` protokolü doğrulanarak yeni sekmede (`noopener noreferrer`) açılır.

---

## Yapay Zekâ Desteği ve Dış Kaynaklar Beyanı

- Bu projenin web arayüzü tasarımı, 3 katmanlı hibrit kod iskeleti, otomatik test/stres testi betikleri ve dokümantasyonunun hazırlanmasında **Antigravity** ve **Gemini** yapay zekâ araçlarından destek alınmıştır.
- Uygulamanın çekirdek anlamsal vektörleştirme ve çapraz dilli yeniden sıralama motoru, **TÜBİTAK BİLGEM** tarafından geliştirilen açık erişimli **`BILGEM-AI/Bilge-embedding-1B`** modeli üzerinde çalışmaktadır.

---

## YouTube Tanıtım Videosu

> Proje tanıtım ve canlı demo videosu yüklendikten sonra bağlantı buraya eklenecektir:  
> **YouTube Bağlantısı:** `[YouTube Video Bağlantısı Eklenecek]`
