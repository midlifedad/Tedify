/**
 * Component registry CRUD operations for Tedify.
 *
 * All functions accept `db` as first argument (dependency injection).
 * Components represent reusable Vue components that agents can discover
 * and use in slide creation.
 */

import { eq, ilike, or, asc } from 'drizzle-orm';
import { components } from '../db/schema';
import type { Database } from '../db/connection';
import type { CreateComponentInput, ComponentRow } from '../types';

/**
 * Register a new component in the registry.
 *
 * JSON-stringifies `parameters` and `dependencies` arrays for storage.
 * Throws on duplicate slug (unique constraint).
 */
export async function registerComponent(
  db: Database,
  input: CreateComponentInput
): Promise<ComponentRow> {
  const [row] = await db
    .insert(components)
    .values({
      name: input.name,
      slug: input.slug,
      category: input.category,
      vueComponent: input.vueComponent,
      description: input.description ?? null,
      sourcePackage: input.sourcePackage ?? null,
      parameters: input.parameters ? JSON.stringify(input.parameters) : null,
      dependencies: input.dependencies ? JSON.stringify(input.dependencies) : null,
      exampleUsage: input.exampleUsage ?? null,
    })
    .returning();

  return row;
}

/**
 * List all components, optionally filtered by category.
 * Results are ordered by name ascending.
 */
export async function listComponents(
  db: Database,
  category?: string
): Promise<ComponentRow[]> {
  if (category) {
    return db
      .select()
      .from(components)
      .where(eq(components.category, category))
      .orderBy(asc(components.name));
  }

  return db
    .select()
    .from(components)
    .orderBy(asc(components.name));
}

/**
 * Search components by keyword matching name or description (case-insensitive).
 * Results are ordered by name ascending.
 */
export async function searchComponents(
  db: Database,
  query: string
): Promise<ComponentRow[]> {
  return db
    .select()
    .from(components)
    .where(
      or(
        ilike(components.name, `%${query}%`),
        ilike(components.description, `%${query}%`)
      )
    )
    .orderBy(asc(components.name));
}

/**
 * Get a single component by UUID.
 * Returns null if not found.
 */
export async function getComponent(
  db: Database,
  id: string
): Promise<ComponentRow | null> {
  const rows = await db
    .select()
    .from(components)
    .where(eq(components.id, id));

  return rows.length > 0 ? rows[0] : null;
}

/**
 * Get a single component by slug.
 * Returns null if not found.
 */
export async function getComponentBySlug(
  db: Database,
  slug: string
): Promise<ComponentRow | null> {
  const rows = await db
    .select()
    .from(components)
    .where(eq(components.slug, slug));

  return rows.length > 0 ? rows[0] : null;
}

/**
 * Extract the dependency list from a component row.
 *
 * Parses the JSON-stringified `dependencies` field and returns
 * the dependency names as a string array. Returns empty array
 * if dependencies is null or empty.
 *
 * This is a pure data extraction function -- it does NOT run
 * pnpm or install anything (the CLI layer handles that).
 */
export function getComponentDeps(component: ComponentRow): string[] {
  if (!component.dependencies) return [];

  try {
    const parsed = JSON.parse(component.dependencies);
    if (Array.isArray(parsed)) return parsed;
    return [];
  } catch {
    return [];
  }
}
