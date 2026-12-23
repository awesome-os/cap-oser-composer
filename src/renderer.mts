/**
 * @file src/renderer.mts
 * @description Renders the modern, zero-dependency, Liquid Glass interactive
 * **OSER Curriculum Portal** (`dist/pages/index.html`) with:
 *   - Track filters & visual progress bars (persisted in `localStorage`)
 *   - Instant fuzzy search (`/` or `Ctrl+K`)
 *   - Lazy-loaded lesson HTML (`./lessons/<id>.json`) with caching
 *   - Auto-generated Table of Contents outline
 *   - Previous / Next lesson navigation & "Mark complete" toggle
 *   - Copy-code buttons & Dark / Light theme switch
 */
import type { OserCatalog } from './catalog.mts';
import { escapeHtml } from './markdown.mts';

export interface RenderPortalOptions {
  title?: string;
  repoUrl?: string;
}

function serializeInline(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export function renderOserPortalHtml(
  catalog: OserCatalog,
  options: RenderPortalOptions = {},
): string {
  const title = escapeHtml(options.title ?? catalog.title);
  const repoUrl = escapeHtml(options.repoUrl ?? 'https://github.com/awesome-os/cap-oser-composer');
  const catalogJson = serializeInline(catalog);

  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${title} — Awesome-OS</title>
<style>
  :root {
    --bg: #070b14;
    --panel: rgba(13, 20, 36, 0.92);
    --card: rgba(17, 26, 46, 0.78);
    --border: rgba(148, 163, 184, 0.16);
    --text: #e2e8f0;
    --muted: #94a3b8;
    --accent: #38bdf8;
    --ok: #34d399;
    --code-bg: #060a14;
  }
  [data-theme="light"] {
    --bg: #f8fafc;
    --panel: rgba(255, 255, 255, 0.94);
    --card: #ffffff;
    --border: rgba(15, 23, 42, 0.12);
    --text: #0f172a;
    --muted: #475569;
    --accent: #0284c7;
    --ok: #059669;
    --code-bg: #0f172a;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { height: 100%; background: var(--bg); color: var(--text); font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; line-height: 1.65; }
  body {
    display: grid; grid-template-columns: 300px 1fr 220px; grid-template-rows: auto 1fr; overflow: hidden;
    background:
      radial-gradient(840px 520px at 0% 0%, rgba(56, 189, 248, 0.1), transparent 58%),
      radial-gradient(760px 520px at 100% 100%, rgba(167, 139, 250, 0.1), transparent 58%),
      var(--bg);
  }
  a { color: var(--accent); text-decoration: none; }
  a:hover { text-decoration: underline; }

  awesome-os-nav { grid-column: 1 / -1; }

  /* Sidebar */
  aside.nav {
    background: var(--panel); backdrop-filter: blur(18px);
    border-right: 1px solid var(--border);
    display: flex; flex-direction: column; overflow: hidden; padding: 16px 12px; gap: 10px;
  }
  .brand-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 0 4px; }
  .brand { font-size: 16px; font-weight: 800; color: var(--accent); letter-spacing: -0.02em; }
  .icon-btn {
    background: var(--card); color: var(--text); border: 1px solid var(--border);
    border-radius: 7px; padding: 4px 8px; font-size: 12px; cursor: pointer;
  }
  .icon-btn:hover { border-color: var(--accent); }
  .progress-wrap { padding: 0 4px; }
  .progress-lbl { display: flex; justify-content: space-between; font-size: 11px; color: var(--muted); margin-bottom: 4px; }
  .progress-bar { height: 6px; border-radius: 99px; background: rgba(148,163,184,0.2); overflow: hidden; }
  .progress-fill { height: 100%; background: linear-gradient(90deg, var(--accent), var(--ok)); width: 0%; transition: width 200ms ease; }
  .search {
    width: 100%; background: var(--card); color: var(--text); border: 1px solid var(--border);
    border-radius: 9px; padding: 7px 11px; font-size: 12.5px; outline: none;
  }
  .search:focus { border-color: var(--accent); }
  .track-pills { display: flex; flex-wrap: wrap; gap: 4px; }
  .pill {
    font-size: 10.5px; font-weight: 700; padding: 3px 8px; border-radius: 99px;
    border: 1px solid var(--border); background: transparent; color: var(--muted); cursor: pointer;
  }
  .pill.active { background: var(--accent); color: #050811; border-color: var(--accent); }
  .mod-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding-right: 2px; }
  .mod-hdr {
    display: flex; justify-content: space-between; align-items: center; gap: 6px;
    padding: 6px 8px; border-radius: 8px; cursor: pointer; font-size: 12px; font-weight: 700;
    color: var(--text); background: rgba(148,163,184,0.06); border: 1px solid transparent;
  }
  .mod-hdr:hover { border-color: var(--border); }
  .mod-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
  .lesson-btn {
    display: flex; align-items: center; gap: 6px; width: 100%; text-align: left;
    padding: 5px 8px 5px 20px; border-radius: 6px; border: 0; background: transparent;
    color: var(--muted); font-size: 11.8px; cursor: pointer;
  }
  .lesson-btn:hover { background: rgba(56,189,248,0.09); color: var(--text); }
  .lesson-btn.active { background: rgba(56,189,248,0.16); color: var(--accent); font-weight: 700; }
  .lesson-btn.done::before { content: '✓'; color: var(--ok); font-weight: 800; font-size: 11px; }
  .aside-foot { font-size: 10.5px; color: var(--muted); border-top: 1px solid var(--border); padding: 8px 4px 0; }

  /* Main reader */
  main { overflow-y: auto; padding: 30px 44px 72px; }
  .hero {
    display: grid; gap: 14px; max-width: 820px; margin: 0 auto 28px;
  }
  .hero h1 { font-size: 32px; font-weight: 800; letter-spacing: -0.02em; }
  .hero p { color: var(--muted); font-size: 15px; }
  .track-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 12px; margin-top: 6px; }
  .track-card {
    background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 14px;
    cursor: pointer; transition: border-color 140ms ease, transform 140ms ease;
  }
  .track-card:hover { border-color: var(--accent); transform: translateY(-2px); }
  .track-card h3 { font-size: 14px; margin-bottom: 4px; }
  .track-card p { font-size: 12px; color: var(--muted); line-height: 1.45; }

  article { max-width: 820px; margin: 0 auto; }
  .lesson-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 14px; font-size: 12px; color: var(--muted); }
  .badge { font-size: 10.5px; font-weight: 700; padding: 2px 8px; border-radius: 99px; background: rgba(56,189,248,0.14); color: var(--accent); }
  article h1 { font-size: 30px; font-weight: 800; letter-spacing: -0.02em; margin: 0 0 14px; }
  article h2 { font-size: 20px; font-weight: 750; margin: 28px 0 10px; border-bottom: 1px solid var(--border); padding-bottom: 6px; }
  article h3 { font-size: 16px; font-weight: 700; margin: 20px 0 8px; }
  article p { margin: 0 0 12px; font-size: 14.8px; }
  article ul, article ol { margin: 6px 0 14px 22px; font-size: 14.5px; }
  article li { margin-bottom: 4px; }
  article blockquote { border-left: 3px solid var(--accent); padding: 8px 14px; margin: 12px 0; background: rgba(56,189,248,0.06); border-radius: 0 8px 8px 0; }
  article hr { border: 0; border-top: 1px solid var(--border); margin: 22px 0; }
  article code { background: rgba(148,163,184,0.16); padding: 1px 5px; border-radius: 4px; font-family: ui-monospace, Consolas, monospace; font-size: 12.8px; }
  .anchor { opacity: 0.2; margin-right: 6px; font-weight: 400; text-decoration: none; }
  h2:hover .anchor, h3:hover .anchor { opacity: 0.85; }
  .code-wrap { margin: 14px 0; border-radius: 10px; overflow: hidden; border: 1px solid var(--border); background: var(--code-bg); }
  .code-hdr { display: flex; justify-content: space-between; align-items: center; padding: 5px 10px; background: rgba(255,255,255,0.04); border-bottom: 1px solid rgba(255,255,255,0.08); }
  .code-lang { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.06em; color: #94a3b8; font-weight: 700; }
  .copy-btn { background: #1e293b; color: #e2e8f0; border: 0; border-radius: 5px; padding: 2px 8px; font-size: 11px; cursor: pointer; }
  .copy-btn:hover { background: #0284c7; }
  .code-wrap pre { padding: 12px 14px; overflow-x: auto; font-size: 12.5px; line-height: 1.5; color: #e2e8f0; }
  .code-wrap pre code { background: transparent; padding: 0; font-size: inherit; color: inherit; }
  .tbl-wrap { overflow-x: auto; margin: 14px 0; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { border: 1px solid var(--border); padding: 7px 10px; text-align: left; }
  th { background: rgba(148,163,184,0.1); font-weight: 700; }
  .pager { display: flex; justify-content: space-between; gap: 12px; margin-top: 34px; padding-top: 18px; border-top: 1px solid var(--border); }
  .pager button { background: var(--card); color: var(--text); border: 1px solid var(--border); border-radius: 9px; padding: 9px 14px; font-size: 13px; font-weight: 600; cursor: pointer; max-width: 48%; text-align: left; }
  .pager button:hover:not(:disabled) { border-color: var(--accent); }
  .pager button:disabled { opacity: 0.35; cursor: default; }

  /* Right TOC */
  aside.toc {
    border-left: 1px solid var(--border); padding: 24px 16px; overflow-y: auto; font-size: 12px;
  }
  aside.toc h4 { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); margin-bottom: 8px; }
  aside.toc a { display: block; color: var(--muted); padding: 3px 0; line-height: 1.35; }
  aside.toc a.lvl3 { padding-left: 12px; font-size: 11.3px; }
  aside.toc a:hover { color: var(--accent); text-decoration: none; }

  @media (max-width: 1080px) {
    body { grid-template-columns: 270px 1fr; }
    aside.toc { display: none; }
  }
  @media (max-width: 760px) {
    body { grid-template-columns: 1fr; grid-template-rows: auto auto 1fr; overflow: auto; }
    aside.nav { max-height: 44vh; border-right: 0; border-bottom: 1px solid var(--border); }
    main { padding: 20px; }
  }
</style>
</head>
<body>
<awesome-os-nav active="learn" src="https://awesome-os.github.io/nav.json"></awesome-os-nav>
<aside class="nav">
  <div class="brand-row">
    <div class="brand" id="home-link" style="cursor:pointer">OSER Composer</div>
    <button class="icon-btn" id="theme-btn" title="Toggle Dark/Light Theme">◐</button>
  </div>
  <div class="progress-wrap">
    <div class="progress-lbl"><span>Progress</span><span id="prog-text">0 / ${catalog.lessonCount}</span></div>
    <div class="progress-bar"><div class="progress-fill" id="prog-fill"></div></div>
  </div>
  <input id="search" class="search" placeholder="Search ${catalog.lessonCount} lessons… (Ctrl+K)" />
  <div class="track-pills" id="track-pills"></div>
  <div class="mod-list" id="mod-list"></div>
  <div class="aside-foot">
    <a href="${repoUrl}" target="_blank" rel="noopener">awesome-os/cap-oser-composer</a> · CC BY 4.0 / MIT
  </div>
</aside>

<main id="main"></main>
<aside class="toc" id="toc"></aside>

<script>
const CATALOG = ${catalogJson};
const DONE_KEY = 'awesome-os-oser-done-v1';
const THEME_KEY = 'awesome-os-oser-theme-v1';

const trackMap = new Map(CATALOG.tracks.map((t) => [t.id, t]));
const flatLessons = [];
CATALOG.modules.forEach((m) => m.lessons.forEach((l) => flatLessons.push(l)));
const lessonCache = new Map();

let activeTrack = 'all';
let activeLessonId = null;
let expandedMods = new Set(['00-overview', '01-unix-tools']);
let doneSet = new Set();
try { doneSet = new Set(JSON.parse(localStorage.getItem(DONE_KEY) || '[]')); } catch {}
try {
  const savedTheme = localStorage.getItem(THEME_KEY);
  if (savedTheme === 'light' || savedTheme === 'dark') document.documentElement.setAttribute('data-theme', savedTheme);
} catch {}

const mainEl = document.getElementById('main');
const tocEl = document.getElementById('toc');
const modListEl = document.getElementById('mod-list');
const searchEl = document.getElementById('search');
const pillsEl = document.getElementById('track-pills');

function saveDone() { try { localStorage.setItem(DONE_KEY, JSON.stringify([...doneSet])); } catch {} }
function updateProgress() {
  const total = CATALOG.lessonCount;
  const n = doneSet.size;
  document.getElementById('prog-text').textContent = n + ' / ' + total + ' (' + Math.round((n / Math.max(1, total)) * 100) + '%)';
  document.getElementById('prog-fill').style.width = ((n / Math.max(1, total)) * 100) + '%';
}

function renderPills() {
  pillsEl.innerHTML = '';
  const all = document.createElement('button');
  all.className = 'pill' + (activeTrack === 'all' ? ' active' : '');
  all.textContent = 'All (' + CATALOG.modules.length + ')';
  all.onclick = () => { activeTrack = 'all'; renderPills(); renderSidebar(); };
  pillsEl.appendChild(all);
  for (const t of CATALOG.tracks) {
    const b = document.createElement('button');
    b.className = 'pill' + (activeTrack === t.id ? ' active' : '');
    b.textContent = t.label;
    b.onclick = () => { activeTrack = t.id; renderPills(); renderSidebar(); };
    pillsEl.appendChild(b);
  }
}

function renderSidebar() {
  const q = searchEl.value.trim().toLowerCase();
  modListEl.innerHTML = '';
  for (const mod of CATALOG.modules) {
    if (activeTrack !== 'all' && mod.track !== activeTrack) continue;
    const matches = mod.lessons.filter((l) => !q || (l.title + ' ' + l.summary + ' ' + mod.id + ' ' + mod.title).toLowerCase().includes(q));
    if (matches.length === 0) continue;

    const wrap = document.createElement('div');
    const hdr = document.createElement('div');
    hdr.className = 'mod-hdr';
    const tr = trackMap.get(mod.track);
    hdr.innerHTML = '<span style="display:flex;align-items:center;gap:6px;min-width:0"><span class="mod-dot" style="background:' + (tr ? tr.color : '#38bdf8') + '"></span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + mod.title + '</span></span><span style="color:var(--muted);font-size:10.5px">' + matches.length + '</span>';
    const isOpen = Boolean(q) || expandedMods.has(mod.id);
    hdr.onclick = () => {
      if (expandedMods.has(mod.id)) expandedMods.delete(mod.id); else expandedMods.add(mod.id);
      renderSidebar();
    };
    wrap.appendChild(hdr);

    if (isOpen) {
      for (const l of matches) {
        const btn = document.createElement('button');
        btn.className = 'lesson-btn' + (l.id === activeLessonId ? ' active' : '') + (doneSet.has(l.id) ? ' done' : '');
        btn.textContent = l.title;
        btn.onclick = () => openLesson(l.id);
        wrap.appendChild(btn);
      }
    }
    modListEl.appendChild(wrap);
  }
}

function renderHome() {
  activeLessonId = null;
  tocEl.innerHTML = '<h4>Curriculum Stats</h4><div style="color:var(--muted);line-height:1.8">' +
    '<div><strong style="color:var(--text)">' + CATALOG.modules.length + '</strong> Modules</div>' +
    '<div><strong style="color:var(--text)">' + CATALOG.lessonCount + '</strong> Lessons</div>' +
    '<div><strong style="color:var(--text)">' + Math.round(CATALOG.totalMinutes / 60) + 'h</strong> Reading time</div></div>';
  mainEl.innerHTML = '<div class="hero">' +
    '<div class="badge" style="width:fit-content">AWESOME-OS · ZERO-DEP OSER RENDERER</div>' +
    '<h1>Open Systems Engineering Roadmap</h1>' +
    '<p>Learn systems programming from first principles in C and C++ — Unix tools, shells, allocators, kernels, networking, distributed consensus, and storage engines.</p>' +
    '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
    '<button id="start-btn" class="icon-btn" style="background:var(--accent);color:#050811;border:0;font-weight:800;padding:9px 16px;font-size:13.5px">Start Reading →</button>' +
    '<button id="first-ex" class="icon-btn" style="padding:9px 16px;font-size:13.5px">Jump to 01-unix-tools</button>' +
    '</div>' +
    '<div class="track-grid">' +
    CATALOG.tracks.map((t) => '<div class="track-card" data-track="' + t.id + '">' +
      '<h3 style="color:' + t.color + '">' + t.label + '</h3><p>' + t.description + '</p></div>').join('') +
    '</div></div>';
  mainEl.querySelector('#start-btn').onclick = () => openLesson(flatLessons[0].id);
  mainEl.querySelector('#first-ex').onclick = () => {
    const first = flatLessons.find((l) => l.moduleId === '01-unix-tools');
    if (first) openLesson(first.id);
  };
  mainEl.querySelectorAll('.track-card').forEach((card) => {
    card.onclick = () => {
      activeTrack = card.getAttribute('data-track');
      renderPills();
      renderSidebar();
      const first = flatLessons.find((l) => l.track === activeTrack);
      if (first) openLesson(first.id);
    };
  });
  renderSidebar();
}

async function openLesson(id) {
  const idx = flatLessons.findIndex((l) => l.id === id);
  if (idx < 0) return renderHome();
  const meta = flatLessons[idx];
  activeLessonId = id;
  expandedMods.add(meta.moduleId);
  location.hash = '#' + encodeURIComponent(id);
  renderSidebar();

  let detail = lessonCache.get(id);
  if (!detail) {
    mainEl.innerHTML = '<article><p style="color:var(--muted)">Loading lesson…</p></article>';
    try {
      const res = await fetch('./lessons/' + encodeURIComponent(id) + '.json');
      detail = await res.json();
      lessonCache.set(id, detail);
    } catch {
      detail = { ...meta, html: '<p>' + meta.summary + '</p>' };
    }
  }

  const tr = trackMap.get(meta.track);
  const prev = idx > 0 ? flatLessons[idx - 1] : null;
  const next = idx < flatLessons.length - 1 ? flatLessons[idx + 1] : null;
  const isDone = doneSet.has(id);

  mainEl.innerHTML = '<article>' +
    '<div class="lesson-meta">' +
    '<span class="badge" style="color:' + (tr ? tr.color : 'var(--accent)') + '">' + (tr ? tr.label : meta.track) + '</span>' +
    '<span>' + meta.moduleId + '</span><span>·</span><span>' + meta.readMinutes + ' min read</span><span>·</span><span>' + meta.words + ' words</span>' +
    '<button id="done-btn" class="icon-btn" style="margin-left:auto;' + (isDone ? 'border-color:var(--ok);color:var(--ok);font-weight:700' : '') + '">' + (isDone ? '✓ Completed' : 'Mark Complete') + '</button>' +
    '</div>' +
    detail.html +
    '<div class="pager">' +
    '<button id="prev-btn" ' + (prev ? '' : 'disabled') + '>' + (prev ? '← ' + prev.title : 'Start') + '</button>' +
    '<button id="next-btn" ' + (next ? '' : 'disabled') + ' style="text-align:right">' + (next ? next.title + ' →' : 'End') + '</button>' +
    '</div></article>';

  mainEl.scrollTop = 0;
  mainEl.querySelector('#done-btn').onclick = () => {
    if (doneSet.has(id)) doneSet.delete(id); else doneSet.add(id);
    saveDone();
    updateProgress();
    openLesson(id);
  };
  if (prev) mainEl.querySelector('#prev-btn').onclick = () => openLesson(prev.id);
  if (next) mainEl.querySelector('#next-btn').onclick = () => openLesson(next.id);
  mainEl.querySelectorAll('.copy-btn').forEach((btn) => {
    btn.onclick = async () => {
      const code = btn.closest('.code-wrap').querySelector('code').textContent;
      try { await navigator.clipboard.writeText(code); btn.textContent = 'Copied!'; setTimeout(() => { btn.textContent = 'Copy'; }, 1200); } catch {}
    };
  });

  mainEl.querySelectorAll('a[data-md-link]').forEach((a) => {
    a.onclick = (e) => {
      const rawHref = (a.getAttribute('data-md-link') || '').split('#')[0].trim();
      if (!rawHref || rawHref.startsWith('#')) return;
      e.preventDefault();
      // Resolve relative to current lesson's file path (e.g. curriculum/01-unix-tools/01a.md)
      const baseParts = meta.file.split('/').slice(0, -1);
      const relParts = rawHref.split('/');
      const resolved = [];
      if (rawHref.startsWith('curriculum/')) {
        resolved.push(...relParts);
      } else {
        resolved.push(...baseParts);
        for (const p of relParts) {
          if (!p || p === '.') continue;
          if (p === '..') resolved.pop();
          else resolved.push(p);
        }
      }
      let targetPath = resolved.join('/');
      if (!targetPath.endsWith('.md')) {
        targetPath = targetPath.replace(/\\/$/, '') + '/README.md';
      }
      const match = flatLessons.find((l) => l.file === targetPath) ||
                    flatLessons.find((l) => l.file.endsWith('/' + rawHref.replace(/^\\.\\//, '')));
      if (match) {
        openLesson(match.id);
      } else if (rawHref.endsWith('.md')) {
        // Fallback to GitHub blob for non-curriculum markdown (e.g. CONTRIBUTING.md)
        window.open('${repoUrl}/blob/main/' + rawHref.replace(/^\\.\\.\\//g, ''), '_blank', 'noopener');
      }
    };
  });
  tocEl.innerHTML = '<h4>On this page</h4>' + (detail.toc && detail.toc.length
    ? detail.toc.map((h) => '<a href="#' + h.id + '" class="' + (h.level === 3 ? 'lvl3' : '') + '">' + h.text + '</a>').join('')
    : '<span style="color:var(--muted)">No subsections</span>');
  tocEl.querySelectorAll('a').forEach((a) => {
    a.onclick = (e) => {
      e.preventDefault();
      const target = mainEl.querySelector('#' + CSS.escape(a.getAttribute('href').slice(1)));
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    };
  });
}

document.getElementById('home-link').onclick = () => { location.hash = ''; renderHome(); };
document.getElementById('theme-btn').onclick = () => {
  const cur = document.documentElement.getAttribute('data-theme');
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem(THEME_KEY, next); } catch {}
};
searchEl.oninput = renderSidebar;
window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchEl.focus(); }
});

renderPills();
updateProgress();
const initialHash = decodeURIComponent((location.hash || '').replace(/^#/, ''));
if (initialHash && flatLessons.some((l) => l.id === initialHash)) openLesson(initialHash);
else renderHome();
</script>
<script src="https://awesome-os.github.io/nav.js" defer></script>
</body>
</html>
`;
}
