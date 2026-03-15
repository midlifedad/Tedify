/**
 * Shared TypeScript types for Tedify operations.
 *
 * These types define the input/output shapes for CRUD operations
 * in @tedify/core. They are decoupled from the Drizzle schema
 * to provide a clean API surface.
 */

import type { InferSelectModel } from 'drizzle-orm';
import type { presentations, slides, templates, components } from './db/schema';

// ─── Presentation types ────────────────────────────────────────────────────

export interface CreatePresentationInput {
  title: string;
  description?: string;
  theme?: string;
}

export interface UpdatePresentationInput {
  title?: string;
  description?: string;
  theme?: string;
}

export type PresentationRow = InferSelectModel<typeof presentations>;

export interface PresentationWithSlideCount extends PresentationRow {
  slideCount: number;
}

// ─── Slide types ───────────────────────────────────────────────────────────

export interface CreateSlideInput {
  presentationId: string;
  content: string;
  title?: string;
  layout?: string;
  position?: number;
  templateId?: string;
}

export interface UpdateSlideInput {
  content?: string;
  title?: string;
  layout?: string;
}

export type SlideRow = InferSelectModel<typeof slides>;

export interface SlideWithContent extends SlideRow {
  content: string;
}

// ─── Template types ─────────────────────────────────────────────────────

export interface TemplateParameter {
  name: string;
  type: 'string' | 'number' | 'boolean';
  description: string;
  required: boolean;
  defaultValue?: string;
}

export interface CreateTemplateInput {
  name: string;
  category?: string;
  description?: string;
  layout?: string;
  markdownTemplate: string;
  parameters?: TemplateParameter[];
  componentIds?: string[];
}

export type TemplateRow = InferSelectModel<typeof templates>;

// ─── Component types ───────────────────────────────────────────────────

export interface ComponentParameter {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'array';
  description: string;
  required: boolean;
  defaultValue?: string;
}

export interface CreateComponentInput {
  name: string;
  slug: string;
  category: string;
  vueComponent: string;
  description?: string;
  sourcePackage?: string;
  parameters?: ComponentParameter[];
  dependencies?: string[];
  exampleUsage?: string;
}

export type ComponentRow = InferSelectModel<typeof components>;

// ─── Embed types ──────────────────────────────────────────────────────────

export interface ParsedGoogleSlidesUrl {
  presentationId: string;
  slideId?: string;
  isPublished: boolean;
}

export interface EmbedSource {
  provider: 'google-slides';
  presentationId: string;
  slideId?: string;
  isPublished: boolean;
  originalUrl: string;
  embedUrl: string;
}

export interface CreateEmbedSlideInput {
  presentationId: string;
  url: string;
  title?: string;
  position?: number;
}
