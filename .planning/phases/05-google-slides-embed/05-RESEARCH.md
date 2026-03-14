# Phase 5: Google Slides Embed - Research

**Researched:** 2026-03-13
**Domain:** Google Slides URL parsing, iframe embedding, Slidev layout integration
**Confidence:** HIGH

## Summary

Phase 5 adds Google Slides embed capability to Tedify. The existing schema already has the necessary columns (`slideType` defaulting to `'native'` and nullable `embedSource` JSON text on the `slides` table), so no schema migration is needed. The implementation requires: (1) a URL parser that extracts presentation ID and optional slide ID from various Google Slides URL formats, (2) a `createEmbedSlide` operation in `@tedify/core` that stores embed metadata and generates an iframe-based Markdown file using Slidev's built-in `iframe` layout, (3) extension of the generation pipeline to handle embed slides, and (4) CLI, MCP, and HTTP API surface for creating and managing embeds.

Slidev natively supports an `iframe` layout that accepts a `url` frontmatter property and renders a full-slide iframe. This eliminates custom Vue component work -- embed slides are simply Markdown files with `layout: iframe` and `url:` frontmatter pointing to the Google Slides embed URL. The embed badge for the overview grid is a Phase 6 UI concern but the data model must expose `slideType: 'embed'` so Phase 6 can distinguish them.

**Primary recommendation:** Use Slidev's built-in `iframe` layout with Google Slides `/embed` URL format. Parse all common Google Slides URL variants into a canonical embed URL. Store parsed metadata in `embedSource` as JSON. Keep embed slides as regular slides in the DB with `slideType: 'embed'`.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| GSLD-01 | User can embed a Google Slides slide by URL into a Tedify presentation | `createEmbedSlide` operation accepts URL, parses it, creates slide with `slideType: 'embed'` and iframe Markdown content |
| GSLD-02 | Embedded slides render live via iframe showing current Google Slides content | Slidev's built-in `iframe` layout renders full-slide iframe; Google Slides `/embed` URL serves live content |
| GSLD-03 | Embedded slides display an embed badge in the overview grid | `slideType: 'embed'` column already exists in schema; Phase 6 UI reads this field to render badge. Data support is this phase; visual badge is Phase 6 |
| GSLD-04 | System parses Google Slides URLs to extract presentation ID and optional slide ID | URL parser handles 5+ URL formats (edit, present, pub, embed, share) and extracts `presentationId` + optional `slideId` |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Slidev `iframe` layout | ~52.12.0 (bundled) | Renders iframe as full slide | Built-in layout, zero custom code needed |
| Drizzle ORM | ^0.45.0 | DB operations for embed slides | Already used for all CRUD -- same DI pattern |
| Zod | (already in @tedify/mcp) | URL input validation in MCP | Already used for all MCP tool schemas |
| Commander.js | (already in @tedify/cli) | CLI command for embed | Already used for all CLI commands |
| Hono | (already in @tedify/server) | HTTP route for embed | Already used for all API routes |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| None | - | - | No new dependencies needed |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Slidev `iframe` layout | Custom Vue component with `<iframe>` | Unnecessary -- built-in layout handles it; custom component adds maintenance burden |
| JSON string in `embedSource` | Separate `embed_slides` table | Over-engineering -- embed metadata is small (2-3 fields), JSON text column sufficient |
| Regex URL parsing | URL API + regex hybrid | Pure regex is fragile; use `new URL()` for structure then regex for path segments |

**Installation:**
```bash
# No new packages needed -- all dependencies already installed
```

## Architecture Patterns

### Recommended Project Structure
```
packages/core/src/
  operations/
    embeds.ts              # createEmbedSlide, parseGoogleSlidesUrl, buildEmbedUrl
    embeds.test.ts         # (in __tests__/)
  generation/
    generate.ts            # Modified: handle slideType === 'embed' in manifest
packages/cli/src/
  commands/
    embed.ts               # tedify embed create --url <url> --presentation <id>
packages/mcp/src/
  tools/
    embed.ts               # create_embed_slide MCP tool
packages/server/src/
  routes/
    embeds.ts              # POST /api/embeds (creates embed slide)
```

### Pattern 1: Embed Slide as Regular Slide with Type Discrimination
**What:** Embed slides use the same `slides` table with `slideType: 'embed'` and `embedSource` storing parsed metadata as JSON. The Markdown file uses Slidev's `iframe` layout with the embed URL.
**When to use:** Always -- this is the only pattern needed.
**Example:**
```typescript
// embedSource JSON structure stored in slides.embedSource column
interface EmbedSource {
  provider: 'google-slides';          // Extensible for future providers
  presentationId: string;             // e.g., '1EAYk18WDjIG-zp_0vLm3CsfQh_i8eXc67Jo2O9C6Vuc'
  slideId?: string;                   // e.g., 'p' (first slide) or 'ge63a4b4_1_0'
  originalUrl: string;                // The URL the user provided (for display/reference)
  embedUrl: string;                   // Canonical embed URL used in iframe
}

// Generated Markdown file content for an embed slide
// This is what gets written to storage and referenced by the manifest
const markdownContent = `---
layout: iframe
url: https://docs.google.com/presentation/d/PRESENTATION_ID/embed?start=false&loop=false&slide=id.SLIDE_ID
---
`;
```

### Pattern 2: URL Parsing with URL API + Path Regex
**What:** Parse Google Slides URLs using the standard `URL` constructor for structure validation, then extract IDs from the pathname via regex.
**When to use:** In `parseGoogleSlidesUrl()`.
**Example:**
```typescript
// Source: Google Slides URL documentation analysis
interface ParsedGoogleSlidesUrl {
  presentationId: string;
  slideId?: string;
}

function parseGoogleSlidesUrl(rawUrl: string): ParsedGoogleSlidesUrl {
  const url = new URL(rawUrl); // Throws on invalid URL

  // Must be docs.google.com
  if (!url.hostname.endsWith('google.com') || !url.pathname.includes('/presentation/')) {
    throw new Error('Not a valid Google Slides URL');
  }

  // Extract presentation ID from /d/PRESENTATION_ID/ or /d/e/PUBLISHED_ID/
  // Formats:
  //   /presentation/d/PRES_ID/edit
  //   /presentation/d/PRES_ID/present
  //   /presentation/d/PRES_ID/pub
  //   /presentation/d/e/PUBLISHED_ID/embed
  //   /presentation/d/e/PUBLISHED_ID/pub
  const pathMatch = url.pathname.match(
    /\/presentation\/d\/(?:e\/)?([a-zA-Z0-9_-]+)/
  );
  if (!pathMatch) {
    throw new Error('Could not extract presentation ID from URL');
  }

  const presentationId = pathMatch[1];

  // Extract optional slide ID from hash (#slide=id.XXXX) or query (?slide=id.XXXX)
  let slideId: string | undefined;
  const hashSlide = url.hash.match(/slide=id\.([a-zA-Z0-9_]+)/);
  const querySlide = url.searchParams.get('slide');
  if (hashSlide) {
    slideId = hashSlide[1];
  } else if (querySlide?.startsWith('id.')) {
    slideId = querySlide.slice(3);
  }

  return { presentationId, slideId };
}
```

### Pattern 3: Embed URL Construction
**What:** Build the canonical Google Slides embed URL from parsed components.
**When to use:** When generating the Markdown content for an embed slide.
**Example:**
```typescript
function buildEmbedUrl(parsed: ParsedGoogleSlidesUrl): string {
  let url = `https://docs.google.com/presentation/d/${parsed.presentationId}/embed`;
  const params = new URLSearchParams();
  params.set('start', 'false');
  params.set('loop', 'false');
  if (parsed.slideId) {
    params.set('slide', `id.${parsed.slideId}`);
  }
  return `${url}?${params.toString()}`;
}
```

### Pattern 4: Manifest Generation for Embed Slides
**What:** The generation pipeline already uses `src:` imports for all slides. Embed slides work identically because they are regular Markdown files with `layout: iframe` frontmatter. No special manifest handling is needed.
**When to use:** This is the key insight -- embed slides do NOT require changes to `generateManifest()`.
**Example:**
```
# slides.md manifest (no change needed)
---
theme: default
title: "My Mixed Deck"
---

---
src: ./slides/a1b2c3d4.md    # Native slide
---

---
src: ./slides/e5f6g7h8.md    # Embed slide (same format!)
---
```
The embed slide's Markdown file (e5f6g7h8.md) contains:
```markdown
---
layout: iframe
url: https://docs.google.com/presentation/d/PRES_ID/embed?start=false&loop=false
---
```
Slidev renders this as a full-page iframe automatically.

### Anti-Patterns to Avoid
- **Custom Vue iframe component:** Slidev's `iframe` layout already does this. Building a custom component adds maintenance burden and may conflict with Slidev's built-in rendering.
- **Modifying generateManifest for embed slides:** Embed slides are just regular slides with different Markdown content. The manifest does not need to know about slide types.
- **Storing embed URL in the manifest:** Embed URLs belong in the per-slide Markdown file's frontmatter, not in the slides.md manifest (which only has `src:` references).
- **Creating a separate table for embeds:** The existing `slides` table has `slideType` and `embedSource` columns already. A separate table would break the position ordering model.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Iframe rendering | Custom `<iframe>` Vue component | Slidev `layout: iframe` | Built-in, tested, handles full-slide sizing, no code to maintain |
| URL validation | Custom hostname/protocol checks | `new URL()` constructor | Throws on invalid URLs, handles encoding, covers edge cases |
| URL query params | Manual string concatenation | `URLSearchParams` API | Handles encoding, duplicates, special characters correctly |
| Embed URL formats | Hard-coded URL templates | Build from parsed components | Future-proof if Google changes URL structure |

**Key insight:** This phase is architecturally simple because Slidev already solves the rendering problem and the schema already has the necessary columns. The work is URL parsing, a new operation function, and wiring it into CLI/MCP/HTTP.

## Common Pitfalls

### Pitfall 1: Google Slides Sharing Permissions
**What goes wrong:** Embedded iframe shows "You need permission" or blank page because the Google Slides presentation is not publicly shared.
**Why it happens:** Google Slides presentations default to private. The embed URL works only if the presentation is shared as "Anyone with the link can view" or published to the web.
**How to avoid:** Document in CLI/MCP tool descriptions that the Google Slides presentation must be publicly shared or published. The system cannot verify this server-side (would require Google API auth). Show a helpful error message or warning.
**Warning signs:** Blank iframe, Google sign-in prompt in iframe.

### Pitfall 2: Published vs Non-Published URL Formats
**What goes wrong:** Using `/d/e/PUBLISHED_ID/embed` format when the user provided a `/d/PRES_ID/edit` URL, or vice versa. Published IDs (starting with `2PACX-`) are different from edit-mode presentation IDs.
**Why it happens:** Google Slides has two ID systems: the presentation ID (used in edit/present URLs) and the published ID (used in `/d/e/` publish URLs). They are not interchangeable.
**How to avoid:** For non-published URLs (`/d/PRES_ID/edit`), construct the embed URL as `/d/PRES_ID/embed`. For already-published URLs (`/d/e/PUBLISHED_ID/pub`), construct as `/d/e/PUBLISHED_ID/embed`. The URL parser must distinguish these cases based on path structure.
**Warning signs:** 404 errors in iframe, wrong presentation loading.

### Pitfall 3: CSP frame-src in Cloud Deployment
**What goes wrong:** iframe blocked by Content Security Policy when deployed to cloud (Phase 7).
**Why it happens:** Default CSP does not allow framing external domains. The roadmap already notes this: "CSP headers configured for Google Slides embeds (`frame-src https://docs.google.com`)" in Phase 7 success criteria.
**How to avoid:** This is a Phase 7 concern, not Phase 5. In local dev mode (Phase 5), Vite/Slidev does not set restrictive CSP headers. Document the CSP requirement for Phase 7 in the embed metadata so it is not forgotten.
**Warning signs:** Console error "Refused to frame 'https://docs.google.com/...'".

### Pitfall 4: Embed Slide Content Not Readable by getSlide
**What goes wrong:** `getSlide()` returns the iframe frontmatter as "content" which is not meaningful to display as text.
**Why it happens:** The existing `getSlide()` reads the Markdown file from storage, which for embed slides contains only frontmatter (no human-readable body).
**How to avoid:** When returning embed slide data, the response should include the parsed `embedSource` JSON so callers know the original URL and embed details. The `content` field will contain the frontmatter Markdown, which is fine for the generation pipeline, but the `embedSource` field is what humans/UI should display.
**Warning signs:** UI showing `---\nlayout: iframe\nurl: ...\n---` as slide content.

### Pitfall 5: Duplicate Embed Slide Loses Provider Info
**What goes wrong:** `duplicateSlide()` copies `slideType` but not `embedSource` -- the duplicated embed slide has `embedSource: null`.
**Why it happens:** Current `duplicateSlide()` copies `title`, `layout`, and `slideType` but does not copy `embedSource`. It was written before embed slides existed.
**How to avoid:** Update `duplicateSlide()` to also copy `embedSource` when duplicating a slide. This is a small fix.
**Warning signs:** Duplicated embed slides missing their embed metadata.

## Code Examples

Verified patterns from the existing codebase and official Slidev documentation:

### Slidev iframe Layout Usage
```markdown
---
layout: iframe
url: https://docs.google.com/presentation/d/1EAYk18WDjIG/embed?start=false&loop=false
---
```
Source: [Slidev Layouts Documentation](https://sli.dev/builtin/layouts)

### Google Slides URL Formats to Parse
```typescript
// All valid input formats the parser must handle:
const VALID_URLS = [
  // Edit mode
  'https://docs.google.com/presentation/d/PRES_ID/edit',
  'https://docs.google.com/presentation/d/PRES_ID/edit#slide=id.p',
  'https://docs.google.com/presentation/d/PRES_ID/edit#slide=id.ge63a4b4_1_0',

  // Present mode
  'https://docs.google.com/presentation/d/PRES_ID/present',
  'https://docs.google.com/presentation/d/PRES_ID/present?slide=id.p2',

  // Preview mode
  'https://docs.google.com/presentation/d/PRES_ID/preview',

  // Published (note: /d/e/ with different ID format)
  'https://docs.google.com/presentation/d/e/2PACX-1vABC123/pub',
  'https://docs.google.com/presentation/d/e/2PACX-1vABC123/pub?slide=id.p',
  'https://docs.google.com/presentation/d/e/2PACX-1vABC123/embed',

  // Already an embed URL (passthrough)
  'https://docs.google.com/presentation/d/PRES_ID/embed',
  'https://docs.google.com/presentation/d/PRES_ID/embed?start=false',
];
```
Source: [Google Slides URL Parameters](https://youneedawiki.com/blog/posts/google-slides-url-parameters.html), [Embed Guide](https://www.labnol.org/embed-google-slides-200615)

### createEmbedSlide Operation Pattern (Following Existing DI Pattern)
```typescript
// Source: Follows existing createSlide() DI pattern from slides.ts
export async function createEmbedSlide(
  db: Database,
  storage: StorageAdapter,
  input: CreateEmbedSlideInput,
): Promise<SlideRow> {
  const parsed = parseGoogleSlidesUrl(input.url);
  const embedUrl = buildEmbedUrl(parsed);

  const embedSource: EmbedSource = {
    provider: 'google-slides',
    presentationId: parsed.presentationId,
    slideId: parsed.slideId,
    originalUrl: input.url,
    embedUrl,
  };

  // Markdown content for Slidev iframe layout
  const content = `---\nlayout: iframe\nurl: ${embedUrl}\n---\n`;

  // Use existing createSlide with embed-specific fields
  // Insert with slideType and embedSource
  const slide = await createSlide(db, storage, {
    presentationId: input.presentationId,
    content,
    title: input.title ?? 'Google Slides Embed',
    layout: 'iframe',
    position: input.position,
  });

  // Update slideType and embedSource (createSlide defaults to 'native')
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
```

### CLI Command Pattern (Following Existing Patterns)
```typescript
// Source: Follows createSlideCommand() pattern from commands/slide.ts
cmd
  .command('create')
  .description('Embed a Google Slides presentation by URL')
  .requiredOption('--presentation <id>', 'Presentation ID')
  .requiredOption('--url <url>', 'Google Slides URL')
  .option('--title <title>', 'Slide title')
  .option('--position <position>', 'Slide position (0-based)', parseInt)
  .action(async (opts, command) => {
    // ... getContext, createEmbedSlide, generateManifest, formatOutput
  });
```

### MCP Tool Pattern (Following Existing Patterns)
```typescript
// Source: Follows registerSlideTools() pattern from tools/slide.ts
server.registerTool(
  'create_embed_slide',
  {
    description: 'Embed a Google Slides presentation by URL. The presentation must be publicly shared.',
    inputSchema: {
      presentationId: z.string().describe('Presentation UUID'),
      url: z.string().url().describe('Google Slides URL (any format: edit, present, pub, embed)'),
      title: z.string().optional().describe('Slide title (default: "Google Slides Embed")'),
      position: z.number().optional().describe('Slide position (0-based)'),
    },
  },
  async (args) => { /* ... */ },
);
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Custom iframe components | Slidev built-in `iframe` layout | Slidev ~v0.40+ | No custom rendering code needed |
| Google Slides `/pub` embedding | `/embed` endpoint with parameters | Stable since 2020+ | Cleaner embed with configurable playback |

**Deprecated/outdated:**
- Google Slides legacy embed format (`/d/e/.../pub?embedded=true`) -- replaced by `/embed` endpoint

## Open Questions

1. **Published vs Edit URL embed behavior**
   - What we know: Non-published presentation IDs (`/d/PRES_ID/`) can use `/embed` directly if the presentation is shared. Published presentations use `/d/e/PUBLISHED_ID/embed`.
   - What's unclear: Whether `/d/PRES_ID/embed` works reliably without "Publish to web" (just "Anyone with link" sharing). Community reports suggest it does, but Google does not officially document this.
   - Recommendation: Support both URL formats. If the user provides an edit URL, construct `/d/PRES_ID/embed`. If they provide a published URL, use `/d/e/PUBLISHED_ID/embed`. Document that presentations must be shared publicly.

2. **Embed badge rendering scope**
   - What we know: GSLD-03 says "display an embed badge in the overview grid." The overview grid is a Slidev feature and also a Phase 6 UI feature.
   - What's unclear: Whether the badge should appear in Slidev's built-in overview mode or only in the Phase 6 dashboard UI.
   - Recommendation: Phase 5 ensures `slideType: 'embed'` is set in the DB so Phase 6 can render the badge. Slidev's built-in overview will show the iframe content as a thumbnail. The badge is a UI overlay concern for Phase 6.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 3.x |
| Config file | `vitest.config.ts` (root) |
| Quick run command | `npx vitest run --reporter=verbose` |
| Full suite command | `npx vitest run` |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| GSLD-01 | createEmbedSlide creates slide with slideType='embed' and embedSource JSON | unit | `npx vitest run packages/core/src/operations/__tests__/embeds.test.ts -t "creates embed slide" -x` | No - Wave 0 |
| GSLD-02 | Generated Markdown has layout:iframe and correct embed URL in frontmatter | unit | `npx vitest run packages/core/src/operations/__tests__/embeds.test.ts -t "markdown content" -x` | No - Wave 0 |
| GSLD-03 | Embed slide has slideType='embed' distinguishing from native slides | unit | `npx vitest run packages/core/src/operations/__tests__/embeds.test.ts -t "slideType" -x` | No - Wave 0 |
| GSLD-04 | parseGoogleSlidesUrl extracts presentationId and slideId from all URL formats | unit | `npx vitest run packages/core/src/operations/__tests__/embeds.test.ts -t "parseGoogleSlidesUrl" -x` | No - Wave 0 |
| GSLD-04 | Rejects non-Google-Slides URLs | unit | `npx vitest run packages/core/src/operations/__tests__/embeds.test.ts -t "rejects" -x` | No - Wave 0 |
| CLI | tedify embed create works via CLI | unit | `npx vitest run packages/cli/src/__tests__/embed-commands.test.ts -x` | No - Wave 0 |
| MCP | create_embed_slide MCP tool works | unit | `npx vitest run packages/mcp/src/__tests__/embed-tools.test.ts -x` | No - Wave 0 |
| HTTP | POST /api/embeds creates embed slide | unit | `npx vitest run packages/server/src/__tests__/embed-routes.test.ts -x` | No - Wave 0 |

### Sampling Rate
- **Per task commit:** `npx vitest run --reporter=verbose`
- **Per wave merge:** `npx vitest run`
- **Phase gate:** Full suite green (243 existing + new embed tests) before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `packages/core/src/operations/__tests__/embeds.test.ts` -- covers GSLD-01 through GSLD-04 (URL parsing, embed creation, markdown generation)
- [ ] `packages/cli/src/__tests__/embed-commands.test.ts` -- covers CLI embed command
- [ ] `packages/mcp/src/__tests__/embed-tools.test.ts` -- covers MCP embed tool
- [ ] `packages/server/src/__tests__/embed-routes.test.ts` -- covers HTTP API embed route

*(No new framework installs needed -- Vitest already configured and running 243 tests)*

## Sources

### Primary (HIGH confidence)
- [Slidev Built-in Layouts](https://sli.dev/builtin/layouts) - iframe, iframe-left, iframe-right layout documentation with frontmatter properties
- Existing codebase: `packages/core/src/db/schema.ts` - slides table already has `slideType` and `embedSource` columns
- Existing codebase: `packages/core/src/generation/generate.ts` - manifest generation uses `src:` imports (works unchanged for embed slides)

### Secondary (MEDIUM confidence)
- [Google Slides URL Parameters](https://youneedawiki.com/blog/posts/google-slides-url-parameters.html) - comprehensive list of URL formats and embed parameters
- [Google Slides Embed Guide](https://www.labnol.org/embed-google-slides-200615) - embed URL format with `start`, `delayms`, `restart`, `slide`, `rm` parameters
- [BrainCert Embed Guide](https://support.braincert.com/kb/article/198/creating-a-google-slides-embed-url-a-detailed-step-by-step-guide) - embed URL format confirmation
- [MDN frame-src CSP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-src) - CSP requirements for iframe embedding (Phase 7 concern)

### Tertiary (LOW confidence)
- None -- all findings verified with official documentation or existing codebase

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - no new libraries needed; Slidev iframe layout is documented and built-in
- Architecture: HIGH - schema already prepared; follows exact same patterns as Phases 1-4
- Pitfalls: HIGH - URL format edge cases well-documented; CSP concern already captured in Phase 7 roadmap
- URL parsing: MEDIUM - Google Slides URL formats are empirically documented but not formally specified by Google; comprehensive test coverage mitigates this

**Research date:** 2026-03-13
**Valid until:** 2026-04-13 (stable domain -- Google Slides URLs have not changed format in years)
