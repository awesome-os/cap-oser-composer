/**
 * @file src/capability.mts
 * @description Native Capability entrypoint (`io.github.awesome-os.cap-oser-composer`).
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  loadOserCatalog,
  OSER_TRACKS,
  renderOserPortalHtml,
  searchLessons,
  type OserTrackId,
  type RenderPortalOptions,
} from './index.mts';

export {
  loadOserCatalog,
  OSER_TRACKS,
  renderOserPortalHtml,
  searchLessons,
  type OserTrackId,
  type RenderPortalOptions,
};

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export const capabilityManifest = JSON.parse(
  readFileSync(join(root, 'manifest.json'), 'utf8'),
) as Record<string, unknown>;

export function createOserComposerCapability() {
  const { catalog, details } = loadOserCatalog();
  return {
    'oser.tracks': () => [...OSER_TRACKS],
    'oser.catalog': () => catalog,
    'oser.search': (query: string, track?: OserTrackId) => searchLessons(catalog, query, track),
    'oser.getLesson': (id: string) => details.get(id) ?? null,
    'oser.renderPortal': (options?: RenderPortalOptions) => renderOserPortalHtml(catalog, options),
  };
}
