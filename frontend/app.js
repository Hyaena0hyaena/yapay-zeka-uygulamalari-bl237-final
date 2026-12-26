(() => {
  "use strict";

  const STORAGE_KEYS = {
    API_URL: "bilge_it_api_url",
    HISTORY: "bilge_it_ticket_history",
  };

  const REQUEST_TIMEOUT_MS = 30000;

  // IT kapsamı dışı sorgularda önerilecek tek tıkla denenebilir 3 örnek IT sorgusu
  const OUT_OF_SCOPE_EXAMPLES = [
    "Outlook açılmıyor, sürekli şifre sorup duruyor",
    "Ekran bir anda masmavi oldu, garip kodlar çıktı kapandı",
    "Docker konteyneri port 8080 zaten kullanılıyor hatası veriyor",
  ];

  // data/ariza_katalogu.json ve data/gecmis_kayitlar.json ile uyumlu 5 örnek senaryo
  const SCENARIOS = {
    dogrudan:
      "Ağ yazıcısında baskı başlatıldığında kağıt tepsiden düzgün çekilmiyor, yarıda buruşuyor ve yazıcı ekranında kağıt sıkıştı uyarısı çıkıyor.",
    parafraz:
      "e-imza kartını takıyorum sistem hiç oralı olmuyor, evrak imzalarken de java garip hata verdi pencere açılmıyor",
    yazim:
      "koridordki kamra siyh ekrna düştü kayt yok goruntu gelmiyo",
    tekrarlayan:
      "Koridordaki ortak ağ yazıcısı açık ve ağ kablosu takılı olmasına rağmen tüm bilgisayarlarda çevrimdışı görünüyor, gönderdiğimiz belgeler kuyrukta bekliyor.",
    konudisi:
      "Bugün yemekhanede hangi yemekler çıkacak, öğle servisi saat kaçta başlıyor?",
  };

  // DOM referansları
  const dom = {
    apiUrlInput: document.getElementById("apiUrlInput"),
    testConnectionBtn: document.getElementById("testConnectionBtn"),
    connectionBadge: document.getElementById("connectionBadge"),
    connectionMeta: document.getElementById("connectionMeta"),

    globalAlert: document.getElementById("globalAlert"),
    globalAlertTitle: document.getElementById("globalAlertTitle"),
    globalAlertMessage: document.getElementById("globalAlertMessage"),
    closeGlobalAlertBtn: document.getElementById("closeGlobalAlertBtn"),

    issueTextarea: document.getElementById("issueTextarea"),
    charCount: document.getElementById("charCount"),
    scenarioButtons: document.getElementById("scenarioButtons"),
    confidenceSlider: document.getElementById("confidenceSlider"),
    confidenceValue: document.getElementById("confidenceValue"),
    repeatSlider: document.getElementById("repeatSlider"),
    repeatValue: document.getElementById("repeatValue"),
    topKSelect: document.getElementById("topKSelect"),
    webModeSelect: document.getElementById("webModeSelect"),
    analyzeBtn: document.getElementById("analyzeBtn"),
    analyzeSpinner: document.getElementById("analyzeSpinner"),
    analyzeBtnText: document.getElementById("analyzeBtnText"),
    clearInputBtn: document.getElementById("clearInputBtn"),

    lastDecisionPill: document.getElementById("lastDecisionPill"),
    emptyResultsState: document.getElementById("emptyResultsState"),
    loadingResultsState: document.getElementById("loadingResultsState"),
    resultsContainer: document.getElementById("resultsContainer"),

    historyCountBadge: document.getElementById("historyCountBadge"),
    historyTableBody: document.getElementById("historyTableBody"),
    exportCsvBtn: document.getElementById("exportCsvBtn"),
    exportJsonBtn: document.getElementById("exportJsonBtn"),
    clearHistoryBtn: document.getElementById("clearHistoryBtn"),
  };

  const state = {
    isAnalyzing: false,
    isTestingConnection: false,
    lastQuery: "",
    lastAnalysis: null,
    lastServerInfo: null,
  };

  // Yardımcı fonksiyonlar
  function normalizeApiUrl(rawUrl) {
    return String(rawUrl || "").trim().replace(/\/+$/, "");
  }

  function formatScore(val) {
    const num = Number(val);
    if (!Number.isFinite(num)) return "0.0";
    return Math.max(0, Math.min(100, num)).toFixed(1);
  }

  function clampPercent(val) {
    const num = Number(val);
    if (!Number.isFinite(num)) return 0;
    return Math.max(0, Math.min(100, num));
  }

  function formatCosine(val) {
    const num = Number(val);
    if (!Number.isFinite(num)) return "0.0000";
    return num.toFixed(4);
  }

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

  function getUrgencyClass(urgency) {
    const normalized = String(urgency || "").toLocaleLowerCase("tr-TR");
    if (normalized.includes("yüksek")) return "pill pill-rose";
    if (normalized.includes("orta")) return "pill pill-amber";
    if (normalized.includes("düşük")) return "pill pill-emerald";
    return "pill pill-muted";
  }

  function getStatusPillClass(status) {
    const normalized = String(status || "").toLocaleLowerCase("tr-TR");
    if (normalized.includes("çözüldü")) return "pill pill-emerald";
    if (normalized.includes("teknisyen") || normalized.includes("aktar")) return "pill pill-amber";
    return "pill pill-sky";
  }

  function showGlobalError(title, message) {
    dom.globalAlertTitle.textContent = title || "İşlem Hatası";
    dom.globalAlertMessage.textContent = message || "Beklenmeyen bir hata oluştu.";
    dom.globalAlert.classList.remove("hidden");
  }

  function hideGlobalError() {
    dom.globalAlert.classList.add("hidden");
  }

  function setConnectionStatus(type, badgeText, metaItems) {
    dom.connectionBadge.className = "status-badge";
    if (type === "ok") {
      dom.connectionBadge.classList.add("status-ok");
    } else if (type === "error") {
      dom.connectionBadge.classList.add("status-error");
    } else if (type === "loading") {
      dom.connectionBadge.classList.add("status-loading");
    } else {
      dom.connectionBadge.classList.add("status-idle");
    }
    dom.connectionBadge.textContent = badgeText;

    clearNode(dom.connectionMeta);
    if (Array.isArray(metaItems) && metaItems.length > 0) {
      metaItems.forEach((item) => {
        dom.connectionMeta.appendChild(createEl("span", "meta-chip", item));
      });
      dom.connectionMeta.classList.remove("hidden");
    } else {
      dom.connectionMeta.classList.add("hidden");
    }
  }

  function renderServerMeta(info) {
    if (!info) return;
    const deviceLabel = String(info.cihaz || "BİLİNMİYOR").toUpperCase();
    const katalogMetin =
      typeof info.kategori_sayisi === "number"
        ? `Katalog: ${info.katalog_sayisi ?? "-"} kart (${info.kategori_sayisi} kategori)`
        : `Katalog: ${info.katalog_sayisi ?? "-"} kart`;
    const meta = [
      `Model: ${info.model || "Bilge-embedding-1B"}`,
      `Cihaz: ${deviceLabel}`,
      katalogMetin,
      `Geçmiş: ${info.gecmis_sayisi ?? "-"} kayıt`,
    ];
    if (info.depolama) {
      meta.push(`Depolama: ${info.depolama}`);
    }
    setConnectionStatus("ok", "Bağlı", meta);
  }

  function getApiUrlOrError() {
    const cleaned = normalizeApiUrl(dom.apiUrlInput.value);
    dom.apiUrlInput.value = cleaned;
    if (!cleaned) {
      showGlobalError(
        "API Adresi Eksik",
        "Lütfen üst bağlantı çubuğuna Google Colab üzerinden aldığınız Cloudflare Tunnel adresini girin."
      );
      dom.apiUrlInput.focus();
      return null;
    }
    if (!/^https?:\/\/.+/i.test(cleaned)) {
      showGlobalError(
        "Geçersiz API Adresi",
        "API adresi 'https://' veya 'http://' ile başlamalıdır (ör. https://ornek.trycloudflare.com)."
      );
      dom.apiUrlInput.focus();
      return null;
    }
    saveApiUrl(cleaned);
    return cleaned;
  }

  // Zaman aşımlı, credentials içermeyen güvenli fetch sarmalayıcısı
  async function fetchJsonWithTimeout(url, options) {
    const controller = new AbortController();
    const timerId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const fetchOptions = Object.assign({}, options || {}, {
        signal: controller.signal,
      });
      // Güvenlik kuralı: credentials kesinlikle gönderilmez
      delete fetchOptions.credentials;

      const response = await fetch(url, fetchOptions);
      let payload = null;
      const contentType = response.headers.get("content-type") || "";

      if (contentType.includes("application/json")) {
        try {
          payload = await response.json();
        } catch (_) {
          payload = null;
        }
      } else {
        const textBody = await response.text().catch(() => "");
        if (textBody) {
          try {
            payload = JSON.parse(textBody);
          } catch (_) {
            payload = { raw: textBody };
          }
        }
      }

      if (!response.ok) {
        const serverMsg =
          (payload && (payload.hata || payload.detail)) ||
          (response.status === 400
            ? "Geçersiz veya eksik istek gönderildi."
            : response.status >= 500
              ? "Sunucu tarafında beklenmeyen bir hata oluştu (HTTP 500)."
              : `Sunucu HTTP ${response.status} hata kodu döndürdü.`);

        const err = new Error(String(serverMsg));
        err.status = response.status;
        err.payload = payload;
        throw err;
      }

      return payload;
    } catch (error) {
      if (error && error.name === "AbortError") {
        const timeoutErr = new Error(
          "İstek 30 saniye içinde yanıt vermedi (zaman aşımı). Colab sunucusunun ve tünelin çalıştığını doğrulayın."
        );
        timeoutErr.isTimeout = true;
        throw timeoutErr;
      }
      if (error instanceof TypeError) {
        const netErr = new Error(
          "Sunucuya ulaşılamadı (Ağ veya CORS hatası). Cloudflare Tunnel adresinin güncel ve Colab hücresinin çalışır durumda olduğunu kontrol edin."
        );
        netErr.isNetwork = true;
        throw netErr;
      }
      throw error;
    } finally {
      window.clearTimeout(timerId);
    }
  }

  // localStorage işlemleri
  function loadApiUrl() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.API_URL);
      if (saved) {
        dom.apiUrlInput.value = normalizeApiUrl(saved);
      }
    } catch (_) {
      // localStorage erişim kısıtlıysa sessizce devam et
    }
  }

  function saveApiUrl(url) {
    try {
      localStorage.setItem(STORAGE_KEYS.API_URL, normalizeApiUrl(url));
    } catch (_) {
      // Depolama hatası göz ardı edilir
    }
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.HISTORY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveHistory(records) {
    try {
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(records));
    } catch (_) {
      showGlobalError(
        "Yerel Depolama Hatası",
        "Tarayıcı yerel depolama alanı (localStorage) dolu veya kısıtlı olduğu için kayıt saklanamadı."
      );
    }
  }

  function addHistoryRecord(record) {
    const list = loadHistory();
    list.unshift(record);
    saveHistory(list);
    renderHistoryTable();
  }

  function getCurrentTimestamp() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return (
      `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ` +
      `${pad(now.getHours())}:${pad(now.getMinutes())}`
    );
  }

  function getTodayDateSlug() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }

  // 1. Bağlantı Testi
  async function handleTestConnection() {
    if (state.isTestingConnection) return;
    hideGlobalError();

    const apiUrl = getApiUrlOrError();
    if (!apiUrl) {
      setConnectionStatus("error", "API Adresi Girilmedi");
      return;
    }

    state.isTestingConnection = true;
    dom.testConnectionBtn.disabled = true;
    setConnectionStatus("loading", "Test ediliyor...");

    try {
      let data = null;
      try {
        data = await fetchJsonWithTimeout(`${apiUrl}/durum`, {
          method: "GET",
          headers: { Accept: "application/json" },
        });
      } catch (durumErr) {
        if (durumErr && durumErr.status === 404) {
          data = await fetchJsonWithTimeout(`${apiUrl}/`, {
            method: "GET",
            headers: { Accept: "application/json" },
          });
        } else {
          throw durumErr;
        }
      }

      if (data && data.durum === "calisiyor") {
        state.lastServerInfo = data;
        if (typeof data.varsayilan_esik === "number" && Number.isFinite(data.varsayilan_esik)) {
          const synced = Math.max(20, Math.min(85, Math.round(data.varsayilan_esik)));
          dom.confidenceSlider.value = String(synced);
          dom.confidenceValue.textContent = `%${synced}`;
        }
        renderServerMeta(data);
      } else {
        setConnectionStatus("error", "Beklenmeyen API Yanıtı");
        showGlobalError(
          "Bağlantı Doğrulanamadı",
          "Sunucudan yanıt alındı ancak beklenen 'durum: calisiyor' bilgisi dönmedi."
        );
      }
    } catch (err) {
      setConnectionStatus("error", "Bağlantı Hatası");
      showGlobalError("API Bağlantı Hatası", err.message);
    } finally {
      state.isTestingConnection = false;
      dom.testConnectionBtn.disabled = false;
    }
  }

  // 2. Arıza Analizi
  async function handleAnalyze() {
    if (state.isAnalyzing) return;
    hideGlobalError();

    const apiUrl = getApiUrlOrError();
    if (!apiUrl) return;

    const aciklama = dom.issueTextarea.value.trim();
    if (aciklama.length < 3) {
      showGlobalError(
        "Kısa Arıza Açıklaması",
        "Lütfen en az 3 karakterlik bir arıza açıklaması girin."
      );
      dom.issueTextarea.focus();
      return;
    }

    const webModu = (dom.webModeSelect && dom.webModeSelect.value) || "oto";
    const payload = {
      aciklama,
      top_k: Number(dom.topKSelect.value) || 3,
      esik: Number(dom.confidenceSlider.value) || 52,
      tekrar_esigi: Number(dom.repeatSlider.value) || 65,
      web_modu: webModu,
      web_ara: webModu === "zorunlu",
    };

    state.isAnalyzing = true;
    dom.analyzeBtn.disabled = true;
    dom.analyzeSpinner.classList.remove("hidden");
    dom.analyzeBtnText.textContent = "Analiz Ediliyor...";

    dom.emptyResultsState.classList.add("hidden");
    dom.resultsContainer.classList.add("hidden");
    dom.loadingResultsState.classList.remove("hidden");
    dom.lastDecisionPill.classList.add("hidden");

    try {
      const result = await fetchJsonWithTimeout(`${apiUrl}/analiz`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      state.lastQuery = aciklama;
      state.lastAnalysis = result;
      renderAnalysisResult(result);
    } catch (err) {
      dom.loadingResultsState.classList.add("hidden");
      if (state.lastAnalysis) {
        dom.resultsContainer.classList.remove("hidden");
      } else {
        dom.emptyResultsState.classList.remove("hidden");
      }
      const errTitle =
        err.status === 400
          ? "Geçersiz Girdi (HTTP 400)"
          : err.status >= 500
            ? "Sunucu Hatası (HTTP 500)"
            : "Analiz Başarısız";
      showGlobalError(errTitle, err.message);
    } finally {
      state.isAnalyzing = false;
      dom.analyzeBtn.disabled = false;
      dom.analyzeSpinner.classList.add("hidden");
      dom.analyzeBtnText.textContent = "Arızayı Analiz Et";
    }
  }

  function getModeMeta(data) {
    const mode = String(data.karar_modu || "").toLowerCase();
    if (mode === "kapsam_disi") {
      return {
        key: "kapsam_disi",
        label: "IT Kapsamı Dışı Sorgu",
        pillClass: "pill pill-orange",
        bannerClass: "mode-header-banner mode-kapsam-disi",
      };
    }
    if (mode === "hibrit_web") {
      return {
        key: "hibrit_web",
        label: "Hibrit Web + BİLGE Anlamsal Sıralama",
        pillClass: "pill pill-sky",
        bannerClass: "mode-header-banner mode-hibrit",
      };
    }
    if (mode === "kurumsal_kb") {
      return {
        key: "kurumsal_kb",
        label: "Kurumsal Bilgi Tabanı",
        pillClass: "pill pill-emerald",
        bannerClass: "mode-header-banner mode-kurumsal",
      };
    }
    // Geriye dönük uyumluluk
    const isMatch = data.karar === "eslesme_bulundu";
    return isMatch
      ? {
          key: "kurumsal_kb",
          label: "Kurumsal Bilgi Tabanı",
          pillClass: "pill pill-emerald",
          bannerClass: "mode-header-banner mode-kurumsal",
        }
      : {
          key: "kurumsal_kb",
          label: "Düşük Güven — Teknisyene Aktar",
          pillClass: "pill pill-amber",
          bannerClass: "mode-header-banner",
        };
  }

  function extractHostname(url) {
    try {
      return new URL(url).hostname.replace(/^www\./i, "");
    } catch (_) {
      return "";
    }
  }

  function buildModeBanner(data, modeMeta) {
    const banner = createEl("div", modeMeta.bannerClass);
    banner.appendChild(createEl("span", modeMeta.pillClass, modeMeta.label));
    if (data.kapsam_mesaji) {
      banner.appendChild(createEl("p", "mode-banner-text", data.kapsam_mesaji));
    }
    banner.appendChild(createEl("span", "pill pill-muted", `${data.gecikme_ms ?? "-"} ms`));
    return banner;
  }

  function buildOutOfScopeSection(data) {
    const card = createEl("div", "out-of-scope-card");
    card.appendChild(createEl("h3", "", "Bu Sorgu IT Teknik Destek Kapsamı Dışında"));
    card.appendChild(
      createEl(
        "p",
        "",
        data.kapsam_mesaji ||
          "Girilen metin kurumsal IT teknik destek kapsamı dışında kaldığı için teknik çözüm kartı veya ekip yönlendirmesi üretilmedi."
      )
    );

    const suggWrap = createEl("div", "scope-suggestions");
    suggWrap.appendChild(
      createEl("div", "scope-suggestions-title", "Tek Tıkla Deneyebileceğiniz Örnek IT Sorguları")
    );
    const chipRow = createEl("div", "scenario-buttons");
    OUT_OF_SCOPE_EXAMPLES.forEach((sampleText) => {
      const chip = createEl("button", "btn-chip", sampleText);
      chip.type = "button";
      chip.addEventListener("click", () => {
        dom.issueTextarea.value = sampleText;
        updateCharCount();
        hideGlobalError();
        dom.issueTextarea.focus();
      });
      chipRow.appendChild(chip);
    });
    suggWrap.appendChild(chipRow);
    card.appendChild(suggWrap);

    return card;
  }

  function buildMultiIssueBox(data) {
    const box = createEl("div", "multi-issue-box");
    const head = createEl("div", "multi-issue-head");
    head.appendChild(createEl("strong", "", "Çoklu Sorun / İkincil Birim Uyarısı"));
    head.appendChild(createEl("span", "pill pill-sky", `İkincil Birim: ${data.ikincil_birim}`));
    box.appendChild(head);
    box.appendChild(
      createEl(
        "p",
        "",
        data.coklu_sorun_mesaji ||
          `Sorguda birden fazla teknik problem algılandı; ${data.ikincil_birim} biriminin de incelemesi önerilir.`
      )
    );
    return box;
  }

  function buildWebResultsSection(data) {
    const section = createEl("div", "web-results-section");
    const title = createEl("div", "section-block-title");
    title.appendChild(createEl("span", "", "İnternet Kaynakları (BİLGE ile Yeniden Sıralandı)"));
    const items = Array.isArray(data.web_sonuclari) ? data.web_sonuclari : [];
    title.appendChild(createEl("span", "pill pill-sky", `${items.length} kaynak`));
    section.appendChild(title);

    if (data.web_uyari) {
      section.appendChild(createEl("div", "web-warning-note", data.web_uyari));
    }

    if (items.length > 0) {
      const list = createEl("div", "web-results-list");
      items.forEach((item, idx) => {
        const card = createEl("article", "web-result-card");

        const top = createEl("div", "web-result-top");
        const titleWrap = createEl("div");
        const badgeRow = createEl("div", "solution-badges");
        badgeRow.appendChild(createEl("span", "rank-tag", `Web #${idx + 1}`));
        const dilKodu = String(item.dil || "").toUpperCase();
        if (dilKodu === "EN") {
          badgeRow.appendChild(createEl("span", "pill pill-amber", "EN — Çapraz Dilli Teknik Kaynak"));
        } else if (dilKodu === "TR") {
          badgeRow.appendChild(createEl("span", "pill pill-emerald", "TR"));
        }
        if (item.kaynak) {
          badgeRow.appendChild(createEl("span", "pill pill-muted", item.kaynak));
        }
        const domain = extractHostname(item.link || "");
        if (domain) {
          badgeRow.appendChild(createEl("span", "web-domain-tag", domain));
        }
        titleWrap.appendChild(badgeRow);
        titleWrap.appendChild(createEl("h4", "web-result-title", item.baslik || "Kaynak"));
        top.appendChild(titleWrap);

        const scoreBox = createEl("div", "score-summary-box");
        scoreBox.appendChild(createEl("div", "score-big", `%${formatScore(item.skor)}`));
        scoreBox.appendChild(
          createEl("div", "score-cosine", `Ham kosinüs: ${formatCosine(item.ham_kosinus)}`)
        );
        top.appendChild(scoreBox);
        card.appendChild(top);

        const track = createEl("div", "bar-track");
        const fill = createEl("div", "bar-fill bar-sky");
        fill.style.width = `${clampPercent(item.skor)}%`;
        track.appendChild(fill);
        card.appendChild(track);

        if (item.ozet) {
          card.appendChild(createEl("p", "web-result-snippet", item.ozet));
        }

        const safeUrl = String(item.link || "").trim();
        if (/^https?:\/\//i.test(safeUrl)) {
          const footer = createEl("div", "web-result-footer");
          const link = document.createElement("a");
          link.className = "web-result-link";
          link.href = safeUrl;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = "Kaynağı Yeni Sekmede Aç ↗";
          footer.appendChild(link);
          card.appendChild(footer);
        }

        list.appendChild(card);
      });
      section.appendChild(list);
    }

    return section;
  }

  // 3. Sonuçları Güvenli DOM ile Render Etme (XSS'e karşı yalnızca textContent kullanılır)
  function renderAnalysisResult(data) {
    dom.loadingResultsState.classList.add("hidden");
    clearNode(dom.resultsContainer);

    const modeMeta = getModeMeta(data);
    const isOutOfScope = modeMeta.key === "kapsam_disi";
    const isMatch = data.karar === "eslesme_bulundu";
    const hasWebResults = Array.isArray(data.web_sonuclari) && data.web_sonuclari.length > 0;
    const hasWebSection = hasWebResults || Boolean(data.web_uyari);

    dom.lastDecisionPill.className = modeMeta.pillClass;
    dom.lastDecisionPill.textContent = modeMeta.label;
    dom.lastDecisionPill.classList.remove("hidden");

    // Üst Karar Modu Bandı
    dom.resultsContainer.appendChild(buildModeBanner(data, modeMeta));

    // Katman 1: Kapsam Dışı -> Yalnızca şık uyarı ve 3 örnek IT sorgusu (yanıltıcı IT yönlendirmesi yok)
    if (isOutOfScope) {
      dom.resultsContainer.appendChild(buildOutOfScopeSection(data));
      dom.resultsContainer.classList.remove("hidden");
      return;
    }

    // Katman 2 / 3: Kurumsal KB ve/veya Hibrit Web Rerank
    if (isMatch) {
      dom.resultsContainer.appendChild(buildSummaryGrid(data));

      if (data.coklu_sorun === true && data.ikincil_birim) {
        dom.resultsContainer.appendChild(buildMultiIssueBox(data));
      }

      if (
        data.tekrarlayan_ariza === true &&
        Array.isArray(data.benzer_gecmis_kayitlar) &&
        data.benzer_gecmis_kayitlar.length > 0
      ) {
        dom.resultsContainer.appendChild(buildRecurringSection(data));
      }

      dom.resultsContainer.appendChild(buildSolutionsSection(data));

      if (hasWebSection) {
        dom.resultsContainer.appendChild(buildWebResultsSection(data));
      }
    } else {
      if (data.coklu_sorun === true && data.ikincil_birim) {
        dom.resultsContainer.appendChild(buildMultiIssueBox(data));
      }

      if (hasWebSection) {
        dom.resultsContainer.appendChild(buildWebResultsSection(data));
      }

      dom.resultsContainer.appendChild(buildLowConfidenceSection(data));
    }

    if (Array.isArray(data.kategori_skorlari) && data.kategori_skorlari.length > 0) {
      dom.resultsContainer.appendChild(buildCategoryDistributionCard(data.kategori_skorlari));
    }

    if (data.klasik_arama_karsilastirma) {
      dom.resultsContainer.appendChild(buildComparisonCard(data));
    }

    dom.resultsContainer.classList.remove("hidden");
  }

  function buildSummaryGrid(data) {
    const grid = createEl("div", "summary-grid");

    // Önerilen Ekip / Kategori
    const catCard = createEl("div", "kpi-card");
    catCard.appendChild(createEl("div", "kpi-label", "Önerilen Ekip"));
    catCard.appendChild(createEl("div", "kpi-value", data.onerilen_ekip || data.tahmini_kategori || "-"));
    catCard.appendChild(createEl("div", "kpi-sub", "Birincil destek kategorisi"));
    grid.appendChild(catCard);

    // Önerilen Aciliyet
    const urgCard = createEl("div", "kpi-card");
    urgCard.appendChild(createEl("div", "kpi-label", "Önerilen Aciliyet"));
    const urgWrap = createEl("div", "kpi-value");
    urgWrap.appendChild(createEl("span", getUrgencyClass(data.onerilen_aciliyet), data.onerilen_aciliyet || "-"));
    urgCard.appendChild(urgWrap);
    urgCard.appendChild(createEl("div", "kpi-sub", "Öncelik sınıflandırması"));
    grid.appendChild(urgCard);

    // En Yüksek Güven
    const scoreCard = createEl("div", "kpi-card");
    scoreCard.appendChild(createEl("div", "kpi-label", "En Yüksek Güven"));
    scoreCard.appendChild(createEl("div", "kpi-value", `%${formatScore(data.en_yuksek_skor)}`));
    scoreCard.appendChild(createEl("div", "kpi-sub", `Güven eşiği: %${formatScore(data.esik)}`));
    grid.appendChild(scoreCard);

    // Yanıt Süresi
    const latencyCard = createEl("div", "kpi-card");
    latencyCard.appendChild(createEl("div", "kpi-label", "Yanıt Süresi"));
    latencyCard.appendChild(createEl("div", "kpi-value", `${data.gecikme_ms ?? "-"} ms`));
    latencyCard.appendChild(createEl("div", "kpi-sub", "Anlamsal vektör araması"));
    grid.appendChild(latencyCard);

    return grid;
  }

  function buildLowConfidenceSection(data) {
    const card = createEl("div", "low-confidence-card");
    const isHibrit = String(data.karar_modu || "").toLowerCase() === "hibrit_web";
    const ekipEtiketi = data.onerilen_ekip || data.tahmini_kategori || "Genel IT Destek (Katalog Dışı)";
    const yerelAday = data.en_yakin_yerel_aday || data.en_yakin_aday;

    const header = createEl("div", "low-confidence-header");
    header.appendChild(
      createEl(
        "h3",
        "",
        isHibrit
          ? `Yerel Katalog Eşiği Altında — ${ekipEtiketi}`
          : "Yeterli güven skoru sağlanamadı — Teknisyene Yönlendir"
      )
    );
    header.appendChild(
      createEl(
        "p",
        "",
        isHibrit
          ? "Sorgu yerel katalog eşiğinin altında kaldığı için alakasız bir kategori yerine Genel IT Destek (Katalog Dışı) yönlendirmesi seçildi. Aşağıdaki en yakın yerel aday yalnızca bilgi amaçlı gösterilir."
          : "Girilen açıklama belirlenen güven eşiğinin altında kaldığı için otomatik çözüm önerilmedi. Yanlış yönlendirmeyi önlemek amacıyla kaydı doğrudan teknisyene aktarabilirsiniz."
      )
    );
    card.appendChild(header);

    const compareRow = createEl("div", "threshold-compare");

    const statTeam = createEl("div", "threshold-stat");
    statTeam.appendChild(createEl("span", "", "Önerilen Ekip"));
    statTeam.appendChild(createEl("strong", "", ekipEtiketi));
    compareRow.appendChild(statTeam);

    const statMax = createEl("div", "threshold-stat");
    statMax.appendChild(createEl("span", "", "En Yüksek Yerel Skor"));
    statMax.appendChild(createEl("strong", "", `%${formatScore(data.en_yuksek_skor)}`));
    compareRow.appendChild(statMax);

    const statEsik = createEl("div", "threshold-stat");
    statEsik.appendChild(createEl("span", "", "Belirlenen Güven Eşiği"));
    statEsik.appendChild(createEl("strong", "", `%${formatScore(data.esik)}`));
    compareRow.appendChild(statEsik);

    const statTime = createEl("div", "threshold-stat");
    statTime.appendChild(createEl("span", "", "Yanıt Süresi"));
    statTime.appendChild(createEl("strong", "", `${data.gecikme_ms ?? "-"} ms`));
    compareRow.appendChild(statTime);

    card.appendChild(compareRow);

    if (yerelAday) {
      const aday = yerelAday;
      const candBox = createEl("div", "candidate-box");

      const candTop = createEl("div", "candidate-top");
      const leftTags = createEl("div", "solution-badges");
      leftTags.appendChild(
        createEl(
          "span",
          isHibrit ? "pill pill-muted" : "pill pill-rose",
          isHibrit ? "Bilgi Amaçlı En Yakın Yerel Aday" : "Düşük Güven Adayı"
        )
      );
      leftTags.appendChild(createEl("span", "code-tag", aday.id || "-"));
      leftTags.appendChild(createEl("span", "pill pill-muted", aday.kategori || "-"));
      candTop.appendChild(leftTags);

      const rightScore = createEl("div", "score-summary-box");
      rightScore.appendChild(createEl("div", "score-big", `%${formatScore(aday.skor)}`));
      rightScore.appendChild(createEl("div", "score-cosine", `Ham kosinüs: ${formatCosine(aday.ham_kosinus)}`));
      candTop.appendChild(rightScore);

      candBox.appendChild(candTop);
      candBox.appendChild(createEl("h4", "candidate-title", aday.baslik || "Aday başlığı yok"));

      const track = createEl("div", "bar-track");
      const fill = createEl("div", "bar-fill bar-muted");
      fill.style.width = `${clampPercent(aday.skor)}%`;
      track.appendChild(fill);
      candBox.appendChild(track);

      card.appendChild(candBox);
    }

    const actions = createEl("div", "card-actions");
    const escalateBtn = createEl("button", "btn btn-warning btn-sm", "Teknisyene Aktar (Geçmişe Kaydet)");
    escalateBtn.type = "button";
    const feedback = createEl("div", "card-feedback hidden");

    escalateBtn.addEventListener("click", () => {
      addHistoryRecord({
        tarih: getCurrentTimestamp(),
        ticket_id: "",
        aciklama: state.lastQuery,
        kategori: ekipEtiketi,
        cozum_id: yerelAday ? yerelAday.id : "-",
        skor: Number(formatScore(data.en_yuksek_skor)),
        karar: isHibrit ? "Teknisyene Aktarıldı (Katalog Dışı)" : "Teknisyene Aktarıldı (Düşük Güven)",
      });
      escalateBtn.disabled = true;
      feedback.className = "card-feedback card-feedback-warn";
      feedback.textContent = `Kayıt '${ekipEtiketi}' yönlendirmesiyle yerel geçmişe eklendi.`;
    });

    actions.appendChild(escalateBtn);
    card.appendChild(actions);
    card.appendChild(feedback);

    return card;
  }

  function buildRecurringSection(data) {
    const box = createEl("div", "recurring-box");
    const header = createEl("div", "recurring-header");
    header.appendChild(
      createEl(
        "h3",
        "",
        `Tekrarlayan Arıza Uyarısı (${data.benzer_gecmis_kayitlar.length} benzer geçmiş kayıt)`
      )
    );
    header.appendChild(
      createEl("span", "pill pill-orange", `Tekrar Eşiği: ≥ %${formatScore(data.tekrar_esigi)}`)
    );
    box.appendChild(header);

    const list = createEl("div", "recurring-list");
    data.benzer_gecmis_kayitlar.forEach((item) => {
      const row = createEl("div", "recurring-item");

      const top = createEl("div", "recurring-item-top");
      const meta = createEl("div", "recurring-item-meta");
      meta.appendChild(createEl("span", "code-tag", item.ticket_id || "-"));
      meta.appendChild(createEl("span", "pill pill-muted", item.tarih || "-"));
      meta.appendChild(createEl("span", "pill pill-sky", `Çözüm: ${item.cozum_id || "-"}`));
      meta.appendChild(createEl("span", getStatusPillClass(item.durum), item.durum || "Çözüldü"));
      top.appendChild(meta);
      top.appendChild(createEl("strong", "", `Benzerlik: %${formatScore(item.skor)}`));
      row.appendChild(top);

      row.appendChild(createEl("p", "recurring-item-desc", item.aciklama || ""));

      const track = createEl("div", "bar-track");
      const fill = createEl("div", "bar-fill bar-orange");
      fill.style.width = `${clampPercent(item.skor)}%`;
      track.appendChild(fill);
      row.appendChild(track);

      list.appendChild(row);
    });

    box.appendChild(list);
    return box;
  }

  function buildSolutionsSection(data) {
    const wrapper = createEl("div");
    const title = createEl("div", "section-block-title");
    title.appendChild(createEl("span", "", "Önerilen Çözüm Kartları"));
    const count = Array.isArray(data.cozum_onerileri) ? data.cozum_onerileri.length : 0;
    title.appendChild(createEl("span", "pill pill-sky", `${count} öneri`));
    wrapper.appendChild(title);

    const list = createEl("div", "solutions-list");
    (data.cozum_onerileri || []).forEach((kart, index) => {
      list.appendChild(buildSolutionCard(kart, index));
    });

    wrapper.appendChild(list);
    return wrapper;
  }

  function buildSolutionCard(kart, index) {
    const card = createEl("article", index === 0 ? "solution-card rank-first" : "solution-card");

    // Başlık ve skor
    const head = createEl("div", "solution-card-head");

    const headLeft = createEl("div");
    const badges = createEl("div", "solution-badges");
    badges.appendChild(createEl("span", "rank-tag", `#${index + 1}`));
    badges.appendChild(createEl("span", "code-tag", kart.id || "-"));
    badges.appendChild(createEl("span", "pill pill-muted", kart.kategori || "-"));
    badges.appendChild(createEl("span", getUrgencyClass(kart.aciliyet), `Aciliyet: ${kart.aciliyet || "-"}`));
    headLeft.appendChild(badges);
    headLeft.appendChild(createEl("h3", "solution-title", kart.baslik || ""));
    head.appendChild(headLeft);

    const headRight = createEl("div", "score-summary-box");
    headRight.appendChild(createEl("div", "score-big", `%${formatScore(kart.skor)}`));
    headRight.appendChild(createEl("div", "score-cosine", `Ham kosinüs: ${formatCosine(kart.ham_kosinus)}`));
    head.appendChild(headRight);

    card.appendChild(head);

    // Skor ilerleme çubuğu
    const barTrack = createEl("div", "bar-track");
    const barFill = createEl("div", index === 0 ? "bar-fill bar-sky" : "bar-fill bar-emerald");
    barFill.style.width = `${clampPercent(kart.skor)}%`;
    barTrack.appendChild(barFill);
    card.appendChild(barTrack);

    // İşaretlenebilir çözüm adımları + canlı sayaç
    const steps = Array.isArray(kart.cozum_adimlari) ? kart.cozum_adimlari : [];
    const totalSteps = steps.length;

    const stepsHeader = createEl("div", "steps-header");
    stepsHeader.appendChild(createEl("span", "", "Kontrol ve Çözüm Adımları"));
    const counterBadge = createEl("span", "steps-counter", `0/${totalSteps} adım tamamlandı`);
    stepsHeader.appendChild(counterBadge);
    card.appendChild(stepsHeader);

    const stepsList = createEl("ul", "steps-list");
    const checkboxes = [];

    function updateStepsCounter() {
      const doneCount = checkboxes.filter((cb) => cb.checked).length;
      counterBadge.textContent = `${doneCount}/${totalSteps} adım tamamlandı`;
      if (totalSteps > 0 && doneCount === totalSteps) {
        counterBadge.classList.add("all-done");
      } else {
        counterBadge.classList.remove("all-done");
      }
    }

    steps.forEach((stepText, stepIdx) => {
      const li = createEl("li");
      const label = createEl("label", "step-item-label");
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.className = "step-checkbox";
      cb.id = `step-${index}-${stepIdx}`;

      const textSpan = createEl("span", "", stepText);
      cb.addEventListener("change", () => {
        label.classList.toggle("checked", cb.checked);
        updateStepsCounter();
      });

      checkboxes.push(cb);
      label.appendChild(cb);
      label.appendChild(textSpan);
      li.appendChild(label);
      stepsList.appendChild(li);
    });
    card.appendChild(stepsList);

    // Alt aksiyon butonları
    const actionsRow = createEl("div", "card-actions");
    const resolveBtn = createEl("button", "btn btn-success btn-sm", "Çözüldü Olarak Kaydet");
    resolveBtn.type = "button";
    const transferBtn = createEl("button", "btn btn-warning btn-sm", "Teknisyene Aktar");
    transferBtn.type = "button";
    const feedback = createEl("div", "card-feedback hidden");

    resolveBtn.addEventListener("click", async () => {
      resolveBtn.disabled = true;
      transferBtn.disabled = true;
      resolveBtn.textContent = "Kaydediliyor...";

      const apiUrl = normalizeApiUrl(dom.apiUrlInput.value);
      let serverTicketId = "";
      let serverWarning = "";

      if (apiUrl && /^https?:\/\/.+/i.test(apiUrl)) {
        try {
          const resp = await fetchJsonWithTimeout(`${apiUrl}/ticket-ekle`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              aciklama: state.lastQuery,
              kategori: kart.kategori || "",
              cozum_id: kart.id || "",
              durum: "Çözüldü",
            }),
          });
          if (resp && resp.ticket_id) {
            serverTicketId = String(resp.ticket_id);
          }
          if (state.lastServerInfo && resp && typeof resp.gecmis_sayisi === "number") {
            state.lastServerInfo.gecmis_sayisi = resp.gecmis_sayisi;
            renderServerMeta(state.lastServerInfo);
          }
        } catch (err) {
          serverWarning = err.message || "Sunucuya kaydedilemedi.";
        }
      } else {
        serverWarning = "Geçerli bir API adresi tanımlı değil.";
      }

      addHistoryRecord({
        tarih: getCurrentTimestamp(),
        ticket_id: serverTicketId,
        aciklama: state.lastQuery,
        kategori: kart.kategori || "-",
        cozum_id: kart.id || "-",
        skor: Number(formatScore(kart.skor)),
        karar: serverTicketId ? `Çözüldü (${serverTicketId})` : "Çözüldü (Yerel)",
      });

      resolveBtn.textContent = "Çözüldü Olarak Kaydedildi";
      if (serverTicketId) {
        feedback.className = "card-feedback card-feedback-ok";
        feedback.textContent = `Sunucuya ${serverTicketId} numarasıyla eklendi ve yerel kayıt geçmişine işlendi.`;
      } else {
        feedback.className = "card-feedback card-feedback-warn";
        feedback.textContent = `Sunucu kaydı tamamlanamadı (${serverWarning}). Kayıt yalnızca yerel geçmişe eklendi.`;
      }
    });

    transferBtn.addEventListener("click", () => {
      transferBtn.disabled = true;
      addHistoryRecord({
        tarih: getCurrentTimestamp(),
        ticket_id: "",
        aciklama: state.lastQuery,
        kategori: kart.kategori || "-",
        cozum_id: kart.id || "-",
        skor: Number(formatScore(kart.skor)),
        karar: "Teknisyene Aktarıldı",
      });
      transferBtn.textContent = "Teknisyene Aktarıldı";
      feedback.className = "card-feedback card-feedback-warn";
      feedback.textContent = `Destek kaydı (${kart.id}) 'Teknisyene Aktarıldı' durumuyla yerel geçmişe eklendi.`;
    });

    actionsRow.appendChild(resolveBtn);
    actionsRow.appendChild(transferBtn);
    card.appendChild(actionsRow);
    card.appendChild(feedback);

    return card;
  }

  function buildCategoryDistributionCard(kategoriSkorlari) {
    const card = createEl("div", "analytics-card");
    const title = createEl("div", "section-block-title");
    title.appendChild(createEl("span", "", "Kategori Dağılımı (Prototip Benzerliği)"));
    title.appendChild(createEl("span", "pill pill-muted", `${kategoriSkorlari.length} kategori`));
    card.appendChild(title);

    const barsWrap = createEl("div", "category-bars");
    kategoriSkorlari.forEach((item, idx) => {
      const row = createEl("div", "category-bar-row");
      const head = createEl("div", idx === 0 ? "category-bar-head is-top" : "category-bar-head");
      head.appendChild(createEl("span", "", item.kategori || "-"));
      head.appendChild(createEl("span", "", `%${formatScore(item.skor)}`));
      row.appendChild(head);

      const track = createEl("div", "bar-track");
      const fill = createEl("div", idx === 0 ? "bar-fill bar-sky" : "bar-fill bar-muted");
      fill.style.width = `${clampPercent(item.skor)}%`;
      track.appendChild(fill);
      row.appendChild(track);

      barsWrap.appendChild(row);
    });

    card.appendChild(barsWrap);
    return card;
  }

  function buildComparisonCard(data) {
    const cmp = data.klasik_arama_karsilastirma || {};
    const card = createEl("div", "analytics-card");

    const title = createEl("div", "section-block-title");
    title.appendChild(createEl("span", "", "Klasik Arama (Ctrl+F) vs. BİLGE Anlamsal Eşleştirme"));
    card.appendChild(title);

    const grid = createEl("div", "comparison-grid");

    // Sol sütun: Klasik arama
    const leftCol = createEl("div", "comparison-col");
    leftCol.appendChild(createEl("div", "comparison-col-title", "Klasik Kelime Arama (Ctrl+F)"));
    const matchCount = Number(cmp.eslesen_sayisi) || 0;
    leftCol.appendChild(createEl("div", "comparison-metric", `${matchCount} kart eşleşti`));

    const idsWrap = createEl("div", "id-chip-list");
    const ids = Array.isArray(cmp.eslesen_idleri) ? cmp.eslesen_idleri : [];
    if (ids.length > 0) {
      ids.forEach((id) => {
        idsWrap.appendChild(createEl("span", "code-tag", id));
      });
    } else {
      idsWrap.appendChild(createEl("span", "pill pill-rose", "Birebir kelime eşleşmesi yok"));
    }
    leftCol.appendChild(idsWrap);
    grid.appendChild(leftCol);

    // Sağ sütun: BİLGE
    const rightCol = createEl("div", "comparison-col col-bilge");
    rightCol.appendChild(createEl("div", "comparison-col-title", "BİLGE Vektör Eşleştirme"));
    if (data.karar === "eslesme_bulundu" && data.en_yakin_aday) {
      rightCol.appendChild(
        createEl(
          "div",
          "comparison-metric",
          `En İyi Eşleşme: ${data.en_yakin_aday.id} (%${formatScore(data.en_yuksek_skor)})`
        )
      );
      const bilgeChips = createEl("div", "id-chip-list");
      (data.cozum_onerileri || []).forEach((k) => {
        bilgeChips.appendChild(createEl("span", "code-tag", `${k.id} (%${formatScore(k.skor)})`));
      });
      rightCol.appendChild(bilgeChips);
    } else {
      rightCol.appendChild(
        createEl(
          "div",
          "comparison-metric",
          `Eşik Altı Güven (%${formatScore(data.en_yuksek_skor)} < %${formatScore(data.esik)})`
        )
      );
      const bilgeChips = createEl("div", "id-chip-list");
      bilgeChips.appendChild(createEl("span", "pill pill-amber", "Otomatik öneri engellendi"));
      rightCol.appendChild(bilgeChips);
    }
    grid.appendChild(rightCol);

    card.appendChild(grid);
    if (cmp.bilge_farki) {
      card.appendChild(createEl("p", "comparison-summary", cmp.bilge_farki));
    }
    return card;
  }

  // 4. Kayıt Geçmişi Tablosu ve Dışa Aktarma
  function renderHistoryTable() {
    const records = loadHistory();
    dom.historyCountBadge.textContent = `${records.length} kayıt`;
    clearNode(dom.historyTableBody);

    if (records.length === 0) {
      const tr = createEl("tr", "empty-row");
      const td = createEl("td", "", "Henüz kaydedilmiş destek kaydı bulunmuyor.");
      td.colSpan = 5;
      tr.appendChild(td);
      dom.historyTableBody.appendChild(tr);
      return;
    }

    records.forEach((rec) => {
      const tr = createEl("tr");

      // Tarih
      const tdDate = createEl("td", "history-date");
      tdDate.appendChild(createEl("span", "", rec.tarih || "-"));
      if (rec.ticket_id) {
        tdDate.appendChild(createEl("span", "history-ticket-sub", rec.ticket_id));
      }
      tr.appendChild(tdDate);

      // Açıklama özeti
      const fullDesc = String(rec.aciklama || "");
      const shortDesc = fullDesc.length > 95 ? `${fullDesc.slice(0, 92)}...` : fullDesc;
      const tdDesc = createEl("td", "history-desc", shortDesc);
      tdDesc.title = fullDesc;
      tr.appendChild(tdDesc);

      // Kategori
      const tdCat = createEl("td");
      tdCat.appendChild(createEl("span", "pill pill-muted", rec.kategori || "-"));
      tr.appendChild(tdCat);

      // Skor
      const tdScore = createEl("td", "history-score", `%${formatScore(rec.skor)}`);
      tr.appendChild(tdScore);

      // Karar / Durum
      const tdStatus = createEl("td");
      const statusWrap = createEl("div", "solution-badges");
      statusWrap.appendChild(createEl("span", getStatusPillClass(rec.karar), rec.karar || "-"));
      if (rec.cozum_id && rec.cozum_id !== "-") {
        statusWrap.appendChild(createEl("span", "code-tag", rec.cozum_id));
      }
      tdStatus.appendChild(statusWrap);
      tr.appendChild(tdStatus);

      dom.historyTableBody.appendChild(tr);
    });
  }

  function escapeCsvCell(value) {
    const str = String(value ?? "").replace(/\r?\n/g, " ");
    return `"${str.replace(/"/g, '""')}"`;
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function handleExportCsv() {
    const records = loadHistory();
    if (records.length === 0) {
      showGlobalError("Dışa Aktarılacak Kayıt Yok", "CSV oluşturmak için önce en az bir destek kaydı ekleyin.");
      return;
    }
    hideGlobalError();

    const headers = ["Tarih", "Ticket ID", "Açıklama", "Kategori", "Çözüm ID", "Skor (%)", "Karar / Durum"];
    const lines = [headers.map(escapeCsvCell).join(",")];

    records.forEach((rec) => {
      lines.push(
        [
          rec.tarih || "",
          rec.ticket_id || "",
          rec.aciklama || "",
          rec.kategori || "",
          rec.cozum_id || "",
          formatScore(rec.skor),
          rec.karar || "",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    });

    // Excel'de Türkçe karakterlerin bozulmaması için UTF-8 BOM (\uFEFF) eklenir
    const csvContent = "\uFEFF" + lines.join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    triggerDownload(blob, `bilge_destek_gecmisi_${getTodayDateSlug()}.csv`);
  }

  function handleExportJson() {
    const records = loadHistory();
    if (records.length === 0) {
      showGlobalError("Dışa Aktarılacak Kayıt Yok", "JSON oluşturmak için önce en az bir destek kaydı ekleyin.");
      return;
    }
    hideGlobalError();

    const jsonContent = JSON.stringify(records, null, 2);
    const blob = new Blob([jsonContent], { type: "application/json;charset=utf-8;" });
    triggerDownload(blob, `bilge_destek_gecmisi_${getTodayDateSlug()}.json`);
  }

  function handleClearHistory() {
    const records = loadHistory();
    if (records.length === 0) return;
    const onay = window.confirm(
      `Yerel geçmişteki ${records.length} destek kaydının tamamı silinecek. Devam etmek istiyor musunuz?`
    );
    if (!onay) return;
    saveHistory([]);
    renderHistoryTable();
  }

  // Olay dinleyicileri ve başlangıç
  function updateCharCount() {
    const len = dom.issueTextarea.value.trim().length;
    dom.charCount.textContent = `${len} karakter`;
  }

  function bindEvents() {
    dom.apiUrlInput.addEventListener("blur", () => {
      const cleaned = normalizeApiUrl(dom.apiUrlInput.value);
      dom.apiUrlInput.value = cleaned;
      saveApiUrl(cleaned);
    });

    dom.apiUrlInput.addEventListener("input", () => {
      saveApiUrl(dom.apiUrlInput.value);
    });

    dom.apiUrlInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleTestConnection();
      }
    });

    dom.testConnectionBtn.addEventListener("click", handleTestConnection);
    dom.closeGlobalAlertBtn.addEventListener("click", hideGlobalError);

    dom.issueTextarea.addEventListener("input", updateCharCount);
    dom.issueTextarea.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleAnalyze();
      }
    });

    dom.scenarioButtons.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-scenario]");
      if (!btn) return;
      const key = btn.getAttribute("data-scenario");
      if (SCENARIOS[key]) {
        dom.issueTextarea.value = SCENARIOS[key];
        updateCharCount();
        hideGlobalError();
        dom.issueTextarea.focus();
      }
    });

    dom.confidenceSlider.addEventListener("input", () => {
      dom.confidenceValue.textContent = `%${dom.confidenceSlider.value}`;
    });

    dom.repeatSlider.addEventListener("input", () => {
      dom.repeatValue.textContent = `%${dom.repeatSlider.value}`;
    });

    dom.analyzeBtn.addEventListener("click", handleAnalyze);

    dom.clearInputBtn.addEventListener("click", () => {
      dom.issueTextarea.value = "";
      updateCharCount();
      hideGlobalError();
      dom.issueTextarea.focus();
    });

    dom.exportCsvBtn.addEventListener("click", handleExportCsv);
    dom.exportJsonBtn.addEventListener("click", handleExportJson);
    dom.clearHistoryBtn.addEventListener("click", handleClearHistory);
  }

  function init() {
    loadApiUrl();
    updateCharCount();
    dom.confidenceValue.textContent = `%${dom.confidenceSlider.value}`;
    dom.repeatValue.textContent = `%${dom.repeatSlider.value}`;
    renderHistoryTable();
    bindEvents();
  }

  init();
})();
