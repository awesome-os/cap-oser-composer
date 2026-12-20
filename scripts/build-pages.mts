#!/usr/bin/env node
/**
 * @file scripts/build-pages.mts
 * @description Compiles all 29 OSER modules / 210 lessons into a fast,
 * zero-dependency static GitHub Pages bundle (`dist/pages/index.html`,
 * `dist/pages/catalog.json`, `dist/pages/lessons/*.json`, `dist/pages/404.html`, `.nojekyll`).
 * Rewrites every relative `.md` link at build time to `#<lessonId>` so even
 * middle-click / open-in-new-tab never hits a 404.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadOserCatalog, renderOserPortalHtml } from '../src/index.mts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'dist', 'pages');
const lessonsDir = join(outDir, 'lessons');
mkdirSync(lessonsDir, { recursive: true });

const { catalog, details } = loadOserCatalog(join(root, 'curriculum'));

// Build lookup map: "curriculum/05-allocators/README.md" -> "05-allocators__README"
const fileToId = new Map<string, string>();
for (const mod of catalog.modules) {
  for (const lesson of mod.lessons) {
    fileToId.set(lesson.file, lesson.id);
  }
}

function rewriteRelativeMdLinks(currentFile: string, html: string): string {
  const baseDir = posix.dirname(currentFile);
  return html.replace(/href="([^"]+)"/g, (full, href: string) => {
    if (/^(https?:|mailto:|#)/i.test(href)) return full;
    const [rawPath] = href.split('#');
    if (!rawPath) return full;
    const joined = rawPath.startsWith('curriculum/')
      ? posix.normalize(rawPath)
      : posix.normalize(posix.join(baseDir, rawPath));
    const candidates = [
      joined,
      joined.replace(/\/$/, '') + '/README.md',
    ];
    for (const c of candidates) {
      const id = fileToId.get(c);
      if (id) {
        return `href="#${encodeURIComponent(id)}" data-md-link="${href}"`;
      }
    }
    if (joined.endsWith('.md')) {
      return `href="https://github.com/awesome-os/cap-oser-composer/blob/main/${joined}" target="_blank" rel="noopener"`;
    }
    return full;
  });
}

const portalHtml = renderOserPortalHtml(catalog, {
  title: 'Open Systems Engineering Roadmap (OSER)',
  repoUrl: 'https://github.com/awesome-os/cap-oser-composer',
});

// Smart 404.html that redirects direct /cap-oser-composer/<mod>/<lesson>.md URLs to #<mod>__<lesson>
const notFoundHtml = `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><title>Redirecting — OSER</title>
<script>
(function () {
  var p = location.pathname.replace(/^\\/cap-oser-composer\\/?/, '').replace(/\\.md$/i, '');
  if (p && p.indexOf('/') !== -1) {
    location.replace('/cap-oser-composer/#' + encodeURIComponent(p.replace(/\\//g, '__')));
  } else {
    location.replace('/cap-oser-composer/');
  }
})();
</script></head><body>Redirecting to <a href="/cap-oser-composer/">OSER Composer</a>…</body></html>
`;

writeFileSync(join(outDir, '.nojekyll'), '', 'utf8');
writeFileSync(join(outDir, 'index.html'), portalHtml, 'utf8');
writeFileSync(join(outDir, '404.html'), notFoundHtml, 'utf8');
writeFileSync(join(outDir, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n', 'utf8');

let rewritten = 0;
for (const [id, detail] of details.entries()) {
  const fixedHtml = rewriteRelativeMdLinks(detail.file, detail.html);
  if (fixedHtml !== detail.html) rewritten++;
  writeFileSync(join(lessonsDir, `${id}.json`), JSON.stringify({ ...detail, html: fixedHtml }), 'utf8');
}

console.log(
  JSON.stringify({
    ok: true,
    outDir,
    modules: catalog.modules.length,
    lessons: catalog.lessonCount,
    lessonsWithRewrittenLinks: rewritten,
    indexBytes: Buffer.byteLength(portalHtml, 'utf8'),
  }),
);
