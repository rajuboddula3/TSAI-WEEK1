// LinguaLens Popup Script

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
];

let currentLang = "de";

// --- Init ---
async function init() {
  const settings = await chrome.storage.sync.get({ targetLang: "de" });
  currentLang = settings.targetLang;

  renderLanguageGrid();
  setupQuickTranslate();
  setupTranslatePage();
}

function renderLanguageGrid() {
  const grid = document.getElementById("langGrid");
  grid.innerHTML = "";

  LANGUAGES.forEach(({ code, name, flag }) => {
    const btn = document.createElement("button");
    btn.className = "lang-btn" + (code === currentLang ? " active" : "");
    btn.innerHTML = `<span class="lang-flag">${flag}</span><span class="lang-name">${name}</span>`;
    btn.addEventListener("click", () => selectLanguage(code));
    grid.appendChild(btn);
  });
}

function selectLanguage(code) {
  currentLang = code;
  chrome.storage.sync.set({ targetLang: code });

  // Update UI
  document.querySelectorAll(".lang-btn").forEach(btn => btn.classList.remove("active"));
  const btns = document.querySelectorAll(".lang-btn");
  const idx = LANGUAGES.findIndex(l => l.code === code);
  if (btns[idx]) btns[idx].classList.add("active");

  // Clear any existing result
  document.getElementById("quickResult").style.display = "none";
}

// --- Translate Entire Page ---
function setupTranslatePage() {
  document.getElementById("translatePageBtn").addEventListener("click", async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url) return;
    const translateUrl = `https://translate.google.com/translate?sl=auto&tl=${currentLang}&u=${encodeURIComponent(tab.url)}`;
    chrome.tabs.create({ url: translateUrl });
    window.close();
  });
}

// --- Quick Translate ---
function setupQuickTranslate() {
  const input = document.getElementById("quickInput");
  const btn = document.getElementById("translateBtn");
  const copyBtn = document.getElementById("copyResultBtn");

  btn.addEventListener("click", async () => {
    const text = input.value.trim();
    if (!text) {
      input.focus();
      return;
    }
    await doQuickTranslate(text);
  });

  input.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      btn.click();
    }
  });

  copyBtn.addEventListener("click", () => {
    const resultText = document.getElementById("resultText").textContent;
    navigator.clipboard.writeText(resultText).then(() => {
      copyBtn.textContent = "✓ Copied!";
      copyBtn.classList.add("copied");
      setTimeout(() => {
        copyBtn.textContent = "📋 Copy";
        copyBtn.classList.remove("copied");
      }, 2000);
    });
  });
}

async function doQuickTranslate(text) {
  const btn = document.getElementById("translateBtn");
  const resultDiv = document.getElementById("quickResult");
  const resultText = document.getElementById("resultText");

  btn.disabled = true;
  btn.querySelector(".btn-icon").textContent = "⏳";
  btn.childNodes[1].textContent = " Translating…";

  try {
    const response = await chrome.runtime.sendMessage({
      type: "TRANSLATE",
      text,
      sourceLang: "auto",
      targetLang: currentLang
    });

    if (response.success) {
      resultText.textContent = response.result.translatedText;
      resultDiv.style.display = "block";
    } else {
      resultText.textContent = "⚠️ " + (response.error || "Translation failed");
      resultDiv.style.display = "block";
    }
  } catch (err) {
    resultText.textContent = "⚠️ Could not connect to translation service";
    resultDiv.style.display = "block";
  } finally {
    btn.disabled = false;
    btn.querySelector(".btn-icon").textContent = "🌐";
    btn.childNodes[1].textContent = " Translate Now";
  }
}

init();
