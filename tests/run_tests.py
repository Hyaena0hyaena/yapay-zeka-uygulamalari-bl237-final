#!/usr/bin/env python3
"""BİLGE Akıllı IT Teknik Destek ve Arıza Eşleştirici — Otomatik API Test Koşucusu.

Yalnızca Python standart kütüphanelerini kullanır; ek paket kurulumu gerektirmez.
Hem Google Colab içinde (varsayılan http://127.0.0.1:8000) hem de dışarıdan
Cloudflare Tunnel adresi (--url https://...trycloudflare.com) ile çalışır.
"""

from __future__ import annotations

import argparse
import csv
import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
SCENARIOS_PATH = SCRIPT_DIR / "test_senaryolari.json"
CSV_OUTPUT_PATH = SCRIPT_DIR / "test_sonuclari.csv"
MD_OUTPUT_PATH = SCRIPT_DIR / "test_sonuclari.md"

CSV_COLUMNS = [
    "Test ID",
    "Grup",
    "Girdi",
    "HTTP Kodu",
    "Beklenen Karar",
    "Alınan Karar",
    "En Yüksek Skor (%)",
    "Ham Kosinüs",
    "Beklenen Kategori",
    "Tahmini Kategori",
    "Klasik Arama Eşleşme Sayısı",
    "Tekrarlayan Arıza",
    "Gecikme (ms)",
    "Başarı",
    "Sebep",
]


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="BİLGE IT Teknik Destek API otomatik test koşucusu"
    )
    parser.add_argument(
        "--url",
        default="http://127.0.0.1:8000",
        help="Hedef API adresi (varsayılan: http://127.0.0.1:8000)",
    )
    parser.add_argument(
        "--esik",
        type=float,
        default=52.0,
        help="Güven eşiği yüzdesi (varsayılan: 52.0)",
    )
    parser.add_argument(
        "--tekrar-esigi",
        dest="tekrar_esigi",
        type=float,
        default=65.0,
        help="Tekrarlayan arıza eşiği yüzdesi (varsayılan: 65.0)",
    )
    parser.add_argument(
        "--timeout",
        type=int,
        default=30,
        help="HTTP istek zaman aşımı saniyesi (varsayılan: 30)",
    )
    return parser.parse_args()


def http_json_request(
    url: str,
    method: str = "GET",
    payload: dict | None = None,
    timeout: int = 30,
) -> tuple[int, dict | None, str | None, float]:
    """HTTP isteği gönderir ve (http_kodu, json_veri, hata_metni, sure_ms) döndürür."""
    data_bytes = None
    headers = {"Accept": "application/json"}
    if payload is not None:
        data_bytes = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        headers["Content-Type"] = "application/json; charset=utf-8"

    request = urllib.request.Request(
        url=url,
        data=data_bytes,
        headers=headers,
        method=method,
    )

    baslangic = time.perf_counter()
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            status_code = int(response.getcode())
            raw_body = response.read().decode("utf-8", errors="replace")
            elapsed_ms = round((time.perf_counter() - baslangic) * 1000.0, 1)
            parsed = json.loads(raw_body) if raw_body.strip() else None
            return status_code, parsed, None, elapsed_ms
    except urllib.error.HTTPError as err:
        elapsed_ms = round((time.perf_counter() - baslangic) * 1000.0, 1)
        raw_body = ""
        try:
            raw_body = err.read().decode("utf-8", errors="replace")
        except Exception:
            raw_body = ""
        parsed = None
        if raw_body.strip():
            try:
                parsed = json.loads(raw_body)
            except json.JSONDecodeError:
                parsed = None
        hata_detay = (
            parsed.get("hata")
            if isinstance(parsed, dict) and parsed.get("hata")
            else f"HTTP {err.code}"
        )
        return int(err.code), parsed, str(hata_detay), elapsed_ms
    except urllib.error.URLError as err:
        elapsed_ms = round((time.perf_counter() - baslangic) * 1000.0, 1)
        return 0, None, f"Bağlantı hatası: {err.reason}", elapsed_ms
    except TimeoutError:
        elapsed_ms = round((time.perf_counter() - baslangic) * 1000.0, 1)
        return 0, None, f"İstek zaman aşımına uğradı ({timeout} sn)", elapsed_ms
    except OSError as err:
        elapsed_ms = round((time.perf_counter() - baslangic) * 1000.0, 1)
        return 0, None, f"Ağ/soket hatası: {err}", elapsed_ms
    except json.JSONDecodeError as err:
        elapsed_ms = round((time.perf_counter() - baslangic) * 1000.0, 1)
        return 0, None, f"Geçersiz JSON yanıtı: {err}", elapsed_ms


def format_opt(value) -> str:
    if value is None:
        return "-"
    if isinstance(value, bool):
        return "Evet" if value else "Hayır"
    return str(value)


def escape_md(value) -> str:
    text = str(value if value is not None else "-")
    if text != "" and text.strip() == "":
        return "`\"   \"` (boşluk)"
    return text.replace("\r\n", " ").replace("\n", " ").replace("|", "\\|")


def evaluate_scenario(
    senaryo: dict,
    http_kodu: int,
    veri: dict | None,
    hata_metni: str | None,
    olculen_ms: float,
) -> tuple[dict, bool]:
    beklenen_http = int(senaryo["beklenen_http"])
    beklenen_karar = senaryo.get("beklenen_karar")
    beklenen_kategori = senaryo.get("beklenen_kategori")
    beklenen_tekrar = senaryo.get("beklenen_tekrar")

    alinan_karar = None
    en_yuksek_skor = None
    ham_kosinus = None
    tahmini_kategori = None
    klasik_eslesen_sayisi = None
    tekrarlayan_ariza = None
    gecikme_ms = olculen_ms

    if isinstance(veri, dict) and http_kodu == 200:
        alinan_karar = veri.get("karar")
        en_yuksek_skor = veri.get("en_yuksek_skor")
        en_yakin_aday = veri.get("en_yakin_aday")
        if isinstance(en_yakin_aday, dict):
            ham_kosinus = en_yakin_aday.get("ham_kosinus")
        tahmini_kategori = veri.get("tahmini_kategori")
        klasik = veri.get("klasik_arama_karsilastirma")
        if isinstance(klasik, dict):
            klasik_eslesen_sayisi = klasik.get("eslesen_sayisi")
        tekrarlayan_ariza = veri.get("tekrarlayan_ariza")
        if veri.get("gecikme_ms") is not None:
            gecikme_ms = veri.get("gecikme_ms")

    sebepler = []
    if beklenen_http == 400:
        if http_kodu != 400:
            ek = f" ({hata_metni})" if hata_metni and http_kodu == 0 else ""
            sebepler.append(f"HTTP 400 bekleniyordu, {http_kodu} döndü{ek}")
    else:
        if http_kodu != beklenen_http:
            ek = f" ({hata_metni})" if hata_metni else ""
            sebepler.append(f"HTTP {beklenen_http} bekleniyordu, {http_kodu} döndü{ek}")
        else:
            if not isinstance(veri, dict):
                sebepler.append("Sunucudan geçerli JSON nesnesi dönmedi")
            else:
                if beklenen_karar is not None and alinan_karar != beklenen_karar:
                    sebepler.append(
                        f"Karar uyumsuz (beklenen={beklenen_karar}, alınan={alinan_karar})"
                    )
                if beklenen_kategori is not None and tahmini_kategori != beklenen_kategori:
                    sebepler.append(
                        f"Kategori uyumsuz (beklenen={beklenen_kategori}, alınan={tahmini_kategori})"
                    )
                if beklenen_tekrar is not None and tekrarlayan_ariza != beklenen_tekrar:
                    sebepler.append(
                        f"Tekrarlayan arıza uyumsuz (beklenen={beklenen_tekrar}, alınan={tekrarlayan_ariza})"
                    )

    basarili = len(sebepler) == 0
    row = {
        "Test ID": senaryo["id"],
        "Grup": senaryo["grup"],
        "Girdi": senaryo["aciklama"],
        "HTTP Kodu": http_kodu,
        "Beklenen Karar": format_opt(beklenen_karar),
        "Alınan Karar": format_opt(alinan_karar),
        "En Yüksek Skor (%)": format_opt(en_yuksek_skor),
        "Ham Kosinüs": format_opt(ham_kosinus),
        "Beklenen Kategori": format_opt(beklenen_kategori),
        "Tahmini Kategori": format_opt(tahmini_kategori),
        "Klasik Arama Eşleşme Sayısı": format_opt(klasik_eslesen_sayisi),
        "Tekrarlayan Arıza": format_opt(tekrarlayan_ariza),
        "Gecikme (ms)": gecikme_ms,
        "Başarı": "GEÇTİ" if basarili else "KALDI",
        "Sebep": "-" if basarili else "; ".join(sebepler),
        "_raw_klasik_sayisi": klasik_eslesen_sayisi,
        "_raw_alinan_karar": alinan_karar,
        "_raw_gecikme_ms": float(gecikme_ms) if gecikme_ms is not None else None,
        "_raw_http": http_kodu,
    }
    return row, basarili


def write_csv_report(rows: list[dict]) -> None:
    with CSV_OUTPUT_PATH.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=CSV_COLUMNS, extrasaction="ignore")
        writer.writeheader()
        for row in rows:
            writer.writerow(row)


def _yukle_klasik_baseline() -> dict | None:
    try:
        sys.path.insert(0, str(SCRIPT_DIR))
        import baseline_karsilastirma  # type: ignore

        return baseline_karsilastirma.baseline_calistir()
    except Exception:
        return None


def run_sqlite_persistence_test(base_url: str, timeout: int = 30) -> dict:
    """POST /ticket-ekle + GET /ticketlar ile SQLite kalıcılık ve sıralama doğrulaması yapar."""
    ozgun_aciklama = f"Otomatik SQLite kalıcılık doğrulama testi ({int(time.time())})"
    ekle_govde = {
        "aciklama": ozgun_aciklama,
        "kategori": "Ağ / İnternet / VPN",
        "cozum_id": "AGV-001",
        "durum": "Çözüldü",
    }
    ekle_code, ekle_veri, ekle_err, ekle_ms = http_json_request(
        f"{base_url}/ticket-ekle", method="POST", payload=ekle_govde, timeout=timeout
    )
    if ekle_code != 200 or not isinstance(ekle_veri, dict) or ekle_veri.get("durum") != "eklendi":
        return {
            "basarili": False,
            "ticket_id": "-",
            "toplam": "-",
            "gecikme_ms": ekle_ms,
            "detay": f"POST /ticket-ekle başarısız (HTTP {ekle_code}: {ekle_err})",
        }

    yeni_id = str(ekle_veri.get("ticket_id") or "")
    liste_code, liste_veri, liste_err, liste_ms = http_json_request(
        f"{base_url}/ticketlar", method="GET", timeout=timeout
    )
    toplam_ms = round(ekle_ms + liste_ms, 1)
    if liste_code != 200 or not isinstance(liste_veri, dict):
        return {
            "basarili": False,
            "ticket_id": yeni_id,
            "toplam": "-",
            "gecikme_ms": toplam_ms,
            "detay": f"GET /ticketlar başarısız (HTTP {liste_code}: {liste_err})",
        }

    kayitlar = liste_veri.get("kayitlar")
    if not isinstance(kayitlar, list) or not kayitlar:
        return {
            "basarili": False,
            "ticket_id": yeni_id,
            "toplam": 0,
            "gecikme_ms": toplam_ms,
            "detay": "GET /ticketlar boş kayıt listesi döndürdü",
        }

    ilk = kayitlar[0]
    eslesti = (
        ilk.get("ticket_id") == yeni_id
        and ilk.get("aciklama") == ozgun_aciklama
        and ilk.get("kategori") == ekle_govde["kategori"]
    )
    if not eslesti:
        return {
            "basarili": False,
            "ticket_id": yeni_id,
            "toplam": len(kayitlar),
            "gecikme_ms": toplam_ms,
            "detay": f"Eklenen kayıt ({yeni_id}) GET /ticketlar ilk sırasında bulunamadı (ilk={ilk.get('ticket_id')})",
        }

    return {
        "basarili": True,
        "ticket_id": yeni_id,
        "toplam": len(kayitlar),
        "gecikme_ms": toplam_ms,
        "detay": f"{yeni_id} eklendi ve GET /ticketlar ilk sırasında doğrulandı ({liste_veri.get('depolama', 'SQLite')})",
    }


def write_markdown_report(
    rows: list[dict],
    base_url: str,
    health_info: dict,
    esik: float,
    tekrar_esigi: float,
    summary: dict,
    baseline_ozet: dict | None = None,
    sqlite_test: dict | None = None,
) -> None:
    lines = [
        "# BİLGE Akıllı IT Teknik Destek — Otomatik API Test Sonuçları",
        "",
        "## Test Ortamı ve Özet Metrikler",
        "",
        f"- **API Adresi:** `{base_url}`",
        f"- **Model:** `{health_info.get('model', '-')}` | **Cihaz:** `{health_info.get('cihaz', '-')}`",
        f"- **Katalog / Geçmiş:** {health_info.get('katalog_sayisi', '-')} kart / {health_info.get('gecmis_sayisi', '-')} kayıt",
        f"- **Kullanılan Güven Eşiği:** `%{esik}` | **Tekrar Eşiği:** `%{tekrar_esigi}`",
        f"- **Toplam Test:** {summary['toplam']} | **Geçen:** {summary['gecen']} | **Kalan:** {summary['kalan']} | **Başarı Oranı:** `%{summary['basari_orani']}`",
        f"- **Ortalama Gecikme:** `{summary['ortalama_gecikme_ms']} ms`",
        f"- **Parafraz + Yazım Hatalı Grubu ({summary['zorlu_toplam']} test) Karşılaştırması:**",
        f"  - **Klasik Arama (`eslesen_sayisi > 0`) Yakalama Oranı:** {summary['klasik_yakalanan']}/{summary['zorlu_toplam']} (`%{summary['klasik_orani']}`)",
        f"  - **BİLGE Anlamsal Eşleştirme Yakalama Oranı:** {summary['bilge_yakalanan']}/{summary['zorlu_toplam']} (`%{summary['bilge_orani']}`)",
        "",
    ]

    if baseline_ozet and isinstance(baseline_ozet.get("sayaclar"), dict):
        bs = baseline_ozet["sayaclar"]
        metin_testleri = [r for r in rows if r["_raw_http"] == 200]
        bilge_metin_gecen = sum(1 for r in metin_testleri if r["Başarı"] == "GEÇTİ")
        bilge_metin_toplam = len(metin_testleri)
        bilge_metin_oran = (
            round((bilge_metin_gecen / bilge_metin_toplam) * 100.0, 1)
            if bilge_metin_toplam > 0
            else 0.0
        )

        def _pct(a: int, b: int) -> str:
            return f"%{round((a / b) * 100.0, 1)}" if b > 0 else "%0.0"

        lines.extend(
            [
                "## Yöntem Karşılaştırması (Ctrl+F vs. TF-IDF vs. BM25 vs. BİLGE)",
                "",
                "| Yöntem | Genel Başarı (T01–T13) | Parafraz + Yazım Hatalı (6 Test) |",
                "| --- | --- | --- |",
                f"| **Ctrl+F (Birebir Alt Dize)** | {bs['ctrl_f']['gecen']}/{bs['ctrl_f']['toplam']} (`{_pct(bs['ctrl_f']['gecen'], bs['ctrl_f']['toplam'])}`) | {bs['ctrl_f']['zorlu_gecen']}/{bs['ctrl_f']['zorlu_toplam']} (`{_pct(bs['ctrl_f']['zorlu_gecen'], bs['ctrl_f']['zorlu_toplam'])}`) |",
                f"| **TF-IDF (Kelime + Char 3–5 gram)** | {bs['tfidf']['gecen']}/{bs['tfidf']['toplam']} (`{_pct(bs['tfidf']['gecen'], bs['tfidf']['toplam'])}`) | {bs['tfidf']['zorlu_gecen']}/{bs['tfidf']['zorlu_toplam']} (`{_pct(bs['tfidf']['zorlu_gecen'], bs['tfidf']['zorlu_toplam'])}`) |",
                f"| **BM25 (BM25Okapi)** | {bs['bm25']['gecen']}/{bs['bm25']['toplam']} (`{_pct(bs['bm25']['gecen'], bs['bm25']['toplam'])}`) | {bs['bm25']['zorlu_gecen']}/{bs['bm25']['zorlu_toplam']} (`{_pct(bs['bm25']['zorlu_gecen'], bs['bm25']['zorlu_toplam'])}`) |",
                f"| **BILGEM-AI/Bilge-embedding-1B (`%{esik}`)** | {bilge_metin_gecen}/{bilge_metin_toplam} (`%{bilge_metin_oran}`) | {summary['bilge_yakalanan']}/{summary['zorlu_toplam']} (`%{summary['bilge_orani']}`) |",
                "",
            ]
        )

    lines.extend(
        [
            "## Detaylı Test Tablosu",
            "",
            "| " + " | ".join(CSV_COLUMNS) + " |",
            "| " + " | ".join(["---"] * len(CSV_COLUMNS)) + " |",
        ]
    )

    for row in rows:
        cells = [escape_md(row[col]) for col in CSV_COLUMNS]
        lines.append("| " + " | ".join(cells) + " |")

    if sqlite_test is not None:
        durum_str = "GEÇTİ" if sqlite_test["basarili"] else "KALDI"
        lines.extend(
            [
                "",
                "## SQLite Kalıcılık Testi (`POST /ticket-ekle` + `GET /ticketlar`)",
                "",
                f"- **Sonuç:** `{durum_str}` | **Eklenen Kayıt:** `{sqlite_test['ticket_id']}` | **Toplam Kayıt:** `{sqlite_test['toplam']}` | **Süre:** `{sqlite_test['gecikme_ms']} ms`",
                f"- **Detay:** {sqlite_test['detay']}",
            ]
        )

    lines.extend(
        [
            "",
            "---",
            "",
            "> **M01 (Manuel Arayüz Testi):** Sunucu kapalıyken veya yanlış URL girildiğinde arayüz Türkçe hata mesajı verir.",
            "",
        ]
    )

    MD_OUTPUT_PATH.write_text("\n".join(lines), encoding="utf-8")


def main() -> None:
    args = parse_args()
    base_url = args.url.strip().rstrip("/")

    if not SCENARIOS_PATH.is_file():
        print(f"HATA: Test senaryoları dosyası bulunamadı: {SCENARIOS_PATH}")
        sys.exit(1)

    try:
        senaryolar = json.loads(SCENARIOS_PATH.read_text(encoding="utf-8"))
    except Exception as exc:
        print(f"HATA: {SCENARIOS_PATH.name} dosyası okunamadı: {exc}")
        sys.exit(1)

    print("=" * 78)
    print("BİLGE Akıllı IT Teknik Destek — Otomatik API Test Başlatılıyor")
    print(f"Hedef URL: {base_url} | Eşik: %{args.esik} | Tekrar Eşiği: %{args.tekrar_esigi}")
    print("=" * 78)

    # 1) Sağlık kontrolü: GET /durum (404 ise GET / yedeği)
    health_code, health_data, health_err, health_ms = http_json_request(
        f"{base_url}/durum", method="GET", timeout=args.timeout
    )
    if health_code == 404:
        health_code, health_data, health_err, health_ms = http_json_request(
            f"{base_url}/", method="GET", timeout=args.timeout
        )
    if health_code != 200 or not isinstance(health_data, dict) or health_data.get("durum") != "calisiyor":
        detay = health_err or f"HTTP {health_code}"
        print(
            f"HATA: API sağlık kontrolü (GET {base_url}/durum) başarısız oldu: {detay}\n"
            "Lütfen Google Colab sunucusunun çalıştığını ve URL adresinin doğru olduğunu kontrol edin."
        )
        sys.exit(1)

    print(
        f"Sağlık kontrolü OK ({health_ms} ms) | Model: {health_data.get('model')} | "
        f"Cihaz: {health_data.get('cihaz')} | Katalog: {health_data.get('katalog_sayisi')} | "
        f"Geçmiş: {health_data.get('gecmis_sayisi')}"
    )
    print("-" * 78)

    # 2) Tüm senaryoları sırayla çalıştır
    results = []
    gecen = 0
    kalan = 0

    for senaryo in senaryolar:
        istek_govdesi = {
            "aciklama": senaryo["aciklama"],
            "top_k": 3,
            "esik": args.esik,
            "tekrar_esigi": args.tekrar_esigi,
        }
        http_kodu, veri, hata_metni, olculen_ms = http_json_request(
            f"{base_url}/analiz",
            method="POST",
            payload=istek_govdesi,
            timeout=args.timeout,
        )
        row, basarili = evaluate_scenario(
            senaryo, http_kodu, veri, hata_metni, olculen_ms
        )
        results.append(row)
        if basarili:
            gecen += 1
        else:
            kalan += 1

        durum_etiket = "GEÇTİ" if basarili else "KALDI"
        skor_bilgi = f"%{row['En Yüksek Skor (%)']}" if row["En Yüksek Skor (%)"] != "-" else "-"
        sebep_ek = f" | Sebep: {row['Sebep']}" if not basarili else ""
        print(
            f"[{durum_etiket}] {row['Test ID']} | {row['Grup']:<24} | "
            f"HTTP {row['HTTP Kodu']} | Karar: {row['Alınan Karar']} | "
            f"Skor: {skor_bilgi} | Klasik: {row['Klasik Arama Eşleşme Sayısı']} | "
            f"{row['Gecikme (ms)']} ms{sebep_ek}"
        )

    # 3) Özet istatistikler
    toplam = len(results)
    basari_orani = round((gecen / toplam) * 100.0, 1) if toplam > 0 else 0.0

    gecikmeler = [
        r["_raw_gecikme_ms"]
        for r in results
        if r["_raw_gecikme_ms"] is not None and r["_raw_http"] == 200
    ]
    ortalama_gecikme_ms = (
        round(sum(gecikmeler) / len(gecikmeler), 1) if gecikmeler else 0.0
    )

    zorlu_gruplar = {"Günlük Dil / Parafraz", "Yazım Hatalı / Günlük"}
    zorlu_satirlar = [r for r in results if r["Grup"] in zorlu_gruplar]
    zorlu_toplam = len(zorlu_satirlar)
    klasik_yakalanan = sum(
        1
        for r in zorlu_satirlar
        if isinstance(r["_raw_klasik_sayisi"], int) and r["_raw_klasik_sayisi"] > 0
    )
    bilge_yakalanan = sum(
        1 for r in zorlu_satirlar if r["_raw_alinan_karar"] == "eslesme_bulundu"
    )
    klasik_orani = (
        round((klasik_yakalanan / zorlu_toplam) * 100.0, 1) if zorlu_toplam > 0 else 0.0
    )
    bilge_orani = (
        round((bilge_yakalanan / zorlu_toplam) * 100.0, 1) if zorlu_toplam > 0 else 0.0
    )

    summary = {
        "toplam": toplam,
        "gecen": gecen,
        "kalan": kalan,
        "basari_orani": basari_orani,
        "ortalama_gecikme_ms": ortalama_gecikme_ms,
        "zorlu_toplam": zorlu_toplam,
        "klasik_yakalanan": klasik_yakalanan,
        "bilge_yakalanan": bilge_yakalanan,
        "klasik_orani": klasik_orani,
        "bilge_orani": bilge_orani,
    }

    # 3.5) SQLite kalıcılık testi: POST /ticket-ekle + GET /ticketlar
    sqlite_test = run_sqlite_persistence_test(base_url, timeout=args.timeout)
    sqlite_durum = "GEÇTİ" if sqlite_test["basarili"] else "KALDI"
    print(
        f"[{sqlite_durum}] SQLITE | POST /ticket-ekle + GET /ticketlar | "
        f"ID: {sqlite_test['ticket_id']} | Toplam: {sqlite_test['toplam']} | "
        f"{sqlite_test['gecikme_ms']} ms | {sqlite_test['detay']}"
    )

    # 4) CSV ve Markdown raporlarını yaz
    baseline_ozet = _yukle_klasik_baseline()
    write_csv_report(results)
    write_markdown_report(
        results,
        base_url,
        health_data,
        args.esik,
        args.tekrar_esigi,
        summary,
        baseline_ozet=baseline_ozet,
        sqlite_test=sqlite_test,
    )

    print("-" * 78)
    print(f"ÖZET: {gecen}/{toplam} senaryo GEÇTİ (%{basari_orani}), {kalan} senaryo KALDI | SQLite Testi: {sqlite_durum}")
    print(f"Ortalama Gecikme (HTTP 200): {ortalama_gecikme_ms} ms")
    print(
        f"Parafraz + Yazım Hatalı ({zorlu_toplam} test) -> "
        f"Klasik Arama: {klasik_yakalanan}/{zorlu_toplam} (%{klasik_orani}) | "
        f"BİLGE: {bilge_yakalanan}/{zorlu_toplam} (%{bilge_orani})"
    )
    print(f"CSV Raporu     : {CSV_OUTPUT_PATH}")
    print(f"Markdown Raporu: {MD_OUTPUT_PATH}")
    print(
        "Hatırlatma     : M01 (Manuel Arayüz Testi) — Sunucu kapalıyken veya yanlış URL "
        "girildiğinde arayüz Türkçe hata mesajı verir."
    )
    print("=" * 78)


if __name__ == "__main__":
    main()
