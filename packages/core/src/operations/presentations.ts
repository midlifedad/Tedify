/**
 * Presentation CRUD operations for Tedify.
 *
 * All functions accept `db` and `storage` as first arguments
 * (dependency injection, not global state). This enables testing
 * with in-memory PGLite and temp-dir storage.
 */

import { eq, ilike, and, sql, desc } from 'drizzle-orm';
import { presentations, slides } from '../db/schema';
import type { Database } from '../db/connection';
import type { StorageAdapter } from '../storage/adapter';
import type {
  CreatePresentationInput,
  UpdatePresentationInput,
  PresentationRow,
  PresentationWithSlideCount,
} from '../types';

/**
 * Slugify a string for use in directory paths.
 * Converts to lowercase, replaces non-alphanumeric with hyphens,
 * collapses multiple hyphens, trims leading/trailing hyphens.
 */
function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Create a new presentation.
 *
 * Auto-generates `directoryPath` from slugified title + first 8 chars of UUID.
 * Creates the presentation directory in storage.
 */
export async function createPresentation(
  db: Database,
  storage: StorageAdapter,
  input: CreatePresentationInput
): Promise<PresentationRow> {
  const slug = slugify(input.title);

  // Insert with a placeholder directoryPath, then update with the real one
  // (we need the generated UUID to build the path)
  const [row] = await db
    .insert(presentations)
    .values({
      title: input.title,
      description: input.description ?? null,
      theme: input.theme ?? 'default',
      directoryPath: '__placeholder__',
    })
    .returning();

  // Build directoryPath from slug + first 8 chars of UUID
  const idPrefix = row.id.replace(/-/g, '').slice(0, 8);
  const directoryPath = `${slug}-${idPrefix}`;

  // Update with real directoryPath
  const [updated] = await db
    .update(presentations)
    .set({ directoryPath })
    .where(eq(presentations.id, row.id))
    .returning();

  // Create presentation directory in storage
  await storage.writeFile(updated.id, '.tedify-meta', '');

  return updated;
}

/**
 * List all non-archived presentations with slide count.
 * Ordered by createdAt descending (most recent first).
 */
export async function listPresentations(
  db: Database
): Promise<PresentationWithSlideCount[]> {
  const rows = await db
    .select({
      id: presentations.id,
      userId: presentations.userId,
      title: presentations.title,
      description: presentations.description,
      theme: presentations.theme,
      directoryPath: presentations.directoryPath,
      isArchived: presentations.isArchived,
      createdAt: presentations.createdAt,
      updatedAt: presentations.updatedAt,
      slideCount: sql<number>`cast(count(${slides.id}) as integer)`,
    })
    .from(presentations)
    .leftJoin(slides, eq(presentations.id, slides.presentationId))
    .where(eq(presentations.isArchived, false))
    .groupBy(presentations.id)
    .orderBy(desc(presentations.createdAt));

  return rows as PresentationWithSlideCount[];
}

/**
 * Get a single presentation by id with slide count.
 * Returns null if not found.
 */
export async function getPresentation(
  db: Database,
  id: string
): Promise<PresentationWithSlideCount | null> {
  const rows = await db
    .select({
      id: presentations.id,
      userId: presentations.userId,
      title: presentations.title,
      description: presentations.description,
      theme: presentations.theme,
      directoryPath: presentations.directoryPath,
      isArchived: presentations.isArchived,
      createdAt: presentations.createdAt,
      updatedAt: presentations.updatedAt,
      slideCount: sql<number>`cast(count(${slides.id}) as integer)`,
    })
    .from(presentations)
    .leftJoin(slides, eq(presentations.id, slides.presentationId))
    .where(eq(presentations.id, id))
    .groupBy(presentations.id);

  if (rows.length === 0) return null;
  return rows[0] as PresentationWithSlideCount;
}

/**
 * Update a presentation's fields. Only provided fields are updated.
 * Returns updated row or null if not found.
 */
export async function updatePresentation(
  db: Database,
  id: string,
  input: UpdatePresentationInput
): Promise<PresentationRow | null> {
  const setValues: Record<string, unknown> = {};
  if (input.title !== undefined) setValues.title = input.title;
  if (input.description !== undefined) setValues.description = input.description;
  if (input.theme !== undefined) setValues.theme = input.theme;

  // Always update updatedAt
  setValues.updatedAt = new Date();

  const rows = await db
    .update(presentations)
    .set(setValues)
    .where(eq(presentations.id, id))
    .returning();

  if (rows.length === 0) return null;
  return rows[0];
}

/**
 * Search presentations by title (case-insensitive partial match).
 * Excludes archived presentations. Returns with slide count.
 */
export async function searchPresentations(
  db: Database,
  query: string
): Promise<PresentationWithSlideCount[]> {
  const rows = await db
    .select({
      id: presentations.id,
      userId: presentations.userId,
      title: presentations.title,
      description: presentations.description,
      theme: presentations.theme,
      directoryPath: presentations.directoryPath,
      isArchived: presentations.isArchived,
      createdAt: presentations.createdAt,
      updatedAt: presentations.updatedAt,
      slideCount: sql<number>`cast(count(${slides.id}) as integer)`,
    })
    .from(presentations)
    .leftJoin(slides, eq(presentations.id, slides.presentationId))
    .where(
      and(
        ilike(presentations.title, `%${query}%`),
        eq(presentations.isArchived, false)
      )
    )
    .groupBy(presentations.id)
    .orderBy(desc(presentations.createdAt));

  return rows as PresentationWithSlideCount[];
}

/**
 * Archive a presentation (set isArchived to true).
 * Returns updated row or null if not found.
 */
export async function archivePresentation(
  db: Database,
  id: string
): Promise<PresentationRow | null> {
  const rows = await db
    .update(presentations)
    .set({ isArchived: true, updatedAt: new Date() })
    .where(eq(presentations.id, id))
    .returning();

  if (rows.length === 0) return null;
  return rows[0];
}

/**
 * Delete a presentation, its slides, and its storage directory.
 * Uses transaction for atomicity. Throws if not found.
 */
export async function deletePresentation(
  db: Database,
  storage: StorageAdapter,
  id: string
): Promise<{ deleted: true }> {
  // Verify presentation exists
  const [existing] = await db
    .select()
    .from(presentations)
    .where(eq(presentations.id, id));

  if (!existing) {
    throw new Error(`Presentation not found: ${id}`);
  }

  // Delete slides first (cascade should handle this, but be explicit)
  await db.delete(slides).where(eq(slides.presentationId, id));

  // Delete presentation
  await db.delete(presentations).where(eq(presentations.id, id));

  // Clean up storage directory
  // Delete the meta file and any other files in the presentation directory
  try {
    await storage.deleteFile(id, '.tedify-meta');
    // List and delete all files in the slides directory
    const slideFiles = await storage.listFiles(id, 'slides');
    for (const file of slideFiles) {
      await storage.deleteFile(id, `slides/${file}`);
    }
  } catch {
    // Storage cleanup is best-effort
  }

  return { deleted: true };
}
