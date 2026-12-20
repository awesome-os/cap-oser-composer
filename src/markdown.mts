/**
 * @file src/markdown.mts
 * @description Fast, zero-dependency Markdown -> HTML compiler for OSER
 * curriculum lessons (replaces `marked` npm dependency).
 * Supports headings (with deterministic anchor IDs & TOC extraction),
 * fenced code blocks with language badges, tables, blockquotes, lists,
 * horizontal rules, inline code, links, bold, and italic.
 */

export interface TocHeading {
  level: number;
  id: string;
  text: string;
}

export interface RenderedMarkdown {
  title: string;
  html: string;
  toc: TocHeading[];
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`*_~]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'section';
}

function renderInline(raw: string): string {
  const codeSpans: string[] = [];
  let s = raw.replace(/`([^`]+)`/g, (_m, code: string) => {
    const idx = codeSpans.push(`<code>${escapeHtml(code)}</code>`) - 1;
    return `\u0000CODE${idx}\u0000`;
  });

  s = escapeHtml(s);
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label: string, href: string) => {
    const safeHref = href.trim();
    const isExternal = /^https?:\/\//i.test(safeHref);
    if (isExternal) {
      return `<a href="${safeHref}" target="_blank" rel="noopener">${label}</a>`;
    }
    return `<a href="${safeHref}" data-md-link="${safeHref}">${label}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  s = s.replace(/\u0000CODE(\d+)\u0000/g, (_m, idx: string) => codeSpans[Number(idx)] ?? '');
  return s;
}

export function renderMarkdown(md: string, fallbackTitle = 'Lesson'): RenderedMarkdown {
  const lines = md.split(/\r?\n/);
  const out: string[] = [];
  const toc: TocHeading[] = [];
  const usedIds = new Map<string, number>();
  let title = fallbackTitle;
  let inUl = false;
  let inOl = false;
  let inQuote = false;

  const closeBlocks = () => {
    if (inUl) { out.push('</ul>'); inUl = false; }
    if (inOl) { out.push('</ol>'); inOl = false; }
    if (inQuote) { out.push('</blockquote>'); inQuote = false; }
  };

  const uniqueId = (base: string): string => {
    const s = slugify(base);
    const n = (usedIds.get(s) ?? 0) + 1;
    usedIds.set(s, n);
    return n === 1 ? s : `${s}-${n}`;
  };

  let i = 0;
  while (i < lines.length) {
    const raw = lines[i]!;
    const trimmed = raw.trim();

    // Fenced code blocks
    const fence = raw.match(/^```(\S*)/);
    if (fence) {
      closeBlocks();
      const lang = (fence[1] ?? 'text').toLowerCase();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i]!.startsWith('```')) {
        codeLines.push(lines[i]!);
        i++;
      }
      i++;
      const escapedCode = escapeHtml(codeLines.join('\n'));
      out.push(
        `<div class="code-wrap"><div class="code-hdr"><span class="code-lang">${escapeHtml(lang || 'text')}</span><button type="button" class="copy-btn">Copy</button></div><pre><code class="lang-${escapeHtml(lang)}">${escapedCode}</code></pre></div>`,
      );
      continue;
    }

    if (trimmed.length === 0) {
      closeBlocks();
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      closeBlocks();
      out.push('<hr />');
      i++;
      continue;
    }

    // Headings
    const h = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (h) {
      closeBlocks();
      const level = h[1]!.length;
      const text = h[2]!.trim();
      const id = uniqueId(text);
      if (level === 1 && title === fallbackTitle) {
        title = text.replace(/[`*_]/g, '');
      }
      if (level >= 2 && level <= 3) {
        toc.push({ level, id, text: text.replace(/[`*_]/g, '') });
      }
      out.push(`<h${level} id="${id}"><a class="anchor" href="#${id}">#</a>${renderInline(text)}</h${level}>`);
      i++;
      continue;
    }

    // Markdown table
    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      /^\|[\s:|-]+\|/.test(lines[i + 1]!.trim())
    ) {
      closeBlocks();
      const parseRow = (r: string) =>
        r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
      const headers = parseRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i]!.trim().startsWith('|')) {
        rows.push(parseRow(lines[i]!));
        i++;
      }
      out.push('<div class="tbl-wrap"><table><thead><tr>');
      for (const cell of headers) out.push(`<th>${renderInline(cell)}</th>`);
      out.push('</tr></thead><tbody>');
      for (const row of rows) {
        out.push('<tr>');
        for (const cell of row) out.push(`<td>${renderInline(cell)}</td>`);
        out.push('</tr>');
      }
      out.push('</tbody></table></div>');
      continue;
    }

    // Blockquote
    const bq = trimmed.match(/^>\s?(.*)$/);
    if (bq) {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (inOl) { out.push('</ol>'); inOl = false; }
      if (!inQuote) { out.push('<blockquote>'); inQuote = true; }
      out.push(`<p>${renderInline(bq[1]!)}</p>`);
      i++;
      continue;
    }

    // Unordered list
    const ul = trimmed.match(/^[-*+]\s+(.+)$/);
    if (ul) {
      if (inOl) { out.push('</ol>'); inOl = false; }
      if (inQuote) { out.push('</blockquote>'); inQuote = false; }
      if (!inUl) { out.push('<ul>'); inUl = true; }
      out.push(`<li>${renderInline(ul[1]!)}</li>`);
      i++;
      continue;
    }

    // Ordered list
    const ol = trimmed.match(/^\d+\.\s+(.+)$/);
    if (ol) {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (inQuote) { out.push('</blockquote>'); inQuote = false; }
      if (!inOl) { out.push('<ol>'); inOl = true; }
      out.push(`<li>${renderInline(ol[1]!)}</li>`);
      i++;
      continue;
    }

    closeBlocks();
    out.push(`<p>${renderInline(trimmed)}</p>`);
    i++;
  }

  closeBlocks();
  return { title, html: out.join('\n'), toc };
}
