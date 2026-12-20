<div align="center">

# 🎓 Study Vault

**Material You 3 + Liquid Glass — 100% Offline Multi-Course Study Portal**

🇺🇸 **English** &nbsp;|&nbsp; [🇧🇷 Português (Brasil)](README.pt-BR.md) &nbsp;|&nbsp; [🇪🇸 Español](README.es.md)

</div>

---

**Study Vault** *(Cofre EAD in Portuguese / Bóveda de Estudio in Spanish)* is a **100% offline** web LMS built with **Node.js + vanilla HTML/CSS/JS** (zero frontend build step, zero external dependencies). Designed for studying video courses, podcasts, PDFs, and interactive exams on **Desktop** and **Mobile** over your local Wi-Fi.

> **Built-in Demo Mode:** Copyrighted `.mp4`, `.mp3`, `.pdf`, and personal diploma files are excluded from this repository via `.gitignore`. Even without local media files, you can explore the full UI, **378 synced word-level transcripts**, **559 AI summaries**, **interactive exams**, **global search**, and **export tools**.

---

## ✨ Key Features

- **Material You 3 + Liquid Glass UI:** Dynamic accent color picker, Dark / Light / **True AMOLED Black**, subtle accent background gradient, and a **Disable Animations** accessibility toggle.
- **Universal Multi-Course Architecture:** Drop any number of course folders inside `cursos/` and switch between them from the top-left menu (with live reload — no server restart needed).
- **Custom Video & Podcast Players:**
  - YouTube-style gestures (double-click sides for `±10s`, center for fullscreen, click timestamp to hide controls).
  - Floating **Mini-Player** (with Audio-Only toggle) when browsing other disciplines.
  - **Synced Word-Level Captions (CC)** with customizable size (`80%` mobile / `100%` desktop default), Bold, Italic, and translucent Pill styles.
  - **Restart from beginning** floating button on both videos and podcasts.
- **AI Summaries & Full Transcripts:** One-click `✨` AI Summary and synced interactive Transcript cards for videos, podcasts, and PDFs (with optional auto-collapse on scroll).
- **Interactive Exams & Exports:** Step-by-step assessments with timer, deselectable answers, detailed answer key, and export to **PDF**, **PNG** (single or multi-page **ZIP**), and **HTML**.
- **Smart Global Search:** Instant search across disciplines, lessons, PDFs, and full transcripts (server-side in-memory search for fast mobile loading).
- **SPA Hash Routing (`#/...`):** Shareable/reloadable URLs without page reloads for courses, disciplines, lessons, mobile bottom-bar tabs (`/lessons`, `/syllabus`, `/pdfs`, `/exam`), and settings tabs (`/config/theme`, `/config/options`, `/config/diploma`, `/config/changelog`).
- **Multi-Language (i18n):** Full interface in **English** (default fallback), **Portuguese (PT-BR)**, and **Spanish (ES)**, including a built-in **Changelog** with an automatic untranslated-entry checker.

---

## 🚀 Quick Start

1. Make sure you have **Node.js 18+** installed.
2. Start the local server:
   ```bash
   node server.js
   ```
   *(On Windows, you can also double-click `iniciar.bat`.)*
3. Open in your browser:
   - **PC:** `http://localhost:3000`
   - **Mobile (same Wi-Fi):** `http://<YOUR-LOCAL-IP>:3000`

---

## 📂 Using with Your Own Courses (Universal)

Place any course folder inside `cursos/`. Optional metadata JSONs go inside `Files/` (also accepts `Arquivos/` or `Archivos/`):

```text
cursos/
├── My Course/
│   ├── Diploma.pdf                  # Optional (also accepts Certificate.pdf / Certificado.pdf)
│   ├── Files/                       # Optional metadata folder (or Arquivos/ / Archivos/)
│   │   ├── catalog.json             # Optional custom discipline metadata (or catalogo.json)
│   │   ├── transcripts.json         # Synced transcripts (or transcricoes.json / transcripciones.json)
│   │   ├── summaries.json           # AI summaries (or resumos.json / resumenes.json)
│   │   ├── durations.json           # Lesson durations (or duracoes.json / duraciones.json)
│   │   ├── exams.json               # Interactive exams (or avaliacoes.json / evaluaciones.json)
│   │   ├── pdf_map.json             # PDF-to-lesson mapping (or mapa_pdf.json)
│   │   └── hashes.json              # Optional partial SHA-256 hashes (for renamed files)
│   └── 01. Module Name/
│       ├── 01. Lesson 1.mp4
│       ├── 02. Podcast 1.mp3
│       └── Handout.pdf
└── Another Course/
    └── ...
```

> **Automatic Language Priority:** If multiple metadata files exist (e.g., `summaries.json` and `resumos.json`), Study Vault automatically prioritizes the file matching your active UI language. For diplomas, `Diploma.pdf` takes priority if multiple files exist.

---

## 🧠 Generating Transcripts, AI Summaries & Durations

- **Synced Transcripts (`transcripts.json`):** Generate word-level timestamps using `faster-whisper` (Python + FFmpeg) and save them keyed by relative file path (or partial SHA-256 hash).
- **AI Summaries (`summaries.json`):** Each entry stores `{ "resumo": "...", "pontos": ["..."], "palavrasChave": ["..."] }` keyed by lesson/PDF ID.
- **Match by File Hash (Optional):** Enable **Match transcripts/summaries by file hash** in *Settings → Options* if you rename your local `.mp4`/`.mp3`/`.pdf` files and want them matched via `hashes.json`.

---

## 🧪 Demo Mode vs. Local Media

| Feature | Demo Mode (GitHub) | With Local Files |
| :--- | :---: | :---: |
| Full Material You 3 + Liquid Glass UI | ✅ | ✅ |
| Synced Transcripts & AI Summaries (Videos, Podcasts, PDFs) | ✅ | ✅ |
| Interactive Exams & PDF/PNG/ZIP/HTML Export | ✅ | ✅ |
| Global Search (including inside transcripts) | ✅ | ✅ |
| Video & Podcast Playback + Mini-Player + CC Overlay | Skeleton / Demo | ✅ |
| Embedded PDF Viewer & Diploma Tab | AI Summary / Notice | ✅ |
