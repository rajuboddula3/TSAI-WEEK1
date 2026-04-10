# LinguaLens 🌐

> A Chrome extension I built to translate any selected text on any webpage — instantly, with no API key.

## What I Built

LinguaLens is a browser extension that removes the friction of copy-pasting text into a separate translator. Select text on any page and a translate button appears right there. Click it, get the translation in a clean card alongside the original. Done.

I built every part of this from scratch:
- The floating button and translation card UI injected into pages (`content.js` / `content.css`)
- The popup with a language picker and quick-translate input (`popup.html` / `popup.js` / `popup.css`)
- The background service worker that handles API calls to avoid CORS issues (`background.js`)

## How It Works

The extension uses Google Translate's public client endpoint — no API key, no account needed. The background service worker makes the fetch (bypassing CORS restrictions content scripts face) and passes the result back to the page.

Language preference is stored via `chrome.storage.sync` so it persists across sessions and devices.

## Features

- Floating **Translate** button appears on text selection
- Translation card shows original text, detected source language, and translation
- **Alt+T** keyboard shortcut to translate selected text
- Right-click → **Translate with LinguaLens** via context menu
- Quick Translate panel in the popup (Ctrl/Cmd+Enter to submit)
- One-click copy for both original and translated text
- 12 target languages with persistent preference

## Supported Languages

🇩🇪 German · 🇫🇷 French · 🇪🇸 Spanish · 🇮🇳 Hindi · 🇯🇵 Japanese · 🇨🇳 Chinese  
🇸🇦 Arabic · 🇧🇷 Portuguese · 🇷🇺 Russian · 🇮🇹 Italian · 🇰🇷 Korean · 🇮🇳 Kannada

## Installation

1. Download or clone this repo
2. Go to `chrome://extensions/` in Chrome
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked** → select the `lingua-lens` folder
5. Pin the extension — the 🌐 icon will appear in your toolbar

## Usage

| What you want | How to do it |
|---|---|
| Translate text on a page | Select text → click the floating button |
| Keyboard shortcut | Select text → `Alt+T` |
| Context menu | Right-click selected text → Translate with LinguaLens |
| Translate arbitrary text | Click extension icon → Quick Translate box |
| Change target language | Click extension icon → pick from the language grid |
| Dismiss translation | `Esc` or click ✕ |

## Project Structure

```
lingua-lens/
├── manifest.json       # MV3 extension manifest
├── background.js       # Service worker — API calls, context menu
├── content.js          # Page injection — selection detection, floating UI
├── content.css         # Styles for floating button and translation card
├── popup.html          # Popup markup
├── popup.js            # Popup logic — language grid, quick translate
├── popup.css           # Popup styles
└── icons/              # 16 / 48 / 128 px icons
```

## Permissions Used

| Permission | Why |
|---|---|
| `activeTab` | Communicate with the current tab |
| `storage` | Persist target language preference |
| `contextMenus` | Right-click translate option |
| `https://translate.googleapis.com/*` | Fetch translations |

---

*Built by Raju Boddula — Week 1 project, AI Agents (EAG V3), The School of AI*
