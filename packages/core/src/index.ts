/**
 * @tedify/core - Core data layer for Tedify presentation platform
 *
 * Exports:
 * - Database schema (5 tables)
 * - Database connection factory
 * - TypeScript types for operations
 * - StorageAdapter interface and LocalFS implementation (Plan 01-02 Task 2)
 */

export const VERSION = '0.1.0';

// ─── Database ──────────────────────────────────────────────────────────────

export {
  presentations,
  slides,
  templates,
  components,
  assets,
} from './db/schema';

export { createDatabase } from './db/connection';
export type { Database, DatabaseConfig } from './db/connection';

// ─── Types ─────────────────────────────────────────────────────────────────

export type {
  CreatePresentationInput,
  UpdatePresentationInput,
  PresentationRow,
  PresentationWithSlideCount,
  CreateSlideInput,
  UpdateSlideInput,
  SlideRow,
  SlideWithContent,
  TemplateParameter,
  CreateTemplateInput,
  TemplateRow,
} from './types';

// ─── Storage ───────────────────────────────────────────────────────────────

export type { StorageAdapter } from './storage/adapter';
export { ASSET_URL_PREFIX } from './storage/adapter';
export { LocalFSAdapter } from './storage/local-fs';
export { S3Adapter } from './storage/s3';
export type { S3AdapterConfig } from './storage/s3';

// ─── Operations: Presentations ────────────────────────────────────────────

export {
  createPresentation,
  listPresentations,
  getPresentation,
  updatePresentation,
  searchPresentations,
  archivePresentation,
  deletePresentation,
} from './operations/presentations';

// ─── Operations: Slides ───────────────────────────────────────────────────

export {
  createSlide,
  getSlide,
  updateSlide,
  deleteSlide,
  reorderSlides,
  duplicateSlide,
  listSlides,
} from './operations/slides';

// ─── Operations: Templates ───────────────────────────────────────────────

export {
  createTemplate,
  listTemplates,
  getTemplate,
  applyTemplate,
} from './operations/templates';

// ─── Generation ─────────────────────────────────────────────────────────

export { generateManifest } from './generation/generate';
export type { GenerateResult } from './generation/generate';

// ─── Types: Components ──────────────────────────────────────────────────

export type {
  ComponentParameter,
  CreateComponentInput,
  ComponentRow,
} from './types';

// ─── Operations: Components ─────────────────────────────────────────────

export {
  registerComponent,
  listComponents,
  searchComponents,
  getComponent,
  getComponentBySlug,
  getComponentDeps,
} from './operations/components';

// ─── Types: Embeds ──────────────────────────────────────────────────────

export type {
  EmbedSource,
  ParsedGoogleSlidesUrl,
  CreateEmbedSlideInput,
} from './types';

// ─── Operations: Embeds ─────────────────────────────────────────────────

export {
  parseGoogleSlidesUrl,
  buildEmbedUrl,
  createEmbedSlide,
} from './operations/embeds';

// ─── Seed ─────────────────────────────────────────────────────────────────

export { BUILT_IN_TEMPLATES, seedTemplates } from './seed/templates';
export { CURATED_COMPONENTS, seedComponents } from './seed/components';
