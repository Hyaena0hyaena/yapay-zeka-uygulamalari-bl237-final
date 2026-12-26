#!/usr/bin/env python3
"""BİLGE 3 Katmanlı Hibrit Anlamsal Arama ve Web Rerank — Stres Testi Aracı.

Yalnızca Python standart kütüphanelerini kullanır; ek kurulum gerektirmez.
Kullanım:
    python scripts/stres_testi.py --url https://ornek.trycloudflare.com
    python scripts/stres_testi.py --url http://127.0.0.1:8000 --web-modu oto
"""

from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.error
import urllib.request

SORGULAR = [
    "Outlook açılmıyor, sürekli şifre sorup duruyor",
    "kanka pcden ses gelmiyo kulaklik takili ama tik yok",
    "internet yok",
    "Hem VPN kopuyor hem de yazıcıdan çıktı alamıyorum",
    "Ekran bir anda masmavi oldu, garip kodlar çıktı kapandı",
    "RTX 4060 ekran kartım oyunlarda 95 derece oluyor ne yapayım?",
    "Bugün hava nasıl olacak, dışarı çıkayım mı?",
]


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="BİLGE 3 Katmanlı Hibrit API stres testi koşucusu"
    )
    parser.add_argument(
        "--url",
        default="http://127.0.0.1:8000",
        help="Canlı API adresi (varsayılan: http://127.0.0.1:8000)",
    )
    parser.add_argument(
        "--esik",
        type=float,
        default=45.0,
        help="Kurumsal bilgi tabanı güven eşiği %% (varsayılan: 45.0)",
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


def main() -> None:
    args = parse_args()
    base_url = args.url.strip().rstrip("/")

    print("=" * 116)
    print("BİLGE 3 KATMANLI HİBRİT ARAMA VE WEB RERANK — STRES TESTİ")
    print(f"Hedef API: {base_url} | Eşik: %{args.esik} | Web Modu: {args.web_modu}")
    print("=" * 116)

    code, health, err, ms = http_json(f"{base_url}/", method="GET", timeout=args.timeout)
    if code != 200 or not isinstance(health, dict) or health.get("durum") != "calisiyor":
        print(f"HATA: API sağlık kontrolü başarısız ({err or code}). Sunucu adresini doğrulayın.")
        sys.exit(1)

    print(
        f"Bağlantı OK ({ms} ms) | Model: {health.get('model')} | Cihaz: {health.get('cihaz')} | "
        f"Katalog: {health.get('katalog_sayisi')} | Web Aktif: {health.get('web_arama_aktif', '-')}"
    )
    print("-" * 116)

    header = (
        f"{'#':<3} {'Sorgu':<44} {'Karar Modu':<14} {'Yerel Skor':<11} "
        f"{'Yönlendirilen Ekip':<27} {'Web':<5} {'Süre':<8}"
    )
    print(header)
    print("-" * 116)

    mod_sayaci: dict[str, int] = {}
    uyarilar: list[str] = []

    for idx, sorgu in enumerate(SORGULAR, start=1):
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
            print(f"{idx:<3} {kisalt(sorgu, 42):<44} {'HATA':<14} {'-':<11} {kisalt(str(req_err), 25):<27} {'0':<5} {client_ms:>5.1f}ms")
            continue

        karar_modu = str(data.get("karar_modu") or data.get("karar") or "-")
        mod_sayaci[karar_modu] = mod_sayaci.get(karar_modu, 0) + 1

        yerel_skor = f"%{data.get('en_yuksek_skor', 0.0)}"
        if karar_modu == "kapsam_disi":
            ekip = "- (Kapsam Dışı)"
        else:
            ekip = str(data.get("tahmini_kategori") or "-")
            if data.get("coklu_sorun") and data.get("ikincil_birim"):
                ekip = f"{ekip} + {data['ikincil_birim']}"

        web_sonuclari = data.get("web_sonuclari") or []
        web_sayisi = len(web_sonuclari)
        gecikme = data.get("gecikme_ms", client_ms)

        if data.get("web_uyari"):
            uyarilar.append(f"#{idx}: {data['web_uyari']}")

        print(
            f"{idx:<3} {kisalt(sorgu, 42):<44} {karar_modu:<14} {yerel_skor:<11} "
            f"{kisalt(ekip, 25):<27} {web_sayisi:<5} {gecikme:>5}ms"
        )

    print("-" * 116)
    ozet = ", ".join(f"{k}: {v}" for k, v in sorted(mod_sayaci.items()))
    print(f"Karar Modu Dağılımı: {ozet or 'Sonuç yok'}")
    if uyarilar:
        print("Web Uyarıları:")
        for u in uyarilar:
            print(f"  - {u}")
    print("=" * 116)


if __name__ == "__main__":
    main()
