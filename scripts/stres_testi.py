#!/usr/bin/env python3
"""BİLGE 3 Katmanlı Hibrit Arama ve Web Rerank — Sıkı Stres Testi Aracı.

Yalnızca Python standart kütüphanelerini kullanır; ek kurulum gerektirmez.
Her sorguda yalnızca `karar_modu` değil, `beklenen_ekip` (ve çoklu sorun
senaryosunda birincil + ikincil ekip eşleşmesi) birlikte doğrulanır.

Kullanım:
    python scripts/stres_testi.py --url https://ornek.trycloudflare.com
    python scripts/stres_testi.py --url http://127.0.0.1:8000 --esik 52.0 --web-modu oto
"""

from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.error
import urllib.request

TEST_SENARYOLARI = [
    {
        "id": 1,
        "sorgu": "Outlook açılmıyor, sürekli şifre sorup duruyor",
        "beklenen_mod": "kurumsal_kb",
        "beklenen_ekip": "E-Posta / Ofis Uygulamaları",
        "beklenen_ekipler_kumesi": None,
    },
    {
        "id": 2,
        "sorgu": "Ekran bir anda masmavi oldu, garip kodlar çıktı kapandı",
        "beklenen_mod": "kurumsal_kb",
        "beklenen_ekip": "İşletim Sistemi / İmaj",
        "beklenen_ekipler_kumesi": None,
    },
    {
        "id": 3,
        "sorgu": "internet yok",
        "beklenen_mod": "kurumsal_kb",
        "beklenen_ekip": "Ağ / İnternet / VPN",
        "beklenen_ekipler_kumesi": None,
    },
    {
        "id": 4,
        "sorgu": "Hem VPN kopuyor hem de yazıcıdan çıktı alamıyorum",
        "beklenen_mod": "kurumsal_kb",
        "beklenen_ekip": "Ağ / İnternet / VPN + Ağ Yazıcısı",
        "beklenen_ekipler_kumesi": {"Ağ / İnternet / VPN", "Ağ Yazıcısı"},
    },
    {
        "id": 5,
        "sorgu": "kanka pcden ses gelmiyo kulaklik takili ama tik yok",
        "beklenen_mod": "hibrit_web",
        "beklenen_ekip": "Genel IT Destek (Katalog Dışı)",
        "beklenen_ekipler_kumesi": None,
    },
    {
        "id": 6,
        "sorgu": "Docker konteyneri port 8080 zaten kullaniliyor hatasi veriyor",
        "beklenen_mod": "hibrit_web",
        "beklenen_ekip": "Genel IT Destek (Katalog Dışı)",
        "beklenen_ekipler_kumesi": None,
    },
    {
        "id": 7,
        "sorgu": "Bugün hava nasıl olacak, dışarı çıkayım mı?",
        "beklenen_mod": "kapsam_disi",
        "beklenen_ekip": "IT Kapsamı Dışı",
        "beklenen_ekipler_kumesi": None,
    },
]


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="BİLGE 3 Katmanlı Hibrit API sıkı stres testi koşucusu"
    )
    parser.add_argument(
        "--url",
        default="http://127.0.0.1:8000",
        help="Canlı API adresi (varsayılan: http://127.0.0.1:8000)",
    )
    parser.add_argument(
        "--esik",
        type=float,
        default=52.0,
        help="Kurumsal bilgi tabanı güven eşiği %% (varsayılan: 52.0)",
    )
    parser.add_argument(
        "--web-modu",
        dest="web_modu",
        choices=["oto", "zorunlu", "kapali"],
        default="oto",
        help="Canlı web arama modu: oto | zorunlu | kapali (varsayılan: oto)",
    )
    parser.add_argument(
        "--timeout",
        type=int,
        default=45,
        help="İstek zaman aşımı saniyesi (varsayılan: 45)",
    )
    return parser.parse_args()


def http_json(url: str, method: str = "GET", payload: dict | None = None, timeout: int = 45):
    data = None
    headers = {"Accept": "application/json"}
    if payload is not None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        headers["Content-Type"] = "application/json; charset=utf-8"

    req = urllib.request.Request(url=url, data=data, headers=headers, method=method)
    t0 = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            body = resp.read().decode("utf-8", errors="replace")
            elapsed = round((time.perf_counter() - t0) * 1000.0, 1)
            return int(resp.getcode()), json.loads(body), None, elapsed
    except urllib.error.HTTPError as err:
        elapsed = round((time.perf_counter() - t0) * 1000.0, 1)
        body = err.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(body)
        except Exception:
            parsed = None
        return int(err.code), parsed, f"HTTP {err.code}", elapsed
    except Exception as exc:
        elapsed = round((time.perf_counter() - t0) * 1000.0, 1)
        return 0, None, str(exc), elapsed


def kisalt(metin: str, limit: int) -> str:
    return metin if len(metin) <= limit else metin[: limit - 3] + "..."


def kontrol_et(senaryo: dict, veri: dict) -> tuple[bool, str, str]:
    karar_modu = str(veri.get("karar_modu") or "")
    birincil = str(veri.get("onerilen_ekip") or veri.get("tahmini_kategori") or "-")
    ikincil_list = veri.get("ikincil_birimler")
    if not isinstance(ikincil_list, list):
        ikincil_tek = veri.get("ikincil_birim")
        ikincil_list = [ikincil_tek] if ikincil_tek else []

    ekip_ozet = birincil if not ikincil_list else f"{birincil} + {', '.join(ikincil_list)}"
    hatalar = []

    if karar_modu != senaryo["beklenen_mod"]:
        hatalar.append(f"mod={karar_modu} (beklenen={senaryo['beklenen_mod']})")

    beklenen_kume = senaryo.get("beklenen_ekipler_kumesi")
    if beklenen_kume is not None:
        alinan_kume = {birincil} | set(ikincil_list)
        if not beklenen_kume.issubset(alinan_kume):
            hatalar.append(
                f"ekipler={sorted(alinan_kume)} (beklenen={sorted(beklenen_kume)})"
            )
    else:
        if birincil != senaryo["beklenen_ekip"]:
            hatalar.append(f"ekip={birincil} (beklenen={senaryo['beklenen_ekip']})")
        if karar_modu == "hibrit_web" and ikincil_list:
            hatalar.append(f"hibrit_web ikincil_birimler boş olmalı ({ikincil_list})")

    return len(hatalar) == 0, ekip_ozet, "; ".join(hatalar)


def main() -> None:
    args = parse_args()
    base_url = args.url.strip().rstrip("/")

    print("=" * 132)
    print("BİLGE 3 KATMANLI HİBRİT ARAMA — SIKI STRES TESTİ (Karar Modu + Ekip Doğrulaması)")
    print(f"Hedef API: {base_url} | Eşik: %{args.esik} | Web Modu: {args.web_modu}")
    print("=" * 132)

    code, health, err, ms = http_json(f"{base_url}/durum", method="GET", timeout=args.timeout)
    if code == 404:
        code, health, err, ms = http_json(f"{base_url}/", method="GET", timeout=args.timeout)
    if code != 200 or not isinstance(health, dict) or health.get("durum") != "calisiyor":
        print(f"HATA: API sağlık kontrolü başarısız ({err or code}). Sunucu adresini doğrulayın.")
        sys.exit(1)

    print(
        f"Bağlantı OK ({ms} ms) | Model: {health.get('model')} | Cihaz: {health.get('cihaz')} | "
        f"Katalog: {health.get('katalog_sayisi')} kart ({health.get('kategori_sayisi', '-')} kategori) | "
        f"Depolama: {health.get('depolama', '-')}"
    )
    print("-" * 132)

    header = (
        f"{'#':<3} {'Sorgu':<40} {'Mod':<12} {'Skor':<7} "
        f"{'Alınan Ekip':<34} {'Web':<4} {'Süre':<8} {'Sonuç'}"
    )
    print(header)
    print("-" * 132)

    gecen = 0
    kalan = 0
    uyarilar: list[str] = []

    for senaryo in TEST_SENARYOLARI:
        idx = senaryo["id"]
        sorgu = senaryo["sorgu"]
        govde = {
            "aciklama": sorgu,
            "top_k": 3,
            "esik": args.esik,
            "tekrar_esigi": 65.0,
            "web_modu": args.web_modu,
            "web_ara": args.web_modu == "zorunlu",
        }
        status, data, req_err, client_ms = http_json(
            f"{base_url}/analiz", method="POST", payload=govde, timeout=args.timeout
        )

        if status != 200 or not isinstance(data, dict):
            kalan += 1
            print(
                f"{idx:<3} {kisalt(sorgu, 38):<40} {'HATA':<12} {'-':<7} "
                f"{kisalt(str(req_err), 32):<34} {'0':<4} {client_ms:>5.1f}ms KALDI"
            )
            continue

        ok, ekip_ozet, sebep = kontrol_et(senaryo, data)
        if ok:
            gecen += 1
        else:
            kalan += 1

        karar_modu = str(data.get("karar_modu") or "-")
        yerel_skor = f"%{data.get('en_yuksek_skor', 0.0)}"
        web_sayisi = len(data.get("web_sonuclari") or [])
        gecikme = data.get("gecikme_ms", client_ms)
        sonuc_etiketi = "GEÇTİ" if ok else f"KALDI ({sebep})"

        if data.get("web_uyari"):
            uyarilar.append(f"#{idx}: {data['web_uyari']}")

        print(
            f"{idx:<3} {kisalt(sorgu, 38):<40} {karar_modu:<12} {yerel_skor:<7} "
            f"{kisalt(ekip_ozet, 32):<34} {web_sayisi:<4} {gecikme:>5}ms {sonuc_etiketi}"
        )

    print("-" * 132)
    toplam = len(TEST_SENARYOLARI)
    print(f"ÖZET: {gecen}/{toplam} test GEÇTİ, {kalan} test KALDI.")
    if uyarilar:
        print("Web Uyarıları:")
        for u in uyarilar:
            print(f"  - {u}")
    print("=" * 132)
    if kalan > 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
