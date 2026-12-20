<div align="center">

# 🎓 Bóveda de Estudio (Study Vault)

**Material You 3 + Liquid Glass — Portal de Estudios Multi-Cursos 100% Offline**

[🇺🇸 English](README.md) &nbsp;|&nbsp; [🇧🇷 Português (Brasil)](README.pt-BR.md) &nbsp;|&nbsp; 🇪🇸 **Español**

</div>

---

**Bóveda de Estudio** *(Study Vault en inglés / Cofre EAD en portugués)* es un portal web de estudios **100% offline** construido con **Node.js + HTML/CSS/JS puro** (sin compilación, sin dependencias externas). Pensado para estudiar videoclases, podcasts, PDFs y exámenes interactivos en **PC** y **Móvil** a través de tu red Wi-Fi local.

> **Modo Demostración integrado:** Los archivos `.mp4`, `.mp3`, `.pdf` y diplomas personales con derechos de autor se excluyen mediante `.gitignore`. Incluso sin archivos multimedia locales, puedes explorar toda la interfaz, **378 transcripciones sincronizadas**, **559 resúmenes de IA**, **exámenes interactivos**, **búsqueda global** y **herramientas de exportación**.

---

## ✨ Características Principales

- **Diseño Material You 3 + Liquid Glass:** Selector de color de acento, modos Oscuro / Claro / **AMOLED Negro Puro**, degradado sutil de fondo con el color elegido y opción **Desactivar animaciones**.
- **Arquitectura Universal Multi-Cursos:** Coloca cualquier carpeta de curso dentro de `cursos/` y cambia entre ellos desde el menú superior izquierdo (con recarga en vivo sin reiniciar el servidor).
- **Reproductores Personalizados de Video y Podcast:**
  - Gestos estilo YouTube (doble toque en los laterales para `±10s`, centro para pantalla completa, clic en el tiempo para ocultar controles).
  - **Mini-Reproductor flotante** (con modo Solo Audio) mientras navegas por otras materias.
  - **Subtítulos sincronizados palabra por palabra (CC)** con tamaño configurable (`80%` móvil / `100%` PC por defecto), Negrita, Cursiva y Píldora translúcida personalizable.
  - Botón flotante **↺ Volver al inicio** tanto en videos como en podcasts.
- **Resúmenes de IA y Transcripciones Completas:** Tarjetas `✨` de Resumen IA y Transcripción interactiva para videos, podcasts y PDFs (con contracción automática configurable al desplazar).
- **Exámenes Interactivos y Exportación:** Evaluaciones paso a paso con temporizador, opción de deseleccionar respuestas, solucionario comentado y exportación a **PDF**, **PNG** (individual o múltiples páginas en **ZIP**) y **HTML**.
- **Búsqueda Global Inteligente:** Búsqueda instantánea en materias, clases, PDFs y dentro de todas las transcripciones (búsqueda en memoria en el servidor para carga ultrarrápida en móvil).
- **Enrutamiento SPA por Hash (`#/...`):** URLs dinámicas sin recargar la página para cursos, materias, clases, pestañas de la barra inferior móvil (`/lessons`, `/syllabus`, `/pdfs`, `/exam`) y pestañas de configuración (`/config/theme`, `/config/options`, `/config/diploma`, `/config/changelog`).
- **Multi-Idioma (i18n):** Interfaz completa en **Español**, **Inglés (predeterminado)** y **Portugués (PT-BR)**, incluyendo pestaña de **Novedades (Changelog)** con verificador automático de traducciones pendientes.

---

## 🚀 Inicio Rápido

1. Asegúrate de tener **Node.js 18+** instalado.
2. Inicia el servidor local:
   ```bash
   node server.js
   ```
   *(En Windows también puedes hacer doble clic en `iniciar.bat`.)*
3. Abre en tu navegador:
   - **PC:** `http://localhost:3000`
   - **Móvil (mismo Wi-Fi):** `http://<TU-IP-LOCAL>:3000`

---

## 📂 Uso con Tus Propios Cursos (Universal)

Coloca cualquier carpeta de curso dentro de `cursos/`. Los JSON opcionales de metadatos van dentro de `Archivos/` (también acepta `Files/` o `Arquivos/`):

```text
cursos/
├── Mi Curso/
│   ├── Diploma.pdf                  # Opcional (también acepta Certificado.pdf / Certificate.pdf)
│   ├── Archivos/                    # Carpeta opcional de metadatos (o Files/ / Arquivos/)
│   │   ├── catalogo.json            # Metadatos de materias (o catalog.json)
│   │   ├── transcripciones.json     # Transcripciones sincronizadas (o transcripts.json / transcricoes.json)
│   │   ├── resumenes.json           # Resúmenes de IA (o summaries.json / resumos.json)
│   │   ├── duraciones.json          # Duraciones de clases (o durations.json / duracoes.json)
│   │   ├── evaluaciones.json        # Exámenes interactivos (o exams.json / avaliacoes.json)
│   │   ├── mapa_pdf.json            # Relación PDF-clase (o pdf_map.json)
│   │   └── hashes.json              # Hashes SHA-256 parciales (opcional, para archivos renombrados)
│   └── 01. Nombre de la Materia/
│       ├── 01. Clase 1.mp4
│       ├── 02. Podcast 1.mp3
│       └── Apunte.pdf
└── Otro Curso/
    └── ...
```

> **Prioridad Automática de Idioma:** Si existen varios archivos de metadatos (ej. `resumenes.json` y `summaries.json`), Bóveda de Estudio prioriza automáticamente el idioma activo de la interfaz. Para diplomas, `Diploma.pdf` tiene prioridad si hay varios archivos.

---

## 🧠 Generar Transcripciones, Resúmenes de IA y Duraciones

- **Transcripciones Sincronizadas (`transcripciones.json`):** Genera marcas de tiempo palabra por palabra con `faster-whisper` (Python + FFmpeg) indexadas por la ruta relativa del archivo (o hash SHA-256 parcial).
- **Resúmenes de IA (`resumenes.json`):** Cada entrada usa `{ "resumo": "...", "pontos": ["..."], "palavrasChave": ["..."] }` indexado por el ID de la clase o PDF.
- **Emparejamiento por Hash (Opcional):** Activa **Emparejar transcripciones/resúmenes por hash de archivo** en *Configuración → Opciones* si renombras tus archivos locales `.mp4`/`.mp3`/`.pdf` y quieres vincularlos mediante `hashes.json`.

---

## 🧪 Modo Demostración vs. Archivos Locales

| Función | Modo Demo (GitHub) | Con Archivos Locales |
| :--- | :---: | :---: |
| Interfaz completa Material You 3 + Liquid Glass | ✅ | ✅ |
| Transcripciones Sincronizadas y Resúmenes de IA (Videos, Podcasts, PDFs) | ✅ | ✅ |
| Exámenes Interactivos y Exportación PDF/PNG/ZIP/HTML | ✅ | ✅ |
| Búsqueda Global (incluso dentro de transcripciones) | ✅ | ✅ |
| Reproducción de Videos/Podcasts + Mini-Reproductor + Subtítulos CC | Esqueleto / Demo | ✅ |
| Visor PDF integrado y Pestaña de Diploma | Resumen IA / Aviso | ✅ |
