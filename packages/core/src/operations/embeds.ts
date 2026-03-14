/**
 * Google Slides embed operations for Tedify.
 *
 * Provides URL parsing for 10+ Google Slides URL formats,
 * canonical embed URL construction, and createEmbedSlide
 * which creates an iframe-layout slide with embed metadata.
 *
 * All functions follow the same DI pattern as other operations:
 * (db, storage, input) arguments, no globals.
 */

import { eq } from 'drizzle-orm';
import { slides } from '../db/schema';
import type { Database } from '../db/connection';
import type { StorageAdapter } from '../storage/adapter';
import type {
  ParsedGoogleSlidesUrl,
  EmbedSource,
  CreateEmbedSlideInput,
  SlideRow,
} from '../types';
import { createSlide } from './slides';

/**
 * Parse a Google Slides URL and extract presentationId, optional slideId,
 * and whether it's a published URL.
 *
 * Supported URL formats:
 * - /d/{id}/edit
 * - /d/{id}/edit#slide=id.{slideId}
 * - /d/{id}/present
 * - /d/{id}/present?slide=id.{slideId}
 * - /d/{id}/preview
 * - /d/{id}/embed
 * - /d/e/{publishedId}/pub
 * - /d/e/{publishedId}/pub?slide=id.{slideId}
 *
 * @throws Error if the URL is not a valid Google Slides URL
 */
export function parseGoogleSlidesUrl(rawUrl: string): ParsedGoogleSlidesUrl {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid URL: ${rawUrl}`);
  }

  // Must be a Google Slides URL
  if (url.hostname !== 'docs.google.com') {
    throw new Error('Not a valid Google Slides URL');
  }

  const pathname = url.pathname.replace(/\/$/, ''); // strip trailing slash

  // Check for presentation path
  if (!pathname.includes('/presentation/d/')) {
    throw new Error('Not a valid Google Slides URL');
  }

  // Published URL pattern: /presentation/d/e/{id}/{mode}
  const publishedMatch = pathname.match(/\/presentation\/d\/e\/([^/]+)(?:\/|$)/);
  if (publishedMatch) {
    const presentationId = publishedMatch[1];
    const slideId = extractSlideId(url);
    const result: ParsedGoogleSlidesUrl = { presentationId, isPublished: true };
    if (slideId) result.slideId = slideId;
    return result;
  }

  // Standard URL pattern: /presentation/d/{id}/{mode}
  const standardMatch = pathname.match(/\/presentation\/d\/([^/]+)(?:\/|$)/);
  if (standardMatch) {
    const presentationId = standardMatch[1];
    const slideId = extractSlideId(url);
    const result: ParsedGoogleSlidesUrl = { presentationId, isPublished: false };
    if (slideId) result.slideId = slideId;
    return result;
  }

  throw new Error('Not a valid Google Slides URL');
}

/**
 * Extract slideId from URL hash (#slide=id.X) or query param (?slide=id.X).
 */
function extractSlideId(url: URL): string | undefined {
  // Check hash first: #slide=id.{slideId}
  if (url.hash) {
    const hashMatch = url.hash.match(/slide=id\.([^&]+)/);
    if (hashMatch) return hashMatch[1];
  }

  // Check query params: ?slide=id.{slideId}
  const slideParam = url.searchParams.get('slide');
  if (slideParam) {
    const paramMatch = slideParam.match(/^id\.(.+)$/);
    if (paramMatch) return paramMatch[1];
  }

  return undefined;
}

/**
 * Build a canonical Google Slides embed URL from parsed URL data.
 *
 * Standard: https://docs.google.com/presentation/d/{id}/embed?start=false&loop=false
 * Published: https://docs.google.com/presentation/d/e/{id}/embed?start=false&loop=false
 * With slide: appends &slide=id.{slideId}
 */
export function buildEmbedUrl(parsed: ParsedGoogleSlidesUrl): string {
  const base = 'https://docs.google.com/presentation';
  const pathSegment = parsed.isPublished
    ? `/d/e/${parsed.presentationId}/embed`
    : `/d/${parsed.presentationId}/embed`;

  let url = `${base}${pathSegment}?start=false&loop=false`;

  if (parsed.slideId) {
    url += `&slide=id.${parsed.slideId}`;
  }

  return url;
}

/**
 * Create an embed slide that renders a Google Slides presentation via iframe.
 *
 * Parses the URL, builds the embed URL, creates an EmbedSource metadata
 * object, generates Markdown with layout:iframe frontmatter, and creates
 * the slide via createSlide(). Then updates the row to set slideType='embed'
 * and embedSource JSON.
 */
export async function createEmbedSlide(
  db: Database,
  storage: StorageAdapter,
  input: CreateEmbedSlideInput
): Promise<SlideRow> {
  const { presentationId, url: rawUrl, title, position } = input;

  // Parse and validate the Google Slides URL
  const parsed = parseGoogleSlidesUrl(rawUrl);

  // Build the canonical embed URL
  const embedUrl = buildEmbedUrl(parsed);

  // Construct EmbedSource metadata
  const embedSource: EmbedSource = {
    provider: 'google-slides',
    presentationId: parsed.presentationId,
    isPublished: parsed.isPublished,
    originalUrl: rawUrl,
    embedUrl,
  };
  if (parsed.slideId) {
    embedSource.slideId = parsed.slideId;
  }

  // Generate Markdown content with iframe layout
  const content = `---\nlayout: iframe\nurl: ${embedUrl}\n---\n`;

  // Create the slide using the existing createSlide operation
  const slide = await createSlide(db, storage, {
    presentationId,
    content,
    title,
    layout: 'iframe',
    position,
  });

  // Update slide to set slideType='embed' and embedSource JSON
  const [updated] = await db
    .update(slides)
    .set({
      slideType: 'embed',
      embedSource: JSON.stringify(embedSource),
    })
    .where(eq(slides.id, slide.id))
    .returning();

  return updated;
}
