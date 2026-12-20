/**
 * @file src/catalog.mts
 * @description Scans and indexes all 29 OSER modules and 210 Markdown lessons
 * into a structured, track-organized catalog for `awesome-os/cap-oser-composer`.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderMarkdown, type TocHeading } from './markdown.mts';

export type OserTrackId =
  | 'foundation'
  | 'architecture'
  | 'kernels'
  | 'networking'
  | 'distributed'
  | 'storage';

export interface OserTrackSpec {
  id: OserTrackId;
  label: string;
  color: string;
  description: string;
}

export interface OserLesson {
  id: string;
  moduleId: string;
  track: OserTrackId;
  file: string;
  title: string;
  summary: string;
  words: number;
  readMinutes: number;
  toc: TocHeading[];
}

export interface OserLessonDetail extends OserLesson {
  html: string;
}

export interface OserModule {
  id: string;
  title: string;
  track: OserTrackId;
  lessonCount: number;
  totalMinutes: number;
  lessons: OserLesson[];
}

export interface OserCatalog {
  schemaVersion: 1;
  title: string;
  tracks: OserTrackSpec[];
  modules: OserModule[];
  lessonCount: number;
  totalMinutes: number;
}

export const OSER_TRACKS: readonly OserTrackSpec[] = [
  { id: 'foundation', label: 'Foundation', color: '#38bdf8', description: 'Unix tools, shell, allocators, memory, search, scheduler, xv6, TCP, and monitoring.' },
  { id: 'architecture', label: 'Architecture', color: '#a78bfa', description: 'CPU architecture and Darwin/macOS systems internals.' },
  { id: 'kernels', label: 'OS & Kernels', color: '#f472b6', description: 'Paging, kernel modules, device drivers, and bare-metal kernel design.' },
  { id: 'networking', label: 'Networking', color: '#34d399', description: 'UDP, packet parsing, and HTTP protocol engineering.' },
  { id: 'distributed', label: 'Distributed', color: '#fbbf24', description: 'Replication, consensus, sharding, and deterministic simulation.' },
  { id: 'storage', label: 'Storage & Quality', color: '#fb923c', description: 'Filesystems, storage engines, and release engineering.' },
];

const DEFAULT_CURRICULUM_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'curriculum',
);

export function classifyTrack(moduleId: string): OserTrackId {
  if (moduleId.startsWith('K')) return 'kernels';
  if (moduleId.startsWith('N')) return 'networking';
  if (moduleId.startsWith('D')) return 'distributed';
  if (moduleId.startsWith('S') || moduleId.startsWith('Q')) return 'storage';
  if (moduleId.startsWith('A') || moduleId.startsWith('M')) return 'architecture';
  return 'foundation';
}

function summarizeText(md: string): string {
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('```') || line.startsWith('|') || line.startsWith('-') || line.startsWith('>')) {
      continue;
    }
    const clean = line.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[`*_]/g, '');
    if (clean.length >= 20) {
      return clean.length > 150 ? clean.slice(0, 147) + '…' : clean;
    }
  }
  return '';
}

function humanizeModuleId(id: string): string {
  return id
    .replace(/^[A-Z]?\d+-/, '')
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function loadOserCatalog(curriculumDir: string = DEFAULT_CURRICULUM_DIR): {
  catalog: OserCatalog;
  details: Map<string, OserLessonDetail>;
} {
  const entries = readdirSync(curriculumDir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  const details = new Map<string, OserLessonDetail>();
  const modules: OserModule[] = [];

  // Top-level overview docs grouped as "00-overview"
  const topMd = entries.filter((e) => e.isFile() && e.name.endsWith('.md'));
  if (topMd.length > 0) {
    const lessons: OserLesson[] = [];
    for (const f of topMd) {
      const md = readFileSync(join(curriculumDir, f.name), 'utf8');
      const rendered = renderMarkdown(md, f.name.replace(/\.md$/, ''));
      const id = `overview__${f.name.replace(/\.md$/, '')}`;
      const words = md.trim().split(/\s+/).filter(Boolean).length;
      const readMinutes = Math.max(1, Math.round(words / 220));
      const lesson: OserLesson = {
        id,
        moduleId: '00-overview',
        track: 'foundation',
        file: `curriculum/${f.name}`,
        title: rendered.title,
        summary: summarizeText(md),
        words,
        readMinutes,
        toc: rendered.toc,
      };
      lessons.push(lesson);
      details.set(id, { ...lesson, html: rendered.html });
    }
    modules.push({
      id: '00-overview',
      title: 'Start Here & Guides',
      track: 'foundation',
      lessonCount: lessons.length,
      totalMinutes: lessons.reduce((a, b) => a + b.readMinutes, 0),
      lessons,
    });
  }

  for (const dir of entries.filter((e) => e.isDirectory())) {
    const modDir = join(curriculumDir, dir.name);
    const track = classifyTrack(dir.name);
    const mdFiles = readdirSync(modDir)
      .filter((f) => f.endsWith('.md'))
      .sort((a, b) => {
        if (a === 'README.md') return -1;
        if (b === 'README.md') return 1;
        return a.localeCompare(b);
      });

    let modTitle = humanizeModuleId(dir.name);
    const lessons: OserLesson[] = [];

    for (const f of mdFiles) {
      const md = readFileSync(join(modDir, f), 'utf8');
      const rendered = renderMarkdown(md, f.replace(/\.md$/, ''));
      if (f === 'README.md') modTitle = rendered.title;
      const id = `${dir.name}__${f.replace(/\.md$/, '')}`;
      const words = md.trim().split(/\s+/).filter(Boolean).length;
      const readMinutes = Math.max(1, Math.round(words / 220));
      const lesson: OserLesson = {
        id,
        moduleId: dir.name,
        track,
        file: `curriculum/${dir.name}/${f}`,
        title: rendered.title,
        summary: summarizeText(md),
        words,
        readMinutes,
        toc: rendered.toc,
      };
      lessons.push(lesson);
      details.set(id, { ...lesson, html: rendered.html });
    }

    modules.push({
      id: dir.name,
      title: modTitle,
      track,
      lessonCount: lessons.length,
      totalMinutes: lessons.reduce((a, b) => a + b.readMinutes, 0),
      lessons,
    });
  }

  const lessonCount = modules.reduce((a, m) => a + m.lessonCount, 0);
  const totalMinutes = modules.reduce((a, m) => a + m.totalMinutes, 0);

  return {
    catalog: {
      schemaVersion: 1,
      title: 'Open Systems Engineering Roadmap (OSER)',
      tracks: [...OSER_TRACKS],
      modules,
      lessonCount,
      totalMinutes,
    },
    details,
  };
}

export function searchLessons(
  catalog: OserCatalog,
  query: string,
  track?: OserTrackId,
): OserLesson[] {
  const q = query.trim().toLowerCase();
  const out: OserLesson[] = [];
  for (const mod of catalog.modules) {
    if (track && mod.track !== track) continue;
    for (const lesson of mod.lessons) {
      if (!q) {
        out.push(lesson);
        continue;
      }
      const hay = `${lesson.moduleId} ${mod.title} ${lesson.title} ${lesson.summary}`.toLowerCase();
      if (hay.includes(q)) out.push(lesson);
    }
  }
  return out;
}
