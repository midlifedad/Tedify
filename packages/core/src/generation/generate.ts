/**
 * Manifest-based slides.md generation pipeline.
 *
 * Generates a slides.md manifest that uses Slidev's native `src:` frontmatter
 * import to reference individual per-slide Markdown files. The manifest defines
 * slide order; content lives in individual files.
 *
 * Key design decisions:
 * - Manifest uses `src:` import (NOT file concatenation) to eliminate HMR loops
 * - Headmatter (deck-level config) is separate from per-slide frontmatter
 * - Per-slide frontmatter lives in individual files, NOT in the manifest
 * - Manifest only changes on structural operations (add/remove/reorder)
 */

import { getPresentation } from '../operations/presentations';
import { listSlides } from '../operations/slides';
import type { Database } from '../db/connection';
import type { StorageAdapter } from '../storage/adapter';

/**
 * Result of manifest generation.
 */
export interface GenerateResult {
  /** The generated slides.md manifest content */
  manifest: string;
  /** Number of slides in the presentation */
  slideCount: number;
  /** The presentation ID */
  presentationId: string;
}

/**
 * Generate a slides.md manifest for a presentation.
 *
 * Produces a manifest string with:
 * 1. Headmatter block (theme, title) -- deck-level config
 * 2. One `src:` entry per slide in DB position order
 *
 * Also writes the manifest to storage at `slides.md`.
 *
 * @param db - Database connection
 * @param storage - Storage adapter for writing the manifest
 * @param presentationId - ID of the presentation to generate manifest for
 * @returns GenerateResult with manifest string, slide count, and presentation ID
 * @throws Error if presentation is not found
 */
export async function generateManifest(
  db: Database,
  storage: StorageAdapter,
  presentationId: string
): Promise<GenerateResult> {
  // Get presentation metadata
  const pres = await getPresentation(db, presentationId);
  if (!pres) {
    throw new Error(`Presentation not found: ${presentationId}`);
  }

  // Get slides in position order (listSlides returns ASC by position)
  const slideRows = await listSlides(db, presentationId);

  // Build headmatter (deck-level config)
  // Escape quotes in title for valid YAML
  const escapedTitle = pres.title.replace(/"/g, '\\"');
  const headmatter = `---\ntheme: ${pres.theme}\ntitle: "${escapedTitle}"\n---`;

  // Build src entries for each slide in DB order
  // Each entry is a separate slide separator block with only `src:` -- no additional
  // frontmatter properties alongside src (Pitfall 3: frontmatter merging priority)
  const slideEntries = slideRows.map((slide) => {
    return `\n---\nsrc: ./slides/${slide.markdownFilename}\n---`;
  });

  const manifest = headmatter + slideEntries.join('') + '\n';

  // Write manifest to storage
  await storage.writeFile(presentationId, 'slides.md', manifest);

  return {
    manifest,
    slideCount: slideRows.length,
    presentationId,
  };
}
