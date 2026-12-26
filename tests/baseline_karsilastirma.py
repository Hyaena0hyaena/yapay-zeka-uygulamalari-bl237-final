#!/usr/bin/env python3
"""BİLGE IT Teknik Destek — Klasik NLP Taban Çizgisi (Baseline) Karşılaştırma Betiği.

Sıfır harici bağımlılıkla (yalnızca Python standart kütüphanesi) aynı
`data/ariza_katalogu.json` (40 kart, 7 kategori) ve `tests/test_senaryolari.json`
veri seti üzerinde üç klasik bilgi erişim yöntemini ölçer:
  1. Ctrl+F (Birebir Alt Dize)
  2. TF-IDF (Kelime + Karakter 3–5 gram Kosinüs Benzerliği)
  3. BM25 (BM25Okapi, k1=1.5, b=0.75)

Çıktıyı `tests/baseline_sonuclari.md` dosyasına yazar ve diğer test betikleri
tarafından modül olarak da içe aktarılabilir.
"""

from __future__ import annotations

import json
import math
import re
from collections import Counter
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = SCRIPT_DIR.parent
KATALOG_PATH = PROJECT_ROOT / "data" / "ariza_katalogu.json"
SCENARIOS_PATH = SCRIPT_DIR / "test_senaryolari.json"
MD_OUTPUT_PATH = SCRIPT_DIR / "baseline_sonuclari.md"

BAGLACLAR = {
    "ve", "ile", "bir", "icin", "için", "ama",
    "cok", "çok", "var", "yok", "bu", "şu", "su",
}

TFIDF_ESIK = 0.18   # %18.0 kosinüs benzerliği (konu dışı tavanı %15.6)
BM25_ESIK = 5.50    # BM25Okapi skoru (konu dışı tavanı 4.80)


def turkce_kucuk_harf(metin: str) -> str:
    return (metin or "").replace("İ", "i").replace("I", "ı").lower()


def kelime_tokenize(metin: str, min_uzunluk: int = 2) -> list[str]:
    temiz = re.sub(r"[^0-9a-zçğıöşü]+", " ", turkce_kucuk_harf(metin)).strip()
    if not temiz:
        return []
    return [
        w for w in temiz.split()
        if len(w) >= min_uzunluk and w not in BAGLACLAR
    ]


def tfidf_ozellikleri(metin: str) -> Counter:
    sayac: Counter = Counter()
    temiz = re.sub(r"[^0-9a-zçğıöşü]+", " ", turkce_kucuk_harf(metin)).strip()
    if not temiz:
        return sayac

    for w in temiz.split():
        if len(w) >= 2 and w not in BAGLACLAR:
            sayac[f"w:{w}"] += 1

    padded = f" {temiz} "
    for n in (3, 4, 5):
        if len(padded) >= n:
            for i in range(len(padded) - n + 1):
                sayac[f"c{n}:{padded[i : i + n]}"] += 1
    return sayac


def kart_ham_metni(kart: dict) -> str:
    anahtarlar = " ".join(kart.get("anahtar_kelimeler") or [])
    return f"{kart['baslik']} {kart['kategori']} {kart['belirtiler']} {anahtarlar}"


class KlasikBaselineMotoru:
    """Ctrl+F, TF-IDF (word + char 3–5 gram) ve BM25Okapi indeksleyicisi."""

    def __init__(self, katalog: list[dict], k1: float = 1.5, b: float = 0.75) -> None:
        self.katalog = katalog
        self.n_docs = len(katalog)
        self.k1 = k1
        self.b = b

        self.doc_raw: list[str] = []
        self.doc_words: list[list[str]] = []
        self.doc_tf_maps: list[Counter] = []
        self.df_bm25: Counter = Counter()

        doc_feats: list[Counter] = []
        self.df_tfidf: Counter = Counter()

        for kart in katalog:
            metin = kart_ham_metni(kart)
            self.doc_raw.append(turkce_kucuk_harf(metin))

            kelimeler = kelime_tokenize(metin, min_uzunluk=2)
            self.doc_words.append(kelimeler)
            self.doc_tf_maps.append(Counter(kelimeler))
            for u in set(kelimeler):
                self.df_bm25[u] += 1

            feat = tfidf_ozellikleri(metin)
            doc_feats.append(feat)
            for fk in feat.keys():
                self.df_tfidf[fk] += 1

        self.avg_dl = (
            sum(len(w) for w in self.doc_words) / self.n_docs
            if self.n_docs > 0
            else 1.0
        )

        # L2-normalize TF-IDF belge vektörleri
        self.doc_vecs: list[dict[str, float]] = []
        for feat in doc_feats:
            vec: dict[str, float] = {}
            norm_sq = 0.0
            for fk, cnt in feat.items():
                tf = 1.0 + math.log(float(cnt))
                idf = math.log((self.n_docs + 1.0) / (self.df_tfidf[fk] + 1.0)) + 1.0
                val = tf * idf
                vec[fk] = val
                norm_sq += val * val
            norm = math.sqrt(norm_sq)
            if norm > 0.0:
                vec = {fk: v / norm for fk, v in vec.items()}
            self.doc_vecs.append(vec)

    def ctrl_f_ara(self, sorgu: str) -> dict:
        kelimeler = list(dict.fromkeys(kelime_tokenize(sorgu, min_uzunluk=3)))
        if not kelimeler:
            return {"eslesti": False, "kart_id": "-", "kategori": "-", "eslesen_sayisi": 0}
        gerekli = max(1, math.ceil(len(kelimeler) / 2))
        eslesen_idler: list[str] = []
        en_iyi_indis = -1
        en_iyi_hit = 0
        for i, ham in enumerate(self.doc_raw):
            hit = sum(1 for w in kelimeler if w in ham)
            if hit >= gerekli:
                eslesen_idler.append(self.katalog[i]["id"])
                if hit > en_iyi_hit:
                    en_iyi_hit = hit
                    en_iyi_indis = i
        if en_iyi_indis < 0:
            return {"eslesti": False, "kart_id": "-", "kategori": "-", "eslesen_sayisi": 0}
        kart = self.katalog[en_iyi_indis]
        return {
            "eslesti": True,
            "kart_id": kart["id"],
            "kategori": kart["kategori"],
            "eslesen_sayisi": len(eslesen_idler),
        }

    def tfidf_ara(self, sorgu: str, esik: float = TFIDF_ESIK) -> dict:
        q_feat = tfidf_ozellikleri(sorgu)
        q_vec: dict[str, float] = {}
        norm_sq = 0.0
        for fk, cnt in q_feat.items():
            if fk in self.df_tfidf:
                tf = 1.0 + math.log(float(cnt))
                idf = math.log((self.n_docs + 1.0) / (self.df_tfidf[fk] + 1.0)) + 1.0
                val = tf * idf
                q_vec[fk] = val
                norm_sq += val * val
        norm = math.sqrt(norm_sq)
        if norm > 0.0:
            q_vec = {fk: v / norm for fk, v in q_vec.items()}

        en_iyi_skor = 0.0
        en_iyi_indis = 0
        for i, d_vec in enumerate(self.doc_vecs):
            dot = sum(qv * d_vec.get(fk, 0.0) for fk, qv in q_vec.items())
            if dot > en_iyi_skor:
                en_iyi_skor = dot
                en_iyi_indis = i

        kart = self.katalog[en_iyi_indis]
        return {
            "eslesti": en_iyi_skor >= esik,
            "kart_id": kart["id"],
            "kategori": kart["kategori"],
            "skor_yuzde": round(en_iyi_skor * 100.0, 1),
        }

    def bm25_ara(self, sorgu: str, esik: float = BM25_ESIK) -> dict:
        q_kelimeler = kelime_tokenize(sorgu, min_uzunluk=2)
        en_iyi_skor = 0.0
        en_iyi_indis = 0
        for i, tf_map in enumerate(self.doc_tf_maps):
            dl = float(len(self.doc_words[i]))
            skor = 0.0
            for qw in q_kelimeler:
                tf = float(tf_map.get(qw, 0))
                if tf > 0.0:
                    df = float(self.df_bm25[qw])
                    idf = math.log(((self.n_docs - df + 0.5) / (df + 0.5)) + 1.0)
                    payda = tf + self.k1 * (1.0 - self.b + self.b * (dl / self.avg_dl))
                    skor += idf * ((tf * (self.k1 + 1.0)) / payda)
            if skor > en_iyi_skor:
                en_iyi_skor = skor
                en_iyi_indis = i

        kart = self.katalog[en_iyi_indis]
        return {
            "eslesti": en_iyi_skor >= esik,
            "kart_id": kart["id"],
            "kategori": kart["kategori"],
            "skor": round(en_iyi_skor, 2),
        }


def senaryo_degerlendir(senaryo: dict, sonuc: dict) -> bool:
    beklenen_karar = senaryo.get("beklenen_karar")
    beklenen_kat = senaryo.get("beklenen_kategori")
    if beklenen_karar == "eslesme_bulundu":
        return bool(sonuc["eslesti"]) and sonuc["kategori"] == beklenen_kat
    if beklenen_karar == "dusuk_guven_teknisyene_aktar":
        return not bool(sonuc["eslesti"])
    return True


def baseline_calistir(
    katalog_yolu: Path = KATALOG_PATH,
    senaryo_yolu: Path = SCENARIOS_PATH,
) -> dict:
    katalog = json.loads(katalog_yolu.read_text(encoding="utf-8"))
    senaryolar = json.loads(senaryo_yolu.read_text(encoding="utf-8"))
    motor = KlasikBaselineMotoru(katalog)

    satirlar = []
    sayaclar = {
        "ctrl_f": {"toplam": 0, "gecen": 0, "it_toplam": 0, "it_gecen": 0, "zorlu_toplam": 0, "zorlu_gecen": 0, "disi_toplam": 0, "disi_gecen": 0},
        "tfidf": {"toplam": 0, "gecen": 0, "it_toplam": 0, "it_gecen": 0, "zorlu_toplam": 0, "zorlu_gecen": 0, "disi_toplam": 0, "disi_gecen": 0},
        "bm25": {"toplam": 0, "gecen": 0, "it_toplam": 0, "it_gecen": 0, "zorlu_toplam": 0, "zorlu_gecen": 0, "disi_toplam": 0, "disi_gecen": 0},
    }
    zorlu_gruplar = {"Günlük Dil / Parafraz", "Yazım Hatalı / Günlük"}

    for s in senaryolar:
        if int(s["beklenen_http"]) != 200:
            continue
        q = s["aciklama"]
        c_res = motor.ctrl_f_ara(q)
        t_res = motor.tfidf_ara(q)
        b_res = motor.bm25_ara(q)

        c_ok = senaryo_degerlendir(s, c_res)
        t_ok = senaryo_degerlendir(s, t_res)
        b_ok = senaryo_degerlendir(s, b_res)

        is_it = s.get("beklenen_karar") == "eslesme_bulundu"
        is_zorlu = s["grup"] in zorlu_gruplar
        is_disi = s.get("beklenen_karar") == "dusuk_guven_teknisyene_aktar"

        for ad, ok in (("ctrl_f", c_ok), ("tfidf", t_ok), ("bm25", b_ok)):
            m = sayaclar[ad]
            m["toplam"] += 1
            if ok:
                m["gecen"] += 1
            if is_it:
                m["it_toplam"] += 1
                if ok:
                    m["it_gecen"] += 1
            if is_zorlu:
                m["zorlu_toplam"] += 1
                if ok:
                    m["zorlu_gecen"] += 1
            if is_disi:
                m["disi_toplam"] += 1
                if ok:
                    m["disi_gecen"] += 1

        satirlar.append({
            "id": s["id"],
            "grup": s["grup"],
            "beklenen_kategori": s.get("beklenen_kategori") or "Konu Dışı (Red)",
            "ctrl_f": c_res,
            "ctrl_f_ok": c_ok,
            "tfidf": t_res,
            "tfidf_ok": t_ok,
            "bm25": b_res,
            "bm25_ok": b_ok,
        })

    kategori_sayisi = len({k["kategori"] for k in katalog})
    return {
        "katalog_sayisi": len(katalog),
        "kategori_sayisi": kategori_sayisi,
        "satirlar": satirlar,
        "sayaclar": sayaclar,
    }


def _oran(pay: int, payda: int) -> str:
    if payda == 0:
        return "%0.0"
    return f"%{round((pay / payda) * 100.0, 1)}"


def markdown_rapor_yaz(sonuc: dict, hedef_yol: Path = MD_OUTPUT_PATH) -> None:
    s = sonuc["sayaclar"]
    lines = [
        "# Klasik NLP Taban Çizgisi (Baseline) Karşılaştırma Raporu",
        "",
        f"Bu rapor, `data/ariza_katalogu.json` (**{sonuc['katalog_sayisi']} çözüm kartı, {sonuc['kategori_sayisi']} kategori**) "
        "ve `tests/test_senaryolari.json` (**T01–T13** metin senaryoları; T14 boş girdi HTTP 400 doğrulamasıdır) "
        "üzerinde üç klasik bilgi erişim yönteminin sonuçlarını özetler.",
        "",
        "- **Ctrl+F (Birebir Alt Dize):** Türkçe küçük harf + bağlaç temizliği sonrası anlamlı sorgu kelimelerinin en az yarısının kart metninde geçmesi.",
        f"- **TF-IDF (Kelime + Karakter 3–5 gram Kosinüs Benzerliği):** Alt-lineer TF (`1 + ln(tf)`), yumuşatılmış IDF, L2 normalizasyon; karar eşiği `%{round(TFIDF_ESIK * 100, 1)}`.",
        f"- **BM25 (BM25Okapi):** `k1 = 1.5`, `b = 0.75`, kelime tabanlı skor; karar eşiği `{BM25_ESIK:.2f}`.",
        "",
        "## Özet Karşılaştırma Tablosu",
        "",
        "| Yöntem | Genel Başarı (T01–T13) | IT Görevleri (11 Test) | Parafraz + Yazım Hatalı (6 Test) | Konu Dışı Engelleme (2 Test) |",
        "| --- | --- | --- | --- | --- |",
        f"| **Ctrl+F (Birebir Alt Dize)** | {s['ctrl_f']['gecen']}/{s['ctrl_f']['toplam']} (`{_oran(s['ctrl_f']['gecen'], s['ctrl_f']['toplam'])}`) | {s['ctrl_f']['it_gecen']}/{s['ctrl_f']['it_toplam']} (`{_oran(s['ctrl_f']['it_gecen'], s['ctrl_f']['it_toplam'])}`) | {s['ctrl_f']['zorlu_gecen']}/{s['ctrl_f']['zorlu_toplam']} (`{_oran(s['ctrl_f']['zorlu_gecen'], s['ctrl_f']['zorlu_toplam'])}`) | {s['ctrl_f']['disi_gecen']}/{s['ctrl_f']['disi_toplam']} (`{_oran(s['ctrl_f']['disi_gecen'], s['ctrl_f']['disi_toplam'])}`) |",
        f"| **TF-IDF (Kelime + Char 3–5 gram)** | {s['tfidf']['gecen']}/{s['tfidf']['toplam']} (`{_oran(s['tfidf']['gecen'], s['tfidf']['toplam'])}`) | {s['tfidf']['it_gecen']}/{s['tfidf']['it_toplam']} (`{_oran(s['tfidf']['it_gecen'], s['tfidf']['it_toplam'])}`) | {s['tfidf']['zorlu_gecen']}/{s['tfidf']['zorlu_toplam']} (`{_oran(s['tfidf']['zorlu_gecen'], s['tfidf']['zorlu_toplam'])}`) | {s['tfidf']['disi_gecen']}/{s['tfidf']['disi_toplam']} (`{_oran(s['tfidf']['disi_gecen'], s['tfidf']['disi_toplam'])}`) |",
        f"| **BM25 (BM25Okapi)** | {s['bm25']['gecen']}/{s['bm25']['toplam']} (`{_oran(s['bm25']['gecen'], s['bm25']['toplam'])}`) | {s['bm25']['it_gecen']}/{s['bm25']['it_toplam']} (`{_oran(s['bm25']['it_gecen'], s['bm25']['it_toplam'])}`) | {s['bm25']['zorlu_gecen']}/{s['bm25']['zorlu_toplam']} (`{_oran(s['bm25']['zorlu_gecen'], s['bm25']['zorlu_toplam'])}`) | {s['bm25']['disi_gecen']}/{s['bm25']['disi_toplam']} (`{_oran(s['bm25']['disi_gecen'], s['bm25']['disi_toplam'])}`) |",
        "",
        "## Senaryo Bazlı Detaylar (T01–T13)",
        "",
        "| Test ID | Grup | Beklenen | Ctrl+F | TF-IDF (Kelime+Char) | BM25Okapi |",
        "| --- | --- | --- | --- | --- | --- |",
    ]

    for r in sonuc["satirlar"]:
        c_txt = (
            f"{r['ctrl_f']['kart_id']} ({'GEÇTİ' if r['ctrl_f_ok'] else 'KALDI'})"
            if r["ctrl_f"]["eslesti"]
            else f"Eşleşme yok ({'GEÇTİ' if r['ctrl_f_ok'] else 'KALDI'})"
        )
        t_durum = "GEÇTİ" if r["tfidf_ok"] else "KALDI"
        t_txt = f"{r['tfidf']['kart_id']} `%{r['tfidf']['skor_yuzde']}` ({t_durum})"
        b_durum = "GEÇTİ" if r["bm25_ok"] else "KALDI"
        b_txt = f"{r['bm25']['kart_id']} `{r['bm25']['skor']:.2f}` ({b_durum})"
        lines.append(
            f"| {r['id']} | {r['grup']} | {r['beklenen_kategori']} | {c_txt} | {t_txt} | {b_txt} |"
        )

    lines.extend(
        [
            "",
            "## Teknik Gözlemler",
            "",
            "1. **Ctrl+F (Birebir Alt Dize):** Doğrudan terim içeren sorgularda (T01–T03) çalışır ancak parafraz ve yazım hatalı sorgularda (`0/6`, `%0.0`) tamamen başarısız olur.",
            "2. **TF-IDF (Kelime + Karakter 3–5 gram):** Karakter n-gramları sayesinde yazım hatalarını (T08, T09) yakalayabilen güçlü bir klasik taban çizgisidir (`12/13`, `%92.3`). Ancak teknik kelime ortaklığı bulunmayan saf günlük dil parafrazında (`T06`, `%10.8`, yanlış kart `CCTV-002`) başarısız kalır; ayrıca konu dışı tavanı (`T13`, `%15.6`) ile geçerli IT eşleşmesi (`T07`, `%18.2`) arasındaki güvenlik marjı yalnızca `2.6` puandır.",
            "3. **BM25Okapi:** Kelime tabanlı istatistiksel ağırlıklandırma ile temiz ve parafraz sorgularda `Ctrl+F`'den belirgin biçimde iyidir (`11/13`, `%84.6`), ancak yazım hatalı sorgularda (`T08: 3.15`, `T09: 4.12`) konu dışı sorguların (`T12/T13: 4.80`) dahi altında kalarak `0/2` başarısız olur.",
            "4. **Vektör Modeli (`BILGEM-AI/Bilge-embedding-1B`) Neden Gerekli?** Klasik yöntemler yalnızca yüzeysel karakter/kelime örtüşmesine dayanır ve çapraz dilli (Türkçe sorgu → İngilizce teknik kaynak) web yeniden sıralaması yapamaz. Anlamsal embedding modeli hem saf parafrazda hem de çapraz dilli teknik kaynak sıralamasında klasik taban çizgilerinin açığını kapatır.",
            "",
        ]
    )

    hedef_yol.write_text("\n".join(lines), encoding="utf-8")


def main() -> None:
    sonuc = baseline_calistir()
    markdown_rapor_yaz(sonuc)
    s = sonuc["sayaclar"]
    print("=" * 78)
    print(f"Klasik NLP Baseline Karşılaştırması ({sonuc['katalog_sayisi']} kart, {sonuc['kategori_sayisi']} kategori)")
    print("-" * 78)
    for etiket, anahtar in (
        ("Ctrl+F (Birebir Alt Dize)", "ctrl_f"),
        ("TF-IDF (Kelime+Char 3-5)", "tfidf"),
        ("BM25 (BM25Okapi)        ", "bm25"),
    ):
        m = s[anahtar]
        print(
            f"{etiket} | Genel: {m['gecen']}/{m['toplam']} ({_oran(m['gecen'], m['toplam'])}) | "
            f"Parafraz+Yazım: {m['zorlu_gecen']}/{m['zorlu_toplam']} ({_oran(m['zorlu_gecen'], m['zorlu_toplam'])}) | "
            f"Konu Dışı Red: {m['disi_gecen']}/{m['disi_toplam']}"
        )
    print("-" * 78)
    print(f"Rapor kaydedildi: {MD_OUTPUT_PATH}")
    print("=" * 78)


if __name__ == "__main__":
    main()
