# Feature Landscape

**Domain:** Agentic-first presentation platform (Slidev-based)
**Researched:** 2026-03-13

## Table Stakes

Features users expect from a managed presentation platform. Missing any of these and the product feels incomplete or broken. These are non-negotiable for MVP.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Multi-presentation management (create, list, archive, search) | Every competitor (Google Slides, PowerPoint, Canva, Gamma, Beautiful.ai) has a presentation dashboard. Without it, Tedify is just raw Slidev with extra steps. | Medium | Card grid with thumbnails, search, archive. Database-backed. Both local and cloud. |
| Per-slide file architecture with DB-ordered composition | The foundational solve for Slidev's single-file token waste problem. Without it, the agent authoring model collapses under token cost. | High | Each slide = one .md file. Database controls ordering. slides.md is a generated build artifact. This is the core architectural bet. |
| Slide CRUD (create, read, update, delete, reorder, duplicate) | Basic operations. Every presentation tool has these. Agents cannot function without structured CRUD. | Medium | Must work via CLI, MCP, and UI. Reorder = DB position update, not file manipulation. |
| CLI with --json output | Agents need structured I/O. The CLI is the control plane. Without --json, agent parsing is fragile string manipulation. | Medium | Commander.js, noun-verb pattern. Every command returns consistent JSON envelope on --json. |
| MCP server exposing all operations | This is the product's reason to exist. Alai (competitor) already has an MCP server. Without MCP, "agentic-first" is marketing, not architecture. | High | ~25-35 tools across slide, presentation, template, component categories. stdio transport. Official SDK. |
| WebSocket live reload on slide changes | Slidev has HMR. Tedify must preserve that instant feedback loop. Agent creates slide, human sees it in <1 second. Without this, the authoring model has unacceptable latency. | Medium | ws server, chokidar file watcher, slides.md regeneration triggers browser reload. |
| Presenter mode | Slidev's built-in presenter mode (speaker notes, slide preview, remote sync, Logitech remote support) must work unchanged. This is what makes it usable for real presentations. | Low | Inherited from Slidev. Zero modifications needed. Just verify it works with generated slides.md. |
| PDF export | Standard expectation. Every presentation tool exports to PDF. Required for sharing with people who don't have Tedify. | Low | Slidev already does this via Playwright. Need to handle embed slides (screenshot/placeholder). |
| Slide transitions and animations | Slidev has these built-in (click animations, transitions between slides, Shiki Magic Move for code). Users expect smooth visual transitions. | Low | Inherited from Slidev. Preserve via standard frontmatter config. |
| Code syntax highlighting | Slidev's core strength for developer audiences. Shiki integration, line highlighting, code groups, Monaco editor. | Low | Inherited from Slidev. Zero work needed. |
| Dark mode | Slidev supports it. Users expect light/dark toggle in any modern web app. | Low | Inherited from Slidev. |
| Drag-and-drop slide reordering | Google Slides, PowerPoint, Canva, Beautiful.ai all have it. Slidev's overview grid is read-only. This is the most visible UX gap between Tedify and raw Slidev. | Medium | vue-draggable-plus (SortableJS wrapper). Drag updates DB positions, triggers slides.md regeneration. Multi-select drag (shift+click) included. |
| Dual deployment (local SQLite + cloud Postgres) | "Run anywhere, own everything" is a stated design principle. Local-only means no tedify.app. Cloud-only means no offline. Both from day one. | High | Drizzle ORM abstracts SQLite/Postgres. S3 for cloud assets. Same CLI/MCP/UI works in both modes. |

## Differentiators

Features that set Tedify apart from competitors. Not expected (no competitor has the full combination), but these create the competitive moat.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Template system with parameterized definitions | No presentation tool lets agents (or users) say "apply browser-frame template with url=X, title=Y". Gamma/Beautiful.ai have templates but no parameter API. Slidev has zero templates. This turns common patterns into one-command operations. | High | Templates are Markdown with {{parameter}} placeholders + JSON parameter definitions. Stored in DB. Agents discover via list/get/apply tools. 10+ built-in templates for MVP. |
| Save-as-template workflow | Any slide becomes a reusable template with one command. This is how the template library grows organically from real work. Figma-inspired. No competitor offers this for AI agents. | Medium | Extract variable portions as parameters, store fixed structure. Manual parameter identification in MVP, AI-assisted later. |
| Component registry with agent-discoverable metadata | The killer differentiator. No presentation platform has a structured, queryable registry of visual components that an AI agent can discover, understand parameters for, and use correctly in slides. Canva/Beautiful.ai have design elements but no API for agents. | High | DB-backed registry: name, slug, category, parameters, dependencies, example_usage. Agents query registry to know what's available and how to use it. |
| Curated component library (20-30 starter components) | Makes the registry immediately useful. Without starter content, the registry is an empty filing cabinet. Inspira UI (128+ Vue 3 components), custom components from The Wrong Rubric, Highcharts wrappers, Three.js wrappers. | High | Categories: background, text-animation, effect, 3d, data-viz, interactive, layout. Each component needs: Vue file, parameter definitions, dependency list, example usage Markdown. Testing each in Slidev context is significant work. |
| Google Slides embed-by-reference | Zero-friction adoption. Users keep their existing decks. Mix native Tedify slides (rich components, animations) with embedded Google Slides in the same presentation. No competitor does this. Gamma/Beautiful.ai require full migration. | Medium | iframe embed, URL parsing (presentation ID + slide ID extraction). Badge in overview grid. Offline placeholder. No Google API needed. |
| Template and component browser panel | Visual discovery for humans. Agents use MCP tools to query; humans browse a categorized gallery with previews. Two audiences, one library. | Medium | Vue panel, categorized tabs, preview thumbnails, parameter lists. Accessible from slide editor and overview grid. |
| Inline editor with template-aware form fields | When a slide is template-based, the editor shows parameter form fields instead of raw Markdown. This is how non-developers tweak agent-generated slides. | Medium | Detect template_id on slide, render form fields from template parameter definitions. Toggle to raw Markdown mode always available. |
| Agent-first architecture (MCP as primary interface) | Tedify is designed so that the MCP/CLI is the primary authoring interface, not the GUI. GUI is for viewing, tweaking, presenting. This is the inverse of every competitor (Gamma, Beautiful.ai, Canva all treat AI as an assistant to the GUI). Only Alai approaches this, but Alai lacks the component library and web-native rendering power. | Architecture | Pervasive design decision, not a single feature. Every feature must have an MCP tool. GUI is visualization layer on top of agent API. |
| Markdown-native authoring with Vue component power | Unique combination: Markdown (agent-friendly format) + Vue components (web-native power). Agents write Markdown they understand natively. That Markdown renders as interactive web pages with 3D, animations, live data. No other tool offers this. | Architecture | Inherited from Slidev but made accessible via template/component system. |

## Anti-Features

Features to explicitly NOT build. These are either traps (look valuable but consume resources without payoff), or out of scope for the MVP.

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| WYSIWYG drag-and-drop slide editor | Massive scope. Canva, Google Slides, PowerPoint have spent years on this. Tedify's model is agent-creates, human-tweaks. Building a full visual editor contradicts the authoring model and competes where incumbents are strongest. | Inline Markdown editor with template-aware form fields. Visual tweaks happen through the agent ("move the image left") or by editing Markdown/frontmatter. |
| AI content generation (prompt-to-slides) | Gamma, Beautiful.ai, Canva, Alai all do this. But Tedify's model is different: the AI agent (Claude, Cursor) creates content OUTSIDE Tedify and pushes it via MCP. Tedify is the management/rendering layer, not the AI brain. Building a competing AI generator is scope creep. | MCP tools that let external agents create slides. The agent has the AI; Tedify has the rendering. |
| Multi-user auth and sign-up flows | Complex, not needed for MVP. Single-user cloud instance validates the product. Schema has user_id for future multi-tenancy. | Single-user cloud at tedify.app. Add auth in Phase 3. |
| Collaborative real-time editing | Google Docs-style co-authoring is technically demanding (OT/CRDT). Wrong time for this. | Single-user MVP. Collaboration deferred to Phase 3. |
| Local-to-cloud sync | Bidirectional sync with conflict resolution is a project unto itself. Both modes must work independently first. | Local and cloud as separate deployment modes in MVP. Sync layer in Phase 2. |
| Google Slides import/convert | Pulling Google Slides content into native Slidev Markdown is hard (layout mapping, font conversion, image extraction). Embed-by-reference gives 80% of the value with 5% of the effort. | Embed-by-reference. Import/convert in a future phase. |
| Community component marketplace | Registry is the mechanism. Marketplace (accounts, publishing, reviews, versioning) is a platform play that requires users first. | Private registry in MVP. Marketplace infrastructure in Phase 4. |
| Workflow automation system | Saved multi-step agent scripts. Useful but premature. Need the primitive operations working and used first before automating sequences. | Defer to Phase 2. Agents can compose MCP tool calls for now. |
| Template inheritance | "Browser frame" base with "full-width" and "half-width" variants sharing base chrome. Useful but adds complexity to the template system before it's proven. | Flat templates in MVP. Inheritance in Phase 2. |
| Mobile app | Web-only. The presentation use case is desktop/tablet. Mobile adds nothing to the agent authoring workflow. | Responsive web dashboard. No native mobile. |
| Brand kit / design system enforcement | Beautiful.ai and Canva have this. It's a team/enterprise feature. Single-user MVP doesn't need it. | Themes (from Slidev) handle visual consistency. Brand enforcement in Phase 3+. |
| PPTX export with editable text | Slidev's PPTX export renders slides as images (text not selectable). Making editable PPTX requires an entirely different export pipeline. Not worth the effort. | PDF export (high fidelity). Image-based PPTX via Slidev (acceptable). |
| Slide analytics / audience tracking | Interesting for future but irrelevant to the authoring and presenting workflow. | Defer indefinitely. Focus on creation and presentation quality. |

## Feature Dependencies

```
Per-slide file architecture + DB ordering
  └── slides.md generation pipeline (requires per-slide files + DB positions)
      └── WebSocket live reload (requires slides.md regeneration events)
      └── Slidev dev server integration (consumes generated slides.md)

Database schema (Drizzle ORM)
  └── Presentation CRUD
  │   └── Presentation dashboard (requires presentation listing)
  │   └── Slide CRUD (requires presentation_id FK)
  │       └── Drag-and-drop reordering (requires slide position updates)
  │       └── Slide duplicate (requires slide create + content copy)
  │       └── Google Slides embed (requires slide create with embed_source)
  └── Template system
  │   └── Template CRUD
  │   │   └── Built-in templates (requires template storage)
  │   │   └── Save-as-template workflow (requires template create)
  │   │   └── Template-aware inline editor (requires template parameter reading)
  │   └── Template apply (requires slide create + parameter substitution)
  └── Component registry
      └── Component CRUD
      │   └── Curated component library (requires component registration)
      │   └── Component install (requires dependency resolution)
      └── Component search (requires registry queries)
      └── Template+component browser panel (requires both template and component listing)

CLI framework (Commander.js)
  └── All CLI commands
      └── --json output envelope (requires consistent response format)
      └── MCP server (wraps same operations as CLI)
          └── Live preview integration (requires MCP + WebSocket)

Dual deployment
  ├── Local mode: SQLite + filesystem (requires Drizzle adapter)
  └── Cloud mode: Postgres + S3 (requires Drizzle adapter + S3 storage adapter)
      └── tedify.app deployment
```

## MVP Recommendation

### Must Ship (Phase 1 Core)

Prioritize in this order based on dependency chain:

1. **Database schema + Drizzle ORM setup** - Everything depends on this
2. **Per-slide file architecture + slides.md generation** - The core architectural innovation
3. **Slide CRUD + Presentation CRUD** - Basic operations
4. **CLI with --json output** - Agent control plane
5. **MCP server** - The primary interface, the product's reason to exist
6. **WebSocket live reload** - Closes the agent-action-to-visual-result loop
7. **Drag-and-drop slide reordering** - Most visible UX improvement over raw Slidev
8. **Presentation dashboard** - Entry point for the product
9. **Dual deployment (SQLite + Postgres)** - Bake in from day one, not retrofit

### Must Ship (Phase 1 Differentiators)

10. **Template system + 10+ built-in templates** - Makes agent workflow productive
11. **Component registry + 20-30 curated components** - The killer differentiator
12. **Google Slides embed-by-reference** - Zero-friction adoption
13. **Template and component browser panel** - Visual discovery for humans
14. **Template-aware inline editor** - Human refinement of agent-generated slides

### Defer to Phase 2

- Save-as-template workflow (can manually create templates in MVP)
- Template inheritance
- Workflow automation
- Local-to-cloud sync
- Expanded component library (beyond starter set)

### Defer to Phase 3+

- Multi-user auth
- Collaborative editing
- Google Slides import/convert
- Community component marketplace
- Brand kit enforcement

## Competitive Feature Matrix

| Feature | Slidev | Google Slides | PowerPoint | Gamma | Beautiful.ai | Canva | Alai | **Tedify** |
|---------|--------|---------------|------------|-------|--------------|-------|------|-----------|
| Web-native rendering | Full | Full | Desktop+Web | Full | Full | Full | Full | **Full** |
| Markdown authoring | Yes | No | No | No | No | No | No | **Yes** |
| AI agent API (MCP/CLI) | None | REST API | COM/JS | Generate API | None | None | MCP | **MCP+CLI** |
| Structured template system | None | Basic | Yes | Basic | Smart Slides | Massive | Basic | **Parameterized** |
| Component library/registry | None | None | Limited | None | None | Elements | None | **Registry+Library** |
| External slide embed | None | N/A | None | None | None | None | None | **Google Slides** |
| Drag-and-drop reorder | None | Yes | Yes | Yes | Yes | Yes | N/A | **Yes** |
| Vue/JS interactivity | Full | None | Macros only | None | None | None | None | **Full** |
| Local + Cloud | Local only | Cloud only | Desktop* | Cloud only | Cloud only | Cloud only | Cloud only | **Both** |
| PDF export | Yes | Yes | Yes | Yes | Yes | Yes | Yes | **Yes** |
| Real-time collaboration | None | Yes | Yes | Yes | Yes | Yes | No | **Phase 3** |
| Presenter mode | Yes | Yes | Yes | Yes | No | Yes | No | **Yes** |
| Live coding | Yes | No | No | No | No | No | No | **Yes** |
| 3D/WebGL support | Yes (manual) | No | No | No | No | No | No | **Yes (registry)** |
| Open source | MIT | No | No | No | No | No | No | **Yes** |

*PowerPoint has OneDrive sync but the application is desktop-native.

## Key Insight: Tedify's Unique Position

No existing tool combines:
1. **Web-native rendering power** (from Slidev: Vue, Three.js, animations, live code)
2. **Agent-first architecture** (MCP+CLI as primary interface, not GUI)
3. **Discoverable component library** (structured registry with parameter metadata)
4. **External slide interop** (Google Slides embed)
5. **Local + cloud portability** (same experience everywhere)

The closest competitor is **Alai** (has MCP server, agent-friendly), but Alai lacks Slidev's web-native rendering power, has no component registry, and no local mode. **Gamma** has the best AI features but no agent API and no component system. **Slidev** has the rendering power but no management layer, no templates, no components, no agent API.

Tedify occupies the intersection that none of them reach.

## Sources

- [Slidev Features](https://sli.dev/features/) - HIGH confidence (official docs)
- [Slidev Built-in Components](https://sli.dev/builtin/components) - HIGH confidence (official docs)
- [Slidev Export Capabilities](https://sli.dev/guide/exporting) - HIGH confidence (official docs)
- [Gamma AI Review 2026](https://max-productive.ai/ai-tools/gamma/) - MEDIUM confidence
- [Gamma AI Deep Dive 2026](https://www.sketchbubble.com/blog/gamma-explained-a-comprehensive-deep-dive-into-the-ai-powered-presentation-platform/) - MEDIUM confidence
- [Beautiful.ai Blog: 2026 Templates](https://www.beautiful.ai/blog/15-new-presentation-templates-to-spark-ideas-and-move-faster-in-2026) - MEDIUM confidence
- [Beautiful.ai: How It Works](https://www.beautiful.ai/presentation-software) - MEDIUM confidence
- [Alai MCP Server](https://getalai.com/blog/mcp-server-for-presentations) - MEDIUM confidence
- [Alai MCP GitHub](https://github.com/getalai/alai-mcp-server) - MEDIUM confidence
- [Google Slides API Guide](https://developers.google.com/workspace/slides/api/guides/overview) - HIGH confidence (official docs)
- [Canva AI Presentations](https://www.canva.com/create/ai-presentations/) - MEDIUM confidence
- [2026 Guide to AI Presentation Makers](https://nerdleveltech.com/the-2026-guide-to-ai-presentation-makers-gamma-tome-beautifulai-canva) - MEDIUM confidence
- [Best AI Presentation Makers 2026 - Zapier](https://zapier.com/blog/best-ai-presentation-maker/) - MEDIUM confidence
- [PPTAgent MCP](https://mcpcow.com/en/service/pptagent/) - LOW confidence
