/**
 * Drizzle ORM schema definitions for Tedify.
 *
 * All 5 tables: presentations, slides, templates, components, assets.
 * Uses column helper FUNCTIONS (not constants) to avoid shared references
 * between tables (per research Pitfall 1).
 */

import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';

// ─── Column helper FUNCTIONS ───────────────────────────────────────────────

const id = () => uuid('id').primaryKey().defaultRandom();

const createdAt = () =>
  timestamp('created_at', { withTimezone: true }).defaultNow().notNull();

const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdateFn(() => new Date());

const userId = () => text('user_id').notNull().default('default-user');

// ─── Tables ────────────────────────────────────────────────────────────────

export const presentations = pgTable('presentations', {
  id: id(),
  userId: userId(),
  title: text('title').notNull(),
  description: text('description'),
  theme: text('theme').default('default').notNull(),
  directoryPath: text('directory_path').notNull(),
  isArchived: boolean('is_archived').default(false).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const slides = pgTable('slides', {
  id: id(),
  presentationId: uuid('presentation_id')
    .notNull()
    .references(() => presentations.id, { onDelete: 'cascade' }),
  position: integer('position').notNull(),
  title: text('title'),
  slideType: text('slide_type').default('native').notNull(),
  layout: text('layout').default('default'),
  templateId: uuid('template_id'), // FK added in Phase 4
  markdownFilename: text('markdown_filename').notNull(),
  embedSource: text('embed_source'), // JSON string, nullable
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const templates = pgTable('templates', {
  id: id(),
  name: text('name').notNull(),
  category: text('category'),
  description: text('description'),
  layout: text('layout'),
  markdownTemplate: text('markdown_template').notNull(),
  parameters: text('parameters'), // JSON string
  componentIds: text('component_ids'), // JSON string
  createdAt: createdAt(),
});

export const components = pgTable('components', {
  id: id(),
  name: text('name').notNull(),
  slug: varchar('slug', { length: 255 }).notNull().unique(),
  category: text('category').notNull(),
  description: text('description'),
  sourcePackage: text('source_package'),
  vueComponent: text('vue_component').notNull(),
  parameters: text('parameters'), // JSON string
  dependencies: text('dependencies'), // JSON string
  exampleUsage: text('example_usage'),
  isInstalled: boolean('is_installed').default(false).notNull(),
  createdAt: createdAt(),
});

export const assets = pgTable('assets', {
  id: id(),
  presentationId: uuid('presentation_id')
    .notNull()
    .references(() => presentations.id, { onDelete: 'cascade' }),
  filename: text('filename').notNull(),
  type: text('type'), // MIME type
  storagePath: text('storage_path'),
  metadata: text('metadata'), // JSON string
  createdAt: createdAt(),
});
