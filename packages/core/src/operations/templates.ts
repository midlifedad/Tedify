/**
 * Template CRUD and apply operations for Tedify.
 *
 * Templates are parameterized slide blueprints with <<param>> delimiters.
 * When applied, parameters are validated (required check), defaults are
 * filled, and tokens are substituted via regex to produce slide content.
 *
 * All functions accept `db` as first argument (dependency injection).
 * applyTemplate also requires `storage` for creating the resulting slide.
 */

import { eq, asc } from 'drizzle-orm';
import { templates } from '../db/schema';
import type { Database } from '../db/connection';
import type { StorageAdapter } from '../storage/adapter';
import type {
  CreateTemplateInput,
  TemplateRow,
  TemplateParameter,
} from '../types';
import { createSlide } from './slides';

/**
 * Create a new template.
 *
 * Stores parameters and componentIds as JSON strings in the database.
 * Returns the inserted row with auto-generated UUID.
 */
export async function createTemplate(
  db: Database,
  input: CreateTemplateInput
): Promise<TemplateRow> {
  const [row] = await db
    .insert(templates)
    .values({
      name: input.name,
      category: input.category ?? null,
      description: input.description ?? null,
      layout: input.layout ?? null,
      markdownTemplate: input.markdownTemplate,
      parameters: input.parameters ? JSON.stringify(input.parameters) : null,
      componentIds: input.componentIds ? JSON.stringify(input.componentIds) : null,
    })
    .returning();

  return row;
}

/**
 * List all templates, optionally filtered by category.
 * Results are ordered by name ascending.
 */
export async function listTemplates(
  db: Database,
  category?: string
): Promise<TemplateRow[]> {
  if (category) {
    return db
      .select()
      .from(templates)
      .where(eq(templates.category, category))
      .orderBy(asc(templates.name));
  }

  return db
    .select()
    .from(templates)
    .orderBy(asc(templates.name));
}

/**
 * Get a single template by UUID.
 * Returns the template row or null if not found.
 */
export async function getTemplate(
  db: Database,
  id: string
): Promise<TemplateRow | null> {
  const rows = await db
    .select()
    .from(templates)
    .where(eq(templates.id, id));

  if (rows.length === 0) return null;
  return rows[0];
}

/**
 * Apply a template to create a new slide.
 *
 * 1. Fetches the template by ID (throws if not found)
 * 2. Parses parameter definitions from JSON
 * 3. Validates all required parameters are present
 * 4. Builds full params map with defaults for optional params
 * 5. Substitutes <<param>> tokens via regex
 * 6. Creates a slide with the rendered content
 *
 * Tokens not in the params dict are left as-is (no crash, no empty string).
 */
export async function applyTemplate(
  db: Database,
  storage: StorageAdapter,
  templateId: string,
  presentationId: string,
  params: Record<string, string>,
  options?: { position?: number; title?: string }
): Promise<import('../types').SlideRow> {
  // 1. Fetch template
  const template = await getTemplate(db, templateId);
  if (!template) {
    throw new Error(`Template not found: ${templateId}`);
  }

  // 2. Parse parameter definitions
  const paramDefs: TemplateParameter[] = template.parameters
    ? JSON.parse(template.parameters)
    : [];

  // 3. Validate required params
  const missing = paramDefs
    .filter((p) => p.required && !(p.name in params))
    .map((p) => p.name);

  if (missing.length > 0) {
    throw new Error(`Missing required parameters: ${missing.join(', ')}`);
  }

  // 4. Build full params with defaults
  const fullParams: Record<string, string> = { ...params };
  for (const def of paramDefs) {
    if (!(def.name in fullParams) && def.defaultValue !== undefined) {
      fullParams[def.name] = def.defaultValue;
    }
  }

  // 5. Substitute <<param>> tokens
  // Only replace tokens that have matching entries in fullParams
  const rendered = template.markdownTemplate.replace(
    /<<(\w+)>>/g,
    (match, paramName) => {
      if (paramName in fullParams) {
        return fullParams[paramName];
      }
      // Token not in params -- keep as-is
      return match;
    }
  );

  // 6. Create slide with rendered content
  const slide = await createSlide(db, storage, {
    presentationId,
    content: rendered,
    layout: template.layout ?? undefined,
    templateId,
    position: options?.position,
    title: options?.title,
  });

  return slide;
}
