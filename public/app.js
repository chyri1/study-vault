const STORAGE_PROGRESS = 'neuro_progress_v1';
const STORAGE_THEME = 'neuro_theme_v1';

let catalog = null;
let avaliacoesDb = {};
let transcricoesDb = {};
let resumosDb = {};
let hashesDb = {};

function resolveSummaryByKeyOrHash(key, hash) {
  if (key && resumosDb[key]) return resumosDb[key];
  if (state.theme.matchByHash && hash && hashesDb[hash] && resumosDb[hashesDb[hash]]) {
    return resumosDb[hashesDb[hash]];
  }
  return null;
}

async function fetchLessonTranscription(vid) {
  if (!vid || !vid.id) return null;
  if (transcricoesDb[vid.id] !== undefined) return transcricoesDb[vid.id];
  try {
    const qs = new URLSearchParams({ id: vid.id });
    if (state.theme.matchByHash && vid.hash) {
      qs.set('hash', vid.hash);
      qs.set('useHash', '1');
    }
    const r = await fetch(`/api/transcricao?${qs.toString()}`, { cache: 'no-store' });
    if (r.ok) {
      const data = await r.json();
      transcricoesDb[vid.id] = (data && Array.isArray(data.cues) && data.cues.length) ? data : null;
      return transcricoesDb[vid.id];
    }
  } catch (e) {}
  return null;
}
let activeLyricsMeta = null;
let currentDiscipline = null;
let currentVideoIndex = -1;

const state = {
  progress: JSON.parse(localStorage.getItem(STORAGE_PROGRESS) || '{}'),
  theme: JSON.parse(localStorage.getItem(STORAGE_THEME) || '{"mode":"system","color":"#0061A4"}')
};

function saveProgress() {
  localStorage.setItem(STORAGE_PROGRESS, JSON.stringify(state.progress));
}
function saveTheme() {
  localStorage.setItem(STORAGE_THEME, JSON.stringify(state.theme));
}

/* ====== MATERIAL YOU 3 DYNAMIC PALETTE ====== */
function hexToHsl(hex) {
  let r = parseInt(hex.slice(1, 3), 16) / 255;
  let g = parseInt(hex.slice(3, 5), 16) / 255;
  let b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h *= 60;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function applyTheme() {
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isAmoled = state.theme.mode === 'amoled';
  const isDark = isAmoled || state.theme.mode === 'dark' || (state.theme.mode === 'system' && prefersDark);
  const { h, s } = hexToHsl(state.theme.color || '#0061A4');
  const sat = Math.max(25, Math.min(s, 85));
  const root = document.documentElement.style;

  if (isDark) {
    root.setProperty('--md-primary', `hsl(${h}, ${Math.min(sat + 10, 95)}%, 78%)`);
    root.setProperty('--md-on-primary', `hsl(${h}, ${sat}%, 16%)`);
    root.setProperty('--md-primary-container', `hsl(${h}, ${Math.round(sat * 0.7)}%, 26%)`);
    root.setProperty('--md-on-primary-container', `hsl(${h}, 90%, 90%)`);
    root.setProperty('--md-surface', isAmoled ? '#000000' : `hsl(${h}, 14%, 8%)`);
    root.setProperty('--md-surface-container', isAmoled ? '#0B0B0E' : `hsl(${h}, 14%, 13%)`);
    root.setProperty('--md-surface-container-high', isAmoled ? '#16161B' : `hsl(${h}, 14%, 18%)`);
    root.setProperty('--md-on-surface', '#E2E2E6');
    root.setProperty('--md-on-surface-variant', '#C3C7CF');
    root.setProperty('--md-outline', isAmoled ? '#2C2E33' : '#43474E');
  } else {
    root.setProperty('--md-primary', state.theme.color);
    root.setProperty('--md-on-primary', '#FFFFFF');
    root.setProperty('--md-primary-container', `hsl(${h}, ${Math.min(sat + 10, 95)}%, 90%)`);
    root.setProperty('--md-on-primary-container', `hsl(${h}, ${sat}%, 15%)`);
    root.setProperty('--md-surface', `hsl(${h}, 30%, 98%)`);
    root.setProperty('--md-surface-container', `hsl(${h}, 28%, 94%)`);
    root.setProperty('--md-surface-container-high', `hsl(${h}, 26%, 90%)`);
    root.setProperty('--md-on-surface', '#1A1C1E');
    root.setProperty('--md-on-surface-variant', '#43474E');
    root.setProperty('--md-outline', '#C3C7CF');
  }

  document.querySelectorAll('#theme-mode-group .seg-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === state.theme.mode);
  });
  document.querySelectorAll('.swatch').forEach(sw => {
    sw.classList.toggle('active', sw.dataset.color.toLowerCase() === state.theme.color.toLowerCase());
  });
  document.getElementById('color-picker').value = state.theme.color;
  const bgGradEnabled = state.theme.bgGradient !== false;
  document.body.classList.toggle('bg-gradient', bgGradEnabled);
  const bgGradInput = document.getElementById('input-bg-gradient');
  if (bgGradInput) bgGradInput.checked = bgGradEnabled;

  const nativeControls = !!state.theme.nativeControls;
  const videoEl = document.getElementById('video-player');
  const customCtrl = document.getElementById('custom-controls');
  if (videoEl) videoEl.controls = nativeControls;
  if (customCtrl) customCtrl.classList.toggle('hidden', nativeControls);
  const nativeInput = document.getElementById('input-native-controls');
  if (nativeInput) nativeInput.checked = nativeControls;

  const hidePeriod = !!state.theme.hidePeriod;
  document.body.classList.toggle('hide-period', hidePeriod);
  const hidePeriodInput = document.getElementById('input-hide-period');
  if (hidePeriodInput) hidePeriodInput.checked = hidePeriod;

  const hideFileMeta = state.theme.hideFileMeta !== false;
  document.body.classList.toggle('hide-file-meta', hideFileMeta);
  const hideFileMetaInput = document.getElementById('input-hide-file-meta');
  if (hideFileMetaInput) hideFileMetaInput.checked = hideFileMeta;

  const computedPrimary = getComputedStyle(document.documentElement).getPropertyValue('--md-primary').trim();
  const rawFav = (state.theme.color && /^#[0-9a-fA-F]{6}$/.test(state.theme.color))
    ? state.theme.color
    : (computedPrimary || '#0061A4');
  const favColor = encodeURIComponent(rawFav);
  const favLink = document.querySelector('link[rel="icon"]');
  if (favLink) {
    favLink.href = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='18' fill='${favColor}'/%3E%3Ctext x='50%25' y='53%25' dominant-baseline='middle' text-anchor='middle' fill='%23FFFFFF' font-family='Roboto,system-ui,sans-serif' font-size='36' font-weight='800'%3EN%3C/text%3E%3C/svg%3E`;
  }

  const reduceMotion = !!state.theme.reduceMotion;
  document.body.classList.toggle('no-animations', reduceMotion);
  const reduceMotionInput = document.getElementById('input-reduce-motion');
  if (reduceMotionInput) reduceMotionInput.checked = reduceMotion;
  const autoCollapse = state.theme.autoCollapsePanels !== false;
  document.body.classList.toggle('no-auto-collapse', !autoCollapse);
  const autoCollapseInput = document.getElementById('input-auto-collapse-panels');
  if (autoCollapseInput) autoCollapseInput.checked = autoCollapse;

  const lyricsWordInput = document.getElementById('input-lyrics-word-mode');
  if (lyricsWordInput) lyricsWordInput.checked = state.theme.lyricsWordMode !== false;
  const demoModeInput = document.getElementById('input-demo-mode');
  if (demoModeInput) demoModeInput.checked = !!state.theme.forceDemoMode;
  const autoWatchInput = document.getElementById('input-auto-watch-courses');
  if (autoWatchInput) autoWatchInput.checked = state.theme.autoWatchCourses !== false;
  const autoWatchIntInput = document.getElementById('input-auto-watch-interval');
  if (autoWatchIntInput) autoWatchIntInput.value = state.theme.autoWatchCourses === false ? 0 : Math.max(1, Number(state.theme.autoWatchIntervalSec) || 1);
  const autoWatchRow = document.getElementById('auto-watch-interval-row');
  if (autoWatchRow) autoWatchRow.style.opacity = state.theme.autoWatchCourses !== false ? '1' : '0.45';
  const hashInput = document.getElementById('input-match-by-hash');
  if (hashInput) hashInput.checked = !!state.theme.matchByHash;
  const wBold = !!state.theme.wordBold;
  const wItalic = !!state.theme.wordItalic;
  const wPill = state.theme.wordPill !== false;
  document.body.classList.toggle('word-hl-bold', wBold);
  document.body.classList.toggle('word-hl-italic', wItalic);
  document.body.classList.toggle('word-hl-pill', wPill);
  const wMap = { wordBold: wBold, wordItalic: wItalic, wordPill: wPill };
  document.querySelectorAll('#word-highlight-style-toggle .seg-btn').forEach(btn => {
    btn.classList.toggle('active', !!wMap[btn.dataset.wflag]);
  });
  applyPillStyle();

  syncCompactHeaderState();
}

function updateTopBarBrand(showDiscInfo) {
  const iconEl = document.querySelector('.brand-icon');
  const titleEl = document.querySelector('.brand-title');
  const subEl = document.getElementById('course-subtitle');
  if (!titleEl || !subEl) return;
  if (showDiscInfo && currentDiscipline) {
    titleEl.textContent = currentDiscipline.titulo;
    subEl.textContent = currentDiscipline.professora
      ? `Prof(a). ${currentDiscipline.professora}`
      : (currentDiscipline.periodo || 'Pós-Graduação');
    if (iconEl) {
      const firstChar = (currentDiscipline.titulo || 'N').trim().charAt(0).toUpperCase();
      iconEl.textContent = firstChar || 'N';
    }
  } else {
    titleEl.textContent = selectedCourseName || (typeof getAppBrandName === 'function' ? getAppBrandName() : 'Study Vault');
    subEl.textContent = '';
    if (iconEl) iconEl.textContent = (selectedCourseName || 'S').trim().charAt(0).toUpperCase() || 'S';
  }
}

function syncCompactHeaderState() {
  const viewDisc = document.getElementById('view-discipline');
  if (!viewDisc || viewDisc.classList.contains('hidden')) {
    document.body.classList.remove('disc-scrolled');
    updateTopBarBrand(false);
    return;
  }
  updateTopBarBrand(true);
  document.body.classList.toggle('disc-scrolled', viewDisc.classList.contains('is-scrolled'));
}

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

/* ====== HELPERS ====== */
function formatSize(bytes) {
  if (!bytes) return '';
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

function getDisciplineProgress(disc) {
  const total = disc.videos.length;
  if (!total) return { watched: 0, total: 0, pct: 0 };
  const watched = disc.videos.filter(v => state.progress[v.id]?.watched).length;
  return { watched, total, pct: Math.round((watched / total) * 100) };
}

/* ====== RENDER HOME ====== */
function renderHome(filterText = '') {
  const grid = document.getElementById('disciplines-grid');
  grid.innerHTML = '';
  const q = filterText.trim().toLowerCase();

  let totalVideos = 0;
  let totalWatched = 0;

  catalog.disciplinas.forEach(disc => {
    const p = getDisciplineProgress(disc);
    totalVideos += p.total;
    totalWatched += p.watched;

    if (q && !disc.titulo.toLowerCase().includes(q) && !(disc.professora || '').toLowerCase().includes(q)) {
      return;
    }

    const card = document.createElement('div');
    card.className = 'disc-card';
    card.innerHTML = `
      <div>
        <div class="disc-card-top">
          <span class="chip">${disc.videos.length} vídeos • ${disc.pdfs.length} PDFs</span>
          <span class="chip">${p.pct}%</span>
        </div>
        <h3>${disc.titulo}</h3>
        ${disc.professora ? `<div class="prof">Prof(a). ${disc.professora}</div>` : ''}
      </div>
      <div>
        <div class="progress-row">
          <span>${disc.periodo || ''}</span>
          <span>${p.watched}/${p.total} assistidas</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${p.pct}%"></div></div>
      </div>
    `;
    card.addEventListener('click', () => openDiscipline(disc));
    grid.appendChild(card);
  });

  const overallPct = totalVideos ? Math.round((totalWatched / totalVideos) * 100) : 0;
  document.getElementById('overall-stats').textContent =
    `${catalog.disciplinas.length} disciplinas • ${totalWatched} de ${totalVideos} videoaulas concluídas (${overallPct}%)`;
}

/* ====== RENDER DISCIPLINE ====== */
function triggerAnim(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

function openDiscipline(disc, fromPopState = false) {
  currentDiscipline = disc;
  document.getElementById('view-home').classList.add('hidden');
  const viewDisc = document.getElementById('view-discipline');
  viewDisc.classList.remove('hidden');
  triggerAnim(viewDisc, 'view-animate');
  document.getElementById('btn-back').classList.remove('hidden');
  document.getElementById('mobile-bottom-nav')?.classList.remove('hidden');
  if (!fromPopState) {
    history.pushState({ view: 'discipline', pasta: disc.pasta }, '');
  }

  document.getElementById('disc-period').textContent = disc.periodo || 'Disciplina';

  document.getElementById('count-videos').textContent = disc.videos.length;
  document.getElementById('count-modulos').textContent = disc.modulos.length;

  renderVideoList();
  renderModulosList();
  renderPdfs();
  setMobileTab('temas');
  const computedPrimary = getComputedStyle(document.documentElement).getPropertyValue('--md-primary').trim();
  const rawFav = (state.theme.color && /^#[0-9a-fA-F]{6}$/.test(state.theme.color))
    ? state.theme.color
    : (computedPrimary || '#0061A4');
  const favColor = encodeURIComponent(rawFav);
  const favLink = document.querySelector('link[rel="icon"]');
  if (favLink) {
    favLink.href = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='18' fill='${favColor}'/%3E%3Ctext x='50%25' y='53%25' dominant-baseline='middle' text-anchor='middle' fill='%23FFFFFF' font-family='Roboto,system-ui,sans-serif' font-size='36' font-weight='800'%3EN%3C/text%3E%3C/svg%3E`;
  }

  const reduceMotion = !!state.theme.reduceMotion;
  document.body.classList.toggle('no-animations', reduceMotion);
  const reduceMotionInput = document.getElementById('input-reduce-motion');
  if (reduceMotionInput) reduceMotionInput.checked = reduceMotion;
  const autoCollapse = state.theme.autoCollapsePanels !== false;
  document.body.classList.toggle('no-auto-collapse', !autoCollapse);
  const autoCollapseInput = document.getElementById('input-auto-collapse-panels');
  if (autoCollapseInput) autoCollapseInput.checked = autoCollapse;

  const lyricsWordInput = document.getElementById('input-lyrics-word-mode');
  if (lyricsWordInput) lyricsWordInput.checked = state.theme.lyricsWordMode !== false;
  const demoModeInput = document.getElementById('input-demo-mode');
  if (demoModeInput) demoModeInput.checked = !!state.theme.forceDemoMode;
  const autoWatchInput = document.getElementById('input-auto-watch-courses');
  if (autoWatchInput) autoWatchInput.checked = state.theme.autoWatchCourses !== false;
  const autoWatchIntInput = document.getElementById('input-auto-watch-interval');
  if (autoWatchIntInput) autoWatchIntInput.value = state.theme.autoWatchCourses === false ? 0 : Math.max(1, Number(state.theme.autoWatchIntervalSec) || 1);
  const autoWatchRow = document.getElementById('auto-watch-interval-row');
  if (autoWatchRow) autoWatchRow.style.opacity = state.theme.autoWatchCourses !== false ? '1' : '0.45';
  const hashInput = document.getElementById('input-match-by-hash');
  if (hashInput) hashInput.checked = !!state.theme.matchByHash;
  const wBold = !!state.theme.wordBold;
  const wItalic = !!state.theme.wordItalic;
  const wPill = state.theme.wordPill !== false;
  document.body.classList.toggle('word-hl-bold', wBold);
  document.body.classList.toggle('word-hl-italic', wItalic);
  document.body.classList.toggle('word-hl-pill', wPill);
  const wMap = { wordBold: wBold, wordItalic: wItalic, wordPill: wPill };
  document.querySelectorAll('#word-highlight-style-toggle .seg-btn').forEach(btn => {
    btn.classList.toggle('active', !!wMap[btn.dataset.wflag]);
  });
  applyPillStyle();

  syncCompactHeaderState();
  const mnavProva = document.getElementById('mnav-prova');
  if (mnavProva) {
    const hasAval = toArray(disc.avaliacoes).length > 0;
    mnavProva.classList.toggle('hidden', !hasAval);
  }

  if (disc.videos.length > 0) {
    document.getElementById('video-player').classList.remove('hidden');
    document.getElementById('video-empty').classList.add('hidden');
    const firstUnwatched = disc.videos.findIndex(v => !state.progress[v.id]?.watched);
    playVideo(firstUnwatched >= 0 ? firstUnwatched : 0, false);
  } else {
    document.getElementById('video-player').classList.add('hidden');
    document.getElementById('video-empty').classList.remove('hidden');
    document.getElementById('current-lesson-title').textContent = 'Sem vídeos locais nesta disciplina';
    document.getElementById('current-lesson-meta').textContent = 'Confira os PDFs ou a ementa ao lado.';
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function parseLessonDisplay(rawTitle, modName) {
  let text = (rawTitle || '').trim();
  let bloco = '';

  const blocoMatch = text.match(/^(Bloco\s+\d+)(?:\s*[-–:]\s*|\s*$)/i);
  if (blocoMatch) {
    bloco = blocoMatch[1];
    text = text.slice(blocoMatch[0].length).trim();
  }

  text = text.replace(/^Tema\s+\d+\s*[-–:]\s*/i, '').trim();

  if (modName && text.toLowerCase().startsWith((modName + ' - ').toLowerCase())) {
    text = text.slice(modName.length + 3).trim();
  }

  if (!text) {
    text = bloco || rawTitle || 'Aula';
  }

  return { bloco, title: text };
}

function toArray(val) {
  if (Array.isArray(val)) return val.filter(x => x && typeof x === 'object' && Object.keys(x).length > 0);
  if (val && typeof val === 'object' && Object.keys(val).length > 0) return [val];
  return [];
}

function renderVideoList() {
  const list = document.getElementById('list-videos');
  list.innerHTML = '';
  const videos = toArray(currentDiscipline.videos);
  const modPdfs = toArray(currentDiscipline.modulePdfs);
  if (!videos.length && !modPdfs.length) {
    list.innerHTML = `<div class="lesson-item muted"><div class="lesson-item-title">Nenhum vídeo .mp4 na pasta</div></div>`;
    return;
  }

  const groups = new Map();
  videos.forEach((vid, idx) => {
    const mod = vid.modulo || 'Aulas';
    if (!groups.has(mod)) groups.set(mod, { media: [], pdfs: [] });
    groups.get(mod).media.push({ vid, idx });
  });
  modPdfs.forEach(pdf => {
    const mod = pdf.modulo || 'Materiais';
    if (!groups.has(mod)) groups.set(mod, { media: [], pdfs: [] });
    groups.get(mod).pdfs.push(pdf);
  });

  groups.forEach(({ media, pdfs }, modName) => {
    const groupEl = document.createElement('div');
    groupEl.className = 'module-group';

    const header = document.createElement('div');
    header.className = 'module-header';
    header.textContent = modName;
    groupEl.appendChild(header);

    media.forEach(({ vid, idx }) => {
      const prog = state.progress[vid.id] || {};
      const btn = document.createElement('button');
      btn.className = `lesson-item ${idx === currentVideoIndex ? 'active' : ''}`;
      const isAudio = vid.tipo === 'audio';
      const { bloco, title } = parseLessonDisplay(vid.titulo, modName);
      const pillHtml = isAudio
        ? `<span class="bloco-pill audio-pill">🎧 Podcast</span>`
        : (bloco ? `<span class="bloco-pill">${bloco}</span>` : '');
      const durSec = prog.duration ? prog.duration : (vid.duracao ? Math.max(1, vid.duracao - 1) : 0);
      const durText = durSec ? fmtTime(durSec) : '';
      const sizeText = formatSize(vid.tamanho);
      const sepText = durText && sizeText ? ' • ' : '';
      btn.innerHTML = `
        <div class="lesson-item-body">
          ${pillHtml}
          <div class="lesson-item-title">${title}</div>
          <div class="lesson-item-sub"><span class="lesson-dur">${durText}</span><span class="lesson-size">${sepText}${sizeText}</span></div>
        </div>
        <span class="status-dot">${prog.watched ? '✓' : (isAudio ? '♪' : '▶')}</span>
      `;
      btn.addEventListener('click', () => playVideo(idx, true));
      groupEl.appendChild(btn);
    });

    pdfs.forEach(pdf => {
      const a = document.createElement('a');
      a.className = 'lesson-item lesson-pdf-item';
      a.href = pdf.url;
      a.target = '_blank';
      a.rel = 'noopener';
      a.innerHTML = `
        <div class="lesson-item-body">
          <span class="bloco-pill pdf-pill">📄 PDF</span>
          <div class="lesson-item-title">${pdf.titulo}</div>
          <div class="lesson-item-sub">${formatSize(pdf.tamanho)}</div>
        </div>
        <span class="status-dot">↗</span>
      `;
      groupEl.appendChild(a);
    });

    list.appendChild(groupEl);
  });
}

function renderModulosList() {
  const list = document.getElementById('list-modulos');
  list.innerHTML = '';
  currentDiscipline.modulos.forEach(mod => {
    const item = document.createElement('div');
    item.className = 'lesson-item muted';
    item.innerHTML = `
      <div>
        <div class="lesson-item-title">${mod.titulo}</div>
        <div class="lesson-item-sub">Tópico da ementa (pode incluir conteúdo interativo online)</div>
      </div>
    `;
    list.appendChild(item);
  });
}

function renderPdfs() {
  const avalGrid = document.getElementById('avaliacao-grid');
  const avalSec = document.getElementById('avaliacao-section');
  avalGrid.innerHTML = '';
  const avals = currentDiscipline.avaliacoes || [];
  if (!avals.length) {
    avalSec.classList.add('hidden');
  } else {
    avalSec.classList.remove('hidden');
    avals.forEach(pdf => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pdf-card';
      btn.style.border = 'none';
      btn.style.cursor = 'pointer';
      btn.style.textAlign = 'left';
      const sizeTxt = (!state.theme.forceDemoMode && pdf.tamanho && pdf.hasMedia !== false) ? ` (${formatSize(pdf.tamanho)})` : '';
      btn.innerHTML = `
        <div class="pdf-icon">QUIZ</div>
        <div>
          <div class="pdf-title">${pdf.titulo}</div>
          <div class="pdf-size">Abrir Quiz / PDF${sizeTxt}</div>
        </div>
      `;
      btn.addEventListener('click', () => openQuizModal(pdf));
      avalGrid.appendChild(btn);
    });
  }

  const grid = document.getElementById('pdfs-grid');
  const sec = document.getElementById('pdfs-section');
  grid.innerHTML = '';
  if (!currentDiscipline.pdfs.length) {
    sec.classList.add('hidden');
    return;
  }
  sec.classList.remove('hidden');
  currentDiscipline.pdfs.forEach(pdf => {
    const a = document.createElement('a');
    a.className = 'pdf-card';
    a.href = pdf.url;
    a.target = '_blank';
    a.rel = 'noopener';
    a.innerHTML = `
      <div class="pdf-icon">PDF</div>
      <div>
        <div class="pdf-title">${pdf.titulo}</div>
        <div class="pdf-size">${formatSize(pdf.tamanho)}</div>
      </div>
    `;
    grid.appendChild(a);
  });
}

function makeLetterArtworkDataUrl(letter) {
  try {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const cs = getComputedStyle(document.documentElement);
    const bg = cs.getPropertyValue('--md-primary').trim() || '#0061A4';
    const fg = cs.getPropertyValue('--md-on-primary').trim() || '#FFFFFF';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = fg;
    ctx.font = 'bold 136px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 128, 134);
    return c.toDataURL('image/png');
  } catch (e) {
    return null;
  }
}

function captureVideoFrameDataUrl(videoEl) {
  try {
    if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth || !videoEl.videoHeight) return null;
    const c = document.createElement('canvas');
    const w = 320;
    const h = Math.round((videoEl.videoHeight / videoEl.videoWidth) * w) || 180;
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.drawImage(videoEl, 0, 0, w, h);
    // Check if frame is mostly black (e.g. hardware decoder or fade-in)
    const sample = ctx.getImageData(Math.floor(w * 0.25), Math.floor(h * 0.25), Math.floor(w * 0.5), Math.floor(h * 0.5)).data;
    let sum = 0;
    for (let i = 0; i < sample.length; i += 16) {
      sum += sample[i] + sample[i + 1] + sample[i + 2];
    }
    if (sum / (sample.length / 16) < 18) return null;
    return c.toDataURL('image/png');
  } catch (e) {
    return null;
  }
}

function updateMediaSessionMeta(vid, artworkUrl) {
  if (!('mediaSession' in navigator) || !vid || !currentDiscipline) return;
  try {
    const firstChar = (currentDiscipline.titulo || 'N').trim().charAt(0).toUpperCase() || 'N';
    const art = artworkUrl || makeLetterArtworkDataUrl(firstChar);
    navigator.mediaSession.metadata = new MediaMetadata({
      title: vid.titulo,
      artist: currentDiscipline.titulo,
      album: currentDiscipline.professora || 'Neuropsicopedagogia',
      artwork: art ? [{ src: art, sizes: artworkUrl ? '320x180' : '256x256', type: artworkUrl ? 'image/jpeg' : 'image/png' }] : []
    });
  } catch (e) {}
}

function findPodcastTranscript(vid) {
  if (!currentDiscipline) return null;
  const pdfs = toArray(currentDiscipline.pdfs);
  const mod = (vid.modulo || '').toLowerCase();
  const title = (vid.titulo || '').toLowerCase();
  const numMatch = (mod + ' ' + title).match(/(?:tema|podcast)\s*0*(\d+)/i);
  const num = numMatch ? numMatch[1].padStart(2, '0') : null;

  return pdfs.find(p => {
    const pt = (p.titulo || '').toLowerCase();
    if (!pt.includes('podcast') && !pt.includes('audiodescri') && !pt.includes('transcri')) return false;
    if (num) return pt.includes(`tema ${num}`) || pt.includes(`tema ${parseInt(num, 10)}`) || pt.includes(`podcast ${num}`);
    return true;
  }) || null;
}

let restartToastTimer = null;
let restartRemainingMs = 0;
let restartStartedAt = 0;

function hideRestartToast(animate = false) {
  if (restartToastTimer) {
    clearTimeout(restartToastTimer);
    restartToastTimer = null;
  }
  restartRemainingMs = 0;
  restartStartedAt = 0;
  const btn = document.getElementById('btn-restart-video');
  if (btn) {
    if (animate && !btn.classList.contains('hidden')) {
      btn.classList.add('toast-hiding');
      setTimeout(() => {
        btn.classList.add('hidden');
        btn.classList.remove('toast-hiding');
      }, 260);
    } else {
      btn.classList.add('hidden');
      btn.classList.remove('toast-hiding');
    }
  }
  document.getElementById('video-pause-overlay')?.classList.add('hidden');
}

function resumeRestartToastTimer() {
  const btn = document.getElementById('btn-restart-video');
  if (!btn || btn.classList.contains('hidden') || restartRemainingMs <= 0) return;
  if (restartToastTimer) clearTimeout(restartToastTimer);
  restartStartedAt = Date.now();
  restartToastTimer = setTimeout(() => {
    hideRestartToast(true);
  }, restartRemainingMs);
}

function pauseRestartToastTimer() {
  if (!restartToastTimer) return;
  clearTimeout(restartToastTimer);
  restartToastTimer = null;
  restartRemainingMs = Math.max(0, restartRemainingMs - (Date.now() - restartStartedAt));
}

function getControlsHideMs() {
  return ((state.theme.controlsHideSec ?? 6) * 1000);
}
function getRestartToastMs() {
  return ((state.theme.restartToastSec ?? 8) * 1000);
}

function showRestartToast() {
  hideRestartToast(false);
  const viewDisc = document.getElementById('view-discipline');
  if (viewDisc && viewDisc.classList.contains('is-scrolled')) return;
  const shell = document.getElementById('video-shell');
  const ctrl = document.getElementById('custom-controls');
  if (shell && ctrl) {
    const h = ctrl.offsetHeight || 64;
    const gap = window.innerWidth <= 640 ? 10 : 14;
    shell.style.setProperty('--controls-offset', `${h + gap + 8}px`);
  }
  const btn = document.getElementById('btn-restart-video');
  if (!btn) return;
  restartRemainingMs = getRestartToastMs();
  btn.classList.add('toast-hiding');
  btn.classList.remove('hidden');
  requestAnimationFrame(() => btn.classList.remove('toast-hiding'));
  const isAudio = shell?.classList.contains('is-audio');
  const activeMedia = isAudio ? audioPlayer : player;
  if (activeMedia && !activeMedia.paused) {
    resumeRestartToastTimer();
  }
}

const demoSim = { active: false, isAudio: false, playing: false, time: 0, duration: 0, timer: null, lastTick: 0 };
function demoSimStop() {
  if (demoSim.timer) { clearInterval(demoSim.timer); demoSim.timer = null; }
  demoSim.active = false;
  demoSim.playing = false;
  document.getElementById('audio-wave')?.classList.remove('playing');
}
function demoSimSyncUI() {
  if (!demoSim.active) return;
  const dur = Math.max(1, demoSim.duration || 1);
  const pct = Math.min(100, Math.max(0, (demoSim.time / dur) * 100));
  if (demoSim.isAudio) {
    if (acSeek) acSeek.value = pct;
    if (acCur) acCur.textContent = fmtTime(demoSim.time);
    if (acDur) acDur.textContent = fmtTime(dur);
    if (acPlay) acPlay.textContent = demoSim.playing ? '⏸' : '▶';
    document.getElementById('audio-wave')?.classList.toggle('playing', demoSim.playing);
    if (typeof updateAudioLyricsAt === 'function') updateAudioLyricsAt(demoSim.time);
  } else {
    if (ctrlSeek) {
      ctrlSeek.value = pct;
      ctrlSeek.style.setProperty('--seek-pct', `${pct}%`);
    }
    if (ctrlTime) ctrlTime.textContent = `${fmtTime(demoSim.time)} / ${fmtTime(dur)}`;
    if (ctrlPlay) ctrlPlay.innerHTML = demoSim.playing ? ICONS.pause : ICONS.play;
    updateVideoCaptionAt(demoSim.time);
  }
}
function demoSimSetPlaying(play) {
  if (!demoSim.active) return;
  demoSim.playing = !!play;
  if (demoSim.timer) { clearInterval(demoSim.timer); demoSim.timer = null; }
  if (demoSim.playing) {
    demoSim.lastTick = performance.now();
    demoSim.timer = setInterval(() => {
      if (!demoSim.active || !demoSim.playing) return;
      const now = performance.now();
      const dt = (now - demoSim.lastTick) / 1000;
      demoSim.lastTick = now;
      demoSim.time += dt * (currentPlaybackRate || 1);
      if (demoSim.time >= demoSim.duration) {
        demoSim.time = demoSim.duration;
        demoSimSetPlaying(false);
      }
      demoSimSyncUI();
    }, 100);
  }
  demoSimSyncUI();
}
function demoSimSeek(t, autoPlay = false) {
  if (!demoSim.active) return;
  demoSim.time = Math.max(0, Math.min(demoSim.duration || 1, t));
  if (autoPlay) demoSimSetPlaying(true);
  else demoSimSyncUI();
}

function playVideo(idx, autoStart) {
  if (!currentDiscipline || idx < 0 || idx >= currentDiscipline.videos.length) return;
  demoSimStop();
  hideRestartToast();
  currentVideoIndex = idx;
  const vid = currentDiscipline.videos[idx];
  const isAudio = vid.tipo === 'audio';
  const videoEl = document.getElementById('video-player');
  const audioEl = document.getElementById('audio-player');
  const audioShell = document.getElementById('audio-player-shell');
  const videoShell = document.getElementById('video-shell');
  const prog = state.progress[vid.id] || {};
  const speed = currentPlaybackRate;

  if (typeof undockMiniPlayer === 'function') undockMiniPlayer(false);
  const btnDlLesson = document.getElementById('btn-download-lesson');
  const videoEmptyEl = document.getElementById('video-empty');
  const noMedia = !!state.theme.forceDemoMode || vid.hasMedia === false || !vid.url;
  if (btnDlLesson) btnDlLesson.classList.toggle('hidden', noMedia);

  if (noMedia) {
    setupVideoCaptions(vid);
    videoEl.pause();
    videoEl.removeAttribute('src');
    videoEl.classList.add('hidden');
    audioEl.pause();
    audioEl.removeAttribute('src');

    demoSim.active = true;
    demoSim.isAudio = isAudio;
    demoSim.time = 0;
    demoSim.duration = vid.duracao || 300;
    demoSim.playing = false;

    if (isAudio) {
      videoEmptyEl?.classList.add('hidden');
      videoShell.classList.add('is-audio');
      audioShell.classList.remove('hidden');
      document.getElementById('audio-title').textContent = vid.titulo || 'Podcast';
      document.getElementById('audio-subtitle').textContent = `${currentDiscipline?.titulo || ''} • Modo Demonstração (sem áudio local)`;
      document.getElementById('audio-transcript-btn')?.classList.add('hidden');
      const ac = document.getElementById('custom-audio-controls');
      if (ac) { ac.style.opacity = ''; ac.style.pointerEvents = ''; }
      const lyricsBox = document.getElementById('audio-lyrics-box');
      const renderDemoLyrics = (tr) => {
        if (!lyricsBox) return;
        if (tr && Array.isArray(tr.cues) && tr.cues.length) {
          const lastEnd = tr.cues[tr.cues.length - 1]?.end || tr.cues[tr.cues.length - 1]?.start || 0;
          if (!vid.duracao && lastEnd > 10) demoSim.duration = Math.ceil(lastEnd + 2);
          activeLyricsMeta = { mode: 'cues', cues: tr.cues, wordMode: state.theme.lyricsWordMode !== false, lastIdx: -1, lastWordIdx: -1 };
          lyricsBox.innerHTML = tr.cues.map((c, i) => `<div class="lyric-line" data-lidx="${i}">${c.text}</div>`).join('');
          lyricsBox.querySelectorAll('.lyric-line').forEach(el => {
            el.addEventListener('click', () => {
              const li = parseInt(el.dataset.lidx, 10);
              if (tr.cues[li]) demoSimSeek(tr.cues[li].start, true);
            });
          });
          lyricsBox.classList.remove('hidden');
          demoSimSyncUI();
        } else {
          activeLyricsMeta = null;
          lyricsBox.innerHTML = '';
          lyricsBox.classList.add('hidden');
        }
      };
      const trData = transcricoesDb[vid.id];
      if (trData === undefined) {
        fetchLessonTranscription(vid).then(loaded => {
          if (currentDiscipline?.videos[currentVideoIndex]?.id === vid.id) renderDemoLyrics(loaded);
        });
      } else {
        renderDemoLyrics(trData);
      }
      demoSimSyncUI();
    } else {
      audioShell.classList.add('hidden');
      videoShell.classList.remove('is-audio');
      videoShell.classList.add('controls-visible');
      if (videoEmptyEl) {
        videoEmptyEl.innerHTML = '<span>📖 Modo Demonstração (sem mídia local) — dê <strong>Play ▶</strong> ou clique na <strong>Transcrição</strong> para simular.</span>';
        videoEmptyEl.classList.remove('hidden');
      }
      demoSimSyncUI();
    }

    if (typeof setupLessonSummary === 'function') setupLessonSummary(vid);
    if (lessonSummaryPanel && resolveSummaryByKeyOrHash(vid.id, vid.hash)?.resumo) {
      lessonSummaryPanel.classList.remove('hidden', 'is-closing');
      btnToggleSummary?.classList.add('active-toggle');
    }
  } else if (isAudio) {
    const ac = document.getElementById('custom-audio-controls');
    if (ac) { ac.style.opacity = ''; ac.style.pointerEvents = ''; }
    setupVideoCaptions(null);
    videoEl.pause();
    videoEl.removeAttribute('src');
    videoEl.classList.add('hidden');
    audioShell.classList.remove('hidden');
    videoShell.classList.add('is-audio');

    document.getElementById('audio-title').textContent = vid.titulo;
    document.getElementById('audio-subtitle').textContent =
      `${currentDiscipline.titulo}${currentDiscipline.professora ? ' • Prof(a). ' + currentDiscipline.professora : ''}`;

    const transcriptBtn = document.getElementById('audio-transcript-btn');
    const transcriptPdf = findPodcastTranscript(vid);
    if (transcriptPdf) {
      transcriptBtn.href = transcriptPdf.url;
      transcriptBtn.textContent = `📄 ${transcriptPdf.titulo}`;
      transcriptBtn.classList.remove('hidden');
    } else {
      transcriptBtn.classList.add('hidden');
    }

    const lyricsBox = document.getElementById('audio-lyrics-box');
    const trData = transcricoesDb[vid.id];
    if (trData === undefined) {
      fetchLessonTranscription(vid).then(loaded => {
        if (loaded && currentDiscipline?.videos[currentVideoIndex]?.id === vid.id) {
          const curT = audioEl.currentTime;
          const wasPlaying = !audioEl.paused;
          playVideo(currentVideoIndex, wasPlaying);
          if (curT > 0) audioEl.currentTime = curT;
        }
      });
    }
    activeLyricsMeta = null;
    if (lyricsBox) {
      if (trData && Array.isArray(trData.cues) && trData.cues.length) {
        const wordMode = state.theme.lyricsWordMode !== false;
        lyricsBox.innerHTML = trData.cues.map((c, i) => {
          if (wordMode && Array.isArray(c.words) && c.words.length) {
            const spans = c.words.map((w, wi) =>
              `<span class="lyric-word" data-wstart="${w.s}" data-widx="${wi}">${w.w}</span>`
            ).join(' ');
            return `<div class="lyric-line" data-lidx="${i}">${spans}</div>`;
          }
          return `<div class="lyric-line" data-lidx="${i}">${c.text}</div>`;
        }).join('');
        lyricsBox.classList.remove('hidden');
        activeLyricsMeta = {
          mode: 'cues',
          wordMode,
          cues: trData.cues,
          lastIdx: -1,
          lastWordIdx: -1
        };
        if (wordMode) {
          lyricsBox.querySelectorAll('.lyric-word').forEach(el => {
            el.addEventListener('click', e => {
              e.stopPropagation();
              const ws = parseFloat(el.dataset.wstart);
              if (!isNaN(ws)) {
                audioEl.currentTime = ws;
                audioEl.play().catch(() => {});
              }
            });
          });
        }
        lyricsBox.querySelectorAll('.lyric-line').forEach(el => {
          el.addEventListener('click', () => {
            const idxL = parseInt(el.dataset.lidx, 10);
            if (!activeLyricsMeta || !activeLyricsMeta.cues[idxL]) return;
            audioEl.currentTime = activeLyricsMeta.cues[idxL].start;
            audioEl.play().catch(() => {});
          });
        });
      } else if (trData && Array.isArray(trData.paragrafos) && trData.paragrafos.length) {
        lyricsBox.innerHTML = trData.paragrafos
          .map((txt, i) => `<div class="lyric-line" data-lidx="${i}">${txt}</div>`)
          .join('');
        lyricsBox.classList.remove('hidden');
        const weights = trData.paragrafos.map(p => Math.max(10, p.length));
        const totalW = weights.reduce((a, b) => a + b, 0);
        let acc = 0;
        const ranges = weights.map(w => {
          const startRatio = acc / totalW;
          acc += w;
          return { startRatio, endRatio: acc / totalW };
        });
        activeLyricsMeta = {
          mode: 'ratios',
          startOffset: trData.startOffset || 0,
          endOffset: trData.endOffset || 0,
          ranges,
          lastIdx: -1
        };
        lyricsBox.querySelectorAll('.lyric-line').forEach(el => {
          el.addEventListener('click', () => {
            const idxL = parseInt(el.dataset.lidx, 10);
            if (!audioEl.duration || !activeLyricsMeta) return;
            const usable = Math.max(1, audioEl.duration - activeLyricsMeta.startOffset - activeLyricsMeta.endOffset);
            audioEl.currentTime = activeLyricsMeta.startOffset + activeLyricsMeta.ranges[idxL].startRatio * usable;
            audioEl.play().catch(() => {});
          });
        });
      } else {
        lyricsBox.innerHTML = '';
        lyricsBox.classList.add('hidden');
      }
    }

    audioEl.onloadedmetadata = () => {
      if (prog.time && prog.time > 3 && prog.time < audioEl.duration - 5) {
        audioEl.currentTime = prog.time;
        showRestartToast();
      }
      if (autoStart) audioEl.play().catch(() => {});
    };
    audioEl.src = vid.url;
    audioEl.muted = false;
    if (audioEl.volume === 0) audioEl.volume = 1;
    audioEl.playbackRate = speed;
    audioEl.load();
    if (autoStart) audioEl.play().catch(() => {});
  } else {
    videoEmptyEl?.classList.add('hidden');
    audioEl.pause();
    audioEl.removeAttribute('src');
    audioShell.classList.add('hidden');
    videoShell.classList.remove('is-audio');
    videoEl.classList.remove('hidden');

    videoEl.onloadedmetadata = () => {
      if (prog.time && prog.time > 3 && prog.time < videoEl.duration - 5) {
        videoEl.currentTime = prog.time;
        showRestartToast();
      }
      if (autoStart) videoEl.play().catch(() => {});
    };
    const tryCaptureFrame = () => {
      const frameUrl = captureVideoFrameDataUrl(videoEl);
      if (frameUrl) updateMediaSessionMeta(vid, frameUrl);
    };
    videoEl.onseeked = tryCaptureFrame;
    videoEl.onplaying = () => {
      setTimeout(() => {
        if (!videoEl.paused && !videoEl.classList.contains('hidden')) tryCaptureFrame();
      }, 1500);
    };
    videoEl.src = vid.url;
    videoEl.playbackRate = speed;
    videoEl.load();
    if (autoStart) videoEl.play().catch(() => {});

    const knownDur = prog.duration ? prog.duration : (vid.duracao ? Math.max(1, vid.duracao - 1) : 0);
    const knownPos = (prog.time && prog.time > 3 && (!knownDur || prog.time < knownDur - 5)) ? prog.time : 0;
    if (ctrlTime) ctrlTime.textContent = `${fmtTime(knownPos)} / ${fmtTime(knownDur)}`;
    if (ctrlSeek) ctrlSeek.value = knownDur ? (knownPos / knownDur) * 100 : 0;

    setupVideoCaptions(vid);
  }

  updateMediaSessionMeta(vid, null);
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.setActionHandler('play', () => {
        (isAudio ? audioEl : videoEl).play().catch(() => {});
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        (isAudio ? audioEl : videoEl).pause();
      });
      navigator.mediaSession.setActionHandler('previoustrack', currentVideoIndex > 0
        ? () => playVideo(currentVideoIndex - 1, true)
        : null);
      navigator.mediaSession.setActionHandler('nexttrack', currentVideoIndex < currentDiscipline.videos.length - 1
        ? () => playVideo(currentVideoIndex + 1, true)
        : null);
    } catch (e) {}
  }

  if (typeof setupLessonSummary === 'function') setupLessonSummary(vid);
  document.getElementById('current-lesson-title').textContent = vid.titulo;
  document.getElementById('current-lesson-meta').textContent = `${vid.arquivo} • ${formatSize(vid.tamanho)}`;
  triggerAnim(videoShell, 'lesson-swap-anim');
  triggerAnim(document.getElementById('current-lesson-title'), 'view-animate');
  document.getElementById('btn-prev').disabled = idx === 0;
  document.getElementById('btn-next').disabled = idx === currentDiscipline.videos.length - 1;

  const btnPip = document.getElementById('btn-pip');
  if (btnPip) {
    btnPip.disabled = isAudio;
  }

  updateWatchedBtn();
  renderVideoList();
  if (typeof syncRouteHash === 'function') syncRouteHash();
}

function updateWatchedBtn() {
  const vid = currentDiscipline?.videos[currentVideoIndex];
  if (!vid) return;
  const watched = !!state.progress[vid.id]?.watched;
  const btn = document.getElementById('btn-watched');
  if (!btn) return;
  btn.classList.toggle('watched-active', watched);
  btn.title = watched ? 'Aula concluída (clique para desmarcar)' : 'Marcar como concluída';
  btn.setAttribute('aria-label', btn.title);
  btn.innerHTML = watched
    ? '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>'
    : '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M16.59 7.58L10 14.17l-3.59-3.58L5 12l5 5 8-8zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8z"/></svg>';
}

/* ====== EVENTS ====== */
const player = document.getElementById('video-player');
const audioPlayer = document.getElementById('audio-player');

function saveCurrentTime(el) {
  const vid = currentDiscipline?.videos[currentVideoIndex];
  if (!vid || !el || !el.duration || isNaN(el.currentTime)) return;
  const cur = Math.floor(el.currentTime);
  const dur = Math.floor(el.duration);
  state.progress[vid.id] = { ...(state.progress[vid.id] || {}), time: cur, duration: dur };
  saveProgress();
}

function bindMediaEvents(el) {
  let lastSaved = -1;
  el.addEventListener('loadedmetadata', () => {
    const vid = currentDiscipline?.videos[currentVideoIndex];
    if (vid && el.duration && isFinite(el.duration)) {
      const dur = Math.floor(el.duration);
      if (state.progress[vid.id]?.duration !== dur) {
        state.progress[vid.id] = { ...(state.progress[vid.id] || {}), duration: dur };
        saveProgress();
        renderVideoList();
      }
    }
  });
  el.addEventListener('timeupdate', () => {
    const cur = Math.floor(el.currentTime);
    if (Math.abs(cur - lastSaved) >= 2) {
      lastSaved = cur;
      saveCurrentTime(el);
    }
  });
  el.addEventListener('pause', () => saveCurrentTime(el));
  el.addEventListener('seeked', () => saveCurrentTime(el));

  el.addEventListener('ended', () => {
    const vid = currentDiscipline?.videos[currentVideoIndex];
    if (vid) {
      state.progress[vid.id] = { watched: true, time: 0 };
      saveProgress();
      updateWatchedBtn();
      renderVideoList();
    }
    if (document.getElementById('autoplay-check').checked && currentVideoIndex < currentDiscipline.videos.length - 1) {
      playVideo(currentVideoIndex + 1, true);
    }
  });
}

window.addEventListener('beforeunload', () => {
  saveCurrentTime(player);
  saveCurrentTime(audioPlayer);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    saveCurrentTime(player);
    saveCurrentTime(audioPlayer);
  }
});

bindMediaEvents(player);
bindMediaEvents(audioPlayer);

const pauseOverlay = document.getElementById('video-pause-overlay');
if (pauseOverlay) {
  player.addEventListener('pause', () => {
    if (!player.ended && player.currentTime > 0 && !player.classList.contains('hidden')) {
      pauseOverlay.classList.remove('hidden');
    }
  });
  player.addEventListener('play', () => pauseOverlay.classList.add('hidden'));
  player.addEventListener('ended', () => pauseOverlay.classList.add('hidden'));
  pauseOverlay.addEventListener('click', () => {
    player.play().catch(() => {});
  });
}

let currentPlaybackRate = 1;

const ICONS = {
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.14v14l11-7-11-7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>',
  volOn: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>',
  volOff: '<svg viewBox="0 0 24 24"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>',
  fsEnter: '<svg viewBox="0 0 24 24"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>',
  fsExit: '<svg viewBox="0 0 24 24"><path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"/></svg>'
};

const btnFullscreen = document.getElementById('btn-fullscreen');
const videoShellEl = document.getElementById('video-shell');
if (btnFullscreen && videoShellEl) {
  btnFullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (videoShellEl.requestFullscreen) {
        await videoShellEl.requestFullscreen();
      } else if (videoShellEl.webkitRequestFullscreen) {
        videoShellEl.webkitRequestFullscreen();
      } else if (player.webkitEnterFullscreen) {
        player.webkitEnterFullscreen();
      }
    } catch (e) {}
  });
  document.addEventListener('fullscreenchange', () => {
    const isFs = !!document.fullscreenElement;
    btnFullscreen.innerHTML = isFs ? ICONS.fsExit : ICONS.fsEnter;
    const fsKey = isFs ? 'Sair da tela cheia' : 'Tela cheia';
    const fsLbl = window.portalI18n ? window.portalI18n.t(fsKey) : fsKey;
    btnFullscreen.dataset.i18nTitle = fsKey;
    btnFullscreen.title = fsLbl;
    btnFullscreen.setAttribute('aria-label', fsLbl);
    revealControls();
  });
}

/* CUSTOM VIDEO CONTROLS */
function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

const ctrlPlay = document.getElementById('ctrl-play');
const ctrlMute = document.getElementById('ctrl-mute');
const ctrlVol = document.getElementById('ctrl-vol');
const ctrlSeek = document.getElementById('ctrl-seek');
const ctrlTime = document.getElementById('ctrl-time');
const btnAutoplay = document.getElementById('btn-autoplay');
const autoplayCheck = document.getElementById('autoplay-check');
const btnSpeed = document.getElementById('btn-speed');
const speedMenu = document.getElementById('speed-menu');

if (btnAutoplay && autoplayCheck) {
  btnAutoplay.addEventListener('click', () => {
    autoplayCheck.checked = !autoplayCheck.checked;
    btnAutoplay.classList.toggle('active-toggle', autoplayCheck.checked);
    btnAutoplay.title = autoplayCheck.checked ? 'Auto-play: Ligado' : 'Auto-play: Desligado';
  });
}

if (btnSpeed && speedMenu) {
  btnSpeed.addEventListener('click', e => {
    e.stopPropagation();
    aspectMenu?.classList.add('hidden');
    speedMenu.classList.toggle('hidden');
  });
  speedMenu.querySelectorAll('.speed-opt').forEach(opt => {
    opt.addEventListener('click', () => {
      const rate = parseFloat(opt.dataset.rate);
      currentPlaybackRate = rate;
      player.playbackRate = rate;
      audioPlayer.playbackRate = rate;
      speedMenu.querySelectorAll('.speed-opt').forEach(o => o.classList.toggle('active', o === opt));
      btnSpeed.classList.toggle('active-toggle', rate !== 1);
      const spKey = `Velocidade: ${rate}x`;
      btnSpeed.dataset.i18nTitle = spKey;
      btnSpeed.title = window.portalI18n ? window.portalI18n.t(spKey) : spKey;
      speedMenu.classList.add('hidden');
    });
  });
  document.addEventListener('click', () => speedMenu.classList.add('hidden'));
}

const btnAspect = document.getElementById('btn-aspect');
const aspectMenu = document.getElementById('aspect-menu');
const ASPECT_LABELS = { contain: 'Original', cover: 'Expandido', fill: 'Esticado' };

function setAspectMode(mode) {
  if (!videoShellEl) return;
  videoShellEl.classList.remove('aspect-contain', 'aspect-cover', 'aspect-fill');
  videoShellEl.classList.add(`aspect-${mode}`);
  if (aspectMenu) {
    aspectMenu.querySelectorAll('.aspect-opt').forEach(o => o.classList.toggle('active', o.dataset.aspect === mode));
  }
  if (btnAspect) {
    btnAspect.classList.toggle('active-toggle', mode !== 'contain');
    const rawKey = `Proporção: ${ASPECT_LABELS[mode] || 'Original'}`;
    btnAspect.dataset.i18nTitle = rawKey;
    btnAspect.title = window.portalI18n ? window.portalI18n.t(rawKey) : rawKey;
  }
}

if (btnAspect && aspectMenu) {
  btnAspect.addEventListener('click', e => {
    e.stopPropagation();
    speedMenu?.classList.add('hidden');
    aspectMenu.classList.toggle('hidden');
  });
  aspectMenu.querySelectorAll('.aspect-opt').forEach(opt => {
    opt.addEventListener('click', () => {
      setAspectMode(opt.dataset.aspect);
      aspectMenu.classList.add('hidden');
    });
  });
  document.addEventListener('click', () => aspectMenu.classList.add('hidden'));
}

// Pinch-to-zoom gesture on mobile to toggle Original <-> Expandido
let pinchStartDist = null;
videoShellEl?.addEventListener('touchstart', e => {
  if (e.touches.length === 2 && !videoShellEl.classList.contains('is-audio')) {
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    pinchStartDist = Math.hypot(dx, dy);
  }
}, { passive: true });

videoShellEl?.addEventListener('touchmove', e => {
  if (pinchStartDist !== null && e.touches.length === 2) {
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const dist = Math.hypot(dx, dy);
    const diff = dist - pinchStartDist;
    if (diff > 32) {
      setAspectMode('cover');
      pinchStartDist = dist;
    } else if (diff < -32) {
      setAspectMode('contain');
      pinchStartDist = dist;
    }
  }
}, { passive: true });

videoShellEl?.addEventListener('touchend', e => {
  if (e.touches.length < 2) pinchStartDist = null;
}, { passive: true });

let controlsHideTimer = null;
let controlsShownAt = 0;
function revealControls() {
  if (!videoShellEl) return;
  const wasVisible = videoShellEl.classList.contains('controls-visible');
  videoShellEl.classList.add('controls-visible');
  if (!wasVisible) {
    controlsShownAt = Date.now();
  }
  if (controlsHideTimer) clearTimeout(controlsHideTimer);
  if (!player.paused || !!document.fullscreenElement) {
    controlsHideTimer = setTimeout(() => {
      videoShellEl.classList.remove('controls-visible');
    }, getControlsHideMs());
  }
}

function togglePlayVideo() {
  if (demoSim.active && !demoSim.isAudio) {
    demoSimSetPlaying(!demoSim.playing);
    return;
  }
  if (player.paused) player.play().catch(() => {});
  else player.pause();
}

if (ctrlPlay) {
  ctrlPlay.addEventListener('click', togglePlayVideo);

  let clickTimer = null;
  let seekToastTimer = null;
  function showSeekFeedback(side, label) {
    if (!videoShellEl) return;
    let el = videoShellEl.querySelector('.seek-feedback-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'seek-feedback-toast';
      videoShellEl.appendChild(el);
    }
    el.className = `seek-feedback-toast ${side}`;
    el.textContent = label;
    if (seekToastTimer) clearTimeout(seekToastTimer);
    seekToastTimer = setTimeout(() => el.remove(), 650);
  }

  player.addEventListener('click', e => {
    if (clickTimer) {
      clearTimeout(clickTimer);
      clickTimer = null;
      const rect = player.getBoundingClientRect();
      const relX = rect.width ? (e.clientX - rect.left) / rect.width : 0.5;
      if (relX < 0.32) {
        player.currentTime = Math.max(0, player.currentTime - 10);
        showSeekFeedback('left', '↺ 10s');
      } else if (relX > 0.68) {
        const dur = player.duration || 0;
        player.currentTime = dur ? Math.min(dur, player.currentTime + 10) : player.currentTime + 10;
        showSeekFeedback('right', '10s ↻');
      } else {
        btnFullscreen?.click();
      }
      return;
    }
    clickTimer = setTimeout(() => {
      clickTimer = null;
      const controlsReady = videoShellEl.classList.contains('controls-visible') && (Date.now() - controlsShownAt >= 280);
      if (!controlsReady && !player.paused) {
        revealControls();
      } else {
        togglePlayVideo();
      }
    }, 220);
  });

  ctrlTime?.addEventListener('click', e => {
    e.stopPropagation();
    if (controlsHideTimer) clearTimeout(controlsHideTimer);
    videoShellEl?.classList.remove('controls-visible');
  });

  videoShellEl?.addEventListener('mousemove', revealControls);
  videoShellEl?.addEventListener('touchstart', e => {
    if (e.target !== player) revealControls();
  }, { passive: true });

  player.addEventListener('play', () => {
    ctrlPlay.innerHTML = ICONS.pause;
    const lbl = window.portalI18n ? window.portalI18n.t('Pausar') : 'Pausar';
    ctrlPlay.dataset.i18nTitle = 'Pausar';
    ctrlPlay.title = lbl;
    ctrlPlay.setAttribute('aria-label', lbl);
    revealControls();
    resumeRestartToastTimer();
  });
  player.addEventListener('pause', () => {
    ctrlPlay.innerHTML = ICONS.play;
    const lbl = window.portalI18n ? window.portalI18n.t('Reproduzir') : 'Reproduzir';
    ctrlPlay.dataset.i18nTitle = 'Reproduzir';
    ctrlPlay.title = lbl;
    ctrlPlay.setAttribute('aria-label', lbl);
    revealControls();
    pauseRestartToastTimer();
  });
  player.addEventListener('timeupdate', () => {
    if (player.duration) {
      ctrlSeek.value = (player.currentTime / player.duration) * 100;
      ctrlTime.textContent = `${fmtTime(player.currentTime)} / ${fmtTime(player.duration)}`;
    }
    updateVideoCaptionAt(player.currentTime);
  });
  player.addEventListener('seeked', () => {
    updateVideoCaptionAt(player.currentTime);
  });
  player.addEventListener('loadedmetadata', () => {
    ctrlSeek.value = 0;
    ctrlTime.textContent = `${fmtTime(player.currentTime)} / ${fmtTime(player.duration)}`;
  });

  ctrlSeek?.addEventListener('input', () => {
    if (demoSim.active && !demoSim.isAudio) {
      demoSimSeek((parseFloat(ctrlSeek.value) / 100) * demoSim.duration);
      return;
    }
    if (player.duration) {
      player.currentTime = (parseFloat(ctrlSeek.value) / 100) * player.duration;
    }
  });

  ctrlMute?.addEventListener('click', () => {
    player.muted = !player.muted;
    ctrlMute.innerHTML = (player.muted || player.volume === 0) ? ICONS.volOff : ICONS.volOn;
  });
  ctrlVol?.addEventListener('input', () => {
    player.volume = parseFloat(ctrlVol.value);
    player.muted = player.volume === 0;
    ctrlMute.innerHTML = player.muted ? ICONS.volOff : ICONS.volOn;
  });
}

function updateAudioLyricsAt(t) {
  if (!activeLyricsMeta) return;
  let curIdx = -1;
  if (activeLyricsMeta.mode === 'cues') {
    const cues = activeLyricsMeta.cues;
    for (let i = cues.length - 1; i >= 0; i--) {
      if (t >= cues[i].start) {
        curIdx = i;
        break;
      }
    }
  } else {
    if (!audioPlayer.duration) return;
    const { startOffset, endOffset, ranges } = activeLyricsMeta;
    const usable = Math.max(1, audioPlayer.duration - startOffset - endOffset);
    const ratio = Math.max(0, Math.min(0.9999, (t - startOffset) / usable));
    curIdx = ranges.findIndex(r => ratio >= r.startRatio && ratio < r.endRatio);
    if (curIdx < 0) curIdx = ranges.length - 1;
  }
  const box = document.getElementById('audio-lyrics-box');
  if (curIdx !== activeLyricsMeta.lastIdx) {
    activeLyricsMeta.lastIdx = curIdx;
    activeLyricsMeta.lastWordIdx = -1;
    if (box) {
      box.querySelectorAll('.lyric-line').forEach((el, i) => {
        const isAct = i === curIdx;
        el.classList.toggle('active', isAct);
        if (!isAct) {
          el.querySelectorAll('.lyric-word.word-active, .lyric-word.word-past').forEach(w => {
            w.classList.remove('word-active', 'word-past');
          });
        }
        const isCompactScrolled = document.getElementById('view-discipline')?.classList.contains('is-scrolled')
          && !document.getElementById('audio-player-shell')?.classList.contains('podcast-expanded')
          && !videoTranscriptPanel?.classList.contains('panel-expanded');
        if (isAct && !isCompactScrolled) {
          const targetTop = el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2;
          box.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
        }
      });
    }
  }
  if (activeLyricsMeta.mode === 'cues' && activeLyricsMeta.wordMode && curIdx >= 0 && box) {
    const cue = activeLyricsMeta.cues[curIdx];
    if (cue && Array.isArray(cue.words) && cue.words.length) {
      let wIdx = -1;
      for (let i = cue.words.length - 1; i >= 0; i--) {
        if (t >= cue.words[i].s) {
          wIdx = i;
          break;
        }
      }
      if (wIdx !== activeLyricsMeta.lastWordIdx) {
        activeLyricsMeta.lastWordIdx = wIdx;
        const lineEl = box.querySelector(`.lyric-line[data-lidx="${curIdx}"]`);
        if (lineEl) {
          lineEl.querySelectorAll('.lyric-word').forEach((wEl, i) => {
            wEl.classList.toggle('word-active', i === wIdx);
            wEl.classList.toggle('word-past', i < wIdx);
          });
        }
      }
    }
  }
}

audioPlayer.addEventListener('timeupdate', () => updateAudioLyricsAt(audioPlayer.currentTime));

audioPlayer.addEventListener('play', () => {
  document.getElementById('audio-wave')?.classList.add('playing');
});
audioPlayer.addEventListener('pause', () => {
  document.getElementById('audio-wave')?.classList.remove('playing');
});
audioPlayer.addEventListener('ended', () => {
  document.getElementById('audio-wave')?.classList.remove('playing');
});

document.getElementById('btn-watched').addEventListener('click', () => {
  const vid = currentDiscipline?.videos[currentVideoIndex];
  if (!vid) return;
  const prev = state.progress[vid.id] || {};
  state.progress[vid.id] = { ...prev, watched: !prev.watched };
  saveProgress();
  updateWatchedBtn();
  renderVideoList();
  if (typeof syncRouteHash === 'function') syncRouteHash();
});

// (speed handled by Material speed menu above)

let activeVideoCaptions = null;
const btnCc = document.getElementById('btn-cc');
const videoCaptionEl = document.getElementById('video-caption-overlay');
const btnToggleTranscript = document.getElementById('btn-toggle-transcript');
const btnOpenTranscriptPopup = document.getElementById('btn-open-transcript-popup');
const videoTranscriptPanel = document.getElementById('video-transcript-panel');
const videoTranscriptBox = document.getElementById('video-transcript-box');

function renderVideoTranscriptBox() {
  if (!videoTranscriptBox || !activeVideoCaptions) return;
  const cues = activeVideoCaptions.cues;
  const wordMode = state.theme.lyricsWordMode !== false;
  videoTranscriptBox.innerHTML = cues.map((c, i) => {
    if (wordMode && Array.isArray(c.words) && c.words.length) {
      const spans = c.words.map((w, wi) =>
        `<span class="lyric-word" data-wstart="${w.s}" data-widx="${wi}">${w.w}</span>`
      ).join(' ');
      return `<div class="lyric-line" data-lidx="${i}">${spans}</div>`;
    }
    return `<div class="lyric-line" data-lidx="${i}">${c.text}</div>`;
  }).join('');
  if (wordMode) {
    videoTranscriptBox.querySelectorAll('.lyric-word').forEach(el => {
      el.addEventListener('click', e => {
        e.stopPropagation();
        const ws = parseFloat(el.dataset.wstart);
        if (!isNaN(ws)) {
          if (demoSim.active) { demoSimSeek(ws, true); return; }
          player.currentTime = ws;
          player.play().catch(() => {});
        }
      });
    });
  }
  videoTranscriptBox.querySelectorAll('.lyric-line').forEach(el => {
    el.addEventListener('click', () => {
      const idxL = parseInt(el.dataset.lidx, 10);
      if (!activeVideoCaptions?.cues[idxL]) return;
      if (demoSim.active) { demoSimSeek(activeVideoCaptions.cues[idxL].start, true); return; }
      player.currentTime = activeVideoCaptions.cues[idxL].start;
      player.play().catch(() => {});
    });
  });
}

function setupVideoCaptions(vid) {
  const trData = vid ? transcricoesDb[vid.id] : null;
  if (vid && trData === undefined) {
    fetchLessonTranscription(vid).then(loaded => {
      if (loaded && currentDiscipline?.videos[currentVideoIndex]?.id === vid.id) {
        setupVideoCaptions(vid);
        updateVideoCaptionAt(player.currentTime);
      }
    });
  }
  const hasCues = !!(trData && Array.isArray(trData.cues) && trData.cues.length);
  activeVideoCaptions = hasCues ? { cues: trData.cues, lastKey: '', lastLineIdx: -1, lastWordIdx: -1 } : null;
  if (btnCc) {
    btnCc.classList.toggle('hidden', !hasCues);
    btnCc.classList.toggle('active-toggle', hasCues && state.theme.videoCaptions !== false);
  }
  if (btnToggleTranscript) {
    btnToggleTranscript.classList.toggle('hidden', !hasCues);
    if (!hasCues) btnToggleTranscript.classList.remove('active-toggle');
  }
  if (btnOpenTranscriptPopup) {
    btnOpenTranscriptPopup.classList.toggle('hidden', !hasCues);
  }
  if (videoTranscriptPanel && !hasCues) {
    videoTranscriptPanel.classList.add('hidden');
  }
  if (videoTranscriptBox) {
    if (hasCues) renderVideoTranscriptBox();
    else videoTranscriptBox.innerHTML = '';
  }
  if (videoCaptionEl) {
    videoCaptionEl.textContent = '';
    videoCaptionEl.classList.add('hidden');
  }
}

function updateVideoCaptionAt(t) {
  if (!activeVideoCaptions) {
    if (videoCaptionEl && !videoCaptionEl.classList.contains('hidden')) {
      videoCaptionEl.classList.add('hidden');
    }
    return;
  }
  const cues = activeVideoCaptions.cues;
  let idx = -1;
  for (let i = cues.length - 1; i >= 0; i--) {
    if (t >= cues[i].start) {
      idx = i;
      break;
    }
  }
  const cue = idx >= 0 ? cues[idx] : null;
  const wordMode = (state.theme.lyricsWordMode !== false) && cue && Array.isArray(cue.words) && cue.words.length;
  let wIdx = -1;
  if (wordMode) {
    for (let i = cue.words.length - 1; i >= 0; i--) {
      if (t >= cue.words[i].s) { wIdx = i; break; }
    }
  }

  // Sync video transcript panel if open
  if (videoTranscriptPanel && !videoTranscriptPanel.classList.contains('hidden') && videoTranscriptBox) {
    if (idx !== activeVideoCaptions.lastLineIdx) {
      activeVideoCaptions.lastLineIdx = idx;
      activeVideoCaptions.lastWordIdx = -1;
      videoTranscriptBox.querySelectorAll('.lyric-line').forEach((el, i) => {
        const isAct = i === idx;
        el.classList.toggle('active', isAct);
        if (!isAct) {
          el.querySelectorAll('.lyric-word.word-active, .lyric-word.word-past').forEach(w => {
            w.classList.remove('word-active', 'word-past');
          });
        }
        const isCompactScrolled = document.getElementById('view-discipline')?.classList.contains('is-scrolled')
          && !document.getElementById('audio-player-shell')?.classList.contains('podcast-expanded')
          && !videoTranscriptPanel?.classList.contains('panel-expanded');
        if (isAct && !isCompactScrolled) {
          const targetTop = el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2;
          box.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
        }
      });
    }
    if (wordMode && idx >= 0 && wIdx !== activeVideoCaptions.lastWordIdx) {
      activeVideoCaptions.lastWordIdx = wIdx;
      const lineEl = videoTranscriptBox.querySelector(`.lyric-line[data-lidx="${idx}"]`);
      if (lineEl) {
        lineEl.querySelectorAll('.lyric-word').forEach((wEl, i) => {
          wEl.classList.toggle('word-active', i === wIdx);
          wEl.classList.toggle('word-past', i < wIdx);
        });
      }
    }
  }

  // Sync floating CC overlay
  if (!videoCaptionEl || state.theme.videoCaptions === false) {
    if (videoCaptionEl && !videoCaptionEl.classList.contains('hidden')) {
      videoCaptionEl.classList.add('hidden');
    }
    return;
  }
  if (!cue) {
    videoCaptionEl.classList.add('hidden');
    activeVideoCaptions.lastKey = '';
    return;
  }
  const key = `${idx}:${wIdx}`;
  if (key === activeVideoCaptions.lastKey) return;
  activeVideoCaptions.lastKey = key;
  if (wordMode) {
    videoCaptionEl.innerHTML = cue.words
      .map((w, i) => i === wIdx ? `<span class="cap-word-active">${w.w}</span>` : w.w)
      .join(' ');
  } else {
    videoCaptionEl.textContent = cue.text;
  }
  videoCaptionEl.classList.remove('hidden');
}

let currentTranscriptPopupData = null;

function renderTranscriptPopupLines(query = '') {
  const bodyEl = document.getElementById('transcript-popup-body');
  const clearBtn = document.getElementById('btn-clear-tr-search');
  if (!bodyEl || !currentTranscriptPopupData) return;
  const { vid, cues } = currentTranscriptPopupData;
  const qRaw = String(query || '').trim();
  clearBtn?.classList.toggle('hidden', !qRaw);
  const q = normSearch(qRaw);
  const filtered = q ? cues.filter(c => normSearch(c.text).includes(q)) : cues;

  if (!filtered.length) {
    bodyEl.innerHTML = `<div style="text-align:center; padding:18px 10px; color:var(--md-on-surface-variant); font-size:0.88rem;">Nenhum trecho encontrado para "<strong>${highlightMatch(qRaw, '')}</strong>".</div>`;
    return;
  }
  bodyEl.innerHTML = filtered.map(c => `
    <div class="tr-pop-line" data-start="${c.start}">
      <span class="tr-pop-time">${fmtTime(c.start)}</span>
      <span>${qRaw ? highlightMatch(c.text, qRaw) : c.text}</span>
    </div>
  `).join('');
  bodyEl.querySelectorAll('.tr-pop-line').forEach(el => {
    el.addEventListener('click', () => {
      const s = parseFloat(el.dataset.start);
      const mediaEl = vid.tipo === 'audio' ? audioPlayer : player;
      if (!isNaN(s) && mediaEl) {
        mediaEl.currentTime = s;
        mediaEl.play().catch(() => {});
      }
    });
  });
}

function openTranscriptPopup() {
  const vid = currentDiscipline?.videos[currentVideoIndex];
  if (!vid) return;
  const trData = transcricoesDb[vid.id];
  if (!trData || !Array.isArray(trData.cues) || !trData.cues.length) return;
  const modal = document.getElementById('transcript-popup-modal');
  const titleEl = document.getElementById('transcript-popup-title');
  const searchInp = document.getElementById('transcript-search-input');
  if (titleEl) titleEl.textContent = `Transcrição — ${vid.titulo}`;
  currentTranscriptPopupData = { vid, cues: trData.cues };
  if (searchInp) searchInp.value = '';
  renderTranscriptPopupLines('');
  modal?.classList.remove('hidden');
}

document.getElementById('transcript-search-input')?.addEventListener('input', e => {
  renderTranscriptPopupLines(e.target.value);
});
document.getElementById('btn-clear-tr-search')?.addEventListener('click', () => {
  const inp = document.getElementById('transcript-search-input');
  if (inp) {
    inp.value = '';
    renderTranscriptPopupLines('');
    inp.focus();
  }
});

function getTranscriptExportData() {
  const vid = currentDiscipline?.videos[currentVideoIndex];
  if (!vid) return null;
  const trData = transcricoesDb[vid.id];
  if (!trData || !Array.isArray(trData.cues) || !trData.cues.length) return null;
  const cleanName = (vid.titulo || 'transcricao').replace(/[\\/:*?"<>|]+/g, '').trim();
  return {
    disc: currentDiscipline?.titulo || 'Neuropsicopedagogia',
    titulo: vid.titulo || 'Aula',
    cleanName,
    cues: trData.cues
  };
}

function openTranscriptHTML() {
  const d = getTranscriptExportData();
  if (!d) return;
  const rows = d.cues.map(c =>
    `<div class="row"><span class="ts">${fmtTime(c.start)}</span><span class="txt">${c.text.replace(/</g, '&lt;')}</span></div>`
  ).join('\n');
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Transcrição — ${d.titulo}</title>
<style>body{font-family:Roboto,system-ui,sans-serif;max-width:820px;margin:32px auto;padding:0 20px;color:#1b1b1f;line-height:1.55}
h1{font-size:1.35rem;margin:0 0 4px} .sub{color:#555;font-size:.9rem;margin-bottom:22px}
.row{display:flex;gap:14px;padding:6px 0;border-bottom:1px solid #eee}
.ts{font-weight:700;color:#0061a4;min-width:44px;font-variant-numeric:tabular-nums}</style></head>
<body><h1>${d.titulo}</h1><div class="sub">${d.disc} • Pós-Graduação</div>${rows}</body></html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener');
}

function renderTranscriptToCanvases(d, orientation = 'portrait') {
  const isLand = orientation === 'landscape';
  const W = isLand ? 1754 : 1240;
  const H = isLand ? 1240 : 1754;
  const pad = 76;
  const maxW = W - pad * 2 - 74;
  const pages = [];
  let canvas, ctx, y;
  const newPage = (isFirst) => {
    canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    y = pad;
    if (isFirst) {
      ctx.fillStyle = '#1b1b1f';
      ctx.font = '700 32px Roboto, system-ui, sans-serif';
      ctx.fillText(d.titulo.slice(0, isLand ? 92 : 62), pad, y + 28);
      y += 44;
      ctx.fillStyle = '#5c5f66';
      ctx.font = '500 20px Roboto, system-ui, sans-serif';
      ctx.fillText(`${d.disc} • Transcrição`, pad, y + 18);
      y += 46;
      ctx.strokeStyle = '#e0e2e8';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(W - pad, y); ctx.stroke();
      y += 30;
    }
    pages.push(canvas);
  };
  newPage(true);
  ctx.font = '400 22px Roboto, system-ui, sans-serif';
  for (const c of d.cues) {
    const words = c.text.split(/\s+/);
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur); cur = w;
      } else cur = test;
    }
    if (cur) lines.push(cur);
    const blockH = lines.length * 32 + 16;
    if (y + blockH > H - pad) newPage(false);
    ctx.fillStyle = '#0061a4';
    ctx.font = '700 20px Roboto, system-ui, sans-serif';
    ctx.fillText(fmtTime(c.start), pad, y + 22);
    ctx.fillStyle = '#1b1b1f';
    ctx.font = '400 22px Roboto, system-ui, sans-serif';
    lines.forEach((ln, li) => ctx.fillText(ln, pad + 74, y + 22 + li * 32));
    y += blockH;
  }
  return pages;
}

function buildPdfBlobFromCanvases(pages, orientation = 'portrait') {
  const isLand = orientation === 'landscape';
  const pageW = isLand ? 842 : 595;
  const pageH = isLand ? 595 : 842;
  const jpegPages = pages.map(c => {
    const b64 = c.toDataURL('image/jpeg', 0.92).split(',')[1];
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
    return { bytes, w: c.width, h: c.height };
  });

  const parts = [];
  const offsets = [0];
  let byteLen = 0;
  const pushStr = s => { const b = new TextEncoder().encode(s); parts.push(b); byteLen += b.length; };
  const pushBytes = b => { parts.push(b); byteLen += b.length; };
  const startObj = id => { offsets[id] = byteLen; pushStr(`${id} 0 obj\n`); };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');
  startObj(1); pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  const pageIds = jpegPages.map((_, i) => 3 + i * 3);
  startObj(2); pushStr(`<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>\nendobj\n`);

  jpegPages.forEach((pg, i) => {
    const pId = 3 + i * 3;
    const imgId = pId + 1;
    const cntId = pId + 2;
    startObj(pId);
    pushStr(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${cntId} 0 R >>\nendobj\n`);
    startObj(imgId);
    pushStr(`<< /Type /XObject /Subtype /Image /Width ${pg.w} /Height ${pg.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.bytes.length} >>\nstream\n`);
    pushBytes(pg.bytes);
    pushStr('\nendstream\nendobj\n');
    const stream = `q ${pageW} 0 0 ${pageH} 0 0 cm /Im0 Do Q\n`;
    startObj(cntId);
    pushStr(`<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`);
  });

  const xrefPos = byteLen;
  pushStr(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

function crc32Bytes(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) {
    c ^= bytes[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xEDB88320 : 0);
  }
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function buildZipBlob(files) {
  const te = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const f of files) {
    const nameBytes = te.encode(f.name);
    const data = f.bytes;
    const crc = crc32Bytes(data);

    const lh = new ArrayBuffer(30 + nameBytes.length);
    const lv = new DataView(lh);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    new Uint8Array(lh, 30).set(nameBytes);

    const ch = new ArrayBuffer(46 + nameBytes.length);
    const cv = new DataView(ch);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    new Uint8Array(ch, 46).set(nameBytes);

    localParts.push(new Uint8Array(lh), data);
    centralParts.push(new Uint8Array(ch));
    offset += 30 + nameBytes.length + data.length;
  }

  let cdSize = 0;
  for (const cp of centralParts) cdSize += cp.length;
  const eocd = new ArrayBuffer(22);
  const ev = new DataView(eocd);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, new Uint8Array(eocd)], { type: 'application/zip' });
}

function downloadPngPagesAsZip(pages, baseName) {
  const files = pages.map((cv, i) => {
    const b64 = cv.toDataURL('image/png').split(',')[1];
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
    return { name: `${baseName} (p${i + 1}).png`, bytes };
  });
  const blob = buildZipBlob(files);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${baseName}.zip`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function openTranscriptExportPreview(fmt, orientation) {
  const d = getTranscriptExportData();
  if (!d) return;
  const pages = renderTranscriptToCanvases(d, orientation);
  const pm = document.getElementById('gabarito-preview-modal');
  const pBody = document.getElementById('gabarito-preview-body');
  const pTitle = document.getElementById('gabarito-preview-title');
  const perPageRow = document.getElementById('gabarito-per-page-row');
  const dlBtn = document.getElementById('btn-download-gabarito');
  const newTabBtn = document.getElementById('btn-open-newtab-gabarito');

  if (perPageRow) perPageRow.classList.add('hidden');
  if (newTabBtn) newTabBtn.classList.add('hidden');
  const oriLabel = orientation === 'landscape' ? 'Horizontal' : 'Vertical';
  if (pTitle) pTitle.textContent = `Prévia ${fmt.toUpperCase()} (${oriLabel}) — ${pages.length} pág.`;

  if (pBody) {
    pBody.innerHTML = pages.map((cv, i) => `
      <div style="margin-bottom:12px; text-align:center;">
        <img src="${cv.toDataURL('image/png')}" alt="Página ${i + 1}" style="width:100%; height:auto; border-radius:10px; box-shadow:0 2px 10px rgba(0,0,0,0.22); display:block;" />
      </div>
    `).join('');
  }

  let zipBtn = document.getElementById('btn-download-gabarito-zip');
  if (!zipBtn && dlBtn && dlBtn.parentElement) {
    zipBtn = document.createElement('button');
    zipBtn.id = 'btn-download-gabarito-zip';
    zipBtn.type = 'button';
    zipBtn.className = 'pill-btn tonal hidden';
    dlBtn.parentElement.insertBefore(zipBtn, dlBtn);
  }

  if (fmt === 'png' && pages.length > 1 && zipBtn) {
    zipBtn.textContent = window.portalI18n ? window.portalI18n.t('⬇ Baixar ZIP') : '⬇ Baixar ZIP';
    zipBtn.classList.remove('hidden');
    zipBtn.onclick = () => downloadPngPagesAsZip(pages, `Transcricao - ${d.cleanName}`);
    if (dlBtn) dlBtn.textContent = window.portalI18n ? window.portalI18n.t('⬇ Baixar separados') : '⬇ Baixar separados';
  } else {
    zipBtn?.classList.add('hidden');
    if (dlBtn) dlBtn.textContent = window.portalI18n ? window.portalI18n.t('⬇ Baixar') : '⬇ Baixar';
  }

  if (dlBtn) {
    dlBtn.onclick = () => {
      if (fmt === 'pdf') {
        const blob = buildPdfBlobFromCanvases(pages, orientation);
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `Transcricao - ${d.cleanName}.pdf`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      } else {
        pages.forEach((cv, i) => {
          const a = document.createElement('a');
          a.href = cv.toDataURL('image/png');
          a.download = pages.length > 1
            ? `Transcricao - ${d.cleanName} (p${i + 1}).png`
            : `Transcricao - ${d.cleanName}.png`;
          a.click();
        });
      }
    };
  }
  if (pm) {
    let maxZ = 100;
    document.querySelectorAll('.modal-backdrop:not(.hidden)').forEach(m => {
      if (m === pm) return;
      const z = parseInt(getComputedStyle(m).zIndex, 10);
      if (!isNaN(z) && z > maxZ) maxZ = z;
    });
    pm.style.zIndex = String(maxZ + 1);
    pm.classList.remove('hidden');
  }
}

const btnToggleSummary = document.getElementById('btn-toggle-summary');
const lessonSummaryPanel = document.getElementById('lesson-summary-panel');
const lessonSummaryBody = document.getElementById('lesson-summary-body');

function setupLessonSummary(vid) {
  const data = vid ? resolveSummaryByKeyOrHash(vid.id, vid.hash) : null;
  const hasSummary = !!(data && data.resumo);
  if (btnToggleSummary) {
    btnToggleSummary.classList.toggle('hidden', !hasSummary);
    btnToggleSummary.classList.remove('active-toggle');
  }
  lessonSummaryPanel?.classList.add('hidden');
  if (lessonSummaryBody) {
    if (hasSummary) {
      const pts = Array.isArray(data.pontos) && data.pontos.length
        ? `<ul class="summary-points">${data.pontos.map(p => `<li>${p}</li>`).join('')}</ul>`
        : '';
      const tags = Array.isArray(data.palavrasChave) && data.palavrasChave.length
        ? `<div class="summary-tags">${data.palavrasChave.map(t => `<span class="summary-tag">${t}</span>`).join('')}</div>`
        : '';
      lessonSummaryBody.innerHTML = `<p style="margin:0;">${data.resumo}</p>${pts}${tags}`;
    } else {
      lessonSummaryBody.innerHTML = '';
    }
  }
}

function closeLessonPanels() {
  closeAnimated(lessonSummaryPanel);
  closeAnimated(videoTranscriptPanel);
  lessonSummaryPanel?.classList.remove('panel-expanded');
  videoTranscriptPanel?.classList.remove('panel-expanded');
  btnToggleSummary?.classList.remove('active-toggle');
  btnToggleTranscript?.classList.remove('active-toggle');
}

document.querySelectorAll('.panel-expand-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = document.getElementById(btn.dataset.expandPanel);
    target?.classList.toggle('panel-expanded');
  });
});

function closeAnimated(el) {
  if (!el || el.classList.contains('hidden')) return;
  if (document.body.classList.contains('no-animations')) {
    el.classList.add('hidden');
    el.classList.remove('is-closing');
    return;
  }
  el.classList.add('is-closing');
  setTimeout(() => {
    el.classList.add('hidden');
    el.classList.remove('is-closing');
  }, 160);
}

btnToggleSummary?.addEventListener('click', () => {
  if (!lessonSummaryPanel) return;
  const willShow = lessonSummaryPanel.classList.contains('hidden');
  if (willShow) {
    if (videoTranscriptPanel && !videoTranscriptPanel.classList.contains('hidden')) {
      videoTranscriptPanel.classList.add('hidden');
      btnToggleTranscript?.classList.remove('active-toggle');
    }
    lessonSummaryPanel.classList.remove('hidden', 'is-closing');
    if (document.getElementById('view-discipline')?.classList.contains('is-scrolled')) {
      lessonSummaryPanel.classList.add('panel-expanded');
    }
  } else {
    closeAnimated(lessonSummaryPanel);
  }
  btnToggleSummary.classList.toggle('active-toggle', willShow);
  if (!willShow) btnToggleSummary.blur();
});
document.getElementById('btn-summary-close')?.addEventListener('click', () => {
  closeAnimated(lessonSummaryPanel);
  btnToggleSummary?.classList.remove('active-toggle');
  btnToggleSummary?.blur();
});

btnToggleTranscript?.addEventListener('click', () => {
  if (!videoTranscriptPanel) return;
  const willShow = videoTranscriptPanel.classList.contains('hidden');
  if (willShow) {
    if (lessonSummaryPanel && !lessonSummaryPanel.classList.contains('hidden')) {
      lessonSummaryPanel.classList.add('hidden');
      btnToggleSummary?.classList.remove('active-toggle');
    }
    videoTranscriptPanel.classList.remove('hidden', 'is-closing');
    if (document.getElementById('view-discipline')?.classList.contains('is-scrolled')) {
      videoTranscriptPanel.classList.add('panel-expanded');
    }
  } else {
    closeAnimated(videoTranscriptPanel);
  }
  btnToggleTranscript.classList.toggle('active-toggle', willShow);
  if (!willShow) btnToggleTranscript.blur();
  if (willShow && activeVideoCaptions) {
    activeVideoCaptions.lastLineIdx = -1;
    updateVideoCaptionAt(player.currentTime);
  }
});
document.getElementById('btn-vtr-close')?.addEventListener('click', () => {
  closeAnimated(videoTranscriptPanel);
  btnToggleTranscript?.classList.remove('active-toggle');
  btnToggleTranscript?.blur();
});
document.getElementById('btn-vtr-popup')?.addEventListener('click', openTranscriptPopup);
document.getElementById('btn-close-transcript-popup')?.addEventListener('click', () => {
  closeAnimated(document.getElementById('transcript-popup-modal'));
});
document.getElementById('transcript-popup-modal')?.addEventListener('click', e => {
  if (e.target.id === 'transcript-popup-modal') closeAnimated(e.target);
});

const trSaveMenu = document.getElementById('tr-save-menu');
const btnTrSaveMenu = document.getElementById('btn-tr-save-menu');
btnTrSaveMenu?.addEventListener('click', e => {
  e.stopPropagation();
  const willOpen = trSaveMenu?.classList.contains('hidden');
  trSaveMenu?.classList.toggle('hidden', !willOpen);
  btnTrSaveMenu.querySelector('.save-caret')?.classList.toggle('open', !!willOpen);
  if (!willOpen) trSaveMenu?.querySelectorAll('.save-submenu').forEach(s => s.classList.add('hidden'));
});
trSaveMenu?.querySelectorAll('[data-tr-fmt]').forEach(btn => {
  btn.addEventListener('click', e => {
    e.stopPropagation();
    const fmt = btn.dataset.trFmt;
    trSaveMenu.querySelectorAll('.save-submenu').forEach(sub => {
      sub.classList.toggle('hidden', sub.dataset.trSub !== fmt || !sub.classList.contains('hidden'));
    });
  });
});
trSaveMenu?.querySelectorAll('[data-tr-action]').forEach(btn => {
  btn.addEventListener('click', e => {
    e.stopPropagation();
    const act = btn.dataset.trAction;
    trSaveMenu.classList.add('hidden');
    trSaveMenu.querySelectorAll('.save-submenu').forEach(s => s.classList.add('hidden'));
    if (act === 'html') openTranscriptHTML();
    else if (act === 'pdf-portrait') openTranscriptExportPreview('pdf', 'portrait');
    else if (act === 'pdf-landscape') openTranscriptExportPreview('pdf', 'landscape');
    else if (act === 'png-portrait') openTranscriptExportPreview('png', 'portrait');
    else if (act === 'png-landscape') openTranscriptExportPreview('png', 'landscape');
  });
});
document.addEventListener('click', () => {
  trSaveMenu?.classList.add('hidden');
  trSaveMenu?.querySelectorAll('.save-submenu').forEach(s => s.classList.add('hidden'));
});

btnCc?.addEventListener('click', () => {
  const next = state.theme.videoCaptions === false;
  state.theme.videoCaptions = next;
  saveTheme();
  btnCc.classList.toggle('active-toggle', next);
  if (activeVideoCaptions) activeVideoCaptions.lastKey = '';
  updateVideoCaptionAt(player.currentTime);
});

const btnPip = document.getElementById('btn-pip');
const isAndroid = /Android/i.test(navigator.userAgent);
if (btnPip) {
  if (isAndroid && !document.pictureInPictureEnabled) {
    btnPip.classList.add('hidden');
  } else {
    btnPip.addEventListener('click', async () => {
      try {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
          return;
        }
        if (document.pictureInPictureEnabled && typeof player.requestPictureInPicture === 'function') {
          if (player.readyState >= 1) {
            await player.requestPictureInPicture();
          }
          return;
        }
        if (typeof player.webkitSetPresentationMode === 'function') {
          const nextMode = player.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture';
          player.webkitSetPresentationMode(nextMode);
          return;
        }
        // Firefox PC (PiP proprietário não expõe API JS)
        const prev = btnPip.textContent;
        btnPip.textContent = 'Use Ctrl+Shift+]';
        setTimeout(() => { btnPip.textContent = prev; }, 2800);
      } catch (e) {}
    });
    player.addEventListener('enterpictureinpicture', () => {
      btnPip.classList.add('active-toggle');
    });
    player.addEventListener('leavepictureinpicture', () => {
      btnPip.classList.remove('active-toggle');
    });
  }
}

document.getElementById('btn-download-lesson')?.addEventListener('click', () => {
  const vid = currentDiscipline?.videos[currentVideoIndex];
  if (!vid || !vid.url) return;
  const ext = vid.tipo === 'audio' ? '.mp3' : '.mp4';
  const cleanName = (vid.titulo || 'aula').replace(/[\\/:*?"<>|]+/g, '').trim();
  const a = document.createElement('a');
  a.href = vid.url;
  a.download = `${cleanName}${ext}`;
  a.click();
});

document.getElementById('btn-prev').addEventListener('click', () => playVideo(currentVideoIndex - 1, true));
document.getElementById('btn-next').addEventListener('click', () => playVideo(currentVideoIndex + 1, true));

document.getElementById('btn-restart-video')?.addEventListener('click', () => {
  const vid = currentDiscipline?.videos[currentVideoIndex];
  const isAudio = vid?.tipo === 'audio' || document.getElementById('video-shell')?.classList.contains('is-audio');
  const activeMedia = isAudio ? audioPlayer : player;
  activeMedia.currentTime = 0;
  if (vid) {
    state.progress[vid.id] = { ...(state.progress[vid.id] || {}), time: 0 };
    saveProgress();
  }
  activeMedia.play().catch(() => {});
  hideRestartToast();
});

let ignoreNextPopState = false;
let ignoreNextHashChange = false;
function safeHistoryBack() {
  ignoreNextPopState = true;
  ignoreNextHashChange = true;
  history.back();
  setTimeout(() => {
    ignoreNextHashChange = false;
    syncRouteHash();
  }, 120);
}

let miniPlayerState = null;
const miniDock = document.getElementById('mini-player-dock');
const miniVideoSlot = document.getElementById('mini-player-video-slot');
const miniTitleEl = document.getElementById('mini-player-title');
const miniSubEl = document.getElementById('mini-player-sub');
const miniBadgeEl = document.getElementById('mini-player-badge');
const miniBtnPlay = document.getElementById('mini-btn-play');
const miniBtnAudioOnly = document.getElementById('mini-btn-audio-only');

function syncMiniPlayIcon() {
  if (!miniBtnPlay || !miniPlayerState) return;
  const media = miniPlayerState.isAudio ? audioPlayer : player;
  miniBtnPlay.textContent = media.paused ? '▶' : '⏸';
}

function dockMiniPlayer(disc, vidIdx, isAudio) {
  const vid = disc?.videos?.[vidIdx];
  if (!vid || !miniDock) return;
  miniPlayerState = { disc, vidIdx, vid, isAudio, audioOnly: isAudio };
  if (miniTitleEl) miniTitleEl.textContent = vid.titulo || 'Aula';
  if (miniSubEl) miniSubEl.textContent = disc.titulo || 'Neuropsicopedagogia';
  if (miniBadgeEl) miniBadgeEl.textContent = isAudio ? '🎧' : '▶';
  if (!isAudio && miniVideoSlot) {
    miniVideoSlot.appendChild(player);
  }
  miniDock.classList.toggle('audio-only', isAudio);
  if (miniBtnAudioOnly) {
    miniBtnAudioOnly.classList.toggle('hidden', isAudio);
    miniBtnAudioOnly.classList.remove('active');
  }
  miniDock.classList.remove('hidden');
  syncMiniPlayIcon();
}

function undockMiniPlayer(stopPlayback = false) {
  if (!miniPlayerState) return;
  const wasAudio = miniPlayerState.isAudio;
  const shell = document.getElementById('video-shell');
  if (shell && player.parentElement !== shell) {
    shell.insertBefore(player, shell.firstChild);
  }
  if (stopPlayback) {
    player.pause();
    player.removeAttribute('src');
    audioPlayer.pause();
    audioPlayer.removeAttribute('src');
  }
  miniDock?.classList.add('hidden');
  miniDock?.classList.remove('audio-only');
  miniPlayerState = null;
}

function restoreFromMiniPlayer() {
  if (!miniPlayerState) return;
  const { disc, vidIdx, isAudio } = miniPlayerState;
  const media = isAudio ? audioPlayer : player;
  const curT = media.currentTime;
  const wasPlaying = !media.paused;
  undockMiniPlayer(false);
  openDiscipline(disc, false);
  setTimeout(() => {
    playVideo(vidIdx, wasPlaying);
    const jump = () => {
      if (curT > 0) media.currentTime = curT;
      if (wasPlaying) media.play().catch(() => {});
    };
    if (media.readyState >= 1) jump();
    else media.addEventListener('loadedmetadata', jump, { once: true });
  }, 40);
}

document.getElementById('mini-player-open')?.addEventListener('click', restoreFromMiniPlayer);
miniVideoSlot?.addEventListener('click', restoreFromMiniPlayer);
miniBtnPlay?.addEventListener('click', e => {
  e.stopPropagation();
  if (!miniPlayerState) return;
  const media = miniPlayerState.isAudio ? audioPlayer : player;
  if (media.paused) media.play().catch(() => {});
  else media.pause();
  syncMiniPlayIcon();
});
miniBtnAudioOnly?.addEventListener('click', e => {
  e.stopPropagation();
  if (!miniPlayerState || miniPlayerState.isAudio) return;
  miniPlayerState.audioOnly = !miniPlayerState.audioOnly;
  miniDock?.classList.toggle('audio-only', miniPlayerState.audioOnly);
  miniBtnAudioOnly.classList.toggle('active', miniPlayerState.audioOnly);
});
document.getElementById('mini-btn-close')?.addEventListener('click', e => {
  e.stopPropagation();
  undockMiniPlayer(true);
});

player.addEventListener('play', syncMiniPlayIcon);
player.addEventListener('pause', syncMiniPlayIcon);
audioPlayer.addEventListener('play', syncMiniPlayIcon);
audioPlayer.addEventListener('pause', syncMiniPlayIcon);

/* CUSTOM MATERIAL YOU 3 PODCAST PLAYER */
const acPlay = document.getElementById('ac-play');
const acSeek = document.getElementById('ac-seek');
const acCur = document.getElementById('ac-cur');
const acDur = document.getElementById('ac-dur');
const acSpeed = document.getElementById('ac-speed');
const AC_SPEEDS = [1, 1.25, 1.5, 1.75, 2];

acPlay?.addEventListener('click', () => {
  if (demoSim.active && demoSim.isAudio) { demoSimSetPlaying(!demoSim.playing); return; }
  if (audioPlayer.paused) audioPlayer.play().catch(() => {});
  else audioPlayer.pause();
});
document.getElementById('ac-rew')?.addEventListener('click', () => {
  if (demoSim.active && demoSim.isAudio) { demoSimSeek(demoSim.time - 10); return; }
  audioPlayer.currentTime = Math.max(0, audioPlayer.currentTime - 10);
});
document.getElementById('ac-fwd')?.addEventListener('click', () => {
  if (demoSim.active && demoSim.isAudio) { demoSimSeek(demoSim.time + 10); return; }
  const dur = audioPlayer.duration || 0;
  audioPlayer.currentTime = dur ? Math.min(dur, audioPlayer.currentTime + 10) : audioPlayer.currentTime + 10;
});
acSeek?.addEventListener('input', () => {
  if (demoSim.active && demoSim.isAudio) {
    demoSimSeek((parseFloat(acSeek.value) / 100) * demoSim.duration);
    return;
  }
  if (audioPlayer.duration) {
    audioPlayer.currentTime = (parseFloat(acSeek.value) / 100) * audioPlayer.duration;
  }
});
acSpeed?.addEventListener('click', () => {
  const cur = audioPlayer.playbackRate || 1;
  const idx = AC_SPEEDS.findIndex(s => Math.abs(s - cur) < 0.05);
  const next = AC_SPEEDS[(idx + 1) % AC_SPEEDS.length];
  audioPlayer.playbackRate = next;
  currentPlaybackRate = next;
  acSpeed.textContent = `${next}x`;
});
audioPlayer.addEventListener('play', () => {
  if (acPlay) {
    acPlay.textContent = '⏸';
    const lbl = window.portalI18n ? window.portalI18n.t('Pausar') : 'Pausar';
    acPlay.dataset.i18nTitle = 'Pausar';
    acPlay.title = lbl;
  }
});
audioPlayer.addEventListener('pause', () => {
  if (acPlay) {
    acPlay.textContent = '▶';
    const lbl = window.portalI18n ? window.portalI18n.t('Reproduzir') : 'Reproduzir';
    acPlay.dataset.i18nTitle = 'Reproduzir';
    acPlay.title = lbl;
  }
});
audioPlayer.addEventListener('ended', () => {
  if (acPlay) {
    acPlay.textContent = '▶';
    const lbl = window.portalI18n ? window.portalI18n.t('Reproduzir') : 'Reproduzir';
    acPlay.dataset.i18nTitle = 'Reproduzir';
    acPlay.title = lbl;
  }
});
audioPlayer.addEventListener('loadedmetadata', () => {
  if (acDur) acDur.textContent = fmtTime(audioPlayer.duration || 0);
  if (acCur) acCur.textContent = fmtTime(audioPlayer.currentTime || 0);
  if (acSpeed) acSpeed.textContent = `${audioPlayer.playbackRate || 1}x`;
});
audioPlayer.addEventListener('timeupdate', () => {
  if (acCur) acCur.textContent = fmtTime(audioPlayer.currentTime || 0);
  if (audioPlayer.duration) {
    if (acDur) acDur.textContent = fmtTime(audioPlayer.duration);
    if (acSeek) acSeek.value = (audioPlayer.currentTime / audioPlayer.duration) * 100;
  }
});

let activePreviewPdfIndex = null;
let _restoringHash = false;
function syncRouteHash() {
  if (_restoringHash) return;
  const parts = [];
  if (selectedCourseName) parts.push(encodeURIComponent(selectedCourseName));
  const viewDisc = document.getElementById('view-discipline');
  if (viewDisc && !viewDisc.classList.contains('hidden') && currentDiscipline) {
    parts.push(encodeURIComponent(currentDiscipline.pasta || currentDiscipline.titulo));
    if (currentVideoIndex >= 0) parts.push(String(currentVideoIndex + 1));
    if (window.innerWidth <= 960) {
      const activeMTab = document.querySelector('#mobile-bottom-nav .mnav-btn.active');
      const mRoute = activeMTab?.dataset?.route || activeMTab?.dataset?.mtab;
      if (mRoute) parts.push(encodeURIComponent(mRoute));
    }
  }
  const isOpen = id => {
    const el = document.getElementById(id);
    return el && !el.classList.contains('hidden') && !el.classList.contains('is-closing');
  };
  if (isOpen('settings-modal')) {
    parts.push('config');
    const activeSTab = document.querySelector('.settings-tabs .tab-btn.active');
    const sRoute = activeSTab?.dataset?.route || activeSTab?.dataset?.stab;
    if (sRoute) parts.push(encodeURIComponent(sRoute));
  } else if (isOpen('quiz-modal')) {
    parts.push('exam');
  } else if (isOpen('transcript-popup-modal')) {
    parts.push('transcript');
  } else if (isOpen('gabarito-preview-modal')) {
    parts.push('preview');
    if (activePreviewPdfIndex !== null) parts.push(String(activePreviewPdfIndex + 1));
  }

  const nextHash = parts.length ? `#/${parts.join('/')}` : '#/';
  if (location.hash !== nextHash) {
    history.replaceState(history.state, '', nextHash);
  }
}

['settings-modal', 'quiz-modal', 'transcript-popup-modal', 'gabarito-preview-modal', 'view-discipline'].forEach(id => {
  const el = document.getElementById(id);
  if (el) {
    new MutationObserver(() => syncRouteHash()).observe(el, { attributes: true, attributeFilter: ['class'] });
  }
});
// AUTO-ROUTING observers: any new tab button added to .settings-tabs or #mobile-bottom-nav automatically updates the URL hash
['#mobile-bottom-nav', '.settings-tabs'].forEach(sel => {
  const el = document.querySelector(sel);
  if (el) {
    new MutationObserver(() => syncRouteHash()).observe(el, { attributes: true, subtree: true, attributeFilter: ['class'] });
  }
});

function goHome(fromPopState = false) {
  demoSimStop();
  hideRestartToast();
  const videoPlaying = !player.paused && !player.ended && !!player.src;
  const audioPlaying = !audioPlayer.paused && !audioPlayer.ended && !!audioPlayer.src;
  if ((videoPlaying || audioPlaying) && currentDiscipline && currentVideoIndex >= 0) {
    dockMiniPlayer(currentDiscipline, currentVideoIndex, audioPlaying);
  } else {
    player.pause();
    player.removeAttribute('src');
    audioPlayer.pause();
    audioPlayer.removeAttribute('src');
  }
  document.getElementById('view-discipline').classList.add('hidden');
  const viewHome = document.getElementById('view-home');
  viewHome.classList.remove('hidden');
  triggerAnim(viewHome, 'view-animate');
  document.getElementById('btn-back').classList.add('hidden');
  document.getElementById('mobile-bottom-nav')?.classList.add('hidden');
  document.body.classList.remove('topbar-hidden', 'disc-scrolled');
  document.getElementById('view-discipline')?.classList.remove('is-scrolled');
  updateTopBarBrand(false);
  renderHome('');
  runGlobalSearch(document.getElementById('search-input')?.value || '');
  syncRouteHash();
  if (!fromPopState && history.state && history.state.view === 'discipline') {
    safeHistoryBack();
  }
}

document.getElementById('btn-back').addEventListener('click', () => {
  const viewDisc = document.getElementById('view-discipline');
  const isMobile = window.innerWidth <= 960;
  if (isMobile && viewDisc && !viewDisc.classList.contains('hidden') && viewDisc.dataset.mobileTab && viewDisc.dataset.mobileTab !== 'temas') {
    setMobileTab('temas', false);
    return;
  }
  goHome(false);
});
document.getElementById('brand-home').addEventListener('click', e => {
  const viewDisc = document.getElementById('view-discipline');
  if (viewDisc && !viewDisc.classList.contains('hidden')) {
    goHome(false);
    return;
  }
  e.stopPropagation();
  const dd = document.getElementById('course-dropdown');
  if (!dd) return;
  if (dd.classList.contains('hidden')) dd.classList.remove('hidden', 'is-closing');
  else closeAnimated(dd);
});
document.addEventListener('click', () => {
  closeAnimated(document.getElementById('course-dropdown'));
});
function normSearch(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function highlightMatch(text, rawQuery) {
  const safe = String(text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const q = rawQuery.trim();
  if (!q) return safe;
  try {
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return safe.replace(new RegExp(`(${escaped})`, 'gi'), '<mark>$1</mark>');
  } catch (e) {
    return safe;
  }
}

const DEFAULT_SEARCH_ORDER = ['disc', 'prof', 'lesson', 'quiz', 'trans'];
const SEARCH_CAT_LABELS = {
  disc: 'Matérias',
  prof: 'Professores',
  lesson: 'Aulas e Podcasts',
  quiz: 'Provas',
  trans: 'Transcrições'
};
let activeSearchFilter = 'all';
let searchOrderPanelOpen = false;

function getSearchOrder() {
  const saved = state.theme.searchOrder;
  if (Array.isArray(saved) && saved.length === DEFAULT_SEARCH_ORDER.length && DEFAULT_SEARCH_ORDER.every(k => saved.includes(k))) {
    return saved;
  }
  return [...DEFAULT_SEARCH_ORDER];
}

let _trSearchSeq = 0;
let _lastTrSearchQuery = '';
let _lastTrSearchHits = [];

function runGlobalSearch(rawQuery, fromAsyncTr = false) {
  const heroCard = document.getElementById('hero-card');
  const box = document.getElementById('global-search-results');
  const clearBtn = document.getElementById('btn-clear-search');
  const qRaw = String(rawQuery || '').trim();
  const isSearching = qRaw.length > 0;

  heroCard?.classList.toggle('searching', isSearching);
  clearBtn?.classList.toggle('hidden', !isSearching);
  document.getElementById('disciplines-grid')?.classList.toggle('hidden', isSearching);
  if (!box) return;
  if (!isSearching) {
    box.classList.add('hidden');
    box.innerHTML = '';
    searchOrderPanelOpen = false;
    _lastTrSearchQuery = '';
    _lastTrSearchHits = [];
    return;
  }

  const q = normSearch(qRaw);
  const discs = catalog?.disciplinas || [];
  const resDiscs = [];
  const resProfs = [];
  const resLessons = [];
  const resQuiz = [];
  const resTrans = [];
  const vidLookup = {};

  for (const d of discs) {
    if (normSearch(d.titulo).includes(q)) resDiscs.push({ d });
    if (d.professora && normSearch(d.professora).includes(q)) resProfs.push({ d });
    const vids = d.videos || [];
    for (let vi = 0; vi < vids.length; vi++) {
      const v = vids[vi];
      vidLookup[v.id] = { d, v, vi };
      if (resLessons.length < 18 && (normSearch(v.titulo).includes(q) || normSearch(v.modulo).includes(q))) {
        resLessons.push({ d, v, vi });
      }
    }
    const avKey = Object.keys(avaliacoesDb || {}).find(k => normSearch(k) === normSearch(d.titulo) || normSearch(d.titulo).includes(normSearch(k)));
    const av = avKey ? avaliacoesDb[avKey] : null;
    if (av && Array.isArray(av.questoes) && resQuiz.length < 15) {
      av.questoes.forEach((qs, qi) => {
        if (resQuiz.length >= 15) return;
        const blob = `${qs.enunciado || ''} ${(qs.alternativas || []).map(a => a.texto || a).join(' ')}`;
        if (normSearch(blob).includes(q)) {
          resQuiz.push({ d, qs, qi });
        }
      });
    }
  }

  if (q.length >= 2) {
    if (_lastTrSearchQuery === q) {
      for (const hit of _lastTrSearchHits) {
        const ref = vidLookup[hit.id];
        if (ref) resTrans.push({ d: ref.d, v: ref.v, vi: ref.vi, cue: hit.cue });
      }
    } else if (!fromAsyncTr) {
      const mySeq = ++_trSearchSeq;
      fetch(`/api/search-transcricoes?q=${encodeURIComponent(qRaw)}`, { cache: 'no-store' })
        .then(r => r.ok ? r.json() : [])
        .then(hits => {
          if (mySeq !== _trSearchSeq) return;
          _lastTrSearchQuery = q;
          _lastTrSearchHits = Array.isArray(hits) ? hits : [];
          runGlobalSearch(qRaw, true);
        })
        .catch(() => {});
    }
  }

  const counts = {
    disc: resDiscs.length,
    prof: resProfs.length,
    lesson: resLessons.length,
    quiz: resQuiz.length,
    trans: resTrans.length
  };
  const totalCount = counts.disc + counts.prof + counts.lesson + counts.quiz + counts.trans;
  const order = getSearchOrder();

  const pillsHtml = `
    <div class="gsr-pills-bar">
      <button type="button" class="gsr-pill ${activeSearchFilter === 'all' ? 'active' : ''}" data-sfilter="all">Todos (${totalCount})</button>
      ${order.map(k => `<button type="button" class="gsr-pill ${activeSearchFilter === k ? 'active' : ''}" data-sfilter="${k}">${SEARCH_CAT_LABELS[k]} (${counts[k]})</button>`).join('')}
      <button type="button" class="gsr-pill order-pill ${searchOrderPanelOpen ? 'active' : ''}" id="btn-gsr-order">⇅ Ordem</button>
    </div>
    <div class="gsr-order-panel ${searchOrderPanelOpen ? '' : 'hidden'}" id="gsr-order-panel">
      <div style="font-size:0.78rem; color:var(--md-on-surface-variant); margin-bottom:4px;">Ordem de exibição das categorias:</div>
      ${order.map((k, idx) => `
        <div class="gsr-order-row">
          <span>${idx + 1}. ${SEARCH_CAT_LABELS[k]}</span>
          <div class="gsr-order-btns">
            <button type="button" data-omove="${idx}" data-odir="-1" ${idx === 0 ? 'disabled' : ''}>↑</button>
            <button type="button" data-omove="${idx}" data-odir="1" ${idx === order.length - 1 ? 'disabled' : ''}>↓</button>
          </div>
        </div>
      `).join('')}
    </div>
  `;

  const sectionRenderers = {
    disc: () => resDiscs.length ? `<div><div class="gsr-group-title">Matérias (${resDiscs.length})</div><div class="gsr-list">${
      resDiscs.map((it, idx) => `
        <button type="button" class="gsr-item" data-gsr="disc" data-idx="${idx}">
          <div class="gsr-item-top"><span class="gsr-badge">Matéria</span><span class="gsr-origin">${it.d.professora || 'Pós-Graduação'}</span></div>
          <div class="gsr-text">${highlightMatch(it.d.titulo, qRaw)}</div>
        </button>`).join('')
    }</div></div>` : '',
    prof: () => resProfs.length ? `<div><div class="gsr-group-title">Professores (${resProfs.length})</div><div class="gsr-list">${
      resProfs.map((it, idx) => `
        <button type="button" class="gsr-item" data-gsr="prof" data-idx="${idx}">
          <div class="gsr-item-top"><span class="gsr-badge">Professor(a)</span><span class="gsr-origin">${it.d.titulo}</span></div>
          <div class="gsr-text">${highlightMatch(it.d.professora, qRaw)}</div>
        </button>`).join('')
    }</div></div>` : '',
    lesson: () => resLessons.length ? `<div><div class="gsr-group-title">Aulas e Podcasts (${resLessons.length})</div><div class="gsr-list">${
      resLessons.map((it, idx) => `
        <button type="button" class="gsr-item" data-gsr="lesson" data-idx="${idx}">
          <div class="gsr-item-top"><span class="gsr-badge">${it.v.tipo === 'audio' ? 'Podcast' : 'Aula'}</span><span class="gsr-origin">${it.d.titulo} • ${it.v.modulo || ''}</span></div>
          <div class="gsr-text">${highlightMatch(it.v.titulo, qRaw)}</div>
        </button>`).join('')
    }</div></div>` : '',
    quiz: () => resQuiz.length ? `<div><div class="gsr-group-title">Questões de Prova (${resQuiz.length})</div><div class="gsr-list">${
      resQuiz.map((it, idx) => `
        <button type="button" class="gsr-item" data-gsr="quiz" data-idx="${idx}">
          <div class="gsr-item-top"><span class="gsr-badge">Prova</span><span class="gsr-origin">${it.d.titulo} • Questão ${it.qi + 1}</span></div>
          <div class="gsr-text">${highlightMatch((it.qs.enunciado || '').slice(0, 180), qRaw)}</div>
        </button>`).join('')
    }</div></div>` : '',
    trans: () => resTrans.length ? `<div><div class="gsr-group-title">Transcrições (${resTrans.length})</div><div class="gsr-list">${
      resTrans.map((it, idx) => `
        <button type="button" class="gsr-item" data-gsr="trans" data-idx="${idx}">
          <div class="gsr-item-top"><span class="gsr-badge">Transcrição • ${fmtTime(it.cue.start)}</span><span class="gsr-origin">${it.d.titulo} • ${it.v.titulo}</span></div>
          <div class="gsr-text">"${highlightMatch(it.cue.text, qRaw)}"</div>
        </button>`).join('')
    }</div></div>` : ''
  };

  const visibleCats = activeSearchFilter === 'all' ? order : [activeSearchFilter];
  const sectionsHtml = visibleCats.map(k => sectionRenderers[k]()).filter(Boolean).join('');
  const emptyLabel = activeSearchFilter === 'all'
    ? `Nenhum resultado encontrado para "<strong>${highlightMatch(qRaw, '')}</strong>".`
    : `Nenhum resultado encontrado em <strong>${SEARCH_CAT_LABELS[activeSearchFilter]}</strong> para "<strong>${highlightMatch(qRaw, '')}</strong>".`;

  box.innerHTML = pillsHtml + (sectionsHtml || `<div style="text-align:center; padding:18px 12px; color:var(--md-on-surface-variant); font-size:0.88rem;">${emptyLabel}</div>`);

  box.querySelectorAll('[data-sfilter]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeSearchFilter = btn.dataset.sfilter;
      runGlobalSearch(qRaw);
    });
  });
  box.querySelector('#btn-gsr-order')?.addEventListener('click', () => {
    searchOrderPanelOpen = !searchOrderPanelOpen;
    runGlobalSearch(qRaw);
  });
  box.querySelectorAll('[data-omove]').forEach(btn => {
    btn.addEventListener('click', () => {
      const i = parseInt(btn.dataset.omove, 10);
      const dir = parseInt(btn.dataset.odir, 10);
      const next = [...getSearchOrder()];
      const j = i + dir;
      if (j < 0 || j >= next.length) return;
      [next[i], next[j]] = [next[j], next[i]];
      state.theme.searchOrder = next;
      saveTheme();
      runGlobalSearch(qRaw);
    });
  });

  box.querySelectorAll('.gsr-item').forEach(btn => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.gsr;
      const i = parseInt(btn.dataset.idx, 10);
      if (type === 'disc') {
        openDiscipline(resDiscs[i].d);
      } else if (type === 'prof') {
        openDiscipline(resProfs[i].d);
      } else if (type === 'lesson') {
        const it = resLessons[i];
        openDiscipline(it.d);
        setTimeout(() => playVideo(it.vi, true), 60);
      } else if (type === 'quiz') {
        const it = resQuiz[i];
        openDiscipline(it.d);
        setTimeout(() => {
          const qBtn = document.querySelector('#avaliacao-grid .pdf-card');
          qBtn?.click();
        }, 120);
      } else if (type === 'trans') {
        const it = resTrans[i];
        openDiscipline(it.d);
        setTimeout(() => {
          playVideo(it.vi, true);
          const mediaEl = it.v.tipo === 'audio' ? audioPlayer : player;
          const targetTime = it.cue.start;
          const jump = () => {
            setTimeout(() => {
              mediaEl.currentTime = targetTime;
              mediaEl.play().catch(() => {});
            }, 60);
          };
          if (mediaEl.readyState >= 1) jump();
          else mediaEl.addEventListener('loadedmetadata', jump, { once: true });
        }, 60);
      }
    });
  });
  box.classList.remove('hidden');
}

document.getElementById('search-input').addEventListener('input', e => runGlobalSearch(e.target.value));
document.getElementById('btn-clear-search')?.addEventListener('click', () => {
  const inp = document.getElementById('search-input');
  if (inp) {
    inp.value = '';
    runGlobalSearch('');
    inp.focus();
  }
});

document.querySelectorAll('.sidebar-column .tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    closeLessonPanels();
    document.querySelectorAll('.sidebar-column .tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const isVideos = btn.dataset.tab === 'videos';
    document.getElementById('list-videos').classList.toggle('hidden', !isVideos);
    document.getElementById('list-modulos').classList.toggle('hidden', isVideos);
  });
});

let _tabCompactLock = false;
function setMobileTab(tab, fromPopState = false) {
  closeLessonPanels();
  const viewDisc = document.getElementById('view-discipline');
  if (!viewDisc) return;
  const prevTab = viewDisc.dataset.mobileTab || 'temas';
  viewDisc.dataset.mobileTab = tab;
  document.querySelectorAll('.mnav-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.mtab === tab);
  });
  if (!fromPopState && !_restoringHash && window.innerWidth <= 960 && tab !== prevTab) {
    _tabCompactLock = true;
    viewDisc.classList.add('is-scrolled');
    document.body.classList.add('disc-scrolled');
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' });
  }
  if (!fromPopState && window.innerWidth <= 960) {
    if (tab !== 'temas' && prevTab === 'temas') {
      history.pushState({ view: 'discipline', mtab: tab }, '');
    } else if (tab !== 'temas' && prevTab !== 'temas') {
      history.replaceState({ view: 'discipline', mtab: tab }, '');
    } else if (tab === 'temas' && prevTab !== 'temas' && history.state && history.state.mtab) {
      safeHistoryBack();
    }
  }
  if (tab === 'temas') {
    document.getElementById('list-videos')?.classList.remove('hidden');
    document.getElementById('list-modulos')?.classList.add('hidden');
    triggerAnim(document.getElementById('list-videos'), 'view-animate');
  } else if (tab === 'ementa') {
    document.getElementById('list-videos')?.classList.add('hidden');
    document.getElementById('list-modulos')?.classList.remove('hidden');
    triggerAnim(document.getElementById('list-modulos'), 'view-animate');
  } else if (tab === 'materiais') {
    triggerAnim(document.getElementById('pdfs-section'), 'view-animate');
  } else if (tab === 'prova') {
    triggerAnim(document.getElementById('avaliacao-section'), 'view-animate');
  }
}

document.querySelectorAll('.mnav-btn').forEach(btn => {
  btn.addEventListener('click', () => setMobileTab(btn.dataset.mtab));
});

let lastScrollY = window.scrollY;
window.addEventListener('scroll', () => {
  const y = window.scrollY;
  const viewDisc = document.getElementById('view-discipline');
  if (viewDisc && !viewDisc.classList.contains('hidden')) {
    updateTopBarBrand(true);
    const canScrollEnough = (document.documentElement.scrollHeight - window.innerHeight) > 140;
    if (y > 40 && _tabCompactLock) _tabCompactLock = false;
    if (y > 80 && canScrollEnough) {
      viewDisc.classList.add('is-scrolled');
      document.body.classList.add('disc-scrolled');
      if (Math.abs(y - lastScrollY) > 6) {
        lessonSummaryPanel?.classList.remove('panel-expanded');
        videoTranscriptPanel?.classList.remove('panel-expanded');
      }
    } else if (y < 10 && !_tabCompactLock) {
      viewDisc.classList.remove('is-scrolled');
      document.body.classList.remove('disc-scrolled');
    }
  }
  if (y <= 30) {
    document.body.classList.remove('topbar-hidden');
  } else if (y > lastScrollY + 8 && y > 65) {
    document.body.classList.add('topbar-hidden');
  } else if (y < lastScrollY - 8) {
    document.body.classList.remove('topbar-hidden');
  }
  lastScrollY = y;
}, { passive: true });

/* QUIZ MODAL (MATERIAL YOU 3 STEPPER) */
const quizModal = document.getElementById('quiz-modal');
const confirmExitQuizModal = document.getElementById('confirm-exit-quiz-modal');
function forceCloseQuizModal(fromPopState = false) {
  closeAnimated(confirmExitQuizModal);
  if (quizModal.classList.contains('hidden') || quizModal.classList.contains('is-closing')) return;
  closeAnimated(quizModal);
  if (!fromPopState && history.state && history.state.modal === 'quiz') {
    safeHistoryBack();
  }
}
function closeQuizModal(fromPopState = false) {
  if (quizModal.classList.contains('hidden')) return;
  if (!quizState.finished && Object.keys(quizState.answers).length > 0) {
    if (fromPopState) {
      history.pushState({ modal: 'quiz' }, '');
    }
    confirmExitQuizModal?.classList.remove('hidden');
    return;
  }
  forceCloseQuizModal(fromPopState);
}
document.getElementById('btn-cancel-exit-quiz')?.addEventListener('click', () => {
  closeAnimated(confirmExitQuizModal);
});
confirmExitQuizModal?.addEventListener('click', e => {
  if (e.target === confirmExitQuizModal) closeAnimated(confirmExitQuizModal);
});
document.getElementById('btn-confirm-exit-quiz')?.addEventListener('click', () => {
  clearQuizSession();
  forceCloseQuizModal(false);
});
const confirmResetQuizModal = document.getElementById('confirm-reset-quiz-modal');
function doResetQuiz() {
  quizState.step = 0;
  quizState.answers = {};
  quizState.finished = false;
  quizState.totalSec = 0;
  quizState.qTimes = {};
  quizState.qEnteredAt = Date.now();
  clearQuizSession();
  renderQuizStep();
}
document.getElementById('btn-reset-quiz')?.addEventListener('click', () => {
  if (!quizState.finished && Object.keys(quizState.answers).length > 0) {
    confirmResetQuizModal?.classList.remove('hidden');
  } else {
    doResetQuiz();
  }
});
document.getElementById('btn-cancel-reset-quiz')?.addEventListener('click', () => {
  closeAnimated(confirmResetQuizModal);
});
confirmResetQuizModal?.addEventListener('click', e => {
  if (e.target === confirmResetQuizModal) closeAnimated(confirmResetQuizModal);
});
document.getElementById('btn-confirm-reset-quiz')?.addEventListener('click', () => {
  closeAnimated(confirmResetQuizModal);
  doResetQuiz();
});

document.getElementById('btn-close-quiz').addEventListener('click', () => closeQuizModal(false));
quizModal.addEventListener('click', e => { if (e.target === quizModal) closeQuizModal(false); });

let quizState = { questoes: [], step: 0, answers: {}, finished: false, totalSec: 0, qTimes: {}, qEnteredAt: 0 };

function getQuizSessionKey() {
  return `neuro_quiz_session_${currentDiscipline?.pasta || 'default'}`;
}
function commitQuizQuestionTime() {
  if (quizState.finished || !quizState.qEnteredAt) return;
  const elapsed = Math.max(0, Math.round((Date.now() - quizState.qEnteredAt) / 1000));
  quizState.qTimes[quizState.step] = (quizState.qTimes[quizState.step] || 0) + elapsed;
  quizState.totalSec = (quizState.totalSec || 0) + elapsed;
  quizState.qEnteredAt = Date.now();
}
function saveQuizSession() {
  try {
    sessionStorage.setItem(getQuizSessionKey(), JSON.stringify({
      step: quizState.step,
      answers: quizState.answers,
      finished: quizState.finished,
      totalSec: quizState.totalSec || 0,
      qTimes: quizState.qTimes || {}
    }));
  } catch (e) {}
}
function clearQuizSession() {
  try {
    sessionStorage.removeItem(getQuizSessionKey());
  } catch (e) {}
}

let currentQuizPdfUrl = '#';
function openQuizModal(pdf) {
  const pasta = currentDiscipline?.pasta || '';
  const questoes = avaliacoesDb[pasta] || [];
  currentQuizPdfUrl = pdf?.url || '#';
  document.getElementById('quiz-title').textContent = `Avaliação — ${currentDiscipline.titulo}`;
  let saved = null;
  try {
    saved = JSON.parse(sessionStorage.getItem(getQuizSessionKey()) || 'null');
  } catch (e) {}
  quizState = saved && typeof saved === 'object'
    ? { questoes, step: saved.step || 0, answers: saved.answers || {}, finished: !!saved.finished, totalSec: saved.totalSec || 0, qTimes: saved.qTimes || {}, qEnteredAt: Date.now() }
    : { questoes, step: 0, answers: {}, finished: false, totalSec: 0, qTimes: {}, qEnteredAt: Date.now() };
  renderQuizStep();
  quizModal.classList.remove('hidden');
  history.pushState({ modal: 'quiz' }, '');
}

function renderQuizStep() {
  const body = document.getElementById('quiz-body');
  const { questoes, step, answers, finished } = quizState;
  const quizCard = document.querySelector('.quiz-modal-card');
  if (quizCard) quizCard.scrollTo({ top: 0, behavior: 'smooth' });

  if (!questoes.length) {
    body.innerHTML = `<p style="color:var(--md-on-surface-variant); line-height:1.5;">Nenhuma questão cadastrada para esta disciplina. Use o botão <strong>📄 PDF</strong> acima para abrir o arquivo.</p>`;
    return;
  }

  if (finished) {
    let acertos = 0;
    questoes.forEach((q, i) => { if (answers[i] === q.correta) acertos++; });
    const pct = Math.round((acertos / questoes.length) * 100);

    const totalTimeStr = fmtTime(quizState.totalSec || 0);
    const qTimesChips = questoes.map((_, i) =>
      `<span class="chip" style="font-size:0.74rem; padding:3px 9px;">Q${i + 1}: ${fmtTime(quizState.qTimes[i] || 0)}</span>`
    ).join('');

    body.innerHTML = `
      <div class="quiz-score-banner">
        <div style="font-size:0.88rem; font-weight:600; opacity:0.85;">Resultado Final</div>
        <div class="quiz-score-num">${acertos} / ${questoes.length} (${pct}%)</div>
        <button id="quiz-time-toggle" type="button" class="pill-btn tonal" style="margin-top:8px; padding:5px 12px; font-size:0.8rem;">
          ⏱ Tempo total: ${totalTimeStr} ▾
        </button>
      </div>
      <div id="quiz-time-breakdown" class="hidden" style="display:flex; flex-wrap:wrap; gap:6px; justify-content:center; padding:10px; background:var(--md-surface-container); border-radius:16px;">
        ${qTimesChips}
      </div>
      <div id="quiz-review-list"></div>
      <div class="quiz-footer" style="margin-top:16px; display:flex; gap:10px; flex-wrap:wrap;">
        <button id="quiz-save-pdf-btn" class="pill-btn tonal" type="button" style="flex:1; white-space:nowrap;">📄 Salvar Gabarito ▴</button>
        <button id="quiz-retry-btn" class="pill-btn filled" style="flex:1;">↻ Refazer Avaliação</button>
      </div>
    `;

    document.getElementById('quiz-time-toggle')?.addEventListener('click', () => {
      const bd = document.getElementById('quiz-time-breakdown');
      if (!bd) return;
      const isHidden = bd.classList.toggle('hidden');
      document.getElementById('quiz-time-toggle').textContent = `⏱ Tempo total: ${totalTimeStr} ${isHidden ? '▾' : '▴'}`;
    });

    const list = document.getElementById('quiz-review-list');
    questoes.forEach((q, i) => {
      const userAns = answers[i];
      const isUnanswered = userAns === undefined;
      const ok = !isUnanswered && userAns === q.correta;
      const badgeCls = isUnanswered ? 'unanswered' : (ok ? 'ok' : 'err');
      const badgeTxt = isUnanswered ? '— Não respondida' : (ok ? '✓ Correta' : '✗ Incorreta');
      const item = document.createElement('div');
      item.className = 'quiz-review-item';
      item.innerHTML = `
        <span class="quiz-review-badge ${badgeCls}">${badgeTxt} • Questão ${i + 1}</span>
        <div style="font-weight:600; margin-bottom:6px;">${q.enunciado}</div>
        <div style="color:var(--md-on-surface-variant); font-size:0.84rem;">
          <strong>Gabarito:</strong> ${String.fromCharCode(65 + q.correta)}) ${q.opcoes[q.correta]}
          ${!ok && !isUnanswered ? `<br><strong>Sua resposta:</strong> ${String.fromCharCode(65 + userAns)}) ${q.opcoes[userAns]}` : ''}
          ${q.comentario ? `<br><strong>Comentário:</strong> ${q.comentario}` : ''}
        </div>
      `;
      list.appendChild(item);
    });

    const buildGabaritoHtml = (orientation = 'portrait') => {
      const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const tExp = s => (window.portalI18n ? window.portalI18n.t(s) : s);
      const htmlLang = window.portalI18n?.getLang?.() === 'en' ? 'en' : (window.portalI18n?.getLang?.() === 'es' ? 'es' : 'pt-BR');
      const itemsHtml = questoes.map((q, i) => {
        const userAns = answers[i];
        const isUnanswered = userAns === undefined;
        const ok = !isUnanswered && userAns === q.correta;
        const badgeCls = isUnanswered ? 'unanswered' : (ok ? 'ok' : 'err');
        const badgeTxt = tExp(isUnanswered ? '— Não respondida' : (ok ? '✓ Correta' : '✗ Incorreta'));
        return `
          <div class="item">
            <div class="badge ${badgeCls}">${badgeTxt} • ${tExp('Questão')} ${i + 1} (${fmtTime(quizState.qTimes[i] || 0)})</div>
            <div class="q">${esc(q.enunciado)}</div>
            <div class="meta">
              <strong>${tExp('Gabarito:')}</strong> ${String.fromCharCode(65 + q.correta)}) ${esc(q.opcoes[q.correta])}
              ${!ok && !isUnanswered ? `<br><strong>${tExp('Sua resposta:')}</strong> ${String.fromCharCode(65 + userAns)}) ${esc(q.opcoes[userAns])}` : ''}
              ${q.comentario ? `<br><strong>${tExp('Comentário:')}</strong> ${esc(q.comentario)}` : ''}
            </div>
          </div>
        `;
      }).join('');

      return `<!DOCTYPE html><html lang="${htmlLang}"><head><meta charset="UTF-8"><title>${tExp('Gabarito')} — ${esc(currentDiscipline?.titulo)}</title>
        <style>
          @page { size: ${orientation}; margin: 14mm; }
          body { font-family: system-ui, -apple-system, sans-serif; color: #1a1c1e; margin: 0; padding: 18px; line-height: 1.45; background: #fff; }
          h1 { font-size: 18px; margin: 0 0 4px; }
          .sub { font-size: 13px; color: #555; margin-bottom: 16px; }
          .score { background: #e8f1ff; color: #003a70; padding: 12px 16px; border-radius: 12px; font-weight: 700; margin-bottom: 18px; }
          .item { border: 1px solid #d9dee6; border-radius: 12px; padding: 12px 14px; margin-bottom: 12px; page-break-inside: avoid; }
          .badge { display: inline-block; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; margin-bottom: 6px; color: #fff; }
          .ok { background: #2e7d32; } .err { background: #c62828; } .unanswered { background: #d97706; }
          .q { font-weight: 600; font-size: 13px; margin-bottom: 6px; text-align: justify; }
          .meta { font-size: 12px; color: #333; }
        </style></head><body>
        <h1>${window.portalI18n ? window.portalI18n.t('Gabarito') : 'Gabarito'} — ${esc(currentDiscipline?.titulo)}</h1>
        <div class="sub">${esc(selectedCourseName || (typeof getAppBrandName === 'function' ? getAppBrandName() : 'Study Vault'))}</div>
        <div class="score">${window.portalI18n ? window.portalI18n.t('Resultado Final') : 'Resultado Final'}: ${acertos} / ${questoes.length} (${pct}%) • ${window.portalI18n ? window.portalI18n.t('Tempo total:') : 'Tempo total:'} ${totalTimeStr}</div>
        ${itemsHtml}
      </body></html>`;
    };

    const buildGabaritoPng = (orientation = 'portrait') => {
      const width = orientation === 'landscape' ? 1400 : 900;
      const pad = 40;
      const innerW = width - pad * 2;
      const tmp = document.createElement('canvas').getContext('2d');

      const wrapLines = (text, font, maxW) => {
        tmp.font = font;
        const words = String(text || '').split(/\s+/);
        const lines = [];
        let line = '';
        for (const w of words) {
          const test = line ? `${line} ${w}` : w;
          if (tmp.measureText(test).width > maxW && line) {
            lines.push(line);
            line = w;
          } else {
            line = test;
          }
        }
        if (line) lines.push(line);
        return lines;
      };

      const blocks = questoes.map((q, i) => {
        const userAns = answers[i];
        const isUnanswered = userAns === undefined;
        const ok = !isUnanswered && userAns === q.correta;
        const qLines = wrapLines(q.enunciado, '600 18px system-ui, sans-serif', innerW - 36);
        const tExp = s => (window.portalI18n ? window.portalI18n.t(s) : s);
        const gLines = wrapLines(`${tExp('Gabarito:')} ${String.fromCharCode(65 + q.correta)}) ${q.opcoes[q.correta]}`, '16px system-ui, sans-serif', innerW - 36);
        const uLines = (!ok && !isUnanswered)
          ? wrapLines(`${tExp('Sua resposta:')} ${String.fromCharCode(65 + userAns)}) ${q.opcoes[userAns]}`, '16px system-ui, sans-serif', innerW - 36)
          : [];
        const cLines = q.comentario
          ? wrapLines(`${tExp('Comentário:')} ${q.comentario}`, '15px system-ui, sans-serif', innerW - 36)
          : [];
        const h = 44 + qLines.length * 24 + 8 + (gLines.length + uLines.length + cLines.length) * 22 + 20;
        return { i, ok, isUnanswered, qLines, gLines, uLines, cLines, h };
      });

      const totalH = pad + 115 + blocks.reduce((s, b) => s + b.h + 16, 0) + pad;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = totalH;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, totalH);

      let y = pad;
      ctx.fillStyle = '#1a1c1e';
      ctx.font = '700 24px system-ui, sans-serif';
      ctx.fillText(`${window.portalI18n ? window.portalI18n.t('Gabarito') : 'Gabarito'} — ${currentDiscipline?.titulo || ''}`, pad, y + 22);
      y += 34;
      ctx.fillStyle = '#555555';
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText(selectedCourseName || (typeof getAppBrandName === 'function' ? getAppBrandName() : 'Study Vault'), pad, y + 16);
      y += 30;

      ctx.fillStyle = '#e8f1ff';
      ctx.beginPath();
      ctx.roundRect(pad, y, innerW, 44, 12);
      ctx.fill();
      ctx.fillStyle = '#003a70';
      ctx.font = '700 18px system-ui, sans-serif';
      const rfLbl = window.portalI18n ? window.portalI18n.t('Resultado Final') : 'Resultado Final';
      const tmLbl = window.portalI18n ? window.portalI18n.t('Tempo:') : 'Tempo:';
      ctx.fillText(`${rfLbl}: ${acertos} / ${questoes.length} (${pct}%) • ${tmLbl} ${totalTimeStr}`, pad + 18, y + 28);
      y += 62;

      for (const b of blocks) {
        ctx.strokeStyle = '#d9dee6';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(pad, y, innerW, b.h, 14);
        ctx.stroke();

        const tExp = s => (window.portalI18n ? window.portalI18n.t(s) : s);
        const bLabel = tExp(b.isUnanswered ? '— Não respondida' : (b.ok ? '✓ Correta' : '✗ Incorreta'));
        const badgeText = `${bLabel} • ${tExp('Questão')} ${b.i + 1} (${fmtTime(quizState.qTimes[b.i] || 0)})`;
        ctx.font = '700 13px system-ui, sans-serif';
        const badgeW = Math.ceil(ctx.measureText(badgeText).width) + 24;
        ctx.fillStyle = b.isUnanswered ? '#d97706' : (b.ok ? '#2e7d32' : '#c62828');
        ctx.beginPath();
        ctx.roundRect(pad + 18, y + 14, badgeW, 24, 999);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(badgeText, pad + 28, y + 30);

        let cy = y + 58;
        ctx.fillStyle = '#1a1c1e';
        ctx.font = '600 18px system-ui, sans-serif';
        for (const l of b.qLines) { ctx.fillText(l, pad + 18, cy); cy += 24; }
        cy += 6;
        ctx.fillStyle = '#333333';
        ctx.font = '16px system-ui, sans-serif';
        for (const l of b.gLines) { ctx.fillText(l, pad + 18, cy); cy += 22; }
        for (const l of b.uLines) { ctx.fillText(l, pad + 18, cy); cy += 22; }
        ctx.fillStyle = '#555555';
        ctx.font = '15px system-ui, sans-serif';
        for (const l of b.cLines) { ctx.fillText(l, pad + 18, cy); cy += 22; }

        y += b.h + 16;
      }
      return canvas.toDataURL('image/png');
    };

    const previewModal = document.getElementById('gabarito-preview-modal');
    const previewBody = document.getElementById('gabarito-preview-body');
    const previewTitle = document.getElementById('gabarito-preview-title');
    const downloadBtn = document.getElementById('btn-download-gabarito');

    document.getElementById('btn-close-gabarito-preview')?.addEventListener('click', () => {
      closeAnimated(previewModal);
    });
    previewModal?.addEventListener('click', e => {
      if (e.target === previewModal) closeAnimated(previewModal);
    });

    const buildGabaritoPdfBlob = (orientation = 'portrait') => {
      const pngDataUrl = buildGabaritoPng(orientation);
      const img = new Image();
      return new Promise(resolve => {
        img.onload = () => {
          const isLand = orientation === 'landscape';
          const pageW = isLand ? 842 : 595; // A4 pt
          const pageH = isLand ? 595 : 842;
          const margin = 24;
          const drawW = pageW - margin * 2;
          const scale = drawW / img.width;
          const sliceSrcH = Math.floor((pageH - margin * 2) / scale);

          const jpegPages = [];
          for (let sy = 0; sy < img.height; sy += sliceSrcH) {
            const sh = Math.min(sliceSrcH, img.height - sy);
            const c = document.createElement('canvas');
            c.width = img.width;
            c.height = sh;
            const ctx = c.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, c.width, c.height);
            ctx.drawImage(img, 0, sy, img.width, sh, 0, 0, img.width, sh);
            const b64 = c.toDataURL('image/jpeg', 0.92).split(',')[1];
            const bin = atob(b64);
            const bytes = new Uint8Array(bin.length);
            for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
            jpegPages.push({ bytes, w: c.width, h: sh, drawH: sh * scale });
          }

          // Assemble minimal valid PDF 1.4
          const parts = [];
          const offsets = [0];
          let byteLen = 0;
          const pushStr = s => {
            const b = new TextEncoder().encode(s);
            parts.push(b);
            byteLen += b.length;
          };
          const pushBytes = b => {
            parts.push(b);
            byteLen += b.length;
          };

          pushStr('%PDF-1.4\n');
          const n = jpegPages.length;
          // 1: Catalog, 2: Pages, then per page: Page(3+i*3), Content(4+i*3), Image(5+i*3)
          offsets[1] = byteLen;
          pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

          const kids = jpegPages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
          offsets[2] = byteLen;
          pushStr(`2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${n} >>\nendobj\n`);

          jpegPages.forEach((p, i) => {
            const pageId = 3 + i * 3;
            const contId = 4 + i * 3;
            const imgId = 5 + i * 3;
            const yPos = (pageH - margin - p.drawH).toFixed(2);

            offsets[pageId] = byteLen;
            pushStr(`${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contId} 0 R >>\nendobj\n`);

            const streamStr = `q\n${drawW.toFixed(2)} 0 0 ${p.drawH.toFixed(2)} ${margin} ${yPos} cm\n/Im0 Do\nQ\n`;
            offsets[contId] = byteLen;
            pushStr(`${contId} 0 obj\n<< /Length ${streamStr.length} >>\nstream\n${streamStr}endstream\nendobj\n`);

            offsets[imgId] = byteLen;
            pushStr(`${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`);
            pushBytes(p.bytes);
            pushStr('\nendstream\nendobj\n');
          });

          const xrefPos = byteLen;
          const totalObjs = 2 + n * 3 + 1;
          pushStr(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
          for (let id = 1; id < totalObjs; id++) {
            pushStr(String(offsets[id]).padStart(10, '0') + ' 00000 n \n');
          }
          pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);
          resolve({ blob: new Blob(parts, { type: 'application/pdf' }), previewUrl: pngDataUrl });
        };
        img.src = pngDataUrl;
      });
    };

    const perPageSelect = document.getElementById('gabarito-per-page');
    let currentExportMode = null;

    const buildGabaritoPages = (orientation = 'portrait', perPage = 0) => {
      const isLand = orientation === 'landscape';
      const width = isLand ? 1273 : 900;
      const height = isLand ? 900 : 1273;
      const pad = 40;
      const innerW = width - pad * 2;
      const tmp = document.createElement('canvas').getContext('2d');

      const wrapLines = (text, font, maxW) => {
        tmp.font = font;
        const words = String(text || '').split(/\s+/);
        const lines = [];
        let line = '';
        for (const w of words) {
          const test = line ? `${line} ${w}` : w;
          if (tmp.measureText(test).width > maxW && line) {
            lines.push(line);
            line = w;
          } else {
            line = test;
          }
        }
        if (line) lines.push(line);
        return lines;
      };

      const blocks = questoes.map((q, i) => {
        const userAns = answers[i];
        const isUnanswered = userAns === undefined;
        const ok = !isUnanswered && userAns === q.correta;
        const qLines = wrapLines(q.enunciado, '600 17px system-ui, sans-serif', innerW - 36);
        const tExp = s => (window.portalI18n ? window.portalI18n.t(s) : s);
        const gLines = wrapLines(`${tExp('Gabarito:')} ${String.fromCharCode(65 + q.correta)}) ${q.opcoes[q.correta]}`, '15px system-ui, sans-serif', innerW - 36);
        const uLines = (!ok && !isUnanswered)
          ? wrapLines(`${tExp('Sua resposta:')} ${String.fromCharCode(65 + userAns)}) ${q.opcoes[userAns]}`, '15px system-ui, sans-serif', innerW - 36)
          : [];
        const cLines = q.comentario
          ? wrapLines(`${tExp('Comentário:')} ${q.comentario}`, '14px system-ui, sans-serif', innerW - 36)
          : [];
        const h = 44 + qLines.length * 22 + 8 + (gLines.length + uLines.length + cLines.length) * 20 + 18;
        return { i, ok, isUnanswered, qLines, gLines, uLines, cLines, h };
      });

      const pages = [];
      let curPage = [];
      let curY = pad + 122;

      for (const b of blocks) {
        const hitCountLimit = perPage > 0 && curPage.length >= perPage;
        const hitHeightLimit = curPage.length > 0 && (curY + b.h > height - pad);
        if (hitCountLimit || hitHeightLimit) {
          pages.push(curPage);
          curPage = [];
          curY = pad;
        }
        curPage.push(b);
        curY += b.h + 14;
      }
      if (curPage.length) pages.push(curPage);

      return pages.map((pageBlocks, pIdx) => {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);

        let y = pad;
        if (pIdx === 0) {
          ctx.fillStyle = '#1a1c1e';
          ctx.font = '700 22px system-ui, sans-serif';
          ctx.fillText(`${window.portalI18n ? window.portalI18n.t('Gabarito') : 'Gabarito'} — ${currentDiscipline?.titulo || ''}`, pad, y + 20);
          y += 32;
          ctx.fillStyle = '#555555';
          ctx.font = '15px system-ui, sans-serif';
          ctx.fillText(selectedCourseName || (typeof getAppBrandName === 'function' ? getAppBrandName() : 'Study Vault'), pad, y + 14);
          y += 28;

          ctx.fillStyle = '#e8f1ff';
          ctx.beginPath();
          ctx.roundRect(pad, y, innerW, 42, 12);
          ctx.fill();
          ctx.fillStyle = '#003a70';
          ctx.font = '700 17px system-ui, sans-serif';
          const rfLblP = window.portalI18n ? window.portalI18n.t('Resultado Final') : 'Resultado Final';
          const tmLblP = window.portalI18n ? window.portalI18n.t('Tempo:') : 'Tempo:';
          ctx.fillText(`${rfLblP}: ${acertos} / ${questoes.length} (${pct}%) • ${tmLblP} ${totalTimeStr}`, pad + 16, y + 26);
          y += 58;
        }

        for (const b of pageBlocks) {
          ctx.strokeStyle = '#d9dee6';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(pad, y, innerW, b.h, 14);
          ctx.stroke();

          const tExp = s => (window.portalI18n ? window.portalI18n.t(s) : s);
          const bLabel = tExp(b.isUnanswered ? '— Não respondida' : (b.ok ? '✓ Correta' : '✗ Incorreta'));
          const badgeText = `${bLabel} • ${tExp('Questão')} ${b.i + 1} (${fmtTime(quizState.qTimes[b.i] || 0)})`;
          ctx.font = '700 13px system-ui, sans-serif';
          const badgeW = Math.ceil(ctx.measureText(badgeText).width) + 24;

          ctx.fillStyle = b.isUnanswered ? '#d97706' : (b.ok ? '#2e7d32' : '#c62828');
          ctx.beginPath();
          ctx.roundRect(pad + 16, y + 12, badgeW, 24, 999);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillText(badgeText, pad + 28, y + 28);

          let cy = y + 54;
          ctx.fillStyle = '#1a1c1e';
          ctx.font = '600 17px system-ui, sans-serif';
          for (const l of b.qLines) { ctx.fillText(l, pad + 16, cy); cy += 22; }
          cy += 6;
          ctx.fillStyle = '#333333';
          ctx.font = '15px system-ui, sans-serif';
          for (const l of b.gLines) { ctx.fillText(l, pad + 16, cy); cy += 20; }
          for (const l of b.uLines) { ctx.fillText(l, pad + 16, cy); cy += 20; }
          ctx.fillStyle = '#555555';
          ctx.font = '14px system-ui, sans-serif';
          for (const l of b.cLines) { ctx.fillText(l, pad + 16, cy); cy += 20; }

          y += b.h + 14;
        }

        ctx.fillStyle = '#888888';
        ctx.font = '12px system-ui, sans-serif';
        const tExpP = s => (window.portalI18n ? window.portalI18n.t(s) : s);
        ctx.fillText(`${tExpP('Página')} ${pIdx + 1} ${tExpP('de')} ${pages.length}`, width - pad - 85, height - 16);

        return canvas;
      });
    };

    const buildPdfFromCanvases = (canvases, orientation = 'portrait') => {
      const isLand = orientation === 'landscape';
      const pageW = isLand ? 842 : 595;
      const pageH = isLand ? 595 : 842;

      const jpegPages = canvases.map(c => {
        const b64 = c.toDataURL('image/jpeg', 0.92).split(',')[1];
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
        return { bytes, w: c.width, h: c.height };
      });

      const parts = [];
      const offsets = [0];
      let byteLen = 0;
      const pushStr = s => { const b = new TextEncoder().encode(s); parts.push(b); byteLen += b.length; };
      const pushBytes = b => { parts.push(b); byteLen += b.length; };

      pushStr('%PDF-1.4\n');
      const n = jpegPages.length;
      offsets[1] = byteLen;
      pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
      const kids = jpegPages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
      offsets[2] = byteLen;
      pushStr(`2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${n} >>\nendobj\n`);

      jpegPages.forEach((p, i) => {
        const pageId = 3 + i * 3;
        const contId = 4 + i * 3;
        const imgId = 5 + i * 3;
        offsets[pageId] = byteLen;
        pushStr(`${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contId} 0 R >>\nendobj\n`);
        const streamStr = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
        offsets[contId] = byteLen;
        pushStr(`${contId} 0 obj\n<< /Length ${streamStr.length} >>\nstream\n${streamStr}endstream\nendobj\n`);
        offsets[imgId] = byteLen;
        pushStr(`${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`);
        pushBytes(p.bytes);
        pushStr('\nendstream\nendobj\n');
      });

      const xrefPos = byteLen;
      const totalObjs = 2 + n * 3 + 1;
      pushStr(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
      for (let id = 1; id < totalObjs; id++) {
        pushStr(String(offsets[id]).padStart(10, '0') + ' 00000 n \n');
      }
      pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);
      return new Blob(parts, { type: 'application/pdf' });
    };

    const renderExportPreview = () => {
      if (!currentExportMode) return;
      document.getElementById('gabarito-per-page-row')?.classList.remove('hidden');
      document.getElementById('btn-open-newtab-gabarito')?.classList.add('hidden');
      const perPage = parseInt(perPageSelect?.value || '0', 10);
      const isPdf = currentExportMode.startsWith('pdf-');
      const ori = currentExportMode.endsWith('landscape') ? 'landscape' : 'portrait';
      const oriLabel = ori === 'landscape' ? 'Horizontal' : 'Vertical';

      const canvases = buildGabaritoPages(ori, perPage);
      const urls = canvases.map(c => c.toDataURL('image/png'));
      previewBody.innerHTML = urls.map((u, idx) => `<div class="gabarito-page-wrap"><img src="${u}" alt="Página ${idx + 1}" /></div>`).join('');

      if (isPdf) {
        previewTitle.textContent = `Prévia PDF (${oriLabel})`;
        document.getElementById('btn-download-gabarito-zip')?.classList.add('hidden');
        const blob = buildPdfFromCanvases(canvases, ori);
        const blobUrl = URL.createObjectURL(blob);
        downloadBtn.textContent = `⬇ Baixar PDF (${urls.length} pág.)`;
        downloadBtn.onclick = () => {
          const a = document.createElement('a');
          a.href = blobUrl;
          a.download = `gabarito-${(currentDiscipline?.pasta || 'prova').toLowerCase().replace(/\s+/g, '-')}.pdf`;
          a.click();
        };
      } else {
        previewTitle.textContent = `Prévia PNG (${oriLabel})`;
        const base = `gabarito-${(currentDiscipline?.pasta || 'prova').toLowerCase().replace(/\s+/g, '-')}`;
        let zipBtn = document.getElementById('btn-download-gabarito-zip');
        if (!zipBtn && downloadBtn && downloadBtn.parentElement) {
          zipBtn = document.createElement('button');
          zipBtn.id = 'btn-download-gabarito-zip';
          zipBtn.type = 'button';
          zipBtn.className = 'pill-btn tonal hidden';
          downloadBtn.parentElement.insertBefore(zipBtn, downloadBtn);
        }
        if (urls.length > 1 && zipBtn) {
          zipBtn.textContent = window.portalI18n ? window.portalI18n.t('⬇ Baixar ZIP') : '⬇ Baixar ZIP';
          zipBtn.classList.remove('hidden');
          zipBtn.onclick = () => downloadPngPagesAsZip(canvases, base);
          downloadBtn.textContent = window.portalI18n ? window.portalI18n.t('⬇ Baixar separados') : '⬇ Baixar separados';
        } else {
          zipBtn?.classList.add('hidden');
          downloadBtn.textContent = '⬇ Baixar PNG';
        }
        downloadBtn.onclick = () => {
          urls.forEach((u, idx) => {
            const a = document.createElement('a');
            a.href = u;
            a.download = urls.length > 1 ? `${base}-pag${idx + 1}.png` : `${base}.png`;
            a.click();
          });
        };
      }
    };

    if (perPageSelect) perPageSelect.onchange = renderExportPreview;

    const handleExport = (mode) => {
      if (mode === 'html') {
        const win = window.open('', '_blank');
        if (!win) return;
        win.document.write(buildGabaritoHtml('portrait'));
        win.document.close();
        return;
      }
      currentExportMode = mode;
      renderExportPreview();
      previewModal?.classList.remove('hidden');
      history.pushState({ modal: 'gabarito-preview' }, '');
    };

    const saveBtn = document.getElementById('quiz-save-pdf-btn');
    let floatMenu = null;
    let floatSubmenu = null;

    const closeFloatMenus = () => {
      floatSubmenu?.remove();
      floatSubmenu = null;
      floatMenu?.remove();
      floatMenu = null;
      if (saveBtn) saveBtn.textContent = '📄 Salvar Gabarito ▴';
    };

    saveBtn?.addEventListener('click', e => {
      e.stopPropagation();
      if (floatMenu) {
        closeFloatMenus();
        return;
      }
      saveBtn.textContent = '📄 Salvar Gabarito ▾';
      const rect = saveBtn.getBoundingClientRect();
      floatMenu = document.createElement('div');
      floatMenu.className = 'save-menu-fixed';
      floatMenu.innerHTML = `
        <button type="button" class="save-menu-btn" data-parent="pdf"><span>PDF</span><span>▸</span></button>
        <button type="button" class="save-menu-btn" data-parent="png"><span>PNG</span><span>▸</span></button>
        <button type="button" class="save-menu-btn" data-direct="html">HTML</button>
      `;
      document.body.appendChild(floatMenu);
      const mh = floatMenu.offsetHeight;
      const mw = floatMenu.offsetWidth;
      floatMenu.style.left = `${Math.max(8, Math.min(window.innerWidth - mw - 8, rect.left + rect.width / 2 - mw / 2))}px`;
      floatMenu.style.top = `${Math.max(8, rect.top - mh - 8)}px`;

      floatMenu.querySelectorAll('[data-parent]').forEach(pb => {
        pb.addEventListener('click', ev => {
          ev.stopPropagation();
          const fmt = pb.dataset.parent;
          floatSubmenu?.remove();
          floatSubmenu = document.createElement('div');
          floatSubmenu.className = 'save-submenu-fixed';
          floatSubmenu.innerHTML = `
            <button type="button" class="save-menu-btn" data-ori="portrait">Vertical</button>
            <button type="button" class="save-menu-btn" data-ori="landscape">Horizontal</button>
          `;
          document.body.appendChild(floatSubmenu);
          const pRect = pb.getBoundingClientRect();
          const sw = floatSubmenu.offsetWidth;
          const leftPos = (pRect.right + 6 + sw <= window.innerWidth - 8)
            ? pRect.right + 6
            : Math.max(8, pRect.left - sw - 6);
          floatSubmenu.style.left = `${leftPos}px`;
          floatSubmenu.style.top = `${pRect.top}px`;

          floatSubmenu.querySelectorAll('[data-ori]').forEach(ob => {
            ob.addEventListener('click', ev2 => {
              ev2.stopPropagation();
              const ori = ob.dataset.ori;
              closeFloatMenus();
              handleExport(`${fmt}-${ori}`);
            });
          });
        });
      });

      floatMenu.querySelector('[data-direct="html"]')?.addEventListener('click', ev => {
        ev.stopPropagation();
        closeFloatMenus();
        handleExport('html');
      });
    });

    document.addEventListener('click', closeFloatMenus);

    document.getElementById('quiz-retry-btn').onclick = () => {
      quizState.step = 0;
      quizState.answers = {};
      quizState.finished = false;
      quizState.totalSec = 0;
      quizState.qTimes = {};
      quizState.qEnteredAt = Date.now();
      clearQuizSession();
      renderQuizStep();
    };
    return;
  }

  const q = questoes[step];
  const answeredCount = Object.keys(answers).length;
  const pct = Math.round(((step + 1) / questoes.length) * 100);

  body.innerHTML = `
    <div class="quiz-meta-row">
      <span>Questão ${step + 1} de ${questoes.length}</span>
      <span>${answeredCount}/${questoes.length} respondidas (${pct}%)</span>
    </div>
    <div class="quiz-segments" id="quiz-segs"></div>
    <div class="quiz-question-card">
      <div class="quiz-question-text">${q.enunciado}</div>
      <div id="quiz-opts" style="display:flex; flex-direction:column; gap:10px;"></div>
    </div>
    <div class="quiz-footer">
      <button id="quiz-prev" class="pill-btn outlined" ${step === 0 ? 'disabled' : ''}>← Anterior</button>
      <div style="display:flex; align-items:center; gap:8px;">
        <a id="quiz-pdf-link" class="icon-btn" href="${currentQuizPdfUrl}" target="_blank" rel="noopener" title="Abrir PDF da Avaliação" aria-label="Abrir PDF da Avaliação" style="text-decoration:none; background:var(--md-surface-container-high);">📄</a>
        <button id="btn-reset-quiz" class="icon-btn" type="button" title="Recomeçar avaliação" aria-label="Recomeçar avaliação" style="background:var(--md-surface-container-high);">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 5V2L8 6l4 4V7c3.31 0 6 2.69 6 6 0 2.97-2.17 5.43-5 5.91v2.02c3.95-.49 7-3.85 7-7.93 0-4.42-3.58-8-8-8zm-6 8c0-1.65.67-3.15 1.76-4.24L6.34 7.34C4.9 8.79 4 10.79 4 13c0 4.08 3.05 7.44 7 7.93v-2.02c-2.83-.48-5-2.94-5-5.91z"/></svg>
        </button>
      </div>
      <button id="quiz-next" class="pill-btn filled">${step === questoes.length - 1 ? 'Finalizar ✓' : 'Próxima →'}</button>
    </div>
  `;

  const segs = document.getElementById('quiz-segs');
  questoes.forEach((_, i) => {
    const s = document.createElement('button');
    s.type = 'button';
    s.className = `quiz-seg ${answers[i] !== undefined ? 'answered' : ''} ${i === step ? 'current' : ''}`;
    s.title = `Ir para questão ${i + 1}`;
    s.onclick = () => { commitQuizQuestionTime(); quizState.step = i; saveQuizSession(); renderQuizStep(); };
    segs.appendChild(s);
  });

  const optsEl = document.getElementById('quiz-opts');
  q.opcoes.forEach((op, oi) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `quiz-option ${answers[step] === oi ? 'selected' : ''}`;
    btn.innerHTML = `<span class="quiz-letter">${String.fromCharCode(65 + oi)}</span><span>${op}</span>`;
    btn.onclick = () => {
      if (quizState.answers[step] === oi) {
        delete quizState.answers[step];
      } else {
        quizState.answers[step] = oi;
      }
      saveQuizSession();
      renderQuizStep();
    };
    optsEl.appendChild(btn);
  });

  document.getElementById('btn-reset-quiz')?.addEventListener('click', () => {
    if (!quizState.finished && Object.keys(quizState.answers).length > 0) {
      confirmResetQuizModal?.classList.remove('hidden');
    } else {
      doResetQuiz();
    }
  });
  document.getElementById('quiz-prev').onclick = () => {
    if (quizState.step > 0) { commitQuizQuestionTime(); quizState.step--; saveQuizSession(); renderQuizStep(); }
  };
  document.getElementById('quiz-next').onclick = () => {
    commitQuizQuestionTime();
    if (quizState.step < questoes.length - 1) {
      quizState.step++;
      saveQuizSession();
      renderQuizStep();
    } else {
      quizState.finished = true;
      saveQuizSession();
      renderQuizStep();
    }
  };
}

/* SETTINGS MODAL */
const modal = document.getElementById('settings-modal');
function closeSettingsModal(fromPopState = false) {
  if (modal.classList.contains('hidden') || modal.classList.contains('is-closing')) return;
  closeAnimated(modal);
  if (!fromPopState && history.state && history.state.modal === 'settings') {
    safeHistoryBack();
  }
}
document.getElementById('btn-toggle-podcast-expand')?.addEventListener('click', () => {
  document.getElementById('audio-player-shell')?.classList.toggle('podcast-expanded');
});

document.querySelectorAll('.settings-tabs .tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.settings-tabs .tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const targetId = `stab-${btn.dataset.stab}`;
    document.querySelectorAll('.settings-tab-pane').forEach(pane => {
      const show = pane.id === targetId;
      pane.classList.toggle('hidden', !show);
      if (show) triggerAnim(pane, 'view-animate');
    });
  });
});

document.getElementById('btn-settings').addEventListener('click', () => {
  modal.classList.remove('hidden');
  history.pushState({ modal: 'settings' }, '');
});
document.getElementById('btn-close-settings').addEventListener('click', () => closeSettingsModal(false));
modal.addEventListener('click', e => { if (e.target === modal) closeSettingsModal(false); });

/* ANDROID BACK BUTTON (popstate) & PC ESC KEY */
window.addEventListener('popstate', () => {
  if (ignoreNextPopState) {
    ignoreNextPopState = false;
    return;
  }
  const curHash = decodeURIComponent(location.hash || '');
  const gabaritoPrev = document.getElementById('gabarito-preview-modal');
  if (gabaritoPrev && !gabaritoPrev.classList.contains('hidden')) {
    if (/\/preview(\/\d+)?$/.test(curHash)) return;
    closeAnimated(gabaritoPrev);
    return;
  }
  if (!modal.classList.contains('hidden')) {
    if (/\/config(\/[a-z0-9_-]+)?$/i.test(curHash)) return;
    closeSettingsModal(true);
    return;
  }
  if (!quizModal.classList.contains('hidden')) {
    if (/\/(exam|prova)$/i.test(curHash)) return;
    closeQuizModal(true);
    return;
  }
  const viewDisc = document.getElementById('view-discipline');
  if (viewDisc && !viewDisc.classList.contains('hidden')) {
    if (currentDiscipline && (curHash.includes(`/${currentDiscipline.pasta}`) || curHash.includes(`/${currentDiscipline.titulo}`))) {
      return;
    }
    if (window.innerWidth <= 960 && viewDisc.dataset.mobileTab && viewDisc.dataset.mobileTab !== 'temas') {
      setMobileTab('temas', true);
      return;
    }
    goHome(true);
  }
});

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (document.fullscreenElement) return;
  const gabaritoPrev = document.getElementById('gabarito-preview-modal');
  if (gabaritoPrev && !gabaritoPrev.classList.contains('hidden')) {
    closeAnimated(gabaritoPrev);
    if (history.state && history.state.modal === 'gabarito-preview') safeHistoryBack();
    return;
  }
  if (!modal.classList.contains('hidden')) {
    closeSettingsModal(false);
  } else if (!quizModal.classList.contains('hidden')) {
    closeQuizModal(false);
  } else {
    const viewDisc = document.getElementById('view-discipline');
    if (viewDisc && !viewDisc.classList.contains('hidden')) {
      if (window.innerWidth <= 960 && viewDisc.dataset.mobileTab && viewDisc.dataset.mobileTab !== 'temas') {
        setMobileTab('temas', false);
      } else {
        goHome(false);
      }
    }
  }
});

document.querySelectorAll('#theme-mode-group .seg-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    state.theme.mode = btn.dataset.mode;
    saveTheme();
    applyTheme();
  });
});

document.querySelectorAll('.swatch').forEach(sw => {
  sw.addEventListener('click', () => {
    state.theme.color = sw.dataset.color;
    saveTheme();
    applyTheme();
  });
});

document.getElementById('color-picker').addEventListener('input', e => {
  const val = e.target.value.toUpperCase();
  if (colorPickerTarget === 'pill') {
    state.theme.pillColor = val;
    saveTheme();
    applyPillStyle();
  } else {
    state.theme.color = val;
    saveTheme();
    applyTheme();
  }
  syncColorPickerModal(val);
});

/* MATERIAL YOU 3 COLOR PICKER */
const colorPickerModal = document.getElementById('color-picker-modal');
const cpHue = document.getElementById('cp-hue');
const cpSat = document.getElementById('cp-sat');
const cpLight = document.getElementById('cp-light');
const cpHexInput = document.getElementById('cp-hex-input');
const cpPreview = document.getElementById('cp-preview');

function hslToHex(h, s, l) {
  s /= 100;
  l /= 100;
  const k = n => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = x => Math.round(x * 255).toString(16).padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`.toUpperCase();
}

function syncColorPickerModal(hex) {
  if (!cpPreview || !cpHexInput) return;
  cpPreview.style.background = hex;
  cpHexInput.value = hex.toUpperCase();
  const { h, s, l } = hexToHsl(hex);
  if (cpHue) cpHue.value = h;
  if (cpSat) cpSat.value = Math.max(0, Math.min(100, s));
  if (cpLight) cpLight.value = Math.max(0, Math.min(100, l));
}

function updateColorFromSliders(fromHue = false) {
  let h = parseInt(cpHue.value, 10) || 0;
  let s = parseInt(cpSat.value, 10);
  let l = parseInt(cpLight.value, 10);
  if (fromHue) {
    if (s === 0) { s = 80; cpSat.value = 80; }
    if (l === 0 || l === 100) { l = 50; cpLight.value = 50; }
  }
  const hex = hslToHex(h, s, l);
  cpPreview.style.background = hex;
  cpHexInput.value = hex;
}

cpHue?.addEventListener('input', () => updateColorFromSliders(true));
cpSat?.addEventListener('input', () => updateColorFromSliders(false));
cpLight?.addEventListener('input', () => updateColorFromSliders(false));

cpHexInput?.addEventListener('input', () => {
  const v = cpHexInput.value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(v)) {
    cpPreview.style.background = v;
    const { h, s, l } = hexToHsl(v);
    cpHue.value = h;
    cpSat.value = Math.max(0, Math.min(100, s));
    cpLight.value = Math.max(0, Math.min(100, l));
  }
});

let colorPickerTarget = 'theme';
document.getElementById('btn-open-color-picker')?.addEventListener('click', () => {
  colorPickerTarget = 'theme';
  syncColorPickerModal(state.theme.color || '#0061A4');
  colorPickerModal?.classList.remove('hidden');
});
document.getElementById('btn-open-pill-color')?.addEventListener('click', () => {
  colorPickerTarget = 'pill';
  syncColorPickerModal(state.theme.pillColor || '#000000');
  colorPickerModal?.classList.remove('hidden');
});
document.getElementById('btn-close-color-picker')?.addEventListener('click', () => {
  closeAnimated(colorPickerModal);
});
colorPickerModal?.addEventListener('click', e => {
  if (e.target === colorPickerModal) closeAnimated(colorPickerModal);
});
document.getElementById('btn-apply-color')?.addEventListener('click', () => {
  const v = cpHexInput.value.trim();
  const hex = /^#[0-9a-fA-F]{6}$/.test(v)
    ? v.toUpperCase()
    : hslToHex(parseInt(cpHue.value, 10), parseInt(cpSat.value, 10), parseInt(cpLight.value, 10));
  if (colorPickerTarget === 'pill') {
    state.theme.pillColor = hex;
    saveTheme();
    applyPillStyle();
  } else {
    state.theme.color = hex;
    saveTheme();
    applyTheme();
  }
  closeAnimated(colorPickerModal);
});

document.getElementById('input-bg-gradient')?.addEventListener('change', e => {
  state.theme.bgGradient = e.target.checked;
  saveTheme();
  applyTheme();
});

document.getElementById('input-native-controls')?.addEventListener('change', e => {
  state.theme.nativeControls = e.target.checked;
  saveTheme();
  applyTheme();
});

document.getElementById('input-hide-period')?.addEventListener('change', e => {
  state.theme.hidePeriod = e.target.checked;
  saveTheme();
  applyTheme();
});

document.getElementById('input-hide-file-meta')?.addEventListener('change', e => {
  state.theme.hideFileMeta = e.target.checked;
  saveTheme();
  applyTheme();
});

document.getElementById('input-auto-collapse-panels')?.addEventListener('change', e => {
  state.theme.autoCollapsePanels = e.target.checked;
  saveTheme();
  document.body.classList.toggle('no-auto-collapse', !e.target.checked);
});

document.getElementById('input-match-by-hash')?.addEventListener('change', e => {
  state.theme.matchByHash = e.target.checked;
  saveTheme();
  transcricoesDb = {};
  if (currentDiscipline && currentVideoIndex >= 0) {
    const vid = currentDiscipline.videos[currentVideoIndex];
    if (vid) {
      setupLessonSummary(vid);
      if (vid.tipo !== 'audio') setupVideoCaptions(vid);
    }
  }
});

function updateDiplomaView() {
  const isDemo = !!state.theme.forceDemoMode;
  const hasCert = !!catalog?.certificado;
  const showCert = hasCert && !isDemo;
  const btnCert = document.getElementById('btn-cert');
  const certWrap = document.getElementById('cert-preview-wrap');
  const certFrame = document.getElementById('cert-preview-iframe');
  const certEmpty = document.getElementById('cert-empty-msg');

  if (showCert) {
    if (btnCert) { btnCert.href = catalog.certificado; btnCert.classList.remove('hidden'); }
    if (certFrame && certFrame.getAttribute('src') !== catalog.certificado) certFrame.src = catalog.certificado;
    certWrap?.classList.remove('hidden');
    certEmpty?.classList.add('hidden');
  } else {
    btnCert?.classList.add('hidden');
    certWrap?.classList.add('hidden');
    if (certEmpty) {
      const msgKey = isDemo
        ? 'Certificados e diplomas ficam ocultos no Modo Demonstração.'
        : 'Coloque um arquivo Certificado.pdf na pasta do curso e ele aparecerá aqui.';
      certEmpty.textContent = msgKey;
      certEmpty.classList.remove('hidden');
    }
  }
  document.querySelector('.settings-tabs .tab-btn[data-stab="diploma"]')?.classList.remove('hidden');
}

document.getElementById('input-demo-mode')?.addEventListener('change', async e => {
  const prevDiscKey = currentDiscipline?.pasta || currentDiscipline?.titulo || '';
  const prevVidIdx = currentVideoIndex;
  const wasInDisc = !document.getElementById('view-discipline')?.classList.contains('hidden');
  state.theme.forceDemoMode = e.target.checked;
  saveTheme();
  updateDiplomaView();
  await reloadCoursesAndLessons();
  if (wasInDisc && prevDiscKey && catalog?.disciplinas?.length) {
    const refreshedDisc = catalog.disciplinas.find(d => d.pasta === prevDiscKey || d.titulo === prevDiscKey);
    if (refreshedDisc) {
      currentDiscipline = refreshedDisc;
      renderVideoList();
      renderPdfs();
      if (prevVidIdx >= 0 && prevVidIdx < (refreshedDisc.videos || []).length) {
        playVideo(prevVidIdx, false);
      }
    }
  }
});

let _courseWatcherTimer = null;
function startCourseAutoWatcher() {
  if (_courseWatcherTimer) {
    clearInterval(_courseWatcherTimer);
    _courseWatcherTimer = null;
  }
  if (state.theme.autoWatchCourses === false) return;
  const sec = Math.max(1, Math.min(3600, parseInt(state.theme.autoWatchIntervalSec, 10) || 1));
  _courseWatcherTimer = setInterval(async () => {
    if (document.hidden || state.theme.forceDemoMode) return;
    try {
      const res = await fetch('/api/cursos', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const next = Array.isArray(data.cursos) ? data.cursos : [];
      if (JSON.stringify(next) !== JSON.stringify(availableCourses)) {
        await reloadCoursesAndLessons();
      }
    } catch {}
  }, sec * 1000);
}

document.getElementById('input-auto-watch-courses')?.addEventListener('change', e => {
  state.theme.autoWatchCourses = e.target.checked;
  const intInp = document.getElementById('input-auto-watch-interval');
  if (e.target.checked) {
    const cur = Math.max(1, parseInt(state.theme.autoWatchIntervalSec, 10) || 1);
    state.theme.autoWatchIntervalSec = cur;
    if (intInp) intInp.value = cur;
  } else {
    if (intInp) intInp.value = 0;
  }
  saveTheme();
  const row = document.getElementById('auto-watch-interval-row');
  if (row) row.style.opacity = e.target.checked ? '1' : '0.45';
  startCourseAutoWatcher();
});

document.getElementById('input-auto-watch-interval')?.addEventListener('change', e => {
  const parsed = parseInt(e.target.value, 10);
  const val = isNaN(parsed) ? 1 : Math.max(0, Math.min(3600, parsed));
  e.target.value = val;
  const toggleInp = document.getElementById('input-auto-watch-courses');
  const row = document.getElementById('auto-watch-interval-row');
  if (val === 0) {
    state.theme.autoWatchCourses = false;
    if (toggleInp) toggleInp.checked = false;
    if (row) row.style.opacity = '0.45';
  } else {
    state.theme.autoWatchCourses = true;
    state.theme.autoWatchIntervalSec = val;
    if (toggleInp) toggleInp.checked = true;
    if (row) row.style.opacity = '1';
  }
  saveTheme();
  startCourseAutoWatcher();
});

document.getElementById('input-lyrics-word-mode')?.addEventListener('change', e => {
  state.theme.lyricsWordMode = e.target.checked;
  saveTheme();
  const vid = currentDiscipline?.videos[currentVideoIndex];
  if (vid && vid.tipo === 'audio') {
    const curT = audioPlayer.currentTime;
    const wasPlaying = !audioPlayer.paused;
    playVideo(currentVideoIndex, wasPlaying);
    if (curT > 0) audioPlayer.currentTime = curT;
  } else if (activeVideoCaptions) {
    activeVideoCaptions.lastKey = '';
    updateVideoCaptionAt(player.currentTime);
  }
});

function applyPillStyle() {
  const hex = (state.theme.pillColor || '#000000').toUpperCase();
  const alphaPct = Math.max(5, Math.min(95, parseInt(state.theme.pillAlpha ?? 30, 10) || 30));
  const alpha = (alphaPct / 100).toFixed(2);
  const rRaw = parseInt(hex.slice(1, 3), 16);
  const gRaw = parseInt(hex.slice(3, 5), 16);
  const bRaw = parseInt(hex.slice(5, 7), 16);
  const r = isNaN(rRaw) ? 0 : rRaw;
  const g = isNaN(gRaw) ? 0 : gRaw;
  const b = isNaN(bRaw) ? 0 : bRaw;
  const rgba = `rgba(${r}, ${g}, ${b}, ${alpha})`;

  document.documentElement.style.setProperty('--pill-bg-video', rgba);
  document.documentElement.style.setProperty('--pill-bg-podcast', rgba);

  if (state.theme.captionSize === undefined || state.theme.captionSize === null) {
    state.theme.captionSize = window.innerWidth <= 900 ? 80 : 100;
    saveTheme();
  }
  const capSize = Math.max(75, Math.min(160, parseInt(state.theme.captionSize, 10) || 100));
  document.documentElement.style.setProperty('--video-caption-scale', (capSize / 100).toFixed(2));
  const capRng = document.getElementById('input-caption-size');
  if (capRng) capRng.value = capSize;
  const capVal = document.getElementById('val-caption-size');
  if (capVal) capVal.textContent = `${capSize}%`;

  const sw = document.getElementById('pill-color-swatch');
  if (sw) sw.style.background = hex;
  const hx = document.getElementById('pill-color-hex');
  if (hx) hx.textContent = hex;
  const rng = document.getElementById('input-pill-alpha');
  if (rng) rng.value = alphaPct;
  const val = document.getElementById('val-pill-alpha');
  if (val) val.textContent = `${alphaPct}%`;
}

document.querySelectorAll('#word-highlight-style-toggle .seg-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const flag = btn.dataset.wflag;
    if (!flag) return;
    const curVal = flag === 'wordPill' ? state.theme[flag] !== false : !!state.theme[flag];
    const nextVal = !curVal;
    state.theme[flag] = nextVal;
    saveTheme();
    btn.classList.toggle('active', nextVal);
    document.body.classList.toggle('word-hl-bold', !!state.theme.wordBold);
    document.body.classList.toggle('word-hl-italic', !!state.theme.wordItalic);
    document.body.classList.toggle('word-hl-pill', state.theme.wordPill !== false);
    applyPillStyle();
  });
});

document.getElementById('input-caption-size')?.addEventListener('input', e => {
  state.theme.captionSize = parseInt(e.target.value, 10) || 100;
  saveTheme();
  applyPillStyle();
});

document.getElementById('input-pill-alpha')?.addEventListener('input', e => {
  state.theme.pillAlpha = parseInt(e.target.value, 10) || 30;
  saveTheme();
  applyPillStyle();
});

document.getElementById('input-reduce-motion')?.addEventListener('change', e => {
  state.theme.reduceMotion = e.target.checked;
  saveTheme();
  applyTheme();
});

/* RESET SETTINGS CONFIRMATION */
const confirmResetModal = document.getElementById('confirm-reset-modal');
document.getElementById('btn-reset-settings')?.addEventListener('click', () => {
  confirmResetModal?.classList.remove('hidden');
});
document.getElementById('btn-cancel-reset')?.addEventListener('click', () => {
  closeAnimated(confirmResetModal);
});
confirmResetModal?.addEventListener('click', e => {
  if (e.target === confirmResetModal) closeAnimated(confirmResetModal);
});
document.getElementById('btn-confirm-reset')?.addEventListener('click', () => {
  state.theme = { mode: 'system', color: '#0061A4' };
  saveTheme();
  const cIn = document.getElementById('input-controls-sec');
  const cVal = document.getElementById('val-controls-sec');
  if (cIn && cVal) { cIn.value = 6; cVal.textContent = '6s'; }
  const rIn = document.getElementById('input-restart-sec');
  const rVal = document.getElementById('val-restart-sec');
  if (rIn && rVal) { rIn.value = 8; rVal.textContent = '8s'; }
  applyTheme();
  closeAnimated(confirmResetModal);
});

function bindSecondsSetting(inputEl, valEl, key, defaultVal) {
  if (!inputEl || !valEl) return;
  const applyVal = v => {
    const num = Math.max(1, Math.min(120, Math.round(v)));
    state.theme[key] = num;
    inputEl.value = Math.max(parseInt(inputEl.min, 10), Math.min(parseInt(inputEl.max, 10), num));
    valEl.textContent = `${num}s`;
    saveTheme();
  };

  const initial = state.theme[key] ?? defaultVal;
  inputEl.value = Math.max(parseInt(inputEl.min, 10), Math.min(parseInt(inputEl.max, 10), initial));
  valEl.textContent = `${initial}s`;
  valEl.title = 'Clique para digitar manualmente';

  inputEl.addEventListener('input', e => applyVal(parseInt(e.target.value, 10)));

  valEl.addEventListener('click', () => {
    if (valEl.querySelector('input')) return;
    const current = state.theme[key] ?? defaultVal;
    const numInput = document.createElement('input');
    numInput.type = 'number';
    numInput.min = '1';
    numInput.max = '120';
    numInput.value = String(current);
    numInput.className = 'setting-inline-num';
    valEl.textContent = '';
    valEl.appendChild(numInput);
    numInput.focus();
    numInput.select();

    const commit = () => {
      const parsed = parseInt(numInput.value, 10);
      applyVal(isNaN(parsed) ? current : parsed);
    };
    numInput.addEventListener('blur', commit);
    numInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        numInput.blur();
      } else if (e.key === 'Escape') {
        valEl.textContent = `${current}s`;
      }
    });
  });
}

bindSecondsSetting(
  document.getElementById('input-controls-sec'),
  document.getElementById('val-controls-sec'),
  'controlsHideSec',
  6
);
bindSecondsSetting(
  document.getElementById('input-restart-sec'),
  document.getElementById('val-restart-sec'),
  'restartToastSec',
  8
);

document.getElementById('btn-pdf-ai-summary')?.addEventListener('click', () => {
  const panel = document.getElementById('pdf-ai-summary-panel');
  const btn = document.getElementById('btn-pdf-ai-summary');
  if (!panel || !btn) return;
  const willShow = panel.classList.contains('hidden');
  if (willShow) panel.classList.remove('hidden', 'is-closing');
  else closeAnimated(panel);
  btn.classList.toggle('active-toggle', willShow);
  if (!willShow) btn.blur();
});
document.getElementById('btn-pdf-summary-close')?.addEventListener('click', () => {
  closeAnimated(document.getElementById('pdf-ai-summary-panel'));
  const btn = document.getElementById('btn-pdf-ai-summary');
  btn?.classList.remove('active-toggle');
  btn?.blur();
});

/* GLOBAL PDF PREVIEW MODAL */
function openPdfPreview(title, url) {
  const pm = document.getElementById('gabarito-preview-modal');
  const pb = document.getElementById('gabarito-preview-body');
  const pt = document.getElementById('gabarito-preview-title');
  const dlBtn = document.getElementById('btn-download-gabarito');
  const ntBtn = document.getElementById('btn-open-newtab-gabarito');
  const ppRow = document.getElementById('gabarito-per-page-row');
  if (!pm || !pb || !pt) return;

  ppRow?.classList.add('hidden');
  pt.textContent = title || 'Visualizar PDF';

  const pdfAiBtn = document.getElementById('btn-pdf-ai-summary');
  const pdfAiPanel = document.getElementById('pdf-ai-summary-panel');
  const pdfAiBody = document.getElementById('pdf-ai-summary-body');
  const hasDemoPrefix = typeof url === 'string' && url.startsWith('#demo-pdf:');
  const isDemoPdf = !!state.theme.forceDemoMode || hasDemoPrefix;
  let pdfKey = '';
  try {
    const dec = decodeURIComponent(hasDemoPrefix ? url.slice(10) : (url || ''));
    pdfKey = dec.startsWith('/media/') ? dec.slice(7) : dec;
  } catch (e) {}
  const pdfSum = pdfKey ? resumosDb[pdfKey] : null;
  const hasPdfSum = !!(pdfSum && pdfSum.resumo);
  pdfAiPanel?.classList.add('hidden');
  if (pdfAiBtn) {
    pdfAiBtn.classList.toggle('hidden', !hasPdfSum || isDemoPdf);
    pdfAiBtn.classList.remove('active-toggle');
  }
  const summaryHtml = hasPdfSum
    ? `<p style="margin:0;">${pdfSum.resumo}</p>${
        Array.isArray(pdfSum.pontos) && pdfSum.pontos.length
          ? `<ul class="summary-points">${pdfSum.pontos.map(p => `<li>${p}</li>`).join('')}</ul>`
          : ''
      }${
        Array.isArray(pdfSum.palavrasChave) && pdfSum.palavrasChave.length
          ? `<div class="summary-tags">${pdfSum.palavrasChave.map(t => `<span class="summary-tag">${t}</span>`).join('')}</div>`
          : ''
      }`
    : '';
  if (pdfAiBody) pdfAiBody.innerHTML = summaryHtml;
  if (isDemoPdf) {
    pb.innerHTML = `<div class="lesson-summary-panel" style="margin:0;"><div class="vtr-header"><span class="vtr-title">✨ Resumo IA do PDF (Modo Demonstração)</span></div><div class="lesson-summary-body">${summaryHtml || '<p>Arquivo PDF não incluído neste repositório.</p>'}</div></div>`;
    dlBtn?.classList.add('hidden');
    ntBtn?.classList.add('hidden');
    pm.classList.remove('hidden');
    return;
  }
  dlBtn?.classList.remove('hidden');
  pb.innerHTML = `<iframe src="${url}" title="${title || 'PDF'}"></iframe>`;

  if (ntBtn) {
    ntBtn.href = url;
    ntBtn.classList.remove('hidden');
  }
  if (dlBtn) {
    dlBtn.textContent = '⬇ Baixar PDF';
    dlBtn.onclick = () => {
      const a = document.createElement('a');
      a.href = url;
      a.download = (title || 'documento').replace(/[\\/:*?"<>|]+/g, '') + '.pdf';
      a.click();
    };
  }

  pm.classList.remove('hidden');
  history.pushState({ modal: 'gabarito-preview' }, '');
}

document.getElementById('btn-close-gabarito-preview')?.addEventListener('click', () => {
  const pm = document.getElementById('gabarito-preview-modal');
  if (pm && !pm.classList.contains('hidden')) {
    pm.classList.add('hidden');
    if (history.state && history.state.modal === 'gabarito-preview') safeHistoryBack();
  }
});
document.getElementById('gabarito-preview-modal')?.addEventListener('click', e => {
  const pm = document.getElementById('gabarito-preview-modal');
  if (e.target === pm) {
    pm.classList.add('hidden');
    if (history.state && history.state.modal === 'gabarito-preview') safeHistoryBack();
  }
});

document.addEventListener('click', e => {
  const link = e.target.closest('#pdfs-grid a.pdf-card, #list-videos a.lesson-pdf-item, #audio-transcript-btn, #btn-cert, #quiz-pdf-link');
  if (!link) return;
  const href = link.getAttribute('href');
  if (!href || href === '#') return;
  e.preventDefault();
  const titleEl = link.querySelector('.pdf-title, .lesson-item-title');
  const title = (titleEl ? titleEl.textContent : link.textContent || 'Documento PDF').replace(/^[📄🎓\s]+/, '').trim();
  const allPdfLinks = Array.from(document.querySelectorAll('#pdfs-grid a.pdf-card, #list-videos a.lesson-pdf-item'));
  const pdfIdx = allPdfLinks.indexOf(link);
  activePreviewPdfIndex = pdfIdx >= 0 ? pdfIdx : null;
  openPdfPreview(title, href);
});

/* INIT */
let availableCourses = [];
let selectedCourseName = '';

function updateBrandForCourse(name) {
  window.portalI18n?.updateTitle?.(name || '');
  const titleEl = document.querySelector('.brand-title');
  const iconEl = document.querySelector('.brand-icon');
  const subEl = document.getElementById('course-subtitle');
  const label = name || (availableCourses.length ? 'Selecionar curso' : 'Sem cursos');
  if (titleEl) titleEl.innerHTML = `${label} <span id="brand-caret" style="font-size:0.72em; opacity:0.75;">▾</span>`;
  if (iconEl) iconEl.textContent = (label[0] || 'C').toUpperCase();
  if (subEl) {
    if (!availableCourses.length) {
      subEl.textContent = 'Adicione cursos na pasta local e recarregue a página';
      subEl.classList.remove('hidden');
    } else if (name) {
      const extra = availableCourses.length - 1;
      if (extra > 0) {
        subEl.textContent = extra === 1 ? '+1 curso disponível' : `+${extra} cursos disponíveis`;
        subEl.classList.remove('hidden');
      } else {
        subEl.textContent = '';
        subEl.classList.add('hidden');
      }
    } else {
      subEl.textContent = availableCourses.length === 1
        ? '1 curso disponível'
        : `${availableCourses.length} cursos disponíveis`;
      subEl.classList.remove('hidden');
    }
  }
}

async function enableDemoModeAndLoad() {
  state.theme.forceDemoMode = true;
  saveTheme();
  const demoInput = document.getElementById('input-demo-mode');
  if (demoInput) demoInput.checked = true;
  localStorage.removeItem('portal_selected_course');
  await reloadCoursesAndLessons();
}
window.enableDemoModeAndLoad = enableDemoModeAndLoad;

async function reloadCoursesAndLessons() {
  try {
    const prevSet = new Set(availableCourses);
    const demoQs = state.theme.forceDemoMode ? '?demo=1' : '';
    const resCursos = await fetch(`/api/cursos${demoQs}`, { cache: 'no-store' });
    let hasDemo = false;
    if (resCursos.ok) {
      const cData = await resCursos.json();
      availableCourses = Array.isArray(cData.cursos) ? cData.cursos : [];
      hasDemo = !!cData.hasDemo;
    }
    if (!availableCourses.length) {
      player.pause();
      player.removeAttribute('src');
      audioPlayer.pause();
      audioPlayer.removeAttribute('src');
      if (!document.getElementById('view-discipline')?.classList.contains('hidden')) {
        goHome(true);
      }
      selectedCourseName = '';
      currentDiscipline = null;
      currentVideoIndex = -1;
      catalog = { curso: '', certificado: null, disciplinas: [] };
      updateBrandForCourse('');
      renderCourseDropdown();
      document.getElementById('overall-stats').textContent = 'Nenhum curso encontrado';
      const grid = document.getElementById('disciplines-grid');
      if (grid) {
        const demoBtnHtml = hasDemo && !state.theme.forceDemoMode
          ? ` <button type="button" class="pill-btn filled" onclick="enableDemoModeAndLoad()">🧪 Ativar Modo Demonstração</button>`
          : '';
        grid.classList.remove('hidden');
        grid.innerHTML = `<div class="course-empty-banner"><strong>Nenhum curso encontrado</strong>Adicione uma pasta de curso dentro de <code>cursos/</code> para começar.<div style="margin-top:14px; display:flex; gap:10px; justify-content:center; flex-wrap:wrap;"><button type="button" class="pill-btn tonal" onclick="reloadCoursesAndLessons()">↻ Recarregar cursos</button>${demoBtnHtml}</div></div>`;
      }
      syncRouteHash();
      return;
    }
    const addedSet = new Set(availableCourses.filter(c => !prevSet.has(c)));
    const keep = selectedCourseName || localStorage.getItem('portal_selected_course') || '';
    if (keep && keep !== '__NONE__' && availableCourses.includes(keep)) {
      await loadCourseCatalog(keep, addedSet);
    } else if (!selectedCourseName && keep === '__NONE__') {
      updateBrandForCourse('');
      renderCourseDropdown(addedSet);
    } else if (availableCourses.length === 1) {
      await loadCourseCatalog(availableCourses[0], addedSet);
    } else {
      updateBrandForCourse(selectedCourseName);
      renderCourseDropdown(addedSet);
    }
  } catch (e) {}
}

let _portalToastTimer = null;
function showPortalToast(msg) {
  let el = document.getElementById('portal-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'portal-toast';
    el.className = 'portal-toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.remove('hidden', 'is-closing');
  if (_portalToastTimer) clearTimeout(_portalToastTimer);
  _portalToastTimer = setTimeout(() => closeAnimated(el), 2200);
}

function renderCourseDropdown(addedSet = null) {
  const dd = document.getElementById('course-dropdown');
  if (!dd) return;
  const listHtml = !availableCourses.length
    ? `<div style="padding:10px 12px; font-size:0.82rem; color:var(--md-on-surface-variant);">Nenhuma pasta em <code>cursos/</code></div>`
    : availableCourses.map(c => {
      const enterCls = addedSet && addedSet.has(c) ? ' course-opt-enter' : '';
      const isAct = c === selectedCourseName;
      return `
      <button type="button" class="course-opt-btn ${isAct ? 'active' : ''}${enterCls}" data-course="${c}">
        <span>${c}</span>
        ${isAct ? '<span class="course-check-btn" data-unselect="1" title="Desselecionar curso">✓</span>' : ''}
      </button>
    `;
    }).join('');
  dd.innerHTML = listHtml + `
    <div style="border-top:1px solid var(--md-outline-variant); margin-top:4px; padding-top:4px;">
      <button type="button" class="course-opt-btn" id="btn-reload-courses" style="color:var(--md-primary);">
        <span>↻ Recarregar cursos e aulas</span>
      </button>
    </div>
  `;
  dd.querySelector('#btn-reload-courses')?.addEventListener('click', e => {
    e.stopPropagation();
    reloadCoursesAndLessons();
  });
  dd.querySelectorAll('.course-opt-btn[data-course]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const chosen = btn.dataset.course;
      const clickedCheck = !!e.target.closest('[data-unselect="1"]');
      closeAnimated(dd);
      if (chosen === selectedCourseName) {
        if (!clickedCheck) {
          showPortalToast(`Você já está em "${chosen}"`);
          return;
        }
        selectedCourseName = '';
        localStorage.setItem('portal_selected_course', '__NONE__');
        catalog = { curso: '', certificado: null, disciplinas: [] };
        updateBrandForCourse('');
        renderCourseDropdown();
        document.getElementById('overall-stats').textContent = 'Nenhum curso selecionado';
        const grid = document.getElementById('disciplines-grid');
        if (grid) {
          grid.classList.remove('hidden');
          grid.innerHTML = `<div class="course-empty-banner"><strong>Nenhum curso selecionado</strong>Clique no nome no canto superior esquerdo para escolher um curso disponível na pasta <code>cursos/</code>.</div>`;
        }
        return;
      }
      localStorage.setItem('portal_selected_course', chosen);
      loadCourseCatalog(chosen);
    });
  });
}

async function loadCourseCatalog(courseName = '', addedSet = null) {
  const courseChanged = courseName !== selectedCourseName;
  selectedCourseName = courseName;
  if (courseName) localStorage.setItem('portal_selected_course', courseName);
  updateBrandForCourse(courseName);
  renderCourseDropdown(addedSet);
  if (courseChanged) triggerAnim(document.getElementById('brand-home'), 'view-animate');
  const activeLang = window.portalI18n?.getLang?.() || 'en';
  const demoQs = state.theme.forceDemoMode ? '&demo=1' : '';
  const qs = `?curso=${encodeURIComponent(courseName || '')}&lang=${encodeURIComponent(activeLang)}${demoQs}`;
  const [resCat, resAval, resRes, resHash] = await Promise.all([
    fetch(`/api/catalog${qs}`, { cache: 'no-store' }),
    fetch('/api/avaliacoes', { cache: 'no-store' }).catch(() => null),
    fetch('/api/resumos', { cache: 'no-store' }).catch(() => null),
    fetch('/api/hashes', { cache: 'no-store' }).catch(() => null)
  ]);
  catalog = await resCat.json();
  transcricoesDb = {};
  if (resAval && resAval.ok) {
    const avalData = await resAval.json();
    avaliacoesDb = avalData.avaliacoes || {};
  }
  if (resRes && resRes.ok) resumosDb = await resRes.json();
  if (resHash && resHash.ok) hashesDb = await resHash.json();

  (catalog.disciplinas || []).forEach(d => {
    (d.videos || []).forEach(v => {
      if (v.titulo) {
        v.titulo = v.titulo.replace(/^(Bloco\s*\d+|Podcast\s*\d*)\s*[-–]\s*(Tema\s*\d+)/i, '$2 - $1');
      }
    });
  });
  updateDiplomaView();

  const totalDiscs = (catalog.disciplinas || []).length;
  const totalVids = (catalog.disciplinas || []).reduce((a, d) => a + (d.videos?.length || 0) + (d.pdfs?.length || 0), 0);
  if (!totalDiscs || !totalVids) {
    document.getElementById('overall-stats').textContent = 'Pasta sem aulas encontradas';
    const grid = document.getElementById('disciplines-grid');
    if (grid) {
      grid.classList.remove('hidden');
      grid.innerHTML = `<div class="course-empty-banner"><strong>Pasta sem aulas</strong>O curso <strong>${courseName}</strong> ainda não possui aulas, podcasts ou PDFs. Adicione subpastas com seus arquivos em <code>cursos/${courseName}/</code>.<div style="margin-top:14px;"><button type="button" class="pill-btn tonal" onclick="reloadCoursesAndLessons()">↻ Recarregar aulas</button></div></div>`;
    }
    return;
  }
  renderHome();
  triggerAnim(document.getElementById('disciplines-grid'), 'view-animate');
  syncRouteHash();
}

async function applyRouteFromHash(rawHash) {
  _restoringHash = true;
  const hashParts = (rawHash || '').replace(/^#\/?/, '').split('/').filter(Boolean).map(p => {
    try { return decodeURIComponent(p); } catch { return p; }
  });
  const lastPart = hashParts[hashParts.length - 1];
  const prevPart = hashParts[hashParts.length - 2];

  // Auto-discover mobile bottom-nav & settings tab routes from DOM (works automatically for future tabs)
  const mobileTabBtns = Array.from(document.querySelectorAll('#mobile-bottom-nav .mnav-btn[data-mtab]'));
  const settingsTabBtns = Array.from(document.querySelectorAll('.settings-tabs .tab-btn[data-stab]'));
  const reservedRoutes = new Set([
    'config', 'exam', 'prova', 'transcript', 'transcricao', 'preview',
    ...mobileTabBtns.map(b => b.dataset.route || b.dataset.mtab),
    ...settingsTabBtns.map(b => b.dataset.route || b.dataset.stab)
  ]);

  // Fecha modais que não correspondem ao novo hash (com animação)
  ['settings-modal', 'quiz-modal', 'transcript-popup-modal', 'gabarito-preview-modal'].forEach(id => {
    const el = document.getElementById(id);
    if (el && !el.classList.contains('hidden')) closeAnimated(el);
  });

  // Troca de curso se especificado na URL
  if (hashParts[0] && availableCourses.includes(hashParts[0]) && hashParts[0] !== selectedCourseName) {
    await loadCourseCatalog(hashParts[0]);
  }

  // Navega para disciplina ou volta para a home
  if (hashParts.length >= 2 && !reservedRoutes.has(hashParts[1])) {
    const targetDisc = (catalog?.disciplinas || []).find(d => d.pasta === hashParts[1] || d.titulo === hashParts[1]);
    if (targetDisc) {
      if (!currentDiscipline || currentDiscipline.pasta !== targetDisc.pasta || document.getElementById('view-discipline')?.classList.contains('hidden')) {
        openDiscipline(targetDisc, true);
      }
      const lessonNum = parseInt(hashParts[2], 10);
      if (!isNaN(lessonNum) && lessonNum >= 1 && lessonNum <= (targetDisc.videos || []).length) {
        setTimeout(() => playVideo(lessonNum - 1, false), 60);
      }
      // Mobile bottom-nav tab (e.g. /lessons, /syllabus, /pdfs, /exam)
      const matchedMTab = mobileTabBtns.find(b => hashParts.includes(b.dataset.route || b.dataset.mtab) || hashParts.includes(b.dataset.mtab));
      if (matchedMTab && typeof setMobileTab === 'function') {
        setTimeout(() => setMobileTab(matchedMTab.dataset.mtab, true), 80);
      }
    }
  } else if (!document.getElementById('view-discipline')?.classList.contains('hidden')) {
    goHome(true);
  }

  const configIdx = hashParts.indexOf('config');
  if (configIdx !== -1) {
    document.getElementById('btn-settings')?.click();
    const targetSTabSlug = hashParts[configIdx + 1];
    if (targetSTabSlug) {
      const matchedSTab = settingsTabBtns.find(b => (b.dataset.route || b.dataset.stab) === targetSTabSlug || b.dataset.stab === targetSTabSlug);
      if (matchedSTab) setTimeout(() => matchedSTab.click(), 40);
    }
  } else if ((lastPart === 'exam' || lastPart === 'prova') && window.innerWidth > 960) {
    setTimeout(() => document.querySelector('#avaliacao-grid .pdf-card')?.click(), 120);
  } else if (lastPart === 'transcript' || lastPart === 'transcricao') {
    setTimeout(() => openTranscriptPopup(), 150);
  } else if (prevPart === 'preview' && !isNaN(parseInt(lastPart, 10))) {
    const pIdx = parseInt(lastPart, 10) - 1;
    setTimeout(() => {
      const allPdfs = Array.from(document.querySelectorAll('#pdfs-grid a.pdf-card, #list-videos a.lesson-pdf-item'));
      allPdfs[pIdx]?.click();
    }, 150);
  }

  setTimeout(() => {
    _restoringHash = false;
    syncRouteHash();
  }, 260);
}

window.addEventListener('hashchange', () => {
  if (ignoreNextHashChange) {
    ignoreNextHashChange = false;
    syncRouteHash();
    return;
  }
  if (!_restoringHash) applyRouteFromHash(location.hash);
});

async function init() {
  const initialHash = location.hash || '';
  _restoringHash = true;
  applyTheme();
  const statsEl = document.getElementById('overall-stats');
  if (statsEl) statsEl.textContent = window.portalI18n ? window.portalI18n.t('Carregando catálogo...') : 'Carregando catálogo...';
  try {
    const demoQs = state.theme.forceDemoMode ? '?demo=1' : '';
    const resCursos = await fetch(`/api/cursos${demoQs}`, { cache: 'no-store' }).catch(() => null);
    let hasDemo = false;
    if (resCursos && resCursos.ok) {
      const cData = await resCursos.json();
      availableCourses = Array.isArray(cData.cursos) ? cData.cursos : [];
      hasDemo = !!cData.hasDemo;
    }
    const savedCourse = localStorage.getItem('portal_selected_course');
    let initialCourse = '';
    if (savedCourse === '__NONE__') {
      initialCourse = '';
    } else if (savedCourse && availableCourses.includes(savedCourse)) {
      initialCourse = savedCourse;
    } else if (availableCourses.length === 1) {
      initialCourse = availableCourses[0];
    } else if (availableCourses.length > 1) {
      initialCourse = availableCourses[0];
    }

    if (!initialCourse) {
      updateBrandForCourse('');
      renderCourseDropdown();
      document.getElementById('overall-stats').textContent = 'Nenhum curso encontrado';
      const grid = document.getElementById('disciplines-grid');
      if (grid) {
        const demoBtnHtml = hasDemo && !state.theme.forceDemoMode
          ? ` <button type="button" class="pill-btn filled" onclick="enableDemoModeAndLoad()">🧪 Ativar Modo Demonstração</button>`
          : '';
        grid.innerHTML = `<div class="course-empty-banner"><strong>Nenhum curso encontrado</strong>Adicione uma pasta de curso dentro de <code>cursos/</code> para começar.<div style="margin-top:14px; display:flex; gap:10px; justify-content:center; flex-wrap:wrap;"><button type="button" class="pill-btn tonal" onclick="reloadCoursesAndLessons()">↻ Recarregar cursos</button>${demoBtnHtml}</div></div>`;
      }
      _restoringHash = false;
      startCourseAutoWatcher();
      return;
    }
    await loadCourseCatalog(initialCourse);
    await applyRouteFromHash(initialHash);
    startCourseAutoWatcher();
    if (!savedCourse && availableCourses.length > 1) {
      document.getElementById('course-dropdown')?.classList.remove('hidden');
    }
  } catch (err) {
    _restoringHash = false;
    document.getElementById('overall-stats').textContent = 'Erro ao carregar catálogo local.';
  }
}

init();
