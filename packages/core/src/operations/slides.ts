/**
 * Slide CRUD operations for Tedify.
 *
 * All functions accept `db` and `storage` as first arguments
 * (dependency injection). Markdown content lives in storage files,
 * while metadata lives in the slides DB table.
 *
 * File naming: Uses stable UUID prefix (`{8-char-uuid}.md`) to avoid
 * filename conflicts on reorder -- positions change but filenames don't.
 */

import { eq, and, gt, gte, asc, sql } from 'drizzle-orm';
import { slides } from '../db/schema';
import type { Database } from '../db/connection';
import type { StorageAdapter } from '../storage/adapter';
import type {
  CreateSlideInput,
  UpdateSlideInput,
  SlideRow,
  SlideWithContent,
} from '../types';

/**
 * Generate a stable markdown filename from a UUID.
 * Uses first 8 chars of UUID (without hyphens) + .md suffix.
 */
function generateFilename(uuid: string): string {
  return `${uuid.replace(/-/g, '').slice(0, 8)}.md`;
}

/**
 * Create a new slide with Markdown content.
 *
 * If position is not provided, appends to the end.
 * If position is provided, shifts subsequent slides to make room.
 * Writes Markdown content to storage via StorageAdapter.
 */
export async function createSlide(
  db: Database,
  storage: StorageAdapter,
  input: CreateSlideInput
): Promise<SlideRow> {
  const { presentationId, content, title, layout, position: requestedPosition, templateId } = input;

  // Determine position
  let position: number;
  if (requestedPosition !== undefined) {
    // Shift existing slides at or after the requested position
    const toShift = await db
      .select()
      .from(slides)
      .where(
        and(
          eq(slides.presentationId, presentationId),
          gte(slides.position, requestedPosition)
        )
      );

    for (const slide of toShift) {
      await db
        .update(slides)
        .set({ position: slide.position + 1 })
        .where(eq(slides.id, slide.id));
    }

    position = requestedPosition;
  } else {
    // Count existing slides to find next position
    const existing = await db
      .select({ count: sql<number>`cast(count(*) as integer)` })
      .from(slides)
      .where(eq(slides.presentationId, presentationId));

    position = existing[0].count;
  }

  // Insert slide record (get UUID back)
  const [row] = await db
    .insert(slides)
    .values({
      presentationId,
      position,
      title: title ?? null,
      layout: layout ?? 'default',
      templateId: templateId ?? null,
      markdownFilename: '__placeholder__',
    })
    .returning();

  // Generate stable filename from UUID
  const markdownFilename = generateFilename(row.id);

  // Update with real filename
  const [updated] = await db
    .update(slides)
    .set({ markdownFilename })
    .where(eq(slides.id, row.id))
    .returning();

  // Write Markdown content to storage
  await storage.writeFile(presentationId, `slides/${markdownFilename}`, content);

  return updated;
}

/**
 * Get a slide by id with its Markdown content from storage.
 * Returns SlideWithContent (slide row + content string) or null.
 */
export async function getSlide(
  db: Database,
  storage: StorageAdapter,
  slideId: string
): Promise<SlideWithContent | null> {
  const rows = await db
    .select()
    .from(slides)
    .where(eq(slides.id, slideId));

  if (rows.length === 0) return null;

  const slide = rows[0];
  const content = await storage.readFile(slide.presentationId, `slides/${slide.markdownFilename}`);

  return { ...slide, content };
}

/**
 * Update a slide's metadata and/or content.
 * If content is provided, writes new content to storage.
 * Returns updated row or null if not found.
 */
export async function updateSlide(
  db: Database,
  storage: StorageAdapter,
  slideId: string,
  input: UpdateSlideInput
): Promise<SlideRow | null> {
  // Get existing slide first
  const existing = await db
    .select()
    .from(slides)
    .where(eq(slides.id, slideId));

  if (existing.length === 0) return null;

  const slide = existing[0];

  // Update content in storage if provided
  if (input.content !== undefined) {
    await storage.writeFile(slide.presentationId, `slides/${slide.markdownFilename}`, input.content);
  }

  // Build DB update values
  const setValues: Record<string, unknown> = {};
  if (input.title !== undefined) setValues.title = input.title;
  if (input.layout !== undefined) setValues.layout = input.layout;
  setValues.updatedAt = new Date();

  const [updated] = await db
    .update(slides)
    .set(setValues)
    .where(eq(slides.id, slideId))
    .returning();

  return updated;
}

/**
 * Delete a slide, its storage file, and close position gaps.
 * Returns { deleted: true } or null if not found.
 */
export async function deleteSlide(
  db: Database,
  storage: StorageAdapter,
  slideId: string
): Promise<{ deleted: true } | null> {
  // Get slide info
  const existing = await db
    .select()
    .from(slides)
    .where(eq(slides.id, slideId));

  if (existing.length === 0) return null;

  const slide = existing[0];

  // Delete storage file
  await storage.deleteFile(slide.presentationId, `slides/${slide.markdownFilename}`);

  // Delete DB record
  await db.delete(slides).where(eq(slides.id, slideId));

  // Close position gaps: decrement position for all slides after the deleted one
  const toShift = await db
    .select()
    .from(slides)
    .where(
      and(
        eq(slides.presentationId, slide.presentationId),
        gt(slides.position, slide.position)
      )
    );

  for (const s of toShift) {
    await db
      .update(slides)
      .set({ position: s.position - 1 })
      .where(eq(slides.id, s.id));
  }

  return { deleted: true };
}

/**
 * Reorder slides within a presentation.
 *
 * Accepts an ordered array of slide IDs. Updates each slide's position
 * to its index in the array. Validates all IDs belong to the presentation.
 * File names do NOT change on reorder -- only DB positions change.
 */
export async function reorderSlides(
  db: Database,
  presentationId: string,
  slideIds: string[]
): Promise<void> {
  // Validate all slide IDs belong to this presentation
  const existing = await db
    .select()
    .from(slides)
    .where(eq(slides.presentationId, presentationId));

  const existingIds = new Set(existing.map((s) => s.id));

  for (const id of slideIds) {
    if (!existingIds.has(id)) {
      throw new Error(`Slide ${id} does not belong to presentation ${presentationId}`);
    }
  }

  // Update positions
  for (let i = 0; i < slideIds.length; i++) {
    await db
      .update(slides)
      .set({ position: i })
      .where(eq(slides.id, slideIds[i]));
  }
}

/**
 * Duplicate an existing slide.
 *
 * Creates a new slide at position + 1 (shifts subsequent slides).
 * Copies content to a new storage file.
 * Returns the new slide row.
 */
export async function duplicateSlide(
  db: Database,
  storage: StorageAdapter,
  slideId: string
): Promise<SlideRow> {
  // Get original slide + content
  const original = await getSlide(db, storage, slideId);

  if (!original) {
    throw new Error(`Slide not found: ${slideId}`);
  }

  // Shift slides after original position
  const toShift = await db
    .select()
    .from(slides)
    .where(
      and(
        eq(slides.presentationId, original.presentationId),
        gt(slides.position, original.position)
      )
    );

  for (const s of toShift) {
    await db
      .update(slides)
      .set({ position: s.position + 1 })
      .where(eq(slides.id, s.id));
  }

  // Create new slide at original.position + 1
  const [newRow] = await db
    .insert(slides)
    .values({
      presentationId: original.presentationId,
      position: original.position + 1,
      title: original.title,
      layout: original.layout,
      slideType: original.slideType,
      embedSource: original.embedSource,
      markdownFilename: '__placeholder__',
    })
    .returning();

  // Generate filename and update
  const markdownFilename = generateFilename(newRow.id);

  const [updated] = await db
    .update(slides)
    .set({ markdownFilename })
    .where(eq(slides.id, newRow.id))
    .returning();

  // Copy content to new file
  await storage.writeFile(original.presentationId, `slides/${markdownFilename}`, original.content);

  return updated;
}

/**
 * List all slides for a presentation ordered by position.
 * Returns slide rows without content (content requires storage read).
 */
export async function listSlides(
  db: Database,
  presentationId: string
): Promise<SlideRow[]> {
  return db
    .select()
    .from(slides)
    .where(eq(slides.presentationId, presentationId))
    .orderBy(asc(slides.position));
}
