const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

const PORT = parseInt(process.env.PORT || '3000', 10);
const ROOT_DIR = __dirname;
const CURSOS_DIR = path.join(ROOT_DIR, 'cursos');
const DEMO_DIR = path.join(ROOT_DIR, 'demo');

function listAvailableCourses(demoMode = false) {
  const baseDir = demoMode ? DEMO_DIR : CURSOS_DIR;
  const names = [];
  if (fs.existsSync(baseDir)) {
    for (const e of fs.readdirSync(baseDir, { withFileTypes: true })) {
      if (e.isDirectory() && !e.name.startsWith('.')) names.push(e.name);
    }
  }
  return names.sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

function getCourseMediaRoot(courseName, demoMode = false) {
  const baseDir = demoMode ? DEMO_DIR : CURSOS_DIR;
  const name = courseName || listAvailableCourses(demoMode)[0] || '';
  return name ? path.join(baseDir, name) : baseDir;
}

let ACTIVE_COURSE = listAvailableCourses(false)[0] || '';
let ACTIVE_DEMO = false;
let MEDIA_ROOT = getCourseMediaRoot(ACTIVE_COURSE, false);
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

const DATA_FILE_ALIASES = {
  catalog: { pt: ['catalogo.json'], en: ['catalog.json'], es: ['catalogo.json'] },
  avaliacoes: { pt: ['avaliacoes.json'], en: ['exams.json', 'assessments.json'], es: ['evaluaciones.json'] },
  durations: { pt: ['duracoes.json', 'durations.json'], en: ['durations.json', 'duracoes.json'], es: ['duraciones.json', 'durations.json'] },
  hashes: { pt: ['hashes.json'], en: ['hashes.json'], es: ['hashes.json'] },
  pdf_map: { pt: ['pdf_map.json'], en: ['pdf_map.json'], es: ['mapa_pdf.json', 'pdf_map.json'] },
  resumos: { pt: ['resumos.json'], en: ['summaries.json'], es: ['resumenes.json'] },
  transcricoes: { pt: ['transcricoes.json'], en: ['transcripts.json'], es: ['transcripciones.json'] }
};

function getCourseDataPath(courseName, typeOrFile, lang = 'pt', demoMode = false) {
  const c = courseName || ACTIVE_COURSE;
  const baseDir = demoMode ? DEMO_DIR : CURSOS_DIR;
  const aliases = DATA_FILE_ALIASES[typeOrFile];
  const l = ['pt', 'en', 'es'].includes(lang) ? lang : 'en';
  const langOrder = [l, ...['pt', 'en', 'es'].filter(x => x !== l)];
  const candidates = aliases
    ? [...new Set(langOrder.flatMap(code => aliases[code] || []))]
    : [typeOrFile];

  const dataDirs = [
    path.join(baseDir, c, 'Arquivos'),
    path.join(baseDir, c, 'Files'),
    path.join(baseDir, c, 'Archivos')
  ];

  for (const fn of candidates) {
    for (const dir of dataDirs) {
      const full = path.join(dir, fn);
      if (fs.existsSync(full)) return full;
    }
  }
  return path.join(baseDir, c, 'Arquivos', candidates[0]);
}

let CATALOG_PATH = getCourseDataPath(ACTIVE_COURSE, 'catalog');
let AVALIACOES_PATH = getCourseDataPath(ACTIVE_COURSE, 'avaliacoes');
let TRANSCRICOES_PATH = getCourseDataPath(ACTIVE_COURSE, 'transcricoes');
let RESUMOS_PATH = getCourseDataPath(ACTIVE_COURSE, 'resumos');
let HASHES_PATH = getCourseDataPath(ACTIVE_COURSE, 'hashes');

function setActiveCoursePaths(courseName, lang = 'pt', demoMode = false) {
  ACTIVE_DEMO = !!demoMode;
  ACTIVE_COURSE = courseName || listAvailableCourses(ACTIVE_DEMO)[0] || '';
  MEDIA_ROOT = getCourseMediaRoot(ACTIVE_COURSE, ACTIVE_DEMO);
  CATALOG_PATH = getCourseDataPath(ACTIVE_COURSE, 'catalog', lang, ACTIVE_DEMO);
  AVALIACOES_PATH = getCourseDataPath(ACTIVE_COURSE, 'avaliacoes', lang, ACTIVE_DEMO);
  TRANSCRICOES_PATH = getCourseDataPath(ACTIVE_COURSE, 'transcricoes', lang, ACTIVE_DEMO);
  RESUMOS_PATH = getCourseDataPath(ACTIVE_COURSE, 'resumos', lang, ACTIVE_DEMO);
  HASHES_PATH = getCourseDataPath(ACTIVE_COURSE, 'hashes', lang, ACTIVE_DEMO);
  _hashesCache = null;
}

let _hashesCache = null;
function getHashesMap() {
  if (!_hashesCache && fs.existsSync(HASHES_PATH)) {
    try { _hashesCache = JSON.parse(fs.readFileSync(HASHES_PATH, 'utf8')); } catch { _hashesCache = {}; }
  }
  return _hashesCache || {};
}

const _fileHashMemo = new Map();
function computeFastHash(filePath, stat) {
  const key = `${filePath}|${stat.size}|${stat.mtimeMs}`;
  if (_fileHashMemo.has(key)) return _fileHashMemo.get(key);
  try {
    const fd = fs.openSync(filePath, 'r');
    const sz = stat.size;
    const head = Buffer.alloc(Math.min(65536, sz));
    fs.readSync(fd, head, 0, head.length, 0);
    const tailLen = Math.min(65536, sz);
    const tail = Buffer.alloc(tailLen);
    fs.readSync(fd, tail, 0, tailLen, Math.max(0, sz - tailLen));
    fs.closeSync(fd);
    const h = crypto.createHash('sha256').update(String(sz)).update(head).update(tail).digest('hex').slice(0, 24);
    _fileHashMemo.set(key, h);
    return h;
  } catch {
    return '';
  }
}

let _trCache = null;
let _trMtime = 0;
let _trPathLoaded = '';
function getTranscricoesMem() {
  if (!fs.existsSync(TRANSCRICOES_PATH)) return {};
  const st = fs.statSync(TRANSCRICOES_PATH);
  if (!_trCache || st.mtimeMs !== _trMtime || _trPathLoaded !== TRANSCRICOES_PATH) {
    _trCache = JSON.parse(fs.readFileSync(TRANSCRICOES_PATH, 'utf8'));
    _trMtime = st.mtimeMs;
    _trPathLoaded = TRANSCRICOES_PATH;
  }
  return _trCache;
}
function normStrServer(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
const PDF_MAP_PATH = path.join(ROOT_DIR, 'pdf_map.json');
const DURATIONS_PATH = path.join(ROOT_DIR, 'durations.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.pdf': 'application/pdf',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

const UUID_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

function getLocalIP() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    if (/loopback|vethernet/i.test(name)) continue;
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.')) {
        return net.address;
      }
    }
  }
  return '127.0.0.1';
}

function naturalSortKey(str) {
  return str.replace(/\d+/g, m => m.padStart(10, '0'));
}

function normalizeModKey(s) {
  if (!s) return '';
  return s
    .toLowerCase()
    .replace(/\bprof\./g, 'profissional')
    .replace(/\bapresentando\s+a\s+disciplina\b/g, 'apresentação da disciplina')
    .replace(/(saiba mais na pr[aá]tica)\s+\d+$/i, '$1')
    .replace(/[^a-z0-9\p{L}]+/gu, ' ')
    .trim();
}

function getVideoAulas(modObj) {
  if (!modObj || !Array.isArray(modObj.aulas)) return [];
  let filtered = modObj.aulas.filter(a => {
    const t = a.titulo || '';
    return !/^Avalia/i.test(t) && !/^Podcast\s+\d+/i.test(t) && !/\(Conteúdo Web\)$/i.test(t);
  });
  const hasBloco = filtered.some(a => /^Bloco\s+\d+/i.test(a.titulo || ''));
  if (hasBloco) {
    filtered = filtered.filter(a => !/^Saiba\s+mais\s+na\s+Prática$/i.test(a.titulo || ''));
  }
  return filtered;
}

function walkFiles(dir, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.endsWith('_files')) continue;
      walkFiles(full, results);
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

function toMediaUrl(fullPath) {
  const rel = path.relative(MEDIA_ROOT, fullPath);
  const segs = rel.split(path.sep).map(s => encodeURIComponent(s));
  return '/media/' + segs.join('/');
}

function buildCatalog(courseName, lang = 'pt', demoMode = false) {
  setActiveCoursePaths(courseName, lang, demoMode);
  let catalog = null;
  if (fs.existsSync(CATALOG_PATH)) {
    catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  }
  let pdfMap = {};
  const pdfMapPath = getCourseDataPath(ACTIVE_COURSE, 'pdf_map', lang, ACTIVE_DEMO);
  if (fs.existsSync(pdfMapPath)) {
    pdfMap = JSON.parse(fs.readFileSync(pdfMapPath, 'utf8'));
  }
  let durations = {};
  const durationsPath = getCourseDataPath(ACTIVE_COURSE, 'durations', lang, ACTIVE_DEMO);
  if (fs.existsSync(durationsPath)) {
    durations = JSON.parse(fs.readFileSync(durationsPath, 'utf8'));
  }

  let certFile = null;
  if (fs.existsSync(MEDIA_ROOT)) {
    const rootFiles = fs.readdirSync(MEDIA_ROOT);
    certFile = rootFiles.find(f => /^diploma\.pdf$/i.test(f))
      || rootFiles.find(f => /^(certificate|certificado)\.pdf$/i.test(f))
      || null;
  }
  const disciplines = [];

  if (catalog && Array.isArray(catalog.disciplinas)) {
    for (const d of catalog.disciplinas) {
      const folderPath = path.join(MEDIA_ROOT, d.pasta);
      const videos = [];
      const pdfs = [];
      const modulePdfs = [];
      const avaliacoes = [];

      if (fs.existsSync(folderPath)) {
        const allFiles = walkFiles(folderPath);
        const modulos = Array.isArray(d.modulos) ? d.modulos : [];
        const allDiscVideoAulas = modulos.flatMap(m => getVideoAulas(m));

        const getModuleOrder = (relDir) => {
          if (relDir === '') return '0000';
          const modName = relDir.split(path.sep).join(' / ');
          const targetKey = normalizeModKey(modName);
          const idx = modulos.findIndex(m => normalizeModKey(m.titulo) === targetKey);
          if (idx >= 0) return String(idx + 1).padStart(4, '0');
          if (/Apresenta/i.test(relDir)) return '0001';
          if (/^Tema\s+\d+/i.test(relDir)) return '0500_' + naturalSortKey(relDir);
          return '0900_' + naturalSortKey(relDir);
        };

        // 1. MP4 videos
        const mp4Files = allFiles
          .filter(f => path.extname(f).toLowerCase() === '.mp4')
          .map(f => {
            const stat = fs.statSync(f);
            const relDir = path.relative(folderPath, path.dirname(f));
            const base = path.basename(f, path.extname(f));
            const dirKey = getModuleOrder(relDir);
            let nameKey;
            if (/^Ambiente Virtual de Aprendizagem$/i.test(base)) {
              nameKey = '0000000000';
            } else {
              const m = base.match(/^Ambiente Virtual de Aprendizagem\((\d+)\)$/i);
              nameKey = m ? m[1].padStart(10, '0') : String(stat.mtimeMs).padStart(16, '0');
            }
            return { full: f, stat, relDir, base, name: path.basename(f), sortKey: `${dirKey}|${nameKey}` };
          })
          .sort((a, b) => a.sortKey.localeCompare(b.sortKey));

        const hasSubfolderVideos = mp4Files.some(f => f.relDir !== '');
        const filteredMp4Files = hasSubfolderVideos
          ? mp4Files.filter(f => f.relDir !== '')
          : mp4Files;

        const moduleCounts = {};
        for (const f of filteredMp4Files) {
          const modName = f.relDir === '' ? 'Geral' : f.relDir.split(path.sep).join(' / ');
          moduleCounts[modName] = (moduleCounts[modName] || 0) + 1;
          const num = moduleCounts[modName];

          let catalogTitle = null;
          if (modulos.length) {
            if (f.relDir === '') {
              if (num - 1 < allDiscVideoAulas.length) {
                catalogTitle = allDiscVideoAulas[num - 1].titulo;
              }
            } else {
              const targetKey = normalizeModKey(modName);
              const matchedMod = modulos.find(m => normalizeModKey(m.titulo) === targetKey);
              if (matchedMod) {
                const vAulas = getVideoAulas(matchedMod);
                const byFile = vAulas.find(a => a.arquivo && a.arquivo === f.name);
                if (byFile) {
                  catalogTitle = byFile.titulo;
                } else if (num - 1 < vAulas.length) {
                  catalogTitle = vAulas[num - 1].titulo;
                }
              }
            }
          }

          const displayTitle = catalogTitle
            || (/^Ambiente Virtual de Aprendizagem/i.test(f.base)
              ? `${modName} - Aula ${String(num).padStart(2, '0')}`
              : (f.relDir ? `${modName} - ${f.base}` : f.base));

          const vidId = path.relative(MEDIA_ROOT, f.full).split(path.sep).join('/');
          videos.push({
            id: vidId,
            modulo: modName,
            titulo: displayTitle,
            arquivo: f.name,
            url: toMediaUrl(f.full),
            tamanho: f.stat.size,
            duracao: durations[vidId] || 0,
            hash: computeFastHash(f.full, f.stat),
            hasMedia: true,
            tipo: 'video'
          });
        }

        // 2. MP3 podcasts
        const mp3Files = allFiles
          .filter(f => path.extname(f).toLowerCase() === '.mp3')
          .map(f => {
            const stat = fs.statSync(f);
            const relDir = path.relative(folderPath, path.dirname(f));
            const base = path.basename(f, path.extname(f));
            return { full: f, stat, relDir, base, name: path.basename(f), sortKey: `0002_${naturalSortKey(relDir)}|${path.basename(f)}` };
          })
          .sort((a, b) => a.sortKey.localeCompare(b.sortKey));

        for (const af of mp3Files) {
          const modName = af.relDir === '' ? 'Geral' : af.relDir.split(path.sep).join(' / ');
          let podTitle = af.base;
          if (modulos.length && af.relDir !== '') {
            const targetKey = normalizeModKey(modName);
            const matchedMod = modulos.find(m => normalizeModKey(m.titulo) === targetKey);
            if (matchedMod && Array.isArray(matchedMod.aulas)) {
              const podAula = matchedMod.aulas.find(a => /^Podcast/i.test(a.titulo || ''));
              if (podAula) podTitle = podAula.titulo;
            }
          }
          const podId = path.relative(MEDIA_ROOT, af.full).split(path.sep).join('/');
          videos.push({
            id: podId,
            modulo: modName,
            titulo: podTitle,
            arquivo: af.name,
            url: toMediaUrl(af.full),
            tamanho: af.stat.size,
            duracao: durations[podId] || 0,
            hash: computeFastHash(af.full, af.stat),
            hasMedia: true,
            tipo: 'audio'
          });
        }

        // 3. PDFs (root -> pdfs, subfolder -> modulePdfs, avaliação -> avaliacoes)
        const pdfFiles = allFiles
          .filter(f => path.extname(f).toLowerCase() === '.pdf')
          .map(f => ({ full: f, stat: fs.statSync(f), relDir: path.relative(folderPath, path.dirname(f)), base: path.basename(f, '.pdf'), name: path.basename(f) }))
          .sort((a, b) => a.stat.birthtimeMs - b.stat.birthtimeMs);

        let pdfIdx = 0;
        const catPdfs = Array.isArray(d.pdfs) ? d.pdfs : [];
        for (const pf of pdfFiles) {
          const pdfUrl = toMediaUrl(pf.full);
          if (/avalia/i.test(pf.base) || /avalia/i.test(pf.relDir)) {
            avaliacoes.push({
              titulo: 'Avaliação da Disciplina',
              arquivo: pf.name,
              url: pdfUrl,
              tamanho: pf.stat.size
            });
            continue;
          }

          const exactMeta = pdfMap[pf.name.toLowerCase()];

          if (pf.relDir !== '') {
            const pdfModName = pf.relDir.split(path.sep).join(' / ');
            const subTitle = exactMeta
              ? exactMeta.titulo
              : (UUID_RE.test(pf.base) ? `Material de Apoio - ${pdfModName}` : pf.base);
            modulePdfs.push({
              modulo: pdfModName,
              titulo: subTitle,
              arquivo: pf.name,
              url: pdfUrl,
              tamanho: pf.stat.size
            });
            continue;
          }

          let mappedTitle = exactMeta ? exactMeta.titulo : pf.base;
          const ordem = exactMeta ? exactMeta.ordem : (1000 + pdfIdx);
          if (!exactMeta) {
            if (pdfIdx < catPdfs.length && catPdfs[pdfIdx].titulo) {
              mappedTitle = catPdfs[pdfIdx].titulo;
            } else if (UUID_RE.test(mappedTitle)) {
              mappedTitle = `Material Complementar ${pdfIdx + 1}`;
            }
          }
          pdfs.push({
            ordem,
            titulo: mappedTitle,
            arquivo: pf.name,
            url: pdfUrl,
            hash: computeFastHash(pf.full, pf.stat),
            tamanho: pf.stat.size
          });
          pdfIdx++;
        }
        pdfs.sort((a, b) => a.ordem - b.ordem);
      } else {
        // Modo demonstração (sem arquivos locais de mídia — ex.: clone do GitHub)
        const resumosMem = fs.existsSync(RESUMOS_PATH) ? JSON.parse(fs.readFileSync(RESUMOS_PATH, 'utf8')) : {};
        const prefix = d.pasta + '/';
        const modulos = Array.isArray(d.modulos) ? d.modulos : [];
        const getDemoModuleOrder = (modName) => {
          if (!modName || modName === 'Geral') return '0000';
          const targetKey = normalizeModKey(modName);
          const idx = modulos.findIndex(m => normalizeModKey(m.titulo) === targetKey);
          if (idx >= 0) return String(idx + 1).padStart(4, '0');
          if (/Apresenta/i.test(modName)) return '0001';
          if (/^Tema\s+\d+/i.test(modName)) return '0500_' + naturalSortKey(modName);
          return '0900_' + naturalSortKey(modName);
        };
        const keys = Object.keys(resumosMem).filter(k => k.startsWith(prefix)).sort((a, b) => {
          const pa = a.slice(prefix.length).split('/');
          const pb = b.slice(prefix.length).split('/');
          const fa = pa.pop();
          const fb = pb.pop();
          const ma = pa.length ? pa.join(' / ') : 'Geral';
          const mb = pb.length ? pb.join(' / ') : 'Geral';
          const oa = getDemoModuleOrder(ma);
          const ob = getDemoModuleOrder(mb);
          if (oa !== ob) return oa.localeCompare(ob);
          const ea = path.extname(fa).toLowerCase() === '.mp3' ? 1 : 0;
          const eb = path.extname(fb).toLowerCase() === '.mp3' ? 1 : 0;
          if (ea !== eb) return ea - eb;
          return naturalSortKey(fa).localeCompare(naturalSortKey(fb));
        });
        const modVideoCounts = {};
        const modPodCounts = {};
        let pIdx = 0;
        for (const k of keys) {
          const rest = k.slice(prefix.length);
          const parts = rest.split('/');
          const fn = parts.pop();
          const modName = parts.length ? parts.join(' / ') : 'Geral';
          const ext = path.extname(fn).toLowerCase();
          const matchedMod = modulos.find(m => normalizeModKey(m.titulo) === normalizeModKey(modName));
          if (ext === '.mp4' || ext === '.mp3') {
            if (ext === '.mp3') {
              modPodCounts[modName] = (modPodCounts[modName] || 0) + 1;
              const pn = modPodCounts[modName];
              const podItems = (matchedMod?.itens || []).filter(it => /podcast/i.test(typeof it === 'string' ? it : (it?.titulo || '')));
              const rawPod = podItems[pn - 1];
              const podTitle = (typeof rawPod === 'string' ? rawPod : rawPod?.titulo) || `${modName} - Podcast ${String(pn).padStart(2, '0')}`;
              videos.push({
                id: k,
                modulo: modName,
                titulo: podTitle,
                arquivo: fn,
                url: '',
                tamanho: 0,
                duracao: durations[k] || 0,
                hasMedia: false,
                tipo: 'audio'
              });
            } else {
              modVideoCounts[modName] = (modVideoCounts[modName] || 0) + 1;
              const vn = modVideoCounts[modName];
              const modAulas = matchedMod ? getVideoAulas(matchedMod) : [];
              const rawVid = modAulas[vn - 1];
              const vidTitle = (typeof rawVid === 'string' ? rawVid : rawVid?.titulo) || `${modName} - Aula ${String(vn).padStart(2, '0')}`;
              videos.push({
                id: k,
                modulo: modName,
                titulo: vidTitle,
                arquivo: fn,
                url: '',
                tamanho: 0,
                duracao: durations[k] || 0,
                hasMedia: false,
                tipo: 'video'
              });
            }
          } else if (ext === '.pdf') {
            if (/avalia/i.test(fn) || /avalia/i.test(modName)) {
              avaliacoes.push({
                titulo: 'Avaliação da Disciplina',
                arquivo: fn,
                url: `#demo-pdf:${encodeURIComponent(k)}`,
                tamanho: 0,
                hasMedia: false
              });
              continue;
            }
            const pm = pdfMap[fn];
            const title = (pm && pm.titulo) ? pm.titulo : fn.replace(/\.pdf$/i, '');
            pdfs.push({
              ordem: (pm && pm.ordem) ? pm.ordem : (1000 + pIdx),
              titulo: title,
              arquivo: fn,
              url: `#demo-pdf:${encodeURIComponent(k)}`,
              tamanho: 0,
              hasMedia: false
            });
            pIdx++;
          }
        }
        if (!avaliacoes.length && fs.existsSync(AVALIACOES_PATH)) {
          try {
            const avJson = JSON.parse(fs.readFileSync(AVALIACOES_PATH, 'utf8'));
            const avMap = avJson.avaliacoes || avJson || {};
            if (avMap[d.pasta] || avMap[d.titulo]) {
              avaliacoes.push({
                titulo: 'Avaliação da Disciplina',
                arquivo: 'avaliacao.json',
                url: '#demo-avaliacao',
                tamanho: 0,
                hasMedia: false
              });
            }
          } catch {}
        }
        pdfs.sort((a, b) => a.ordem - b.ordem);
      }

      disciplines.push({
        pasta: d.pasta,
        titulo: d.titulo,
        periodo: d.periodo || '',
        professora: d.professora || '',
        modulos: Array.isArray(d.modulos) ? d.modulos : [],
        videos,
        pdfs,
        modulePdfs,
        avaliacoes
      });
    }
  }

  return {
    curso: (catalog && catalog.curso) || ACTIVE_COURSE,
    certificado: certFile ? `/media/${encodeURIComponent(certFile)}` : null,
    disciplinas: disciplines
  };
}

function sendFile(req, res, filePath) {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    const total = stat.size;
    const isMediaStream = mime.startsWith('video/') || mime.startsWith('audio/');
    const range = req.headers.range;

    const headers = {
      'Content-Type': mime
    };
    if (ext === '.html' || ext === '.css' || ext === '.js') {
      headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
    }
    if (mime === 'application/pdf') {
      headers['Content-Disposition'] = 'inline';
    }
    if (isMediaStream) {
      headers['Accept-Ranges'] = 'bytes';
    }

    if (isMediaStream && range) {
      const m = range.match(/bytes=(\d*)-(\d*)/);
      if (m) {
        const start = m[1] ? parseInt(m[1], 10) : 0;
        const end = m[2] ? Math.min(parseInt(m[2], 10), total - 1) : total - 1;
        if (start > end || start < 0 || start >= total) {
          res.writeHead(416, { 'Content-Range': `bytes */${total}` });
          res.end();
          return;
        }
        headers['Content-Range'] = `bytes ${start}-${end}/${total}`;
        headers['Content-Length'] = end - start + 1;
        res.writeHead(206, headers);
        const stream = fs.createReadStream(filePath, { start, end });
        stream.on('error', () => res.destroy());
        stream.pipe(res);
        return;
      }
    }

    headers['Content-Length'] = total;
    res.writeHead(200, headers);
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  });
}

const server = http.createServer((req, res) => {
  try {
    const rawPath = (req.url || '/').split('?')[0];
    let reqPath;
    try {
      reqPath = decodeURIComponent(rawPath);
    } catch {
      res.writeHead(400);
      res.end('Bad Request');
      return;
    }

    if (reqPath === '/api/cursos') {
      const u = new URL(req.url, 'http://localhost');
      const demo = u.searchParams.get('demo') === '1';
      const cursos = listAvailableCourses(demo);
      const hasDemo = listAvailableCourses(true).length > 0;
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(JSON.stringify({ cursos, hasDemo }));
      return;
    }

    if (reqPath === '/api/catalog') {
      const u = new URL(req.url, 'http://localhost');
      const curso = u.searchParams.get('curso') || '';
      const lang = u.searchParams.get('lang') || 'pt';
      const demo = u.searchParams.get('demo') === '1';
      const json = JSON.stringify(buildCatalog(curso, lang, demo));
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(json);
      return;
    }

    if (reqPath === '/api/avaliacoes') {
      const json = fs.existsSync(AVALIACOES_PATH)
        ? fs.readFileSync(AVALIACOES_PATH, 'utf8')
        : '{"avaliacoes":{}}';
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(json);
      return;
    }

    if (reqPath === '/api/transcricao') {
      const u = new URL(req.url, 'http://localhost');
      const id = u.searchParams.get('id') || '';
      const hash = u.searchParams.get('hash') || '';
      const useHash = u.searchParams.get('useHash') === '1';
      const db = getTranscricoesMem();
      let item = id && db[id] ? db[id] : null;
      if (!item && useHash && hash) {
        const origKey = getHashesMap()[hash];
        if (origKey && db[origKey]) item = db[origKey];
      }
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(JSON.stringify(item || {}));
      return;
    }

    if (reqPath === '/api/hashes') {
      const json = fs.existsSync(HASHES_PATH)
        ? fs.readFileSync(HASHES_PATH, 'utf8')
        : '{}';
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(json);
      return;
    }

    if (reqPath === '/api/search-transcricoes') {
      const u = new URL(req.url, 'http://localhost');
      const q = normStrServer(u.searchParams.get('q') || '').trim();
      const results = [];
      if (q.length >= 2) {
        const db = getTranscricoesMem();
        for (const [id, tr] of Object.entries(db)) {
          if (results.length >= 20) break;
          if (tr && Array.isArray(tr.cues)) {
            for (const c of tr.cues) {
              if (normStrServer(c.text).includes(q)) {
                results.push({ id, cue: { start: c.start, text: c.text } });
                break;
              }
            }
          }
        }
      }
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(JSON.stringify(results));
      return;
    }

    if (reqPath === '/api/transcricoes') {
      const json = fs.existsSync(TRANSCRICOES_PATH)
        ? fs.readFileSync(TRANSCRICOES_PATH, 'utf8')
        : '{}';
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(json);
      return;
    }

    if (reqPath === '/api/resumos') {
      const json = fs.existsSync(RESUMOS_PATH)
        ? fs.readFileSync(RESUMOS_PATH, 'utf8')
        : '{}';
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(json);
      return;
    }

    if (reqPath.startsWith('/media/')) {
      const rel = reqPath.slice(7).replace(/\//g, path.sep);
      const fullPath = path.resolve(MEDIA_ROOT, rel);
      const allowedRoot = path.resolve(MEDIA_ROOT);
      if (!fullPath.toLowerCase().startsWith(allowedRoot.toLowerCase())) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      sendFile(req, res, fullPath);
      return;
    }

    const staticRel = (reqPath === '/' || reqPath === '' ? 'index.html' : reqPath.replace(/^\/+/, '')).replace(/\//g, path.sep);
    const staticFull = path.resolve(PUBLIC_DIR, staticRel);
    const allowedPublic = path.resolve(PUBLIC_DIR);
    if (!staticFull.toLowerCase().startsWith(allowedPublic.toLowerCase())) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    sendFile(req, res, staticFull);
  } catch (err) {
    res.writeHead(500);
    res.end('Internal Server Error');
  }
});

server.listen(PORT, '0.0.0.0', () => {
  const ip = getLocalIP();
  console.log('');
  console.log('====================================================');
  console.log('  Study Vault / Cofre EAD (Node.js Multi-Acesso)');
  console.log('====================================================');
  console.log(`  PC (Local):   http://localhost:${PORT}`);
  console.log(`  Rede (Wi-Fi): http://${ip}:${PORT}`);
  console.log('  Suporta multiplos dispositivos e PDFs simultaneos!');
  console.log('  Pressione Ctrl+C para encerrar.');
  console.log('====================================================');
  console.log('');
});
