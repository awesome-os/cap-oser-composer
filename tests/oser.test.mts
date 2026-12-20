/**
 * @file tests/oser.test.mts
 * @description Tests for zero-dependency OSER Markdown compiler, curriculum catalog,
 * search, Liquid Glass HTML5 renderer (inline `<script>` syntax), and manifest.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyTrack,
  loadOserCatalog,
  renderMarkdown,
  renderOserPortalHtml,
  searchLessons,
} from '../src/index.mts';
import { capabilityManifest, createOserComposerCapability } from '../src/capability.mts';

test('renderMarkdown converts headings, TOC, code blocks, tables, lists, and links with zero deps', () => {
  const md = [
    '# Hello OS',
    '',
    '## Memory Map',
    '',
    'Some **bold** and `inline` text with [link](https://awesome-os.github.io/).',
    '',
    '```c',
    'int main(void) { return 0; }',
    '```',
    '',
    '| Col | Val |',
    '| --- | --- |',
    '| A | 1 |',
  ].join('\n');
  const r = renderMarkdown(md);
  assert.equal(r.title, 'Hello OS');
  assert.equal(r.toc.length, 1);
  assert.equal(r.toc[0]!.id, 'memory-map');
  assert.match(r.html, /class="code-wrap"/);
  assert.match(r.html, /<table>/);
  assert.match(r.html, /<strong>bold<\/strong>/);
});

test('loadOserCatalog indexes all 29 modules and 210 lessons across 6 tracks', () => {
  const { catalog, details } = loadOserCatalog();
  assert.ok(catalog.modules.length >= 29);
  assert.equal(catalog.lessonCount, 210);
  assert.equal(details.size, 210);
  assert.equal(classifyTrack('K01-pages'), 'kernels');
  assert.equal(classifyTrack('N03-http'), 'networking');
  assert.equal(classifyTrack('D02-consensus'), 'distributed');
  assert.equal(classifyTrack('S01-filesystem'), 'storage');
  assert.equal(classifyTrack('A01-cpu'), 'architecture');
  assert.equal(classifyTrack('04-shell'), 'foundation');
});

test('searchLessons filters accurately by query and track', () => {
  const { catalog } = loadOserCatalog();
  const res = searchLessons(catalog, 'echo', 'foundation');
  assert.ok(res.length >= 1);
  assert.ok(res.every((l) => l.track === 'foundation'));
});

test('renderOserPortalHtml emits valid interactive HTML5 with valid inline script', () => {
  const { catalog } = loadOserCatalog();
  const html = renderOserPortalHtml(catalog);
  assert.match(html, /<!doctype html>/i);
  assert.match(html, /OSER Composer/);
  assert.match(html, /CATALOG/);
  const m = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(m, 'missing inline script');
  assert.doesNotThrow(() => new Function(m[1]!));

  assert.equal(capabilityManifest.id, 'io.github.awesome-os.cap-oser-composer');
  assert.match(html, /data-md-link/);
  const cap = createOserComposerCapability();
  assert.equal(cap['oser.tracks']().length, 6);
});
