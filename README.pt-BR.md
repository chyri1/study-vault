<div align="center">

# 🎓 Cofre EAD (Study Vault)

**Material You 3 + Liquid Glass — Portal de Estudos Multi-Cursos 100% Offline**

[🇺🇸 English](README.md) &nbsp;|&nbsp; 🇧🇷 **Português (Brasil)** &nbsp;|&nbsp; [🇪🇸 Español](README.es.md)

</div>

---

O **Cofre EAD** *(Study Vault em inglês / Bóveda de Estudio em espanhol)* é um portal web de estudos **100% offline** feito em **Node.js + HTML/CSS/JS puro** (sem build, sem dependências externas). Criado para assistir videoaulas, ouvir podcasts, ler PDFs e fazer avaliações interativas no **PC** e no **Celular** pela rede Wi-Fi local.

> **Modo Demonstração embutido:** Arquivos `.mp4`, `.mp3`, `.pdf` e diplomas pessoais protegidos por direitos autorais são ignorados via `.gitignore`. Mesmo sem os arquivos de mídia locais, você pode testar toda a interface, **378 transcrições sincronizadas**, **559 resumos de IA**, **avaliações interativas**, **busca global** e **exportações**.

---

## ✨ Principais Recursos

- **Visual Material You 3 + Liquid Glass:** Seletor de cor de destaque, modos Escuro / Claro / **AMOLED Preto Puro**, degradê sutil de fundo com a cor escolhida e opção **Desativar animações**.
- **Arquitetura Universal Multi-Cursos:** Coloque quantas pastas de cursos quiser dentro de `cursos/` e alterne entre elas pelo menu no canto superior esquerdo (com recarregamento ao vivo, sem reiniciar o servidor).
- **Players Personalizados de Vídeo e Podcast:**
  - Gestos estilo YouTube (toque duplo nas laterais para `±10s`, no centro para tela cheia, clique no tempo para ocultar controles).
  - **Mini-Player flutuante** (com opção Somente Áudio) enquanto você navega por outras disciplinas.
  - **Legendas sincronizadas palavra por palavra (CC)** com tamanho configurável (`80%` no celular / `100%` no PC por padrão), Negrito, Itálico e Pílula translúcida com cor e opacidade personalizadas.
  - Botão flutuante **↺ Voltar ao início** tanto em vídeos quanto em podcasts.
- **Resumos de IA e Transcrições Completas:** Cards `✨` de Resumo IA e Transcrição interativa para vídeos, podcasts e PDFs (com recolhimento automático configurável ao rolar a página).
- **Avaliações Interativas e Exportação:** Provas passo a passo com cronômetro, opção de desmarcar resposta, gabarito comentado e exportação em **PDF**, **PNG** (direto ou várias páginas em **ZIP**) e **HTML**.
- **Busca Global Inteligente:** Pesquisa instantânea em disciplinas, aulas, PDFs e dentro de todas as transcrições (busca em memória no servidor para carregamento ultrarrápido no celular).
- **Roteamento SPA via Hash (`#/...`):** URLs dinâmicas sem recarregar a página para cursos, disciplinas, aulas, abas da barra inferior mobile (`/lessons`, `/syllabus`, `/pdfs`, `/exam`) e abas das configurações (`/config/theme`, `/config/options`, `/config/diploma`, `/config/changelog`).
- **Multi-Idioma (i18n):** Interface completa em **Português (PT-BR)**, **Inglês (padrão)** e **Espanhol**, incluindo aba de **Novidades (Changelog)** com verificador automático de traduções pendentes.

---

## 🚀 Como Iniciar

1. Tenha o **Node.js 18+** instalado.
2. Inicie o servidor local:
   ```bash
   node server.js
   ```
   *(No Windows, você também pode clicar duas vezes em `iniciar.bat`.)*
3. Abra no navegador:
   - **PC:** `http://localhost:3000`
   - **Celular (mesmo Wi-Fi):** `http://<SEU-IP-LOCAL>:3000`

---

## 📂 Usando com Seus Próprios Cursos (Universal)

Coloque qualquer pasta de curso dentro de `cursos/`. Os JSONs opcionais de metadados ficam dentro de `Arquivos/` (também aceita `Files/` ou `Archivos/`):

```text
cursos/
├── Meu Curso/
│   ├── Diploma.pdf                  # Opcional (também aceita Certificado.pdf / Certificate.pdf)
│   ├── Arquivos/                    # Pasta opcional de metadados (ou Files/ / Archivos/)
│   │   ├── catalogo.json            # Metadados das disciplinas (ou catalog.json)
│   │   ├── transcricoes.json        # Transcrições sincronizadas (ou transcripts.json / transcripciones.json)
│   │   ├── resumos.json             # Resumos de IA (ou summaries.json / resumenes.json)
│   │   ├── duracoes.json            # Durações das aulas (ou durations.json / duraciones.json)
│   │   ├── avaliacoes.json          # Provas interativas (ou exams.json / evaluaciones.json)
│   │   ├── pdf_map.json             # Vínculo de PDFs às aulas (ou mapa_pdf.json)
│   │   └── hashes.json              # Hashes SHA-256 parciais (opcional, para arquivos renomeados)
│   └── 01. Nome da Disciplina/
│       ├── 01. Aula 1.mp4
│       ├── 02. Podcast 1.mp3
│       └── Apostila.pdf
└── Outro Curso/
    └── ...
```

> **Prioridade Automática de Idioma:** Se houver mais de um arquivo de metadados (ex.: `resumos.json` e `summaries.json`), o Cofre EAD prioriza automaticamente o idioma ativo na interface. Para diplomas, `Diploma.pdf` tem prioridade caso existam vários arquivos.

---

## 🧠 Gerando Transcrições, Resumos de IA e Durações

- **Transcrições Sincronizadas (`transcricoes.json`):** Gere timestamps palavra por palavra com `faster-whisper` (Python + FFmpeg) indexados pelo caminho relativo do arquivo (ou hash SHA-256 parcial).
- **Resumos de IA (`resumos.json`):** Cada item segue o formato `{ "resumo": "...", "pontos": ["..."], "palavrasChave": ["..."] }` indexado pelo ID da aula ou PDF.
- **Identificação por Hash (Opcional):** Ative **Identificar transcrições/resumos pelo hash do arquivo** em *Configurações → Opções* caso renomeie seus arquivos locais `.mp4`/`.mp3`/`.pdf` e queira manter o vínculo via `hashes.json`.

---

## 🧪 Modo Demonstração vs. Arquivos Locais

| Recurso | Modo Demo (GitHub) | Com Arquivos Locais |
| :--- | :---: | :---: |
| Interface completa Material You 3 + Liquid Glass | ✅ | ✅ |
| Transcrições Sincronizadas e Resumos de IA (Vídeos, Podcasts, PDFs) | ✅ | ✅ |
| Avaliações Interativas e Exportação PDF/PNG/ZIP/HTML | ✅ | ✅ |
| Busca Global (inclusive dentro das transcrições) | ✅ | ✅ |
| Reprodução de Vídeos/Podcasts + Mini-Player + Legendas CC | Esqueleto / Demo | ✅ |
| Visualizador de PDF embutido e Aba de Diploma | Resumo IA / Aviso | ✅ |
