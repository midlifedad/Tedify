/**
 * Shared TypeScript types for Tedify operations.
 *
 * These types define the input/output shapes for CRUD operations
 * in @tedify/core. They are decoupled from the Drizzle schema
 * to provide a clean API surface.
 */

import type { InferSelectModel } from 'drizzle-orm';
import type { presentations, slides } from './db/schema';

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
