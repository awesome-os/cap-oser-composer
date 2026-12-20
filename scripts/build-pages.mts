#!/usr/bin/env node
/**
 * @file scripts/build-pages.mts
 * @description Compiles all 29 OSER modules / 210 lessons into a fast,
 * zero-dependency static GitHub Pages bundle (`dist/pages/index.html`,
 * `dist/pages/catalog.json`, `dist/pages/lessons/*.json`, `.nojekyll`).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadOserCatalog, renderOserPortalHtml } from '../src/index.mts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'dist', 'pages');
const lessonsDir = join(outDir, 'lessons');
mkdirSync(lessonsDir, { recursive: true });

const { catalog, details } = loadOserCatalog(join(root, 'curriculum'));
const html = renderOserPortalHtml(catalog, {
  title: 'Open Systems Engineering Roadmap (OSER)',
  repoUrl: 'https://github.com/awesome-os/cap-oser-composer',
});

writeFileSync(join(outDir, '.nojekyll'), '', 'utf8');
writeFileSync(join(outDir, 'index.html'), html, 'utf8');
writeFileSync(join(outDir, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n', 'utf8');

for (const [id, detail] of details.entries()) {
  writeFileSync(join(lessonsDir, `${id}.json`), JSON.stringify(detail), 'utf8');
}

console.log(
  JSON.stringify({
    ok: true,
    outDir,
    modules: catalog.modules.length,
    lessons: catalog.lessonCount,
    indexBytes: Buffer.byteLength(html, 'utf8'),
  }),
);
