(() => {
  "use strict";

  const STORAGE_API_URL_KEY = "bilge_it_api_url";
  const REQUEST_TIMEOUT_MS = 30000;

  const DEFAULT_CATEGORIES = [
    "Donanım",
    "İşletim Sistemi / İmaj",
    "Ağ Yazıcısı",
    "E-İmza / Sertifika",
    "CCTV / Kamera",
    "Ağ / İnternet / VPN",
    "E-Posta / Ofis Uygulamaları",
  ];

  const EXAMPLE_QUERIES = {
    outlook: "Outlook açılmıyor, sürekli şifre sorup duruyor",
    coklu: "Hem VPN kopuyor hem de yazıcıdan çıktı alamıyorum",
    docker: "Docker konteyneri port 8080 zaten kullaniliyor hatasi veriyor",
    kapsamdisi: "Bugün hava nasıl olacak, dışarı çıkayım mı?",
  };

  const OUT_OF_SCOPE_SUGGESTIONS = [
    "Outlook açılmıyor, sürekli şifre sorup duruyor",
    "Ekran bir anda masmavi oldu, garip kodlar çıktı kapandı",
    "Docker konteyneri port 8080 zaten kullaniliyor hatasi veriyor",
  ];

  const dom = {
    tabBtnAnaliz: document.getElementById("tabBtnAnaliz"),
    tabBtnKayitlar: document.getElementById("tabBtnKayitlar"),
    viewAnaliz: document.getElementById("viewAnaliz"),
    viewKayitlar: document.getElementById("viewKayitlar"),

    statusPillBtn: document.getElementById("statusPillBtn"),
    statusPillText: document.getElementById("statusPillText"),
    apiConfigBar: document.getElementById("apiConfigBar"),
    apiUrlInput: document.getElementById("apiUrlInput"),
    testConnectionBtn: document.getElementById("testConnectionBtn"),
    closeApiBarBtn: document.getElementById("closeApiBarBtn"),

    globalAlert: document.getElementById("globalAlert"),
    globalAlertTitle: document.getElementById("globalAlertTitle"),
    globalAlertMessage: document.getElementById("globalAlertMessage"),
    closeGlobalAlertBtn: document.getElementById("closeGlobalAlertBtn"),

    issueTextarea: document.getElementById("issueTextarea"),
    charCounter: document.getElementById("charCounter"),
    analyzeBtn: document.getElementById("analyzeBtn"),
    analyzeSpinner: document.getElementById("analyzeSpinner"),
    analyzeBtnText: document.getElementById("analyzeBtnText"),
    clearQueryBtn: document.getElementById("clearQueryBtn"),
    thresholdSlider: document.getElementById("thresholdSlider"),
    thresholdValue: document.getElementById("thresholdValue"),
    webModeSelect: document.getElementById("webModeSelect"),
    exampleChips: document.getElementById("exampleChips"),
    analysisLoadingCard: document.getElementById("analysisLoadingCard"),
    analysisResultCard: document.getElementById("analysisResultCard"),

    subTabTicketsBtn: document.getElementById("subTabTicketsBtn"),
    subTabCatalogBtn: document.getElementById("subTabCatalogBtn"),
    panelTickets: document.getElementById("panelTickets"),
    panelCatalog: document.getElementById("panelCatalog"),
    ticketsCountPill: document.getElementById("ticketsCountPill"),
    catalogCountPill: document.getElementById("catalogCountPill"),
    ticketStorageTag: document.getElementById("ticketStorageTag"),

    newTicketForm: document.getElementById("newTicketForm"),
    ticketDescInput: document.getElementById("ticketDescInput"),
    ticketCategorySelect: document.getElementById("ticketCategorySelect"),
    ticketSolutionInput: document.getElementById("ticketSolutionInput"),
    ticketStatusSelect: document.getElementById("ticketStatusSelect"),
    submitTicketBtn: document.getElementById("submitTicketBtn"),
    ticketFormFeedback: document.getElementById("ticketFormFeedback"),
    refreshTicketsBtn: document.getElementById("refreshTicketsBtn"),
    exportTicketsCsvBtn: document.getElementById("exportTicketsCsvBtn"),
    ticketsTableBody: document.getElementById("ticketsTableBody"),

    catalogSearchInput: document.getElementById("catalogSearchInput"),
    catalogMatchCount: document.getElementById("catalogMatchCount"),
    refreshCatalogBtn: document.getElementById("refreshCatalogBtn"),
    catalogCategoryFilters: document.getElementById("catalogCategoryFilters"),
    catalogGrid: document.getElementById("catalogGrid"),
  };

  const state = {
    activeView: "analiz",
    activeSubTab: "tickets",
    isAnalyzing: false,
    isTesting: false,
    serverInfo: null,
    lastQuery: "",
    lastResult: null,
    tickets: [],
    ticketsLoaded: false,
    catalog: [],
    categories: DEFAULT_CATEGORIES.slice(),
    catalogLoaded: false,
    selectedCategory: "Tümü",
  };

  /* ==================== GÜVENLİ DOM & YARDIMCILAR ==================== */
  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function normalizeApiUrl(raw) {
    return String(raw || "").trim().replace(/\/+$/, "");
  }

  function turkishLower(text) {
    return String(text || "").replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase();
  }

  function formatScore(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return "0.0";
    return Math.max(0, Math.min(100, n)).toFixed(1);
  }

  function clampPercent(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(100, n));
  }

  function formatCosine(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return "0.0000";
    return n.toFixed(4);
  }

  function getUrgencyPillClass(aciliyet) {
    const v = turkishLower(aciliyet);
    if (v.includes("yüksek")) return "pill pill-rose";
    if (v.includes("orta")) return "pill pill-peach";
    if (v.includes("düşük")) return "pill pill-mint";
    return "pill pill-slate";
  }

  function getStatusPillClass(durum) {
    const v = turkishLower(durum);
    if (v.includes("çözüldü")) return "pill pill-mint";
    if (v.includes("teknisyen") || v.includes("aktar")) return "pill pill-peach";
    return "pill pill-sky";
  }

  function extractHost(url) {
    try {
      return new URL(url).hostname.replace(/^www\./i, "");
    } catch (_) {
      return "";
    }
  }

  function showAlert(title, message) {
    dom.globalAlertTitle.textContent = title || "Hata";
    dom.globalAlertMessage.textContent = message || "Beklenmeyen bir hata oluştu.";
    dom.globalAlert.classList.remove("hidden");
  }

  function hideAlert() {
    dom.globalAlert.classList.add("hidden");
  }

  function setStatusPill(kind, text) {
    dom.statusPillBtn.className = "status-pill";
    if (kind === "ok") dom.statusPillBtn.classList.add("is-ok");
    else if (kind === "error") dom.statusPillBtn.classList.add("is-error");
    else if (kind === "loading") dom.statusPillBtn.classList.add("is-loading");
    else dom.statusPillBtn.classList.add("is-idle");
    dom.statusPillText.textContent = text;
  }

  function toggleApiConfigBar(forceShow) {
    const shouldShow =
      typeof forceShow === "boolean"
        ? forceShow
        : dom.apiConfigBar.classList.contains("hidden");
    dom.apiConfigBar.classList.toggle("hidden", !shouldShow);
    dom.statusPillBtn.setAttribute("aria-expanded", String(shouldShow));
  }

  function saveApiUrl(url) {
    try {
      localStorage.setItem(STORAGE_API_URL_KEY, normalizeApiUrl(url));
    } catch (_) {
      // Depolama kısıtlıysa sessizce devam et
    }
  }

  function loadStoredApiUrl() {
    try {
      return normalizeApiUrl(localStorage.getItem(STORAGE_API_URL_KEY) || "");
    } catch (_) {
      return "";
    }
  }

  function getValidApiUrl() {
    const url = normalizeApiUrl(dom.apiUrlInput.value);
    dom.apiUrlInput.value = url;
    if (!url) {
      toggleApiConfigBar(true);
      showAlert("API Adresi Gerekli", "Üst çubuktaki API Adresi alanına Colab Cloudflare Tunnel adresini girin.");
      dom.apiUrlInput.focus();
      return null;
    }
    if (!/^https?:\/\/.+/i.test(url)) {
      toggleApiConfigBar(true);
      showAlert("Geçersiz Adres", "API adresi 'https://' veya 'http://' ile başlamalıdır.");
      dom.apiUrlInput.focus();
      return null;
    }
    saveApiUrl(url);
    return url;
  }

  /* ==================== GÜVENLİ FETCH (CREDENTIALS YOK) ==================== */
  async function fetchJson(url, options) {
    const controller = new AbortController();
    const timerId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const opts = Object.assign({}, options || {}, { signal: controller.signal });
      delete opts.credentials;

      const resp = await fetch(url, opts);
      let payload = null;
      const ct = resp.headers.get("content-type") || "";
      if (ct.includes("application/json")) {
        payload = await resp.json().catch(() => null);
      } else {
        const rawText = await resp.text().catch(() => "");
        if (rawText) {
          try {
            payload = JSON.parse(rawText);
          } catch (_) {
            payload = null;
          }
        }
      }

      if (!resp.ok) {
        const detail =
          (payload && (payload.hata || payload.detail)) ||
          (resp.status === 400
            ? "Geçersiz veya eksik istek gönderildi."
            : resp.status === 422
              ? "Girdi doğrulama hatası (maksimum 2000 karakter sınırı aşılmış olabilir)."
              : resp.status >= 500
                ? "Sunucu tarafında beklenmeyen bir hata oluştu (HTTP 500)."
                : `Sunucu HTTP ${resp.status} hatası döndürdü.`);
        const err = new Error(String(detail));
        err.status = resp.status;
        throw err;
      }

      return payload;
    } catch (err) {
      if (err && err.name === "AbortError") {
        throw new Error("İstek 30 saniye içinde yanıt vermedi (zaman aşımı).");
      }
      if (err instanceof TypeError) {
        throw new Error("Sunucuya ulaşılamadı (Ağ veya CORS hatası). Colab tünelinin açık olduğunu kontrol edin.");
      }
      throw err;
    } finally {
      window.clearTimeout(timerId);
    }
  }

  /* ==================== SUNUCU DURUMU (/durum) ==================== */
  function updateStatusFromInfo(info) {
    if (!info) return;
    const rawDev = String(info.cihaz || "cpu").toLowerCase();
    const devLabel = rawDev === "cuda" ? "T4 GPU" : rawDev.toUpperCase();
    const kartSayisi = info.katalog_sayisi ?? 40;
    const depolamaKisa = String(info.depolama || "SQLite").split(" ")[0];
    setStatusPill("ok", `${devLabel} · ${kartSayisi} Kart · ${depolamaKisa}`);

    if (typeof info.gecmis_sayisi === "number") {
      dom.ticketsCountPill.textContent = String(info.gecmis_sayisi);
    }
    if (typeof info.katalog_sayisi === "number") {
      dom.catalogCountPill.textContent = String(info.katalog_sayisi);
    }
    if (info.depolama) {
      dom.ticketStorageTag.textContent = String(info.depolama);
    }
  }

  async function checkServerHealth(silentOnMissingUrl) {
    if (state.isTesting) return false;
    const url = normalizeApiUrl(dom.apiUrlInput.value);
    if (!url) {
      if (!silentOnMissingUrl) getValidApiUrl();
      return false;
    }
    hideAlert();
    state.isTesting = true;
    dom.testConnectionBtn.disabled = true;
    setStatusPill("loading", "Bağlanıyor...");

    try {
      let info = null;
      try {
        info = await fetchJson(`${url}/durum`, {
          method: "GET",
          headers: { Accept: "application/json" },
        });
      } catch (err) {
        if (err && err.status === 404) {
          info = await fetchJson(`${url}/`, {
            method: "GET",
            headers: { Accept: "application/json" },
          });
        } else {
          throw err;
        }
      }

      if (!info || info.durum !== "calisiyor") {
        throw new Error("API beklenen 'durum: calisiyor' yanıtını döndürmedi.");
      }

      state.serverInfo = info;
      saveApiUrl(url);
      if (typeof info.varsayilan_esik === "number" && Number.isFinite(info.varsayilan_esik)) {
        const synced = Math.max(20, Math.min(85, Math.round(info.varsayilan_esik)));
        dom.thresholdSlider.value = String(synced);
        dom.thresholdValue.textContent = `%${synced}`;
      }
      updateStatusFromInfo(info);
      toggleApiConfigBar(false);
      return true;
    } catch (err) {
      setStatusPill("error", "Bağlantı Hatası");
      showAlert("Sunucu Bağlantı Hatası", err.message);
      toggleApiConfigBar(true);
      return false;
    } finally {
      state.isTesting = false;
      dom.testConnectionBtn.disabled = false;
    }
  }

  /* ==================== GÖRÜNÜM SEKMELERİ ==================== */
  function switchMainView(viewName) {
    state.activeView = viewName;
    const isAnaliz = viewName === "analiz";
    dom.tabBtnAnaliz.classList.toggle("is-active", isAnaliz);
    dom.tabBtnAnaliz.setAttribute("aria-selected", String(isAnaliz));
    dom.tabBtnKayitlar.classList.toggle("is-active", !isAnaliz);
    dom.tabBtnKayitlar.setAttribute("aria-selected", String(!isAnaliz));

    dom.viewAnaliz.classList.toggle("hidden", !isAnaliz);
    dom.viewKayitlar.classList.toggle("hidden", isAnaliz);

    if (!isAnaliz) {
      if (state.activeSubTab === "tickets") {
        loadTicketsFromSqlite();
      } else {
        loadCatalogFromApi();
      }
      if (!state.catalogLoaded) {
        loadCatalogFromApi(true);
      }
    }
  }

  function switchSubTab(subName) {
    state.activeSubTab = subName;
    const isTickets = subName === "tickets";
    dom.subTabTicketsBtn.classList.toggle("is-active", isTickets);
    dom.subTabTicketsBtn.setAttribute("aria-selected", String(isTickets));
    dom.subTabCatalogBtn.classList.toggle("is-active", !isTickets);
    dom.subTabCatalogBtn.setAttribute("aria-selected", String(!isTickets));

    dom.panelTickets.classList.toggle("hidden", !isTickets);
    dom.panelCatalog.classList.toggle("hidden", isTickets);

    if (isTickets) {
      loadTicketsFromSqlite();
    } else {
      loadCatalogFromApi();
    }
  }

  /* ==================== SEKME 1: ARIZA ANALİZİ (/analiz) ==================== */
  function updateCharCounter() {
    const len = dom.issueTextarea.value.length;
    dom.charCounter.textContent = `${len} / 2000`;
  }

  async function handleAnalyze() {
    if (state.isAnalyzing) return;
    hideAlert();

    const apiUrl = getValidApiUrl();
    if (!apiUrl) return;

    const aciklama = dom.issueTextarea.value.trim();
    if (aciklama.length < 3) {
      showAlert("Kısa Açıklama", "Lütfen en az 3 karakterlik bir arıza açıklaması girin.");
      dom.issueTextarea.focus();
      return;
    }

    const webModu = dom.webModeSelect.value || "oto";
    const body = {
      aciklama,
      top_k: 3,
      esik: Number(dom.thresholdSlider.value) || 52,
      tekrar_esigi: 65.0,
      web_modu: webModu,
      web_ara: webModu === "zorunlu",
    };

    state.isAnalyzing = true;
    dom.analyzeBtn.disabled = true;
    dom.analyzeSpinner.classList.remove("hidden");
    dom.analyzeBtnText.textContent = "Analiz...";
    dom.analysisResultCard.classList.add("hidden");
    dom.analysisLoadingCard.classList.remove("hidden");

    try {
      const data = await fetchJson(`${apiUrl}/analiz`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      state.lastQuery = aciklama;
      state.lastResult = data;
      renderAnalysisResult(data);
    } catch (err) {
      dom.analysisLoadingCard.classList.add("hidden");
      if (state.lastResult) {
        dom.analysisResultCard.classList.remove("hidden");
      }
      showAlert("Analiz Hatası", err.message);
    } finally {
      state.isAnalyzing = false;
      dom.analyzeBtn.disabled = false;
      dom.analyzeSpinner.classList.add("hidden");
      dom.analyzeBtnText.textContent = "Analiz Et";
    }
  }

  function getModeMeta(data) {
    const m = String(data.karar_modu || "").toLowerCase();
    if (m === "kapsam_disi") {
      return { key: "kapsam_disi", label: "IT Kapsamı Dışı", pillClass: "pill pill-peach" };
    }
    if (m === "hibrit_web") {
      return { key: "hibrit_web", label: "Hibrit Web + BİLGE Sıralama", pillClass: "pill pill-sky" };
    }
    return { key: "kurumsal_kb", label: "Kurumsal Bilgi Tabanı", pillClass: "pill pill-mint" };
  }

  async function saveQuickTicketToSqlite(aciklama, kategori, cozumId, durum, btnEl, feedbackEl) {
    const apiUrl = getValidApiUrl();
    if (!apiUrl) return;

    const origText = btnEl.textContent;
    btnEl.disabled = true;
    btnEl.textContent = "Kaydediliyor...";
    feedbackEl.classList.add("hidden");

    try {
      const resp = await fetchJson(`${apiUrl}/ticket-ekle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aciklama,
          kategori: kategori || "Genel IT Destek (Katalog Dışı)",
          cozum_id: cozumId || "YOK",
          durum: durum || "Çözüldü",
        }),
      });
      const tid = resp && resp.ticket_id ? String(resp.ticket_id) : "TCK";
      btnEl.textContent = `Kaydedildi (${tid})`;
      feedbackEl.className = "inline-feedback is-ok";
      feedbackEl.textContent = `${tid} numarasıyla SQLite veritabanına (${resp.depolama || "gecmis_kayitlar.db"}) eklendi.`;
      feedbackEl.classList.remove("hidden");

      if (state.serverInfo && typeof resp.gecmis_sayisi === "number") {
        state.serverInfo.gecmis_sayisi = resp.gecmis_sayisi;
        updateStatusFromInfo(state.serverInfo);
      }
      state.ticketsLoaded = false;
    } catch (err) {
      btnEl.disabled = false;
      btnEl.textContent = origText;
      feedbackEl.className = "inline-feedback is-err";
      feedbackEl.textContent = `SQLite kaydı başarısız: ${err.message}`;
      feedbackEl.classList.remove("hidden");
    }
  }

  function renderAnalysisResult(data) {
    dom.analysisLoadingCard.classList.add("hidden");
    clearNode(dom.analysisResultCard);

    const modeMeta = getModeMeta(data);
    const isOutOfScope = modeMeta.key === "kapsam_disi";
    const cozumler = Array.isArray(data.cozum_onerileri) ? data.cozum_onerileri : [];
    const webSonuclari = Array.isArray(data.web_sonuclari) ? data.web_sonuclari : [];
    const ekip = data.onerilen_ekip || data.tahmini_kategori || "-";
    const ikincilList = Array.isArray(data.ikincil_birimler)
      ? data.ikincil_birimler
      : data.ikincil_birim
        ? [data.ikincil_birim]
        : [];
    const yerelAday = data.en_yakin_yerel_aday || data.en_yakin_aday;

    // 1. Üst başlık şeridi
    const header = createEl("div", "result-header");
    const headerLeft = createEl("div", "result-header-left");
    headerLeft.appendChild(createEl("span", modeMeta.pillClass, modeMeta.label));
    headerLeft.appendChild(createEl("span", "mono-tag", `${data.gecikme_ms ?? "-"} ms`));
    header.appendChild(headerLeft);

    const quickFeedback = createEl("div", "inline-feedback hidden");
    if (!isOutOfScope) {
      const quickSaveBtn = createEl("button", "btn btn-primary btn-sm", "+ SQLite'a Kaydet");
      quickSaveBtn.type = "button";
      const ilkKart = cozumler[0] || yerelAday;
      const defaultDurum = cozumler.length > 0 ? "Çözüldü" : "Teknisyene Aktarıldı";
      quickSaveBtn.addEventListener("click", () => {
        saveQuickTicketToSqlite(
          state.lastQuery,
          ekip,
          ilkKart ? ilkKart.id : "YOK",
          defaultDurum,
          quickSaveBtn,
          quickFeedback
        );
      });
      header.appendChild(quickSaveBtn);
    }
    dom.analysisResultCard.appendChild(header);
    dom.analysisResultCard.appendChild(quickFeedback);

    if (data.kapsam_mesaji) {
      dom.analysisResultCard.appendChild(createEl("p", "result-summary-text", data.kapsam_mesaji));
    }

    // 2. Kapsam Dışı -> Temiz uyarı + 3 örnek IT sorgusu
    if (isOutOfScope) {
      const box = createEl("div", "notice-box notice-peach");
      box.appendChild(createEl("h3", "", "IT Teknik Destek Kapsamı Dışı Sorgu"));
      box.appendChild(
        createEl(
          "p",
          "",
          `IT sinyali: %${formatScore(data.it_kapsam_skoru)} · Günlük sohbet sinyali: %${formatScore(data.sohbet_kapsam_skoru)}. Yanıltıcı ekip yönlendirmesi yapılmadı.`
        )
      );
      const chipWrap = createEl("div", "notice-chips");
      OUT_OF_SCOPE_SUGGESTIONS.forEach((sample) => {
        const btn = createEl("button", "chip-btn", sample);
        btn.type = "button";
        btn.addEventListener("click", () => {
          dom.issueTextarea.value = sample;
          updateCharCounter();
          hideAlert();
          dom.issueTextarea.focus();
        });
        chipWrap.appendChild(btn);
      });
      box.appendChild(chipWrap);
      dom.analysisResultCard.appendChild(box);
      dom.analysisResultCard.classList.remove("hidden");
      return;
    }

    // 3. Yönlendirilen Ekip & Özet KPI şeridi
    const kpiStrip = createEl("div", "kpi-strip");

    const teamBox = createEl("div", "kpi-box");
    teamBox.appendChild(createEl("div", "kpi-label", "Yönlendirilen Ekip"));
    const ekipMetin = ikincilList.length > 0 ? `${ekip} + ${ikincilList.join(", ")}` : ekip;
    teamBox.appendChild(createEl("div", "kpi-val", ekipMetin));
    kpiStrip.appendChild(teamBox);

    const scoreBox = createEl("div", "kpi-box");
    scoreBox.appendChild(createEl("div", "kpi-label", "En Yüksek Yerel Skor"));
    scoreBox.appendChild(createEl("div", "kpi-val", `%${formatScore(data.en_yuksek_skor)} / Eşik %${formatScore(data.esik)}`));
    kpiStrip.appendChild(scoreBox);

    const urgBox = createEl("div", "kpi-box");
    urgBox.appendChild(createEl("div", "kpi-label", "Önerilen Aciliyet"));
    const urgVal = createEl("div", "kpi-val");
    urgVal.appendChild(createEl("span", getUrgencyPillClass(data.onerilen_aciliyet), data.onerilen_aciliyet || "Değerlendirilecek"));
    urgBox.appendChild(urgVal);
    kpiStrip.appendChild(urgBox);

    const scopeBox = createEl("div", "kpi-box");
    scopeBox.appendChild(createEl("div", "kpi-label", "IT Kapsam Sinyali"));
    scopeBox.appendChild(createEl("div", "kpi-val", `%${formatScore(data.it_kapsam_skoru)}`));
    kpiStrip.appendChild(scopeBox);

    dom.analysisResultCard.appendChild(kpiStrip);

    // 4. Çoklu Sorun Uyarısı (varsa)
    if (data.coklu_sorun && ikincilList.length > 0) {
      const multiBox = createEl("div", "notice-box notice-sky");
      multiBox.appendChild(createEl("h3", "", `Çoklu Sorun Tespit Edildi — İkincil Ekip: ${ikincilList.join(", ")}`));
      multiBox.appendChild(
        createEl(
          "p",
          "",
          data.coklu_sorun_mesaji ||
            `Birincil ekip (${ekip}) yanında ${ikincilList.join(", ")} biriminin de incelemesi önerilir.`
        )
      );
      dom.analysisResultCard.appendChild(multiBox);
    }

    // 5. Tekrarlayan Arıza Uyarısı (varsa)
    if (data.tekrarlayan_ariza && Array.isArray(data.benzer_gecmis_kayitlar) && data.benzer_gecmis_kayitlar.length > 0) {
      const recBox = createEl("div", "notice-box notice-cream");
      recBox.appendChild(
        createEl(
          "h3",
          "",
          `Tekrarlayan Arıza Uyarısı (${data.benzer_gecmis_kayitlar.length} benzer SQLite kaydı ≥ %${formatScore(data.tekrar_esigi)})`
        )
      );
      const list = createEl("div", "recurring-list");
      data.benzer_gecmis_kayitlar.forEach((rec) => {
        const row = createEl("div", "recurring-row");
        const top = createEl("div", "recurring-row-top");
        const left = createEl("div", "solution-meta");
        left.appendChild(createEl("span", "mono-tag", rec.ticket_id || "-"));
        left.appendChild(createEl("span", "pill pill-slate", rec.tarih || "-"));
        left.appendChild(createEl("span", "pill pill-sky", `Çözüm: ${rec.cozum_id || "-"}`));
        top.appendChild(left);
        top.appendChild(createEl("strong", "", `Benzerlik: %${formatScore(rec.skor)}`));
        row.appendChild(top);
        row.appendChild(createEl("p", "", rec.aciklama || ""));
        list.appendChild(row);
      });
      recBox.appendChild(list);
      dom.analysisResultCard.appendChild(recBox);
    }

    // 6. Kurumsal Çözüm Kartları (varsa)
    if (cozumler.length > 0) {
      const wrap = createEl("div");
      const titleRow = createEl("div", "block-title-row");
      titleRow.appendChild(createEl("h3", "block-title", "Önerilen Çözüm Kartları ve Adımlar"));
      titleRow.appendChild(createEl("span", "mono-tag", `${cozumler.length} kart`));
      wrap.appendChild(titleRow);

      const stack = createEl("div", "solutions-stack");
      cozumler.forEach((kart, idx) => {
        stack.appendChild(buildSolutionItem(kart, idx));
      });
      wrap.appendChild(stack);
      dom.analysisResultCard.appendChild(wrap);
    }

    // 7. Canlı Web Sonuçları ([TR]/[EN] etiketli)
    if (webSonuclari.length > 0 || data.web_uyari) {
      const webWrap = createEl("div");
      const titleRow = createEl("div", "block-title-row");
      titleRow.appendChild(createEl("h3", "block-title", "Canlı Web Sonuçları (BİLGE Anlamsal Sıralama)"));
      titleRow.appendChild(createEl("span", "pill pill-sky", `${webSonuclari.length} kaynak`));
      webWrap.appendChild(titleRow);

      if (data.web_uyari) {
        const warnBox = createEl("div", "notice-box notice-peach");
        warnBox.appendChild(createEl("p", "", data.web_uyari));
        webWrap.appendChild(warnBox);
      }

      if (webSonuclari.length > 0) {
        const webList = createEl("div", "web-list");
        webSonuclari.forEach((item, idx) => {
          const card = createEl("article", "web-card");
          const top = createEl("div", "solution-top");
          const left = createEl("div");

          const meta = createEl("div", "solution-meta");
          meta.appendChild(createEl("span", "mono-tag", `Web #${idx + 1}`));
          const dil = String(item.dil || "").toUpperCase();
          if (dil === "TR") {
            meta.appendChild(createEl("span", "pill pill-mint", "TR"));
          } else if (dil === "EN") {
            meta.appendChild(createEl("span", "pill pill-amber", "EN — Çapraz Dilli"));
          }
          if (item.kaynak) {
            meta.appendChild(createEl("span", "pill pill-slate", item.kaynak));
          }
          const host = extractHost(item.link || "");
          if (host) {
            meta.appendChild(createEl("span", "mono-tag", host));
          }
          left.appendChild(meta);
          left.appendChild(createEl("h4", "web-card-title", item.baslik || "Teknik Kaynak"));
          top.appendChild(left);

          const scoreCol = createEl("div", "score-col");
          scoreCol.appendChild(createEl("div", "score-pct", `%${formatScore(item.skor)}`));
          scoreCol.appendChild(createEl("div", "score-cos", `cos: ${formatCosine(item.ham_kosinus)}`));
          top.appendChild(scoreCol);
          card.appendChild(top);

          const track = createEl("div", "bar-track");
          const fill = createEl("div", "bar-fill is-sky");
          fill.style.width = `${clampPercent(item.skor)}%`;
          track.appendChild(fill);
          card.appendChild(track);

          if (item.ozet) {
            card.appendChild(createEl("p", "web-snippet", item.ozet));
          }

          const safeHref = String(item.link || "").trim();
          if (/^https?:\/\//i.test(safeHref)) {
            const a = document.createElement("a");
            a.className = "web-link";
            a.href = safeHref;
            a.target = "_blank";
            a.rel = "noopener noreferrer";
            a.textContent = "Kaynağı Yeni Sekmede Aç ↗";
            card.appendChild(a);
          }

          webList.appendChild(card);
        });
        webWrap.appendChild(webList);
      }

      dom.analysisResultCard.appendChild(webWrap);
    }

    // 8. Bilgi Amaçlı En Yakın Yerel Aday (cozum_onerileri boşsa)
    if (cozumler.length === 0 && yerelAday) {
      const candCard = createEl("div", "candidate-card");
      const top = createEl("div", "solution-top");
      const left = createEl("div");
      const meta = createEl("div", "solution-meta");
      meta.appendChild(createEl("span", "pill pill-slate", "Bilgi Amaçlı En Yakın Yerel Aday"));
      meta.appendChild(createEl("span", "mono-tag", yerelAday.id || "-"));
      meta.appendChild(createEl("span", "pill pill-peach", yerelAday.kategori || "-"));
      left.appendChild(meta);
      left.appendChild(createEl("h4", "candidate-title", yerelAday.baslik || "-"));
      top.appendChild(left);

      const scoreCol = createEl("div", "score-col");
      scoreCol.appendChild(createEl("div", "score-pct", `%${formatScore(yerelAday.skor)}`));
      scoreCol.appendChild(createEl("div", "score-cos", `cos: ${formatCosine(yerelAday.ham_kosinus)}`));
      top.appendChild(scoreCol);
      candCard.appendChild(top);

      const track = createEl("div", "bar-track");
      const fill = createEl("div", "bar-fill is-muted");
      fill.style.width = `${clampPercent(yerelAday.skor)}%`;
      track.appendChild(fill);
      candCard.appendChild(track);

      dom.analysisResultCard.appendChild(candCard);
    }

    // 9. Açılır Detay: Kategori Skorları & Klasik Arama Karşılaştırması
    const hasCats = Array.isArray(data.kategori_skorlari) && data.kategori_skorlari.length > 0;
    const cmp = data.klasik_arama_karsilastirma;
    if (hasCats || cmp) {
      const details = document.createElement("details");
      details.className = "details-box";
      details.appendChild(createEl("summary", "", "Kategori Skorları ve Klasik Arama (Ctrl+F) Karşılaştırması"));

      const body = createEl("div", "details-body");
      if (hasCats) {
        const catCol = createEl("div");
        catCol.appendChild(createEl("div", "control-label", "7 Kategori Prototip Benzerliği"));
        data.kategori_skorlari.forEach((item, idx) => {
          const row = createEl("div", "cat-score-row");
          const head = createEl("div", "cat-score-head");
          head.appendChild(createEl("span", "", item.kategori || "-"));
          head.appendChild(createEl("span", "", `%${formatScore(item.skor)}`));
          row.appendChild(head);
          const track = createEl("div", "mini-track");
          const fill = createEl("div", idx === 0 ? "mini-fill is-top" : "mini-fill");
          fill.style.width = `${clampPercent(item.skor)}%`;
          track.appendChild(fill);
          row.appendChild(track);
          catCol.appendChild(row);
        });
        body.appendChild(catCol);
      }

      if (cmp) {
        const cmpCol = createEl("div");
        cmpCol.appendChild(createEl("div", "control-label", "Klasik Kelime Arama vs. BİLGE"));
        const ids = Array.isArray(cmp.eslesen_idleri) ? cmp.eslesen_idleri : [];
        cmpCol.appendChild(
          createEl(
            "p",
            "result-summary-text",
            `Ctrl+F eşleşme sayısı: ${Number(cmp.eslesen_sayisi) || 0}${ids.length > 0 ? ` (${ids.join(", ")})` : ""}`
          )
        );
        if (cmp.bilge_farki) {
          const p = createEl("p", "result-summary-text", cmp.bilge_farki);
          p.style.marginTop = "8px";
          cmpCol.appendChild(p);
        }
        body.appendChild(cmpCol);
      }

      details.appendChild(body);
      dom.analysisResultCard.appendChild(details);
    }

    dom.analysisResultCard.classList.remove("hidden");
  }

  function buildSolutionItem(kart, index) {
    const item = createEl("article", index === 0 ? "solution-item is-primary" : "solution-item");

    const top = createEl("div", "solution-top");
    const left = createEl("div");
    const meta = createEl("div", "solution-meta");
    meta.appendChild(createEl("span", "mono-tag", `#${index + 1}`));
    meta.appendChild(createEl("span", "mono-tag", kart.id || "-"));
    meta.appendChild(createEl("span", "pill pill-slate", kart.kategori || "-"));
    meta.appendChild(createEl("span", getUrgencyPillClass(kart.aciliyet), kart.aciliyet || "-"));
    left.appendChild(meta);
    left.appendChild(createEl("h4", "solution-title", kart.baslik || ""));
    top.appendChild(left);

    const scoreCol = createEl("div", "score-col");
    scoreCol.appendChild(createEl("div", "score-pct", `%${formatScore(kart.skor)}`));
    scoreCol.appendChild(createEl("div", "score-cos", `cos: ${formatCosine(kart.ham_kosinus)}`));
    top.appendChild(scoreCol);
    item.appendChild(top);

    const track = createEl("div", "bar-track");
    const fill = createEl("div", index === 0 ? "bar-fill" : "bar-fill is-mint");
    fill.style.width = `${clampPercent(kart.skor)}%`;
    track.appendChild(fill);
    item.appendChild(track);

    const steps = Array.isArray(kart.cozum_adimlari) ? kart.cozum_adimlari : [];
    const stepsHead = createEl("div", "steps-head");
    stepsHead.appendChild(createEl("span", "", "Çözüm ve Kontrol Adımları"));
    const counter = createEl("span", "mono-tag", `0 / ${steps.length} adım`);
    stepsHead.appendChild(counter);
    item.appendChild(stepsHead);

    const ul = createEl("ul", "steps-list");
    const checkboxes = [];
    steps.forEach((stepText, stepIdx) => {
      const li = createEl("li");
      const label = createEl("label", "step-label");
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.className = "step-checkbox";
      cb.id = `sol-${index}-step-${stepIdx}`;
      cb.addEventListener("change", () => {
        label.classList.toggle("is-done", cb.checked);
        const done = checkboxes.filter((x) => x.checked).length;
        counter.textContent = `${done} / ${steps.length} adım`;
      });
      checkboxes.push(cb);
      label.appendChild(cb);
      label.appendChild(createEl("span", "", stepText));
      li.appendChild(label);
      ul.appendChild(li);
    });
    item.appendChild(ul);

    const actions = createEl("div", "item-actions");
    const saveBtn = createEl("button", "btn btn-secondary btn-sm", "+ SQLite'a Çözüldü Kaydet");
    saveBtn.type = "button";
    const feedback = createEl("div", "inline-feedback hidden");
    saveBtn.addEventListener("click", () => {
      saveQuickTicketToSqlite(
        state.lastQuery,
        kart.kategori || "",
        kart.id || "YOK",
        "Çözüldü",
        saveBtn,
        feedback
      );
    });
    actions.appendChild(saveBtn);
    item.appendChild(actions);
    item.appendChild(feedback);

    return item;
  }

  /* ==================== SEKME 2 / ALT SEKME 1: SQLITE KAYITLARI ==================== */
  function populateCategoryDropdown(categories) {
    const prev = dom.ticketCategorySelect.value;
    clearNode(dom.ticketCategorySelect);
    const list = Array.isArray(categories) && categories.length > 0 ? categories : DEFAULT_CATEGORIES;
    list.forEach((cat) => {
      const opt = document.createElement("option");
      opt.value = cat;
      opt.textContent = cat;
      dom.ticketCategorySelect.appendChild(opt);
    });
    const extraOpt = document.createElement("option");
    extraOpt.value = "Genel IT Destek (Katalog Dışı)";
    extraOpt.textContent = "Genel IT Destek (Katalog Dışı)";
    dom.ticketCategorySelect.appendChild(extraOpt);

    if (prev) {
      dom.ticketCategorySelect.value = prev;
    }
  }

  async function loadTicketsFromSqlite() {
    const apiUrl = normalizeApiUrl(dom.apiUrlInput.value);
    if (!apiUrl) {
      renderTicketsTable([], "Kayıtları yüklemek için üst çubuktan API sunucusuna bağlanın.");
      return;
    }

    dom.refreshTicketsBtn.disabled = true;
    try {
      const data = await fetchJson(`${apiUrl}/ticketlar`, {
        method: "GET",
        headers: { Accept: "application/json" },
      });
      const rows = Array.isArray(data && data.kayitlar) ? data.kayitlar : [];
      state.tickets = rows;
      state.ticketsLoaded = true;
      dom.ticketsCountPill.textContent = String(data.toplam ?? rows.length);
      if (data.depolama) {
        dom.ticketStorageTag.textContent = String(data.depolama);
      }
      renderTicketsTable(rows);
    } catch (err) {
      renderTicketsTable([], `SQLite kayıtları alınamadı: ${err.message}`);
    } finally {
      dom.refreshTicketsBtn.disabled = false;
    }
  }

  function renderTicketsTable(rows, emptyMessage) {
    clearNode(dom.ticketsTableBody);
    if (!Array.isArray(rows) || rows.length === 0) {
      const tr = createEl("tr", "empty-row");
      const td = createEl("td", "", emptyMessage || "SQLite veritabanında kayıt bulunmuyor.");
      td.colSpan = 6;
      tr.appendChild(td);
      dom.ticketsTableBody.appendChild(tr);
      return;
    }

    rows.forEach((rec) => {
      const tr = createEl("tr");

      const tdId = createEl("td");
      tdId.appendChild(createEl("span", "mono-tag", rec.ticket_id || "-"));
      tr.appendChild(tdId);

      const tdDate = createEl("td", "", rec.tarih || "-");
      tdDate.style.whiteSpace = "nowrap";
      tr.appendChild(tdDate);

      tr.appendChild(createEl("td", "", rec.aciklama || ""));

      const tdCat = createEl("td");
      tdCat.appendChild(createEl("span", "pill pill-slate", rec.kategori || "-"));
      tr.appendChild(tdCat);

      const tdSol = createEl("td");
      tdSol.appendChild(createEl("span", "mono-tag", rec.cozum_id || "-"));
      tr.appendChild(tdSol);

      const tdStatus = createEl("td");
      tdStatus.appendChild(createEl("span", getStatusPillClass(rec.durum), rec.durum || "-"));
      tr.appendChild(tdStatus);

      dom.ticketsTableBody.appendChild(tr);
    });
  }

  async function handleNewTicketSubmit(event) {
    event.preventDefault();
    dom.ticketFormFeedback.classList.add("hidden");

    const apiUrl = getValidApiUrl();
    if (!apiUrl) return;

    const aciklama = dom.ticketDescInput.value.trim();
    if (!aciklama) {
      dom.ticketFormFeedback.className = "inline-feedback is-err";
      dom.ticketFormFeedback.textContent = "Lütfen bir arıza açıklaması girin.";
      dom.ticketFormFeedback.classList.remove("hidden");
      dom.ticketDescInput.focus();
      return;
    }

    dom.submitTicketBtn.disabled = true;
    dom.submitTicketBtn.textContent = "Kaydediliyor...";

    try {
      const resp = await fetchJson(`${apiUrl}/ticket-ekle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aciklama,
          kategori: dom.ticketCategorySelect.value || "Belirtilmedi",
          cozum_id: dom.ticketSolutionInput.value.trim() || "YOK",
          durum: dom.ticketStatusSelect.value || "Çözüldü",
        }),
      });
      dom.ticketDescInput.value = "";
      dom.ticketSolutionInput.value = "";
      dom.ticketFormFeedback.className = "inline-feedback is-ok";
      dom.ticketFormFeedback.textContent = `${resp.ticket_id} SQLite veritabanına kaydedildi ve liste güncellendi.`;
      dom.ticketFormFeedback.classList.remove("hidden");

      if (state.serverInfo && typeof resp.gecmis_sayisi === "number") {
        state.serverInfo.gecmis_sayisi = resp.gecmis_sayisi;
        updateStatusFromInfo(state.serverInfo);
      }
      await loadTicketsFromSqlite();
    } catch (err) {
      dom.ticketFormFeedback.className = "inline-feedback is-err";
      dom.ticketFormFeedback.textContent = `Kayıt eklenemedi: ${err.message}`;
      dom.ticketFormFeedback.classList.remove("hidden");
    } finally {
      dom.submitTicketBtn.disabled = false;
      dom.submitTicketBtn.textContent = "SQLite'a Kaydet";
    }
  }

  function escapeCsvCell(value) {
    const str = String(value ?? "").replace(/\r?\n/g, " ");
    return `"${str.replace(/"/g, '""')}"`;
  }

  function exportTicketsCsv() {
    if (!state.tickets.length) {
      showAlert("Dışa Aktarılacak Kayıt Yok", "Önce SQLite destek kayıtlarının yüklendiğinden emin olun.");
      return;
    }
    const headers = ["Ticket ID", "Tarih", "Açıklama", "Kategori", "Çözüm ID", "Durum"];
    const lines = [headers.map(escapeCsvCell).join(",")];
    state.tickets.forEach((rec) => {
      lines.push(
        [rec.ticket_id, rec.tarih, rec.aciklama, rec.kategori, rec.cozum_id, rec.durum]
          .map(escapeCsvCell)
          .join(",")
      );
    });
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "bilge_sqlite_kayitlar.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ==================== SEKME 2 / ALT SEKME 2: KATALOG (/katalog) ==================== */
  async function loadCatalogFromApi(silent) {
    const apiUrl = normalizeApiUrl(dom.apiUrlInput.value);
    if (!apiUrl) {
      if (!silent) renderCatalogGrid([], "Kataloğu yüklemek için üst çubuktan API sunucusuna bağlanın.");
      return;
    }

    dom.refreshCatalogBtn.disabled = true;
    try {
      const data = await fetchJson(`${apiUrl}/katalog`, {
        method: "GET",
        headers: { Accept: "application/json" },
      });
      const kartlar = Array.isArray(data && data.kartlar) ? data.kartlar : [];
      const kategoriler = Array.isArray(data && data.kategoriler) ? data.kategoriler : DEFAULT_CATEGORIES;
      state.catalog = kartlar;
      state.categories = kategoriler;
      state.catalogLoaded = true;
      dom.catalogCountPill.textContent = String(data.toplam ?? kartlar.length);
      populateCategoryDropdown(kategoriler);
      renderCategoryFilters();
      filterAndRenderCatalog();
    } catch (err) {
      if (!silent) {
        renderCatalogGrid([], `Arıza kataloğu alınamadı: ${err.message}`);
      }
    } finally {
      dom.refreshCatalogBtn.disabled = false;
    }
  }

  function renderCategoryFilters() {
    clearNode(dom.catalogCategoryFilters);
    const counts = {};
    state.catalog.forEach((k) => {
      counts[k.kategori] = (counts[k.kategori] || 0) + 1;
    });

    const items = ["Tümü"].concat(state.categories);
    items.forEach((cat) => {
      const count = cat === "Tümü" ? state.catalog.length : counts[cat] || 0;
      const btn = createEl(
        "button",
        state.selectedCategory === cat ? "filter-chip is-active" : "filter-chip",
        `${cat} (${count})`
      );
      btn.type = "button";
      btn.addEventListener("click", () => {
        state.selectedCategory = cat;
        renderCategoryFilters();
        filterAndRenderCatalog();
      });
      dom.catalogCategoryFilters.appendChild(btn);
    });
  }

  function filterAndRenderCatalog() {
    const q = turkishLower(dom.catalogSearchInput.value.trim());
    const filtered = state.catalog.filter((kart) => {
      if (state.selectedCategory !== "Tümü" && kart.kategori !== state.selectedCategory) {
        return false;
      }
      if (!q) return true;
      const hay = turkishLower(
        `${kart.id} ${kart.baslik} ${kart.kategori} ${kart.belirtiler} ${(kart.anahtar_kelimeler || []).join(" ")}`
      );
      return hay.includes(q);
    });
    dom.catalogMatchCount.textContent = `${filtered.length} / ${state.catalog.length} kart`;
    renderCatalogGrid(filtered);
  }

  function renderCatalogGrid(kartlar, emptyMessage) {
    clearNode(dom.catalogGrid);
    if (!Array.isArray(kartlar) || kartlar.length === 0) {
      const box = createEl("div", "white-card");
      box.style.gridColumn = "1 / -1";
      box.appendChild(createEl("p", "result-summary-text", emptyMessage || "Arama veya kategori filtresiyle eşleşen çözüm kartı bulunamadı."));
      dom.catalogGrid.appendChild(box);
      return;
    }

    kartlar.forEach((kart) => {
      const card = createEl("article", "catalog-card");

      const meta = createEl("div", "solution-meta");
      meta.appendChild(createEl("span", "mono-tag", kart.id || "-"));
      meta.appendChild(createEl("span", "pill pill-slate", kart.kategori || "-"));
      meta.appendChild(createEl("span", getUrgencyPillClass(kart.aciliyet), kart.aciliyet || "-"));
      card.appendChild(meta);

      card.appendChild(createEl("h3", "catalog-card-title", kart.baslik || ""));
      card.appendChild(createEl("p", "catalog-symptoms", kart.belirtiler || ""));

      const kwRow = createEl("div", "keyword-row");
      (kart.anahtar_kelimeler || []).forEach((kw) => {
        kwRow.appendChild(createEl("span", "kw-chip", kw));
      });
      card.appendChild(kwRow);

      const steps = Array.isArray(kart.cozum_adimlari) ? kart.cozum_adimlari : [];
      if (steps.length > 0) {
        const details = document.createElement("details");
        details.className = "catalog-steps-details";
        details.appendChild(createEl("summary", "", `Çözüm Adımlarını Göster (${steps.length} adım)`));
        const ol = document.createElement("ol");
        steps.forEach((s) => {
          ol.appendChild(createEl("li", "", s.replace(/^\d+\.\s*/, "")));
        });
        details.appendChild(ol);
        card.appendChild(details);
      }

      dom.catalogGrid.appendChild(card);
    });
  }

  /* ==================== OLAYLAR VE BAŞLATMA ==================== */
  function bindEvents() {
    dom.tabBtnAnaliz.addEventListener("click", () => switchMainView("analiz"));
    dom.tabBtnKayitlar.addEventListener("click", () => switchMainView("kayitlar"));

    dom.subTabTicketsBtn.addEventListener("click", () => switchSubTab("tickets"));
    dom.subTabCatalogBtn.addEventListener("click", () => switchSubTab("catalog"));

    dom.statusPillBtn.addEventListener("click", () => toggleApiConfigBar());
    dom.closeApiBarBtn.addEventListener("click", () => toggleApiConfigBar(false));
    dom.testConnectionBtn.addEventListener("click", () => checkServerHealth(false));
    dom.apiUrlInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        checkServerHealth(false);
      }
    });

    dom.closeGlobalAlertBtn.addEventListener("click", hideAlert);

    dom.issueTextarea.addEventListener("input", updateCharCounter);
    dom.issueTextarea.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleAnalyze();
      }
    });

    dom.analyzeBtn.addEventListener("click", handleAnalyze);
    dom.clearQueryBtn.addEventListener("click", () => {
      dom.issueTextarea.value = "";
      updateCharCounter();
      hideAlert();
      dom.issueTextarea.focus();
    });

    dom.thresholdSlider.addEventListener("input", () => {
      dom.thresholdValue.textContent = `%${dom.thresholdSlider.value}`;
    });

    dom.exampleChips.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-example]");
      if (!btn) return;
      const key = btn.getAttribute("data-example");
      if (EXAMPLE_QUERIES[key]) {
        dom.issueTextarea.value = EXAMPLE_QUERIES[key];
        updateCharCounter();
        hideAlert();
        dom.issueTextarea.focus();
      }
    });

    dom.newTicketForm.addEventListener("submit", handleNewTicketSubmit);
    dom.refreshTicketsBtn.addEventListener("click", loadTicketsFromSqlite);
    dom.exportTicketsCsvBtn.addEventListener("click", exportTicketsCsv);

    dom.catalogSearchInput.addEventListener("input", filterAndRenderCatalog);
    dom.refreshCatalogBtn.addEventListener("click", () => loadCatalogFromApi(false));
  }

  function init() {
    populateCategoryDropdown(DEFAULT_CATEGORIES);
    renderCategoryFilters();
    updateCharCounter();
    dom.thresholdValue.textContent = `%${dom.thresholdSlider.value}`;
    bindEvents();

    // http/https üzerinden açıldıysa window.location.origin ile otomatik bağlan; file:// ise manuel bağlantı çubuğunu göster
    if (window.location.protocol === "http:" || window.location.protocol === "https:") {
      const origin = normalizeApiUrl(window.location.origin);
      if (origin && origin !== "null") {
        dom.apiUrlInput.value = origin;
        saveApiUrl(origin);
        checkServerHealth(true);
        return;
      }
    }

    const stored = loadStoredApiUrl();
    if (stored) {
      dom.apiUrlInput.value = stored;
      checkServerHealth(true);
    } else {
      toggleApiConfigBar(true);
    }
  }

  init();
})();
