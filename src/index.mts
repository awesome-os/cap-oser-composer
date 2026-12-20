/**
 * @file src/index.mts
 * @description Public API for `io.github.awesome-os.cap-oser-composer`:
 * zero-dependency Markdown compiler, OSER curriculum catalog/search, and
 * Liquid Glass interactive HTML5 renderer.
 */
export {
  escapeHtml,
  renderMarkdown,
  slugify,
  type RenderedMarkdown,
  type TocHeading,
} from './markdown.mts';

export {
  classifyTrack,
  loadOserCatalog,
  OSER_TRACKS,
  searchLessons,
  type OserCatalog,
  type OserLesson,
  type OserLessonDetail,
  type OserModule,
  type OserTrackId,
  type OserTrackSpec,
} from './catalog.mts';

export {
  renderOserPortalHtml,
  type RenderPortalOptions,
} from './renderer.mts';
