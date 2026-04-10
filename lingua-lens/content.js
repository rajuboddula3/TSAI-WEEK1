// LinguaLens Content Script
// Handles text selection detection, floating button, and translation card UI

(function () {
  "use strict";

  let floatBtn = null;
  let translationCard = null;
  let selectedText = "";
  let selectionRect = null;
  let targetLang = "de";
  let isTranslating = false;

  const LANGUAGES = [
    { code: "de", name: "German",     flag: "🇩🇪" },
    { code: "kn", name: "Kannada",    flag: "🇮🇳" },
    { code: "fr", name: "French",     flag: "🇫🇷" },
    { code: "es", name: "Spanish",    flag: "🇪🇸" },
    { code: "hi", name: "Hindi",      flag: "🇮🇳" },
    { code: "ja", name: "Japanese",   flag: "🇯🇵" },
    { code: "zh", name: "Chinese",    flag: "🇨🇳" },
    { code: "ar", name: "Arabic",     flag: "🇸🇦" },
    { code: "pt", name: "Portuguese", flag: "🇧🇷" },
    { code: "ru", name: "Russian",    flag: "🇷🇺" },
    { code: "it", name: "Italian",    flag: "🇮🇹" },
    { code: "te", name: "Telugu",      flag: "🇮🇳" },
    { code: "nl", name: "Dutch",      flag: "🇳🇱" },
    { code: "tr", name: "Turkish",    flag: "🇹🇷" },
  ];

  // Load saved language preference
  chrome.storage.sync.get({ targetLang: "de" }, (settings) => {
    targetLang = settings.targetLang;
  });

  chrome.storage.onChanged.addListener((changes) => {
    if (changes.targetLang) targetLang = changes.targetLang.newValue;
  });

  // Listen for context menu translation trigger from background
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === "SHOW_TRANSLATION") {
      showTranslationCard(message.original, message.result, getPageCenter());
    }
  });

  // --- Text selection detection ---
  document.addEventListener("mouseup", (e) => {
    // Short delay to let the browser finalize the selection
    setTimeout(() => handleSelectionChange(e), 10);
  });

  document.addEventListener("keyup", (e) => {
    if (e.shiftKey) setTimeout(() => handleSelectionChange(e), 10);
  });

  document.addEventListener("mousedown", (e) => {
    if (
      floatBtn && !floatBtn.contains(e.target) &&
      translationCard && !translationCard.contains(e.target)
    ) {
      if (window.getSelection().toString().trim() === "") {
        hideAll();
      }
    }
  });

  function handleSelectionChange(_e) {
    const selection = window.getSelection();
    const text = selection ? selection.toString().trim() : "";

    if (text.length >= 2 && text.length <= 3000) {
      selectedText = text;
      selectionRect = getSelectionRect(selection);
      showFloatButton(selectionRect);
    } else if (text.length === 0) {
      hideAll();
    }
  }

  function getSelectionRect(selection) {
    try {
      const range = selection.getRangeAt(0);
      return range.getBoundingClientRect();
    } catch {
      return { top: 100, left: 100, bottom: 120, right: 200 };
    }
  }

  function getPageCenter() {
    return { top: window.innerHeight / 2, left: window.innerWidth / 2, bottom: window.innerHeight / 2 + 20 };
  }

  // --- Floating Translate Panel ---
  const PANEL_W = 276;

  function showFloatButton(rect) {
    if (!floatBtn) {
      floatBtn = createFloatPanel();
      document.body.appendChild(floatBtn);
    }

    // Sync active language pills
    floatBtn.querySelectorAll(".ll-pill").forEach(p => {
      p.classList.toggle("ll-pill-active", p.dataset.code === targetLang);
    });

    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    const panelH = floatBtn.offsetHeight || 170;

    let top = rect.top + scrollY - panelH - 10;
    let left = rect.left + scrollX + (rect.width / 2) - PANEL_W / 2;

    if (top < scrollY + 8) top = rect.bottom + scrollY + 10;
    if (left < 8) left = 8;
    if (left + PANEL_W > window.innerWidth + scrollX - 8) {
      left = window.innerWidth + scrollX - PANEL_W - 8;
    }

    floatBtn.style.top = `${top}px`;
    floatBtn.style.left = `${left}px`;
    floatBtn.style.display = "block";
  }

  function createFloatPanel() {
    const panel = document.createElement("div");
    panel.id = "ll-float-btn";

    // Header
    const header = document.createElement("div");
    header.className = "ll-panel-header";
    header.innerHTML = `<span>🌐</span><span>Translate to</span>`;
    panel.appendChild(header);

    // Language pills grid
    const grid = document.createElement("div");
    grid.className = "ll-panel-grid";
    LANGUAGES.forEach(({ code, name, flag }) => {
      const pill = document.createElement("button");
      pill.className = "ll-pill" + (code === targetLang ? " ll-pill-active" : "");
      pill.dataset.code = code;
      pill.innerHTML = `${flag} ${name}`;
      pill.addEventListener("mousedown", (e) => {
        e.stopPropagation();
        targetLang = code;
        chrome.storage.sync.set({ targetLang: code });
        panel.querySelectorAll(".ll-pill").forEach(p =>
          p.classList.toggle("ll-pill-active", p.dataset.code === code)
        );
      });
      grid.appendChild(pill);
    });
    panel.appendChild(grid);

    // Translate button
    const goBtn = document.createElement("button");
    goBtn.className = "ll-panel-go";
    goBtn.innerHTML = `<span class="ll-go-icon">🌐</span><span class="ll-go-text">Translate</span>`;
    goBtn.addEventListener("mousedown", (e) => {
      e.stopPropagation();
      onTranslateClick(e);
    });
    panel.appendChild(goBtn);

    return panel;
  }

  async function onTranslateClick(e) {
    e.stopPropagation();
    if (isTranslating || !selectedText) return;

    isTranslating = true;
    setButtonLoading(true);

    try {
      const result = await fetchTranslation(selectedText, targetLang);
      showTranslationCard(selectedText, result, selectionRect);
      hideFloatButton();
    } catch (err) {
      showError(err.message || "Translation failed");
    } finally {
      isTranslating = false;
      setButtonLoading(false);
    }
  }

  async function fetchTranslation(text, lang) {
    // Google Translate client endpoint — no API key needed, supports auto-detect
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${lang}&dt=t&q=${encodeURIComponent(text)}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Network error (${response.status})`);
    const data = await response.json();
    // Response shape: [ [ ["translated","original",...], ... ], null, "detected_lang" ]
    const translatedText = data[0].map(chunk => chunk[0]).join("");
    const detectedLang = data[2] || "auto";
    if (!translatedText) throw new Error("No translation returned");
    return { translatedText, detectedLang, targetLang: lang };
  }

  function setButtonLoading(loading) {
    if (!floatBtn) return;
    const icon = floatBtn.querySelector(".ll-go-icon");
    const text = floatBtn.querySelector(".ll-go-text");
    const goBtn = floatBtn.querySelector(".ll-panel-go");
    if (loading) {
      if (icon) icon.textContent = "⏳";
      if (text) text.textContent = "Translating…";
      if (goBtn) goBtn.disabled = true;
    } else {
      if (icon) icon.textContent = "🌐";
      if (text) text.textContent = "Translate";
      if (goBtn) goBtn.disabled = false;
    }
  }

  // --- Translation Card ---
  function showTranslationCard(original, result, rect) {
    removeTranslationCard();

    const card = document.createElement("div");
    card.id = "ll-translation-card";

    const detectedLabel = result.detectedLang
      ? `<span class="ll-detected">Detected: ${getLangName(result.detectedLang)}</span>`
      : "";

    const wordCount = original.trim().split(/\s+/).length;

    card.innerHTML = `
      <div class="ll-card-header">
        <div class="ll-header-left">
          <span class="ll-logo">🌐</span>
          <span class="ll-title">LinguaLens</span>
          ${detectedLabel}
        </div>
        <button class="ll-close-btn" title="Close">✕</button>
      </div>
      <div class="ll-card-body">
        <div class="ll-section">
          <div class="ll-section-label">Original <span class="ll-meta">${wordCount} word${wordCount !== 1 ? "s" : ""}</span></div>
          <div class="ll-original-text">${escapeHtml(truncate(original, 300))}</div>
        </div>
        <div class="ll-divider">
          <div class="ll-arrow">▼</div>
          <div class="ll-target-lang">${getLangName(result.targetLang)}</div>
        </div>
        <div class="ll-section">
          <div class="ll-section-label">Translation</div>
          <div class="ll-translated-text">${escapeHtml(result.translatedText)}</div>
        </div>
      </div>
      <div class="ll-card-footer">
        <button class="ll-copy-btn" data-copy="${escapeHtml(result.translatedText)}">
          📋 Copy Translation
        </button>
        <button class="ll-copy-orig-btn" data-copy="${escapeHtml(original)}">
          Copy Original
        </button>
        <span class="ll-powered">via MyMemory</span>
      </div>
    `;

    // Position card near selection
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    const cardWidth = 420;
    const cardHeight = 280;

    let top = rect.bottom + scrollY + 12;
    let left = rect.left + scrollX + (rect.width / 2) - cardWidth / 2;

    if (top + cardHeight > window.innerHeight + scrollY - 20) {
      top = rect.top + scrollY - cardHeight - 12;
    }
    if (left < scrollX + 8) left = scrollX + 8;
    if (left + cardWidth > window.innerWidth + scrollX - 8) {
      left = window.innerWidth + scrollX - cardWidth - 8;
    }

    card.style.top = `${top}px`;
    card.style.left = `${left}px`;

    // Event listeners
    card.querySelector(".ll-close-btn").addEventListener("click", hideAll);
    card.querySelectorAll("[data-copy]").forEach(btn => {
      btn.addEventListener("click", () => copyToClipboard(btn.dataset.copy, btn));
    });

    document.body.appendChild(card);
    translationCard = card;

    // Animate in
    requestAnimationFrame(() => card.classList.add("ll-visible"));
  }

  function copyToClipboard(text, btn) {
    navigator.clipboard.writeText(text).then(() => {
      const original = btn.textContent;
      btn.textContent = "✓ Copied!";
      btn.classList.add("ll-copied");
      setTimeout(() => {
        btn.textContent = original;
        btn.classList.remove("ll-copied");
      }, 2000);
    });
  }

  function showError(message) {
    const existing = document.getElementById("ll-error-toast");
    if (existing) existing.remove();

    const toast = document.createElement("div");
    toast.id = "ll-error-toast";
    toast.textContent = `⚠️ ${message}`;
    document.body.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add("ll-visible"));
    setTimeout(() => {
      toast.classList.remove("ll-visible");
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  }

  // --- Helpers ---
  function hideFloatButton() {
    if (floatBtn) floatBtn.style.display = "none";
  }

  function removeTranslationCard() {
    if (translationCard) {
      translationCard.remove();
      translationCard = null;
    }
  }

  function hideAll() {
    hideFloatButton();
    removeTranslationCard();
    selectedText = "";
  }

  function escapeHtml(text) {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function truncate(text, maxLen) {
    if (text.length <= maxLen) return text;
    return text.slice(0, maxLen) + "…";
  }

  function getLangName(code) {
    const langs = {
      de: "German", kn: "Kannada", fr: "French", es: "Spanish",
      hi: "Hindi", ja: "Japanese", zh: "Chinese", ar: "Arabic",
      pt: "Portuguese", ru: "Russian", it: "Italian", te: "Telugu",
      nl: "Dutch", tr: "Turkish", pl: "Polish", auto: "Auto"
    };
    return langs[code] || code.toUpperCase();
  }

  // Keyboard shortcut: Alt+T to translate selected text
  document.addEventListener("keydown", async (e) => {
    if (e.altKey && e.key === "t" && selectedText) {
      e.preventDefault();
      onTranslateClick(e);
    }
    if (e.key === "Escape") hideAll();
  });

})();
