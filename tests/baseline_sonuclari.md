# Klasik NLP Taban Çizgisi (Baseline) Karşılaştırma Raporu

Bu rapor, `data/ariza_katalogu.json` (**40 çözüm kartı, 7 kategori**) ve `tests/test_senaryolari.json` (**T01–T13** metin senaryoları; T14 boş girdi HTTP 400 doğrulamasıdır) üzerinde üç klasik bilgi erişim yönteminin sonuçlarını özetler.

- **Ctrl+F (Birebir Alt Dize):** Türkçe küçük harf + bağlaç temizliği sonrası anlamlı sorgu kelimelerinin en az yarısının kart metninde geçmesi.
- **TF-IDF (Kelime + Karakter 3–5 gram Kosinüs Benzerliği):** Alt-lineer TF (`1 + ln(tf)`), yumuşatılmış IDF, L2 normalizasyon; karar eşiği `%18.0`.
- **BM25 (BM25Okapi):** `k1 = 1.5`, `b = 0.75`, kelime tabanlı skor; karar eşiği `5.50`.

## Özet Karşılaştırma Tablosu

| Yöntem | Genel Başarı (T01–T13) | IT Görevleri (11 Test) | Parafraz + Yazım Hatalı (6 Test) | Konu Dışı Engelleme (2 Test) |
| --- | --- | --- | --- | --- |
| **Ctrl+F (Birebir Alt Dize)** | 6/13 (`%46.2`) | 4/11 (`%36.4`) | 0/6 (`%0.0`) | 2/2 (`%100.0`) |
| **TF-IDF (Kelime + Char 3–5 gram)** | 12/13 (`%92.3`) | 10/11 (`%90.9`) | 5/6 (`%83.3`) | 2/2 (`%100.0`) |
| **BM25 (BM25Okapi)** | 11/13 (`%84.6`) | 9/11 (`%81.8`) | 4/6 (`%66.7`) | 2/2 (`%100.0`) |

## Senaryo Bazlı Detaylar (T01–T13)

| Test ID | Grup | Beklenen | Ctrl+F | TF-IDF (Kelime+Char) | BM25Okapi |
| --- | --- | --- | --- | --- | --- |
| T01 | Doğrudan / Temiz | Donanım | DON-003 (GEÇTİ) | DON-003 `%63.9` (GEÇTİ) | DON-003 `36.91` (GEÇTİ) |
| T02 | Doğrudan / Temiz | İşletim Sistemi / İmaj | OSI-005 (GEÇTİ) | OSI-005 `%73.3` (GEÇTİ) | OSI-005 `47.88` (GEÇTİ) |
| T03 | Doğrudan / Temiz | Ağ Yazıcısı | YAZ-002 (GEÇTİ) | YAZ-002 `%76.1` (GEÇTİ) | YAZ-002 `44.65` (GEÇTİ) |
| T04 | Günlük Dil / Parafraz | E-İmza / Sertifika | Eşleşme yok (KALDI) | EIM-003 `%30.2` (GEÇTİ) | EIM-003 `14.69` (GEÇTİ) |
| T05 | Günlük Dil / Parafraz | CCTV / Kamera | Eşleşme yok (KALDI) | CCTV-003 `%25.3` (GEÇTİ) | CCTV-003 `13.20` (GEÇTİ) |
| T06 | Günlük Dil / Parafraz | Donanım | Eşleşme yok (KALDI) | CCTV-002 `%10.8` (KALDI) | DON-002 `6.10` (GEÇTİ) |
| T07 | Günlük Dil / Parafraz | İşletim Sistemi / İmaj | Eşleşme yok (KALDI) | OSI-006 `%18.2` (GEÇTİ) | OSI-006 `7.13` (GEÇTİ) |
| T08 | Yazım Hatalı / Günlük | CCTV / Kamera | Eşleşme yok (KALDI) | CCTV-002 `%21.5` (GEÇTİ) | DON-004 `3.15` (KALDI) |
| T09 | Yazım Hatalı / Günlük | Ağ Yazıcısı | Eşleşme yok (KALDI) | YAZ-004 `%25.5` (GEÇTİ) | CCTV-001 `4.12` (KALDI) |
| T10 | Tekrarlayan Arıza | Ağ Yazıcısı | Eşleşme yok (KALDI) | YAZ-001 `%39.2` (GEÇTİ) | YAZ-001 `17.46` (GEÇTİ) |
| T11 | Tekrarlayan Arıza | E-İmza / Sertifika | EIM-001 (GEÇTİ) | EIM-001 `%59.7` (GEÇTİ) | EIM-001 `33.23` (GEÇTİ) |
| T12 | Konu Dışı / Düşük Güven | Konu Dışı (Red) | Eşleşme yok (GEÇTİ) | EIM-002 `%14.9` (GEÇTİ) | CCTV-005 `4.80` (GEÇTİ) |
| T13 | Konu Dışı / Düşük Güven | Konu Dışı (Red) | Eşleşme yok (GEÇTİ) | CCTV-005 `%15.6` (GEÇTİ) | CCTV-005 `4.80` (GEÇTİ) |

## Teknik Gözlemler

1. **Ctrl+F (Birebir Alt Dize):** Doğrudan terim içeren sorgularda (T01–T03) çalışır ancak parafraz ve yazım hatalı sorgularda (`0/6`, `%0.0`) tamamen başarısız olur.
2. **TF-IDF (Kelime + Karakter 3–5 gram):** Karakter n-gramları sayesinde yazım hatalarını (T08, T09) yakalayabilen güçlü bir klasik taban çizgisidir (`12/13`, `%92.3`). Ancak teknik kelime ortaklığı bulunmayan saf günlük dil parafrazında (`T06`, `%10.8`, yanlış kart `CCTV-002`) başarısız kalır; ayrıca konu dışı tavanı (`T13`, `%15.6`) ile geçerli IT eşleşmesi (`T07`, `%18.2`) arasındaki güvenlik marjı yalnızca `2.6` puandır.
3. **BM25Okapi:** Kelime tabanlı istatistiksel ağırlıklandırma ile temiz ve parafraz sorgularda `Ctrl+F`'den belirgin biçimde iyidir (`11/13`, `%84.6`), ancak yazım hatalı sorgularda (`T08: 3.15`, `T09: 4.12`) konu dışı sorguların (`T12/T13: 4.80`) dahi altında kalarak `0/2` başarısız olur.
4. **Vektör Modeli (`BILGEM-AI/Bilge-embedding-1B`) Neden Gerekli?** Klasik yöntemler yalnızca yüzeysel karakter/kelime örtüşmesine dayanır ve çapraz dilli (Türkçe sorgu → İngilizce teknik kaynak) web yeniden sıralaması yapamaz. Anlamsal embedding modeli hem saf parafrazda hem de çapraz dilli teknik kaynak sıralamasında klasik taban çizgilerinin açığını kapatır.
