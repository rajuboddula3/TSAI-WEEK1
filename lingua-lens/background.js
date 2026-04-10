// LinguaLens Background Service Worker
// Handles API calls (avoids CORS issues from content scripts)

const MYMEMORY_API = "https://api.mymemory.translated.net/get";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "linguaLensTranslate",
    title: "Translate with LinguaLens",
    contexts: ["selection"]
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "linguaLensTranslate" && info.selectionText) {
    const settings = await chrome.storage.sync.get({ targetLang: "de" });
    const result = await fetchTranslation(info.selectionText, "auto", settings.targetLang);
    chrome.tabs.sendMessage(tab.id, {
      type: "SHOW_TRANSLATION",
      original: info.selectionText,
      result
    });
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "TRANSLATE") {
    fetchTranslation(message.text, message.sourceLang || "auto", message.targetLang)
      .then(result => sendResponse({ success: true, result }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true; // keep message channel open for async response
  }
});

async function fetchTranslation(text, _sourceLang, targetLang) {
  // Google Translate client endpoint — no API key needed, supports auto-detect
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${targetLang}&dt=t&q=${encodeURIComponent(text)}`;

  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const data = await response.json();
  // Response shape: [ [ ["translated","original",...], ... ], null, "detected_lang" ]
  const translatedText = data[0].map(chunk => chunk[0]).join("");
  const detectedLang = data[2] || "auto";
  if (!translatedText) throw new Error("No translation returned");

  return { translatedText, detectedLang, targetLang };
}
