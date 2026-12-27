/* ==========================================================================
   KOTOBA SOS — UI Controller (100% Offline State & Interactions)
   ========================================================================== */
(function () {
  "use strict";

  const Engine = window.KotobaEngine;
  const Data = window.KOTOBA_DATA || { vocab: [], kanji: [], phrases: [] };
  Engine.initIndices();

  const STORAGE_SAVED = "kotoba_sos_saved_v1";
  const STORAGE_HIST = "kotoba_sos_history_v1";
  const STORAGE_THEME = "kotoba_sos_theme_v1";

  let state = {
    tab: "translate",
    sourceLang: "auto",
    dictSub: "vocab",
    jlptFilter: "ALL",
    sosCat: "ALL",
    kanaScript: "hira",
    selectedKanji: null,
    modalItem: null,
    saved: loadJSON(STORAGE_SAVED, []),
    history: loadJSON(STORAGE_HIST, [])
  };

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2000);
  }

  // --------------------------------------------------------------------------
  // THEME & NETWORK STATUS & SERVICE WORKER
  // --------------------------------------------------------------------------
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    saveJSON(STORAGE_THEME, theme);
    const icon = document.getElementById("themeIcon");
    if (theme === "dark") {
      icon.innerHTML = '<circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>';
    } else {
      icon.innerHTML = '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>';
    }
  }

  const savedTheme = loadJSON(STORAGE_THEME, null) ||
    (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  applyTheme(savedTheme);

  document.getElementById("themeToggle").addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme");
    applyTheme(cur === "dark" ? "light" : "dark");
  });

  function updateNetworkUI() {
    const chip = document.getElementById("networkStatus");
    const label = document.getElementById("networkLabel");
    if (navigator.onLine) {
      chip.classList.remove("is-offline");
      label.textContent = "Siap Offline";
    } else {
      chip.classList.add("is-offline");
      label.textContent = "Mode Offline";
    }
    renderOfflineStats();
  }

  window.addEventListener("online", updateNetworkUI);
  window.addEventListener("offline", updateNetworkUI);

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("./sw.js").then(() => {
      const b = document.getElementById("swBadge");
      if (b) b.textContent = "PWA Cache Aktif (100% Offline)";
    }).catch(() => {});
  }

  // --------------------------------------------------------------------------
  // AUDIO TTS HELPER
  // --------------------------------------------------------------------------
  function speakText(text, lang, rate) {
    if (!Engine.TTS.supported) {
      showToast("Browser ini belum mendukung suara TTS.");
      return;
    }
    const ok = Engine.TTS.speak(text, lang, rate || 1.0);
    if (!ok) showToast("Gagal memutar suara.");
  }

  // --------------------------------------------------------------------------
  // BOOKMARKS / SAVED
  // --------------------------------------------------------------------------
  function isSaved(jp) {
    return state.saved.some((x) => x.jp === jp);
  }

  function toggleSave(item) {
    const idx = state.saved.findIndex((x) => x.jp === item.jp);
    if (idx >= 0) {
      state.saved.splice(idx, 1);
      showToast("Dihapus dari Simpanan");
    } else {
      state.saved.unshift({
        jp: item.jp,
        kana: item.kana || "",
        romaji: item.romaji || "",
        en: item.en || "",
        id: item.id || ""
      });
      showToast("Disimpan ke Favorit Offline");
    }
    saveJSON(STORAGE_SAVED, state.saved);
    renderSaved();
  }

  // --------------------------------------------------------------------------
  // FULLSCREEN "SHOW TO LOCAL" MODAL
  // --------------------------------------------------------------------------
  const showModal = document.getElementById("showModal");
  function openShowModal(item) {
    state.modalItem = item;
    document.getElementById("modalJp").textContent = item.jp || "";
    document.getElementById("modalKana").textContent = item.kana && item.kana !== item.jp ? item.kana : "";
    document.getElementById("modalRomaji").textContent = item.romaji || "";
    document.getElementById("modalEn").textContent = item.en || "";
    document.getElementById("modalId").textContent = item.id || "";
    showModal.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function closeShowModal() {
    showModal.classList.remove("open");
    document.body.style.overflow = "";
    Engine.TTS.stop();
  }

  document.getElementById("closeModalBtn").addEventListener("click", closeShowModal);
  document.getElementById("modalSpeakJp").addEventListener("click", () => {
    if (state.modalItem) speakText(state.modalItem.jp, "ja-JP", 1.0);
  });
  document.getElementById("modalSpeakJpSlow").addEventListener("click", () => {
    if (state.modalItem) speakText(state.modalItem.jp, "ja-JP", 0.65);
  });
  document.getElementById("modalSpeakEn").addEventListener("click", () => {
    if (state.modalItem) speakText(state.modalItem.en, "en-US", 0.95);
  });

  // --------------------------------------------------------------------------
  // TAB NAVIGATION
  // --------------------------------------------------------------------------
  function switchTab(tabName) {
    state.tab = tabName;
    document.querySelectorAll(".tab-panel").forEach((p) => {
      p.classList.toggle("active", p.id === "tab-" + tabName);
    });
    document.querySelectorAll(".nav-item").forEach((n) => {
      n.classList.toggle("active", n.dataset.tab === tabName);
    });
    window.scrollTo({ top: 0, behavior: "instant" });
    if (tabName === "saved") {
      renderOfflineStats();
      renderSaved();
    }
  }

  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  // --------------------------------------------------------------------------
  // TAB 1: TRANSLATOR
  // --------------------------------------------------------------------------
  const translateInput = document.getElementById("translateInput");
  const translateOutput = document.getElementById("translateOutput");

  document.querySelectorAll(".lang-pill[data-lang]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.sourceLang = btn.dataset.lang;
      document.querySelectorAll(".lang-pill[data-lang]").forEach((b) =>
        b.classList.toggle("active", b === btn)
      );
      if (translateInput.value.trim()) runTranslate();
    });
  });

  function renderHistory() {
    const sec = document.getElementById("historySection");
    const list = document.getElementById("historyList");
    if (!state.history.length) {
      sec.style.display = "none";
      return;
    }
    sec.style.display = "block";
    list.innerHTML = state.history
      .map((h) => `<button type="button" class="quick-chip" data-hist="${esc(h)}">${esc(h)}</button>`)
      .join("");
    list.querySelectorAll("[data-hist]").forEach((b) => {
      b.addEventListener("click", () => {
        translateInput.value = b.dataset.hist;
        runTranslate();
      });
    });
  }

  const Neural = window.KotobaNeural;

  function updateAiModeUI() {
    const badge = document.getElementById("aiModeBadge");
    const btn = document.getElementById("toggleAiBtn");
    if (!badge || !btn || !Neural) return;
    const on = Neural.isEnabled();
    badge.textContent = on ? "Aktif" : "Nonaktif";
    badge.className = "badge " + (on ? "badge-green" : "badge-neutral");
    btn.textContent = on ? "Matikan AI" : "Aktifkan AI";
    btn.classList.toggle("btn-primary", on);
  }

  function showAiProgress(text, percent) {
    const wrap = document.getElementById("aiProgressWrap");
    const txt = document.getElementById("aiProgressText");
    const bar = document.getElementById("aiProgressBar");
    if (!wrap || !txt || !bar) return;
    if (!text) {
      wrap.style.display = "none";
      return;
    }
    wrap.style.display = "block";
    txt.textContent = text;
    bar.style.width = `${Math.max(5, Math.min(100, percent || 10))}%`;
  }

  const toggleAiBtn = document.getElementById("toggleAiBtn");
  if (toggleAiBtn && Neural) {
    toggleAiBtn.addEventListener("click", () => {
      const next = !Neural.isEnabled();
      Neural.setEnabled(next);
      updateAiModeUI();
      showToast(next ? "AI Neural Offline aktif — akan otomatis dipakai untuk kalimat bebas" : "AI Neural dimatikan (Mode Cepat aktif)");
      if (next && translateInput.value.trim()) runTranslate();
    });
  }

  function renderTranslateResult(res) {
    const langNames = { id: "Indonesia", en: "English", jp: "日本語" };
    const savedNow = isSaved(res.jp);

    const tokenHtml = (res.tokens || []).length
      ? `<div class="breakdown-wrap">
          <div class="section-label" style="margin:0;">Bedah Kata (Ketuk untuk dengar)</div>
          <div class="token-grid">
            ${res.tokens.map((t) => `
              <button type="button" class="token-pill" data-speak-jp="${esc(t.jp)}">
                <strong>${esc(t.jp)}</strong>
                <span>${esc(t.romaji)} · ${esc(t.id)}</span>
              </button>
            `).join("")}
          </div>
        </div>`
      : "";

    translateOutput.style.display = "block";
    translateOutput.innerHTML = `
      <div class="result-meta">
        <span class="badge">Terdeteksi: ${langNames[res.detectedLang] || res.detectedLang}</span>
        <span class="badge badge-neutral">${esc(res.mode)}</span>
      </div>

      <div class="lang-block">
        <div class="lang-block-head">
          <span class="lang-tag">日本語 · Bahasa Jepang</span>
          <div class="tts-pair">
            <button type="button" class="btn btn-sm" id="resSpeakJp">🔊 Normal</button>
            <button type="button" class="btn btn-sm" id="resSpeakJpSlow">🐢 Pelan</button>
          </div>
        </div>
        <div class="jp-main">${esc(res.jp)}</div>
        ${res.kana && res.kana !== res.jp ? `<p class="jp-kana">${esc(res.kana)}</p>` : ""}
        <p class="jp-romaji">${esc(res.romaji)}</p>
      </div>

      <div class="lang-block">
        <div class="lang-block-head">
          <span class="lang-tag">English</span>
          <div class="tts-pair">
            <button type="button" class="btn btn-sm" id="resSpeakEn">🔊 Normal</button>
            <button type="button" class="btn btn-sm" id="resSpeakEnSlow">🐢 Pelan</button>
          </div>
        </div>
        <p class="trans-text">${esc(res.en)}</p>
      </div>

      <div class="lang-block">
        <div class="lang-block-head">
          <span class="lang-tag">Bahasa Indonesia</span>
          <button type="button" class="btn btn-sm" id="resSpeakId">🔊 Putar</button>
        </div>
        <p class="trans-text">${esc(res.id)}</p>
      </div>

      ${res.note ? `<div class="card-subtle" style="margin-top:8px;padding:10px 12px;font-size:12.5px;color:var(--text-secondary);">💡 ${esc(res.note)}</div>` : ""}

      <div class="result-actions">
        <button type="button" class="btn btn-red btn-sm" id="resShowBtn">📱 Tunjukkan Layar</button>
        <button type="button" class="btn btn-sm" id="resSaveBtn">${savedNow ? "★ Tersimpan" : "☆ Simpan"}</button>
        <button type="button" class="btn btn-sm" id="resCopyBtn">📋 Salin</button>
      </div>

      ${tokenHtml}
    `;

    document.getElementById("resSpeakJp").addEventListener("click", () => speakText(res.jp, "ja-JP", 1.0));
    document.getElementById("resSpeakJpSlow").addEventListener("click", () => speakText(res.jp, "ja-JP", 0.65));
    document.getElementById("resSpeakEn").addEventListener("click", () => speakText(res.en, "en-US", 1.0));
    document.getElementById("resSpeakEnSlow").addEventListener("click", () => speakText(res.en, "en-US", 0.7));
    document.getElementById("resSpeakId").addEventListener("click", () => speakText(res.id, "id-ID", 1.0));
    document.getElementById("resShowBtn").addEventListener("click", () => openShowModal(res));
    document.getElementById("resSaveBtn").addEventListener("click", (e) => {
      toggleSave(res);
      e.currentTarget.textContent = isSaved(res.jp) ? "★ Tersimpan" : "☆ Simpan";
    });
    document.getElementById("resCopyBtn").addEventListener("click", () => {
      const txt = `${res.jp} (${res.romaji})\nEN: ${res.en}\nID: ${res.id}`;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(txt).then(() => showToast("Hasil terjemahan disalin!"));
      } else {
        showToast("Salin manual teks di atas.");
      }
    });
    translateOutput.querySelectorAll("[data-speak-jp]").forEach((btn) => {
      btn.addEventListener("click", () => speakText(btn.dataset.speakJp, "ja-JP", 0.85));
    });
  }

  let translateReqId = 0;
  async function runTranslate() {
    const raw = translateInput.value.trim();
    if (!raw) {
      translateOutput.style.display = "none";
      showAiProgress(null);
      return;
    }
    const myReq = ++translateReqId;
    const instantRes = Engine.translate(raw, state.sourceLang);
    if (!instantRes) return;

    state.history = [raw, ...state.history.filter((x) => x !== raw)].slice(0, 8);
    saveJSON(STORAGE_HIST, state.history);
    renderHistory();

    renderTranslateResult(instantRes);

    // If AI Neural Offline is enabled and sentence is free-form (or low confidence < 95), run on-device OPUS-MT!
    if (Neural && Neural.isEnabled() && (instantRes.needsNeural || instantRes.confidence < 95)) {
      try {
        showAiProgress("Memproses dengan AI Neural Offline...", 15);
        const neuralRes = await Neural.translateNeural(raw, instantRes.detectedLang, (ev) => {
          if (myReq !== translateReqId) return;
          if (ev.status === "downloading") {
            showAiProgress(`Mengunduh model ${ev.label}: ${ev.percent}%`, ev.percent);
          } else {
            showAiProgress(`Menerjemahkan (${ev.label})...`, 95);
          }
        });
        if (myReq === translateReqId && neuralRes) {
          renderTranslateResult(neuralRes);
          renderAiModelList();
        }
        showAiProgress(null);
      } catch (err) {
        showAiProgress(null);
        showToast("AI Neural butuh unduh model sekali via Wi-Fi dulu.");
      }
    } else {
      showAiProgress(null);
    }
  }

  document.getElementById("runTranslateBtn").addEventListener("click", runTranslate);
  document.getElementById("clearTranslateBtn").addEventListener("click", () => {
    translateInput.value = "";
    translateOutput.style.display = "none";
    translateInput.focus();
  });
  translateInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      runTranslate();
    }
  });
  document.getElementById("clearHistoryBtn").addEventListener("click", () => {
    state.history = [];
    saveJSON(STORAGE_HIST, []);
    renderHistory();
  });
  document.querySelectorAll("#quickPrompts .quick-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      translateInput.value = chip.dataset.text;
      runTranslate();
    });
  });

  // --------------------------------------------------------------------------
  // TAB 2: DICTIONARY, KANJI & KANA
  // --------------------------------------------------------------------------
  const dictSearch = document.getElementById("dictSearch");
  const dictSearchClear = document.getElementById("dictSearchClear");

  document.querySelectorAll(".seg-btn[data-sub]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.dictSub = btn.dataset.sub;
      document.querySelectorAll(".seg-btn[data-sub]").forEach((b) =>
        b.classList.toggle("active", b === btn)
      );
      document.getElementById("dictSearchControls").style.display = state.dictSub === "kana" ? "none" : "flex";
      document.getElementById("vocabView").style.display = state.dictSub === "vocab" ? "flex" : "none";
      document.getElementById("kanjiView").style.display = state.dictSub === "kanji" ? "flex" : "none";
      document.getElementById("kanaView").style.display = state.dictSub === "kana" ? "flex" : "none";
      renderDictionary();
    });
  });

  document.querySelectorAll("#jlptFilters .pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      state.jlptFilter = pill.dataset.jlpt;
      document.querySelectorAll("#jlptFilters .pill").forEach((p) =>
        p.classList.toggle("active", p === pill)
      );
      renderDictionary();
    });
  });

  dictSearch.addEventListener("input", () => {
    dictSearchClear.classList.toggle("visible", dictSearch.value.length > 0);
    renderDictionary();
  });

  dictSearchClear.addEventListener("click", () => {
    dictSearch.value = "";
    dictSearchClear.classList.remove("visible");
    renderDictionary();
    dictSearch.focus();
  });

  function renderDictionary() {
    const q = dictSearch.value;
    if (state.dictSub === "vocab") {
      const items = Engine.searchVocab(q, state.jlptFilter);
      const container = document.getElementById("vocabView");
      if (!items.length) {
        container.innerHTML = '<div class="empty-state">Kata tidak ditemukan di kamus offline. Coba ejaan lain atau gunakan tab Terjemah.</div>';
        return;
      }
      const slice = items.slice(0, 60);
      container.innerHTML = slice.map((v) => {
        const saved = isSaved(v.jp);
        return `
          <article class="vocab-card">
            <div class="vocab-head">
              <div>
                <div class="vocab-jp">${esc(v.jp)}</div>
                <div class="vocab-reading">${esc(v.kana)} · <em>${esc(v.romaji)}</em></div>
              </div>
              <div style="display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;">
                <span class="badge">${esc(v.jlpt)}</span>
                <span class="badge badge-neutral">${esc(v.pos)}</span>
              </div>
            </div>
            <div class="vocab-meanings">
              <div class="meaning-id">${esc(v.id)}</div>
              <div class="meaning-en">EN: ${esc(v.en)}</div>
            </div>
            ${v.ex ? `
              <div class="vocab-example">
                <div class="ex-jp">${esc(v.ex.jp)}</div>
                <div class="ex-rom">${esc(v.ex.kana)} · ${esc(v.ex.romaji)}</div>
                <div style="margin-top:4px;font-weight:600;">${esc(v.ex.id)}</div>
                <div style="color:var(--text-secondary);font-size:12.5px;">${esc(v.ex.en)}</div>
              </div>
            ` : ""}
            <div class="vocab-footer">
              <div class="tts-pair">
                <button type="button" class="btn btn-sm" data-v-jp="${esc(v.jp)}">🔊 JP</button>
                <button type="button" class="btn btn-sm" data-v-slow="${esc(v.jp)}">🐢</button>
                <button type="button" class="btn btn-sm" data-v-en="${esc(v.en)}">🔊 EN</button>
              </div>
              <div class="tts-pair">
                <button type="button" class="btn btn-sm" data-v-show="${v.id_num}">📱 Layar</button>
                <button type="button" class="btn btn-sm" data-v-save="${v.id_num}">${saved ? "★" : "☆"}</button>
              </div>
            </div>
          </article>
        `;
      }).join("") + (items.length > 60 ? `<div class="empty-state" style="padding:12px;">Menampilkan 60 dari ${items.length} kosakata. Ketik kata kunci untuk menyaring lebih spesifik.</div>` : "");

      container.querySelectorAll("[data-v-jp]").forEach((b) =>
        b.addEventListener("click", () => speakText(b.dataset.vJp, "ja-JP", 1.0))
      );
      container.querySelectorAll("[data-v-slow]").forEach((b) =>
        b.addEventListener("click", () => speakText(b.dataset.vSlow, "ja-JP", 0.65))
      );
      container.querySelectorAll("[data-v-en]").forEach((b) =>
        b.addEventListener("click", () => speakText(b.dataset.vEn, "en-US", 0.95))
      );
      container.querySelectorAll("[data-v-show]").forEach((b) => {
        const item = Data.vocab.find((x) => x.id_num === Number(b.dataset.vShow));
        if (item) b.addEventListener("click", () => openShowModal(item));
      });
      container.querySelectorAll("[data-v-save]").forEach((b) => {
        const item = Data.vocab.find((x) => x.id_num === Number(b.dataset.vSave));
        if (item) b.addEventListener("click", () => {
          toggleSave(item);
          b.textContent = isSaved(item.jp) ? "★" : "☆";
        });
      });
    } else if (state.dictSub === "kanji") {
      const items = Engine.searchKanji(q, state.jlptFilter);
      const grid = document.getElementById("kanjiGrid");
      renderKanjiDetail();
      if (!items.length) {
        grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;">Kanji tidak ditemukan.</div>';
        return;
      }
      grid.innerHTML = items.map((k) => `
        <button type="button" class="kanji-tile" data-kanji="${esc(k.char)}" style="text-align:left;">
          <div style="display:flex;justify-content:space-between;align-items:center;width:100%;">
            <span class="kanji-char">${esc(k.char)}</span>
            <span class="badge">${esc(k.jlpt)}</span>
          </div>
          <div style="font-weight:700;font-size:14px;">${esc(k.id)}</div>
          <div style="font-size:12px;color:var(--text-secondary);">${esc(k.en)}</div>
          <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">${k.strokes} goresan</div>
        </button>
      `).join("");

      grid.querySelectorAll("[data-kanji]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.selectedKanji = Data.kanji.find((x) => x.char === btn.dataset.kanji) || null;
          renderKanjiDetail();
          document.getElementById("kanjiDetailSlot").scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      });
    }
  }

  function renderKanjiDetail() {
    const slot = document.getElementById("kanjiDetailSlot");
    const k = state.selectedKanji;
    if (!k) {
      slot.innerHTML = "";
      return;
    }
    slot.innerHTML = `
      <div class="kanji-detail-box">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
          <div style="display:flex;gap:14px;align-items:center;">
            <div style="font-family:var(--font-jp);font-size:56px;font-weight:700;line-height:1;">${esc(k.char)}</div>
            <div>
              <div style="display:flex;gap:6px;margin-bottom:4px;">
                <span class="badge">${esc(k.jlpt)}</span>
                <span class="badge badge-neutral">${k.strokes} goresan</span>
              </div>
              <div style="font-size:18px;font-weight:700;">${esc(k.id)}</div>
              <div style="font-size:13.5px;color:var(--text-secondary);">EN: ${esc(k.en)}</div>
            </div>
          </div>
          <button id="closeKanjiDetail" class="btn btn-sm" type="button">✕</button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;">
          <div class="card-subtle" style="padding:9px 11px;">
            <div class="lang-tag">Onyomi (音読み)</div>
            <div style="font-size:13px;font-weight:600;margin-top:2px;">${esc(k.on)}</div>
          </div>
          <div class="card-subtle" style="padding:9px 11px;">
            <div class="lang-tag">Kunyomi (訓読み)</div>
            <div style="font-size:13px;font-weight:600;margin-top:2px;">${esc(k.kun)}</div>
          </div>
        </div>

        <div class="card-subtle" style="margin-top:8px;padding:10px 12px;font-size:13px;">
          <strong>Cara Ingat:</strong> ${esc(k.mnemonic)}
        </div>

        <div style="margin-top:10px;">
          <div class="lang-tag" style="margin-bottom:6px;">Kata Gabungan (Ketuk untuk dengar)</div>
          <div class="quick-chips">
            ${k.compounds.map((c) => {
              const jpWord = c.split(" ")[0];
              return `<button type="button" class="quick-chip" data-k-speak="${esc(jpWord)}">🔊 ${esc(c)}</button>`;
            }).join("")}
          </div>
        </div>
      </div>
    `;
    document.getElementById("closeKanjiDetail").addEventListener("click", () => {
      state.selectedKanji = null;
      renderKanjiDetail();
    });
    slot.querySelectorAll("[data-k-speak]").forEach((b) =>
      b.addEventListener("click", () => speakText(b.dataset.kSpeak, "ja-JP", 0.85))
    );
  }

  // Kana Converter & Chart
  const KANA_CHART = [
    ["あ","ア","a"],["い","イ","i"],["う","ウ","u"],["え","エ","e"],["お","オ","o"],
    ["か","カ","ka"],["き","キ","ki"],["く","ク","ku"],["け","ケ","ke"],["こ","コ","ko"],
    ["さ","サ","sa"],["し","シ","shi"],["す","ス","su"],["せ","セ","se"],["そ","ソ","so"],
    ["た","タ","ta"],["ち","チ","chi"],["つ","ツ","tsu"],["て","テ","te"],["と","ト","to"],
    ["な","ナ","na"],["に","ニ","ni"],["ぬ","ヌ","nu"],["ね","ネ","ne"],["の","ノ","no"],
    ["は","ハ","ha"],["ひ","ヒ","hi"],["ふ","フ","fu"],["へ","ヘ","he"],["ほ","ホ","ho"],
    ["ま","マ","ma"],["み","ミ","mi"],["む","ム","mu"],["め","メ","me"],["も","モ","mo"],
    ["や","ヤ","ya"],["","",""],["ゆ","ユ","yu"],["","",""],["よ","ヨ","yo"],
    ["ら","ラ","ra"],["り","リ","ri"],["る","ル","ru"],["れ","レ","re"],["ろ","ロ","ro"],
    ["わ","ワ","wa"],["","",""],["を","ヲ","wo"],["","",""],["ん","ン","n"]
  ];

  function renderKanaChart() {
    const grid = document.getElementById("kanaChartGrid");
    const isHira = state.kanaScript === "hira";
    grid.innerHTML = KANA_CHART.map((row) => {
      if (!row[0]) return '<div></div>';
      const glyph = isHira ? row[0] : row[1];
      return `
        <button type="button" class="kana-cell" data-kana-sound="${glyph}">
          <span class="k-glyph">${glyph}</span>
          <span class="k-rom">${row[2]}</span>
        </button>
      `;
    }).join("");
    grid.querySelectorAll("[data-kana-sound]").forEach((b) =>
      b.addEventListener("click", () => speakText(b.dataset.kanaSound, "ja-JP", 0.85))
    );
  }

  document.getElementById("btnShowHira").addEventListener("click", () => {
    state.kanaScript = "hira";
    document.getElementById("btnShowHira").classList.add("active");
    document.getElementById("btnShowKata").classList.remove("active");
    renderKanaChart();
  });
  document.getElementById("btnShowKata").addEventListener("click", () => {
    state.kanaScript = "kata";
    document.getElementById("btnShowKata").classList.add("active");
    document.getElementById("btnShowHira").classList.remove("active");
    renderKanaChart();
  });

  const kanaConvertInput = document.getElementById("kanaConvertInput");
  kanaConvertInput.addEventListener("input", () => {
    const val = kanaConvertInput.value.trim();
    if (!val) {
      document.getElementById("outHira").textContent = "—";
      document.getElementById("outKata").textContent = "—";
      document.getElementById("outRom").textContent = "—";
      return;
    }
    const isKana = /[\u3040-\u30FF]/.test(val);
    const hira = isKana ? Engine.kataToHira(val) : Engine.romajiToKana(val, false);
    const kata = isKana ? Engine.hiraToKata(val) : Engine.romajiToKana(val, true);
    const rom = Engine.kanaToRomaji(hira);
    document.getElementById("outHira").textContent = hira;
    document.getElementById("outKata").textContent = kata;
    document.getElementById("outRom").textContent = rom;
  });

  document.getElementById("speakKanaBtn").addEventListener("click", () => {
    const h = document.getElementById("outHira").textContent;
    if (h && h !== "—") speakText(h, "ja-JP", 0.85);
  });

  // --------------------------------------------------------------------------
  // TAB 3: SOS PHRASEBOOK
  // --------------------------------------------------------------------------
  document.querySelectorAll("#sosCatFilters .pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      state.sosCat = pill.dataset.cat;
      document.querySelectorAll("#sosCatFilters .pill").forEach((p) => {
        p.classList.remove("active", "active-red");
      });
      pill.classList.add(state.sosCat === "ALL" || state.sosCat === "sos" ? "active-red" : "active");
      renderPhrases();
    });
  });

  function renderPhrases() {
    const list = document.getElementById("phraseList");
    const items = Data.phrases.filter((p) => state.sosCat === "ALL" || p.cat === state.sosCat);
    list.innerHTML = items.map((p) => {
      const saved = isSaved(p.jp);
      return `
        <article class="phrase-card ${p.urgent ? "is-urgent" : ""}">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
            <div>
              <div class="meaning-id">${esc(p.id)}</div>
              <div class="meaning-en">${esc(p.en)}</div>
            </div>
            ${p.urgent ? '<span class="badge badge-red">DARURAT</span>' : ""}
          </div>
          <div style="margin-top:8px;">
            <div class="jp-main" style="font-size:21px;">${esc(p.jp)}</div>
            <div class="jp-kana">${esc(p.kana)}</div>
            <div class="jp-romaji">${esc(p.romaji)}</div>
          </div>
          ${p.note ? `<div style="margin-top:8px;font-size:12px;color:var(--text-muted);">ℹ️ ${esc(p.note)}</div>` : ""}
          <div class="vocab-footer">
            <div class="tts-pair">
              <button type="button" class="btn btn-sm" data-p-jp="${esc(p.jp)}">🔊 JP</button>
              <button type="button" class="btn btn-sm" data-p-slow="${esc(p.jp)}">🐢</button>
              <button type="button" class="btn btn-sm" data-p-en="${esc(p.en)}">🔊 EN</button>
            </div>
            <div class="tts-pair">
              <button type="button" class="btn btn-red btn-sm" data-p-show="${p.id_num}">📱 Tunjukkan Layar</button>
              <button type="button" class="btn btn-sm" data-p-save="${p.id_num}">${saved ? "★" : "☆"}</button>
            </div>
          </div>
        </article>
      `;
    }).join("");

    list.querySelectorAll("[data-p-jp]").forEach((b) =>
      b.addEventListener("click", () => speakText(b.dataset.pJp, "ja-JP", 1.0))
    );
    list.querySelectorAll("[data-p-slow]").forEach((b) =>
      b.addEventListener("click", () => speakText(b.dataset.pSlow, "ja-JP", 0.65))
    );
    list.querySelectorAll("[data-p-en]").forEach((b) =>
      b.addEventListener("click", () => speakText(b.dataset.pEn, "en-US", 0.95))
    );
    list.querySelectorAll("[data-p-show]").forEach((b) => {
      const item = Data.phrases.find((x) => x.id_num === Number(b.dataset.pShow));
      if (item) b.addEventListener("click", () => openShowModal(item));
    });
    list.querySelectorAll("[data-p-save]").forEach((b) => {
      const item = Data.phrases.find((x) => x.id_num === Number(b.dataset.pSave));
      if (item) b.addEventListener("click", () => {
        toggleSave(item);
        b.textContent = isSaved(item.jp) ? "★" : "☆";
      });
    });
  }

  // --------------------------------------------------------------------------
  // TAB 4: SAVED & OFFLINE DIAGNOSTICS
  // --------------------------------------------------------------------------
  function renderOfflineStats() {
    const box = document.getElementById("offlineStats");
    if (!box) return;
    const jaVoice = Engine.TTS.pickVoice("ja-JP");
    const enVoice = Engine.TTS.pickVoice("en-US");
    const idVoice = Engine.TTS.pickVoice("id-ID");

    box.innerHTML = `
      <div>• <strong>Database Tersimpan Lokal:</strong> ${Data.vocab.length} kosakata, ${Data.kanji.length} Kanji, ${Data.phrases.length} frasa darurat + 40+ pola kalimat + koreksi typo otomatis.</div>
      <div>• <strong>Status Jaringan:</strong> ${navigator.onLine ? "Online (tetap berjalan lokal tanpa kuota)" : "Offline / Tanpa Sinyal — Semua fitur tetap aktif 100%!"}</div>
      <div>• <strong>Suara TTS Perangkat:</strong> JP (${jaVoice ? esc(jaVoice.name) : "Default sistem"}), EN (${enVoice ? esc(enVoice.name) : "Default sistem"}), ID (${idVoice ? esc(idVoice.name) : "Default sistem"}).</div>
    `;
    renderAiModelList();
  }

  function renderAiModelList() {
    const list = document.getElementById("aiModelList");
    if (!list || !Neural) return;
    const cached = Neural.getCachedMap();
    list.innerHTML = Object.entries(Neural.MODELS).map(([key, meta]) => `
      <div class="card-subtle" style="padding:10px 12px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <div>
          <div style="font-size:13.5px;font-weight:700;">${esc(meta.label)}</div>
          <div style="font-size:11.5px;color:var(--text-muted);">${esc(meta.size)} · ${cached[key] ? "✓ Sudah terunduh (Siap Offline)" : "Belum diunduh"}</div>
        </div>
        <button type="button" class="btn btn-sm ${cached[key] ? "" : "btn-primary"}" data-dl-model="${esc(key)}">${cached[key] ? "Siap ✓" : "Unduh"}</button>
      </div>
    `).join("");

    list.querySelectorAll("[data-dl-model]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const key = btn.dataset.dlModel;
        btn.disabled = true;
        btn.textContent = "0%";
        try {
          await Neural.downloadPair(key, (ev) => {
            if (ev.status === "downloading") btn.textContent = `${ev.percent}%`;
          });
          Neural.setEnabled(true);
          updateAiModeUI();
          renderAiModelList();
          showToast(`Model ${Neural.MODELS[key].label} siap dipakai offline!`);
        } catch (err) {
          btn.disabled = false;
          btn.textContent = "Coba Lagi";
          showToast("Gagal mengunduh model — pastikan terhubung Wi-Fi.");
        }
      });
    });
  }

  function renderSaved() {
    const countEl = document.getElementById("savedCount");
    const list = document.getElementById("savedList");
    countEl.textContent = state.saved.length;
    if (!state.saved.length) {
      list.innerHTML = '<div class="empty-state">Belum ada frasa/kata yang disimpan. Ketuk tombol <strong>☆</strong> pada hasil terjemahan, kamus, atau phrasebook untuk akses super cepat.</div>';
      return;
    }
    list.innerHTML = state.saved.map((item, idx) => `
      <article class="vocab-card">
        <div class="vocab-jp" style="font-size:20px;">${esc(item.jp)}</div>
        <div class="vocab-reading">${esc(item.kana)} · <em>${esc(item.romaji)}</em></div>
        <div class="vocab-meanings">
          <div class="meaning-id">${esc(item.id)}</div>
          <div class="meaning-en">EN: ${esc(item.en)}</div>
        </div>
        <div class="vocab-footer">
          <div class="tts-pair">
            <button type="button" class="btn btn-sm" data-s-jp="${esc(item.jp)}">🔊 JP</button>
            <button type="button" class="btn btn-sm" data-s-en="${esc(item.en)}">🔊 EN</button>
          </div>
          <div class="tts-pair">
            <button type="button" class="btn btn-red btn-sm" data-s-show="${idx}">📱 Layar</button>
            <button type="button" class="btn btn-sm" data-s-del="${idx}">Hapus</button>
          </div>
        </div>
      </article>
    `).join("");

    list.querySelectorAll("[data-s-jp]").forEach((b) =>
      b.addEventListener("click", () => speakText(b.dataset.sJp, "ja-JP", 0.95))
    );
    list.querySelectorAll("[data-s-en]").forEach((b) =>
      b.addEventListener("click", () => speakText(b.dataset.sEn, "en-US", 0.95))
    );
    list.querySelectorAll("[data-s-show]").forEach((b) => {
      const item = state.saved[Number(b.dataset.sShow)];
      if (item) b.addEventListener("click", () => openShowModal(item));
    });
    list.querySelectorAll("[data-s-del]").forEach((b) => {
      const item = state.saved[Number(b.dataset.sDel)];
      if (item) b.addEventListener("click", () => toggleSave(item));
    });
  }

  document.getElementById("testTtsJp").addEventListener("click", () =>
    speakText("こんにちは。オフライン辞書が準備できました。", "ja-JP", 0.95)
  );
  document.getElementById("testTtsEn").addEventListener("click", () =>
    speakText("Hello. Your offline dictionary and translator is ready.", "en-US", 0.95)
  );
  document.getElementById("testTtsId").addEventListener("click", () =>
    speakText("Halo. Kamus dan penerjemah offline sudah siap digunakan.", "id-ID", 0.95)
  );

  // Initial Render
  updateAiModeUI();
  updateNetworkUI();
  renderHistory();
  renderDictionary();
  renderKanaChart();
  renderPhrases();
  renderSaved();
})();
