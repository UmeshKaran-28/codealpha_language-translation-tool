const inputText = document.getElementById("inputText");
const outputText = document.getElementById("outputText");
const source = document.getElementById("source");
const target = document.getElementById("target");
const translateBtn = document.getElementById("translateBtn");
const swapBtn = document.getElementById("swapBtn");
const copyBtn = document.getElementById("copyBtn");
const clearBtn = document.getElementById("clearBtn");
const speakBtn = document.getElementById("speakBtn");
const speakInputBtn = document.getElementById("speakInputBtn");
const status = document.getElementById("status");
const charCount = document.getElementById("charCount");
const detectedLanguage = document.getElementById("detectedLanguage");
const PLACEHOLDER = "Your translation will appear here...";

// --- Editable language boxes: name <-> code -----------------------
// Each <input> shows a language NAME ("Tamil"), each <datalist>
// <option> carries its code in data-code ("ta"). Typing "Tamil",
// "tamil", "ta", or just "Tam" (then picking the suggestion) all
// resolve to "ta". "Detect Language" resolves to "auto".
function buildMap(listId) {
  const map = new Map(); // lowercased name or code -> {code, name}
  document.querySelectorAll("#" + listId + " option").forEach((opt) => {
    const code = opt.dataset.code;
    const name = opt.value;
    if (!code || !name) return;
    map.set(name.toLowerCase(), { code, name });
    map.set(code.toLowerCase(), { code, name });
  });
  return map;
}
const sourceMap = buildMap("sourceList");
const targetMap = buildMap("targetList");

function resolveLanguage(value, map, allowAuto) {
  const typed = (value || "").trim();
  if (!typed) return null;
  const lower = typed.toLowerCase();
  if (allowAuto && (lower === "detect language" || lower === "auto" || lower === "detect")) {
    return { code: "auto", name: "Detect Language" };
  }
  if (map.has(lower)) return map.get(lower);
  // Partial typing: first language whose name starts with what
  // was typed, then first whose name contains it.
  let found = null;
  map.forEach((entry) => {
    if (!found && entry.name.toLowerCase().startsWith(lower)) found = entry;
  });
  if (found) return found;
  map.forEach((entry) => {
    if (!found && entry.name.toLowerCase().includes(lower)) found = entry;
  });
  return found;
}

function normaliseBox(inputEl, map, allowAuto) {
  const resolved = resolveLanguage(inputEl.value, map, allowAuto);
  if (resolved) inputEl.value = resolved.name;
  return resolved;
}

// Codes of the last successful translation, used for speech.
let lastSourceCode = "en";
let lastTargetCode = "ta";
let lastDetectedCode = "en";

// --- Text to speech (browser Web Speech API, no key needed) -------
const VOICE_LANG = {
  "en": "en-US", "ta": "ta-IN", "hi": "hi-IN", "te": "te-IN",
  "ml": "ml-IN", "kn": "kn-IN", "bn": "bn-IN", "mr": "mr-IN",
  "gu": "gu-IN", "pa": "pa-IN", "ur": "ur-PK", "ar": "ar-SA",
  "fr": "fr-FR", "es": "es-ES", "de": "de-DE", "it": "it-IT",
  "pt": "pt-BR", "nl": "nl-NL", "ru": "ru-RU", "ja": "ja-JP",
  "ko": "ko-KR", "zh-CN": "zh-CN", "zh-TW": "zh-TW", "th": "th-TH",
  "vi": "vi-VN", "id": "id-ID", "ms": "ms-MY", "tr": "tr-TR",
  "pl": "pl-PL", "uk": "uk-UA", "sv": "sv-SE", "el": "el-GR",
  "he": "he-IL", "fa": "fa-IR", "or": "or-IN", "as": "as-IN",
  "ne": "ne-NP", "si": "si-LK", "sw": "sw-KE", "am": "am-ET",
  "af": "af-ZA", "sq": "sq-AL", "hy": "hy-AM", "az": "az-AZ",
  "eu": "eu-ES", "be": "be-BY", "bs": "bs-BA", "bg": "bg-BG",
  "ca": "ca-ES", "hr": "hr-HR", "cs": "cs-CZ", "da": "da-DK",
  "et": "et-EE", "fi": "fi-FI", "gl": "gl-ES", "ka": "ka-GE",
  "hu": "hu-HU", "is": "is-IS", "ga": "ga-IE", "jw": "jv-ID",
  "kk": "kk-KZ", "km": "km-KH", "ky": "ky-KG", "lo": "lo-LA",
  "lv": "lv-LV", "lt": "lt-LT", "mk": "mk-MK", "mn": "mn-MN",
  "mt": "mt-MT", "ro": "ro-RO", "sr": "sr-RS", "sk": "sk-SK",
  "sl": "sl-SI", "so": "so-SO", "su": "su-ID", "tg": "tg-TJ",
  "tt": "tt-RU", "uz": "uz-UZ", "cy": "cy-GB", "yo": "yo-NG",
  "zu": "zu-ZA", "xh": "xh-ZA",
};
function voiceLang(code) {
  if (!code) return "en-US";
  if (VOICE_LANG[code]) return VOICE_LANG[code];
  const base = code.split("-")[0];
  return base + "-" + base.toUpperCase();
}
// Load voices early: Chrome fills the list asynchronously.
if ("speechSynthesis" in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}

// Server audio first, browser voice only as a fallback.
// The browser alone only speaks languages installed on that
// device, which is why most languages were silent before.
// /speak returns real MP3 audio from Edge TTS (75 languages)
// or gTTS (65 languages); if the server has no voice for a
// language, this falls back to the browser voice.
let currentAudio = null;
function stopAudio() {
  if (currentAudio) { currentAudio.pause(); currentAudio = null; }
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}

function speakInBrowser(text, code) {
  if (!("speechSynthesis" in window)) {
    status.textContent = "Text-to-speech is not supported in this browser. Try Chrome or Edge.";
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = voiceLang(code);
  utterance.rate = 0.9;
  const base = (code || "en").split("-")[0].toLowerCase();
  const voices = window.speechSynthesis.getVoices();
  const voice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(base))
    || voices.find((v) => v.lang === utterance.lang);
  if (voice) utterance.voice = voice;
  utterance.onend = () => { status.textContent = "Finished speaking."; };
  utterance.onerror = () => { status.textContent = "Could not speak in this language on this device."; };
  window.speechSynthesis.speak(utterance);
  status.textContent = "Speaking (browser voice)...";
}

async function speak(text, code) {
  if (!text || text === PLACEHOLDER || text === "Translating..." || text === "Translation unavailable.") {
    status.textContent = "Nothing to speak yet. Translate something first.";
    return;
  }
  if (!code || code === "auto") code = "en";
  stopAudio();
  status.textContent = "Loading audio...";
  try {
    const response = await fetch("/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, lang: code })
    });
    const contentType = response.headers.get("Content-Type") || "";
    if (!response.ok || !contentType.includes("audio")) throw new Error("Server speech unavailable.");
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    currentAudio = audio;
    audio.onended = () => { URL.revokeObjectURL(url); currentAudio = null; status.textContent = "Finished speaking."; };
    audio.onerror = () => { URL.revokeObjectURL(url); currentAudio = null; speakInBrowser(text, code); };
    await audio.play();
    const provider = response.headers.get("X-TTS-Provider") || "server";
    status.textContent = "Speaking (" + provider + ")...";
  } catch (error) {
    // Server has no voice for this language (or is unreachable):
    // fall back to the browser voice instead of staying silent.
    speakInBrowser(text, code);
  }
}

inputText.addEventListener("input", () => {
  charCount.textContent = inputText.value.length + " characters";
});

translateBtn.addEventListener("click", async () => {
  const text = inputText.value.trim();
  if (!text) { status.textContent = "Please enter some text."; return; }
  if (new TextEncoder().encode(text).length > 450) { status.textContent = "Input exceeds the 450-byte limit."; return; }
  const sourceResolved = resolveLanguage(source.value, sourceMap, true);
  const targetResolved = resolveLanguage(target.value, targetMap, false);
  if (!sourceResolved) { status.textContent = "Source language not found: '" + source.value.trim() + "'. Type a language name or choose from the list."; return; }
  if (!targetResolved) { status.textContent = "Target language not found: '" + target.value.trim() + "'. Type a language name or choose from the list."; return; }
  // Show the canonical names, so "tam" becomes "Tamil".
  source.value = sourceResolved.name;
  target.value = targetResolved.name;
  lastSourceCode = sourceResolved.code;
  lastTargetCode = targetResolved.code;
  stopAudio();
  translateBtn.disabled = true;
  translateBtn.textContent = "Translating...";
  status.textContent = "Please wait...";
  outputText.textContent = "Translating...";
  detectedLanguage.textContent = "Processing";
  try {
    const response = await fetch("/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, source: sourceResolved.code, target: targetResolved.code })
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.error || "Translation failed.");
    outputText.textContent = data.translated_text;
    detectedLanguage.textContent = "Detected: " + data.detected_language + (data.provider ? " (" + data.provider + ")" : "");
    status.textContent = "Translation completed successfully!";
  } catch (error) {
    outputText.textContent = "Translation unavailable.";
    status.textContent = error.message;
    detectedLanguage.textContent = "Error";
  } finally {
    translateBtn.disabled = false;
    translateBtn.textContent = "Translate Text";
  }
});

speakBtn.addEventListener("click", () => {
  speak(outputText.textContent, lastTargetCode);
});

speakInputBtn.addEventListener("click", () => {
  const code = lastSourceCode === "auto" ? lastDetectedCode : lastSourceCode;
  speak(inputText.value.trim(), code);
});

copyBtn.addEventListener("click", async () => {
  const text = outputText.textContent;
  if (!text || text === PLACEHOLDER || text === "Translating...") { status.textContent = "Nothing to copy."; return; }
  try { await navigator.clipboard.writeText(text); status.textContent = "Translated text copied!"; }
  catch { status.textContent = "Clipboard access failed. Copy the text manually."; }
});

clearBtn.addEventListener("click", () => {
  stopAudio();
  inputText.value = "";
  outputText.textContent = PLACEHOLDER;
  charCount.textContent = "0 characters";
  detectedLanguage.textContent = "Ready to translate";
  status.textContent = "";
});

swapBtn.addEventListener("click", () => {
  const sourceResolved = resolveLanguage(source.value, sourceMap, true);
  if (!sourceResolved || sourceResolved.code === "auto") { status.textContent = "Select a source language before swapping."; return; }
  const temp = source.value;
  source.value = target.value;
  target.value = temp;
  lastSourceCode = resolveLanguage(source.value, sourceMap, true)?.code || lastTargetCode;
  lastTargetCode = resolveLanguage(target.value, targetMap, false)?.code || lastSourceCode;
  const translated = outputText.textContent;
  if (translated && translated !== PLACEHOLDER && translated !== "Translating...") {
    inputText.value = translated;
    charCount.textContent = translated.length + " characters";
    outputText.textContent = PLACEHOLDER;
    detectedLanguage.textContent = "Ready to translate";
  }
  status.textContent = "Languages swapped.";
});
