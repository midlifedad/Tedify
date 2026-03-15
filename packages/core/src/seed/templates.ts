/**
 * Built-in template seed data for Tedify.
 *
 * Defines 12 parameterized slide templates covering intro (2),
 * content (8), and closing (1) categories. Each template uses
 * <<param>> delimiters for parameter substitution and maps to
 * a Slidev built-in layout.
 *
 * seedTemplates(db) is idempotent -- checks for existing rows
 * before inserting.
 */

import { sql } from 'drizzle-orm';
import { templates } from '../db/schema';
import type { Database } from '../db/connection';
import type { CreateTemplateInput, TemplateRow } from '../types';
import { createTemplate } from '../operations/templates';

/**
 * 12 built-in templates covering intro, content, and closing categories.
 */
export const BUILT_IN_TEMPLATES: CreateTemplateInput[] = [
  // ─── Intro (2) ──────────────────────────────────────────────────────────

  {
    name: 'Title Slide',
    category: 'intro',
    description: 'Opening slide with title and subtitle on a cover layout',
    layout: 'cover',
    markdownTemplate: `# <<title>>

<<subtitle>>`,
    parameters: [
      { name: 'title', type: 'string', description: 'Main presentation title', required: true },
      { name: 'subtitle', type: 'string', description: 'Subtitle or tagline', required: false, defaultValue: '' },
    ],
  },

  {
    name: 'Section Header',
    category: 'intro',
    description: 'Section divider slide with title and optional subtitle',
    layout: 'section',
    markdownTemplate: `# <<title>>

<<subtitle>>`,
    parameters: [
      { name: 'title', type: 'string', description: 'Section title', required: true },
      { name: 'subtitle', type: 'string', description: 'Section subtitle or description', required: false, defaultValue: '' },
    ],
  },

  // ─── Content (9) ────────────────────────────────────────────────────────

  {
    name: 'Two-Column',
    category: 'content',
    description: 'Side-by-side content layout with two columns',
    layout: 'two-cols',
    markdownTemplate: `# <<title>>

::left::

<<leftContent>>

::right::

<<rightContent>>`,
    parameters: [
      { name: 'title', type: 'string', description: 'Slide title', required: true },
      { name: 'leftContent', type: 'string', description: 'Left column content (markdown)', required: true },
      { name: 'rightContent', type: 'string', description: 'Right column content (markdown)', required: true },
    ],
  },

  {
    name: 'Two-Column with Headers',
    category: 'content',
    description: 'Two columns each with its own header',
    layout: 'two-cols-header',
    markdownTemplate: `# <<title>>

::left::

### <<leftHeader>>

<<leftContent>>

::right::

### <<rightHeader>>

<<rightContent>>`,
    parameters: [
      { name: 'title', type: 'string', description: 'Slide title', required: true },
      { name: 'leftHeader', type: 'string', description: 'Left column header', required: true },
      { name: 'leftContent', type: 'string', description: 'Left column content', required: true },
      { name: 'rightHeader', type: 'string', description: 'Right column header', required: true },
      { name: 'rightContent', type: 'string', description: 'Right column content', required: true },
    ],
  },

  {
    name: 'Image Left',
    category: 'content',
    description: 'Image on the left with content on the right',
    layout: 'image-left',
    markdownTemplate: `# <<title>>

![<<title>>](<<image>>)

<<content>>`,
    parameters: [
      { name: 'title', type: 'string', description: 'Slide title', required: true },
      { name: 'image', type: 'string', description: 'Image URL or path', required: true },
      { name: 'content', type: 'string', description: 'Right-side content (markdown)', required: true },
    ],
  },

  {
    name: 'Image Right',
    category: 'content',
    description: 'Content on the left with image on the right',
    layout: 'image-right',
    markdownTemplate: `# <<title>>

<<content>>

![<<title>>](<<image>>)`,
    parameters: [
      { name: 'title', type: 'string', description: 'Slide title', required: true },
      { name: 'content', type: 'string', description: 'Left-side content (markdown)', required: true },
      { name: 'image', type: 'string', description: 'Image URL or path', required: true },
    ],
  },

  {
    name: 'Quote',
    category: 'content',
    description: 'Blockquote with author attribution',
    layout: 'quote',
    markdownTemplate: `> <<quote>>

-- **<<author>>**, _<<source>>_`,
    parameters: [
      { name: 'quote', type: 'string', description: 'The quote text', required: true },
      { name: 'author', type: 'string', description: 'Quote author name', required: true },
      { name: 'source', type: 'string', description: 'Source or context of the quote', required: false, defaultValue: '' },
    ],
  },

  {
    name: 'Code Slide',
    category: 'content',
    description: 'Slide with a fenced code block and optional notes',
    layout: 'default',
    markdownTemplate: `# <<title>>

\`\`\`<<language>>
<<code>>
\`\`\`

<<notes>>`,
    parameters: [
      { name: 'title', type: 'string', description: 'Slide title', required: true },
      { name: 'language', type: 'string', description: 'Programming language for syntax highlighting', required: true },
      { name: 'code', type: 'string', description: 'Code content', required: true },
      { name: 'notes', type: 'string', description: 'Additional notes below the code block', required: false, defaultValue: '' },
    ],
  },

  {
    name: 'Comparison',
    category: 'content',
    description: 'Before/after or side-by-side comparison layout',
    layout: 'two-cols',
    markdownTemplate: `# <<title>>

::left::

### <<beforeTitle>>

<<beforeContent>>

::right::

### <<afterTitle>>

<<afterContent>>`,
    parameters: [
      { name: 'title', type: 'string', description: 'Slide title', required: true },
      { name: 'beforeTitle', type: 'string', description: 'Left/before column header', required: true },
      { name: 'beforeContent', type: 'string', description: 'Left/before column content', required: true },
      { name: 'afterTitle', type: 'string', description: 'Right/after column header', required: true },
      { name: 'afterContent', type: 'string', description: 'Right/after column content', required: true },
    ],
  },

  {
    name: 'Stats / Key Numbers',
    category: 'content',
    description: 'Highlight 3 key statistics or metrics',
    layout: 'default',
    markdownTemplate: `# <<title>>

<div style="display: flex; justify-content: space-around; text-align: center; margin-top: 2em;">
<div>
<h2><<stat1Value>></h2>
<p><<stat1Label>></p>
</div>
<div>
<h2><<stat2Value>></h2>
<p><<stat2Label>></p>
</div>
<div>
<h2><<stat3Value>></h2>
<p><<stat3Label>></p>
</div>
</div>`,
    parameters: [
      { name: 'title', type: 'string', description: 'Slide title', required: true },
      { name: 'stat1Label', type: 'string', description: 'First stat label', required: true },
      { name: 'stat1Value', type: 'string', description: 'First stat value', required: true },
      { name: 'stat2Label', type: 'string', description: 'Second stat label', required: true },
      { name: 'stat2Value', type: 'string', description: 'Second stat value', required: true },
      { name: 'stat3Label', type: 'string', description: 'Third stat label', required: true },
      { name: 'stat3Value', type: 'string', description: 'Third stat value', required: true },
    ],
  },

  {
    name: 'Browser Frame',
    category: 'content',
    description: 'Content displayed inside a browser-style frame',
    layout: 'default',
    markdownTemplate: `# <<title>>

<div style="border: 1px solid #ccc; border-radius: 8px; overflow: hidden;">
<div style="background: #f0f0f0; padding: 8px 12px; display: flex; align-items: center; gap: 6px;">
<span style="width:12px;height:12px;border-radius:50%;background:#ff5f57;display:inline-block;"></span>
<span style="width:12px;height:12px;border-radius:50%;background:#febc2e;display:inline-block;"></span>
<span style="width:12px;height:12px;border-radius:50%;background:#28c840;display:inline-block;"></span>
<span style="flex:1;text-align:center;font-size:0.8em;color:#666;"><<url>></span>
</div>
<div style="padding: 1em;">

<<content>>

</div>
</div>`,
    parameters: [
      { name: 'title', type: 'string', description: 'Slide title', required: true },
      { name: 'url', type: 'string', description: 'URL displayed in browser address bar', required: true },
      { name: 'content', type: 'string', description: 'Content inside the browser frame (markdown)', required: true },
    ],
  },

  // ─── Closing (1) ────────────────────────────────────────────────────────

  {
    name: 'Thank You / Closing',
    category: 'closing',
    description: 'Final slide with thank you message and contact info',
    layout: 'center',
    markdownTemplate: `# <<title>>

<<message>>

<<contactInfo>>`,
    parameters: [
      { name: 'title', type: 'string', description: 'Closing title (e.g., "Thank You")', required: true },
      { name: 'message', type: 'string', description: 'Closing message or summary', required: false, defaultValue: '' },
      { name: 'contactInfo', type: 'string', description: 'Contact information or links', required: false, defaultValue: '' },
    ],
  },
];

/**
 * Seed the database with built-in templates.
 *
 * Idempotent: checks if templates table already has rows.
 * If empty, inserts all 12 BUILT_IN_TEMPLATES.
 * Returns the inserted rows (empty array if already seeded).
 */
export async function seedTemplates(db: Database): Promise<TemplateRow[]> {
  // Check if templates already exist
  const existing = await db
    .select({ count: sql<number>`cast(count(*) as integer)` })
    .from(templates);

  if (existing[0].count > 0) {
    return [];
  }

  // Insert all built-in templates
  const inserted: TemplateRow[] = [];
  for (const tmpl of BUILT_IN_TEMPLATES) {
    const row = await createTemplate(db, tmpl);
    inserted.push(row);
  }

  return inserted;
}
