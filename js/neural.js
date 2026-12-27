/* ==========================================================================
   KOTOBA SOS v3 — Optional On-Device Neural AI Offline Translator
   Uses @huggingface/transformers (ONNX Runtime Web / WASM, q8 quantized)
   Models (cached permanently in browser CacheStorage after first Wi-Fi download):
     - Xenova/opus-mt-id-en  (~105 MB)  ID -> EN
     - Xenova/opus-mt-en-id  (~108 MB)  EN -> ID
     - Xenova/opus-mt-en-jap (~99 MB)   EN -> JP
     - Xenova/opus-mt-ja-en  (~115 MB)  JP -> EN
   Memory-safe for iPhone Safari: keeps at most 1 ONNX pipeline in RAM at a time.
   ========================================================================== */
(function (global) {
  "use strict";

  const MODELS = {
    "id-en": { id: "Xenova/opus-mt-id-en", label: "Indonesia → English", size: "~105 MB" },
    "en-id": { id: "Xenova/opus-mt-en-id", label: "English → Indonesia", size: "~108 MB" },
    "en-jp": { id: "Xenova/opus-mt-en-jap", label: "English → Jepang", size: "~99 MB" },
    "jp-en": { id: "Xenova/opus-mt-ja-en", label: "Jepang → English", size: "~115 MB" }
  };

  const STORAGE_AI_ENABLED = "kotoba_sos_ai_enabled_v3";
  const STORAGE_AI_CACHED = "kotoba_sos_ai_cached_v3";
  const TRANSFORMERS_CDN = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1/dist/transformers.min.js";

  let tfMod = null;
  let activeKey = null;
  let activePipe = null;
  let busy = false;

  function loadJSON(k, fb) {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (_) { return fb; }
  }
  function saveJSON(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {}
  }

  function getCachedMap() {
    return loadJSON(STORAGE_AI_CACHED, {});
  }

  function markCached(key) {
    const map = getCachedMap();
    map[key] = true;
    saveJSON(STORAGE_AI_CACHED, map);
  }

  function isEnabled() {
    return loadJSON(STORAGE_AI_ENABLED, false) === true;
  }

  function setEnabled(val) {
    saveJSON(STORAGE_AI_ENABLED, Boolean(val));
  }

  async function ensureTransformers() {
    if (tfMod) return tfMod;
    tfMod = await import(TRANSFORMERS_CDN);
    if (tfMod.env) {
      tfMod.env.useBrowserCache = true;
      tfMod.env.allowLocalModels = false;
      // Single-threaded WASM avoids SharedArrayBuffer requirement on GitHub Pages / iOS Safari
      if (tfMod.env.backends && tfMod.env.backends.onnx && tfMod.env.backends.onnx.wasm) {
        tfMod.env.backends.onnx.wasm.numThreads = 1;
      }
    }
    return tfMod;
  }

  async function loadPipeline(key, onProgress) {
    if (activeKey === key && activePipe) return activePipe;

    // Free previous ONNX session from RAM to stay well within iPhone Safari memory limit
    if (activePipe && typeof activePipe.dispose === "function") {
      try { await activePipe.dispose(); } catch (_) {}
    }
    activePipe = null;
    activeKey = null;

    const tf = await ensureTransformers();
    const meta = MODELS[key];
    const pipe = await tf.pipeline("translation", meta.id, {
      dtype: "q8",
      device: "wasm",
      progress_callback: (ev) => {
        if (!onProgress) return;
        if (ev.status === "progress" && typeof ev.progress === "number") {
          onProgress({
            key,
            label: meta.label,
            file: ev.file || "",
            percent: Math.min(100, Math.round(ev.progress)),
            status: "downloading"
          });
        } else if (ev.status === "ready") {
          onProgress({ key, label: meta.label, percent: 100, status: "ready" });
        }
      }
    });

    activeKey = key;
    activePipe = pipe;
    markCached(key);
    return pipe;
  }

  async function runPair(key, text, onProgress) {
    const pipe = await loadPipeline(key, onProgress);
    const out = await pipe(text, { max_new_tokens: 128 });
    return (out && out[0] && out[0].translation_text) ? out[0].translation_text.trim() : text;
  }

  async function downloadPair(key, onProgress) {
    if (busy) throw new Error("Sedang mengunduh/memproses model lain.");
    busy = true;
    try {
      await loadPipeline(key, onProgress);
      return true;
    } finally {
      busy = false;
    }
  }

  async function translateNeural(text, detectedLang, onProgress) {
    if (busy) throw new Error("AI sedang memproses, tunggu sebentar...");
    busy = true;
    try {
      const Engine = global.KotobaEngine;
      let idText = "", enText = "", jpText = "";

      if (detectedLang === "id") {
        idText = text;
        enText = await runPair("id-en", text, onProgress);
        jpText = await runPair("en-jp", enText, onProgress);
      } else if (detectedLang === "en") {
        enText = text;
        jpText = await runPair("en-jp", text, onProgress);
        idText = await runPair("en-id", text, onProgress);
      } else {
        // Japanese input (convert Romaji to Hiragana first if needed!)
        jpText = /[\u3040-\u30FF\u4E00-\u9FAF]/.test(text)
          ? text
          : Engine.romajiToKana(text, false);
        enText = await runPair("jp-en", jpText, onProgress);
        idText = await runPair("en-id", enText, onProgress);
      }

      const kana = /[\u3040-\u30FF]/.test(jpText) && !/[\u4E00-\u9FAF]/.test(jpText)
        ? Engine.kataToHira(jpText)
        : "";
      const romaji = kana ? Engine.kanaToRomaji(kana) : "";

      return {
        detectedLang,
        mode: "AI Neural Offline (OPUS-MT)",
        confidence: 94,
        id: idText,
        en: enText,
        jp: jpText,
        kana,
        romaji,
        note: "Diterjemahkan langsung di perangkat oleh model AI Neural (OPUS-MT q8) tanpa mengirim teks ke server.",
        tokens: Engine.glossTokens(jpText, "jp")
      };
    } finally {
      busy = false;
    }
  }

  global.KotobaNeural = {
    MODELS,
    isEnabled,
    setEnabled,
    getCachedMap,
    downloadPair,
    translateNeural
  };
})(window);
