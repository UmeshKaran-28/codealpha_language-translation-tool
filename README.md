# Task 1: Language Translation Tool — Flask version

This is the Flask version from the ChatGPT guide you shared: Python +
Flask backend, HTML/CSS/JavaScript frontend, MyMemory Translation API
(no API key needed for basic use). It is separate from the Streamlit
starter in `../translation-tool/` — use this one if you want to follow
the ChatGPT plan exactly and show Flask + REST API skills.

## How it works

Browser -> `POST /translate` (JSON: text, source, target) -> Flask in
`app.py` validates the input, detects the language if source is
`auto`, calls a translation provider, and returns JSON -> JavaScript
shows it.

**146 languages** in the dropdowns (English, Tamil, Hindi, Telugu,
Kannada, Bengali, Marathi, French, Arabic, Japanese, and 130+ more).
Each pair is routed per provider: **DeepL first** (best quality, free
Developer key, ~115 of the languages), then **Google** (no key, 133
languages, but rate-limited on shared college Wi-Fi), then
LibreTranslate (paid key only — do not buy one), then **MyMemory**
last (no key, but a translation memory, often wrong for short words).
A provider that does not support a language is skipped, never forced.

Auto-detect is done by DeepL / Google themselves. `langdetect` is
only a fallback hint for MyMemory / LibreTranslate, because it
wrongly guesses Dutch for the single word "hello".

MyMemory free limits: about 5,000 characters a day, 500 bytes per
request. This app limits input to 450 bytes and reports quota errors.

## Correction (2026-12-08): use DeepL, not LibreTranslate

LibreTranslate's hosted service is **not free** — checked live on
2026-12-08, https://portal.libretranslate.com only sells keys at
$29/month, with no free trial and no free low-volume key. Do not buy
one for this project. The updated `app.py` now tries **DeepL first**:
the DeepL API Developer plan is free (1,000,000 characters total),
supports Tamil and Hindi, and its key goes in `.env` as
`DEEPL_API_KEY` — get one at https://www.deepl.com/pro#developer
and copy `.env.example` to `.env`. LibreTranslate stays in the code
only as a fallback if you ever have a paid key.

## All languages (2026-12-08 update)

`app.py` now lists **146 languages** instead of 33, so translation
works for any pair in the dropdowns, not just English <-> Tamil.
DeepL covers ~115 of them (best quality); Google covers 133; the
rest are handled by whichever provider supports them. One honest
limit: DeepL does **not** support Kannada, so Kannada goes through
Google (the old version wrongly listed Kannada as DeepL-supported).
No free setup is literally perfect for every language on earth, but
with a DeepL key this is the best free quality available, and the
app never returns a wrong provider's guess — if all providers fail
it says so and names each provider's error.

## Starting again after stopping the terminal

If you stopped the app with `Ctrl+C` (or closed the terminal), the
code is safe on disk — just start it again. In VS Code:

1. Open the folder `D:\Language Translation Tool` (File > Open Folder).
2. Open a new terminal (Terminal > New Terminal).
3. Activate the virtual environment:
   ```
   .\venv\Scripts\Activate.ps1
   ```
4. Install any missing packages (only needed once after replacing files):
   ```
   pip install -r requirements.txt
   ```
5. Start the app:
   ```
   python app.py
   ```
6. Open http://127.0.0.1:5000 and press `Ctrl + Shift + R` to reload
   the page fresh. To stop it again, press `Ctrl+C` in the terminal.

## Deploy it so anyone can open it from anywhere (Render, free)

Locally the app only runs on your own computer at
http://127.0.0.1:5000. To make it public, deploy it on Render.
The code is already ready for that: `Procfile` and `render.yaml`
tell Render to run `gunicorn app:app`, `app.py` reads the `PORT`
environment variable, and `/health` is a health-check route.
Your `.env` file is **not** uploaded (it is in `.gitignore`) — the
DeepL key is set as an environment variable in Render instead.

1. Stop the local app (`Ctrl+C`). Push the code to GitHub:
   create a repo at github.com/new named `language-translation-tool`
   (Public), then in the VS Code terminal:
   ```
   git init
   git add .
   git commit -m "Language Translation Tool"
   git branch -M main
   git remote add origin https://github.com/YOURUSERNAME/language-translation-tool.git
   git push -u origin main
   ```
   Check on GitHub that `.env` and `venv/` are **not** there.
2. Go to render.com, sign up with GitHub, click **New + > Web Service**,
   select the `language-translation-tool` repo.
3. Settings: Name `language-translation-tool`, Region **Singapore**,
   Branch `main`, Build Command `pip install -r requirements.txt`,
   Start Command `gunicorn app:app`, Instance Type **Free**.
4. Under **Environment Variables**, add:
   `DEEPL_API_KEY` = your DeepL key (paste the same key from `.env`).
   Do not put the key in code or in a file you upload.
5. Click **Create Web Service** and wait 2–3 minutes. Render gives
   you a public link like `https://language-translation-tool-xxxx.onrender.com`
   — anyone can open that from anywhere, and your laptop does not
   need to be on. Test `hello` English → Tamil there; it should say
   `(DeepL)` and give வணக்கம்.

Free-plan notes: the service sleeps after 15 minutes with no
visitors, so the first person to open it waits about 30–50 seconds
for it to wake up. All visitors share the server's DeepL quota
(1,000,000 characters total on the free Developer plan) and the
MyMemory/Google limits, so do not spam Translate during a demo.

## Text to speech (2026-12-08 update — fixed for all languages)

The first Listen button used only the browser's Web Speech API
(`speechSynthesis`). That only speaks languages whose voice is
installed on that device, so on a typical Windows laptop Tamil,
Telugu, Kannada and most other languages were silent or spoken
in the wrong voice. That is why audio worked only for selected
languages.

It is now fixed with server-side speech, in `POST /speak`
(`app.py`): the browser first asks the server for real MP3 audio,
and only falls back to the browser voice if the server has none.

1. **Edge TTS** (Microsoft, no key) — 75 of the 146 languages,
   natural neural voices, e.g. Tamil `ta-IN-PallaviNeural`,
   Telugu `te-IN-ShrutiNeural`, Kannada `kn-IN-SapnaNeural`.
2. **gTTS** (Google, no key) — 65 languages, e.g. Punjabi,
   which Edge lacks. Verified in this VM for Tamil, Telugu,
   Kannada, Hindi, French, Japanese, Punjabi and Spanish
   (each returned real MP3 audio).
3. **Browser Web Speech API** — last fallback only.

Honest limit: about 50 low-resource languages (Akan, Aymara,
Bambara, Armenian, Assamese, Odia, Sanskrit and others) have no
free voice in either server provider, so they still fall back to
the browser voice, which may be silent on that device. No free
setup speaks literally every language, but all the major ones —
including every Indian language with a free voice — now work.
`requirements.txt` now includes `edge-tts` and `gtts`; after
replacing files, run `pip install -r requirements.txt` again,
then push to GitHub and Render redeploys automatically.

## Run it

```bash
python -m venv venv
# Windows: venv\Scripts\activate | Mac/Linux: source venv/bin/activate
pip install -r requirements.txt
python app.py
# Open http://127.0.0.1:5000/
```

## Files

- `app.py` — Flask backend: home page, `/translate` route, validation,
  auto-detect with `langdetect`, MyMemory call, error handling
- `templates/index.html` — the page: dropdowns, text areas, buttons
- `static/style.css` — styling
- `static/script.js` — fetch to `/translate`, copy, swap, clear, char count
- `requirements.txt` — Flask, requests, python-dotenv, langdetect
- `.gitignore` — keeps venv, .env and cache files out of GitHub

## Test it

1. Hello, English -> Tamil (expect வணக்கம், provider DeepL)
2. Good morning, English -> Hindi
3. Thank you, English -> French
4. Bonjour, Auto-detect -> English
5. Hello, English -> Japanese (expect こんにちは)
6. Hello, English -> Arabic (expect مرحبا)
7. Hello, English -> Kannada (provider Google — DeepL has no Kannada)
8. Empty input -> error message
9. Same source and target -> original text back
10. Text over 450 bytes -> validation error

## Verified here (2026-12-07, this VM)

- `app.py` compiles; Flask home page loads (HTTP 200).
- Empty-text validation works (HTTP 400, clear error).
- Live MyMemory translation was NOT verified here: a direct check
  returned MyMemory's "used all available free translations for
  today" quota warning for this shared network, so try it on your
  own network. The code handles quota / timeout / connection
  errors and reports them instead of failing silently.

## Viva points

- Flask is the backend, not the translator: it receives JSON,
  validates it, calls an external REST API with `requests`, and
  returns JSON. The translation model lives on MyMemory's servers.
- `templates/` is where Flask looks for HTML; `static/` is where
  it serves CSS and JS. That split is why the files go where they do.
- Auto-detect uses `langdetect` in Python, not the API.
- Never put an API key in code; use a `.env` file (loaded by
  `python-dotenv`) and add `.env` to `.gitignore`.
