# Slidev Upgrade Process

## Current Version

`@slidev/cli` is pinned at `~52.12.0` in the root `package.json`.

## Why Tilde Range (~)

The tilde range `~52.12.0` allows patch updates (52.12.x) but prevents minor and major version bumps. This is intentional:

- Slidev releases minor versions every 2-3 weeks
- Minor bumps can change slide rendering behavior, theme APIs, or plugin interfaces
- Patch updates are safe (bug fixes only)
- Tedify's integration depends on stable rendering output

## Upgrade Steps

1. **Check the Slidev changelog** at https://github.com/slidevjs/slidev/releases for breaking changes in the target version
2. **Update the version** in root `package.json` under `devDependencies["@slidev/cli"]`
3. **Run `pnpm install`** to update the lockfile
4. **Test with `tedify serve`** on an existing presentation to verify rendering
5. **Verify presenter mode** works (speaker notes, slide preview, remote sync)
6. **Verify PDF export** still works via Playwright
7. **Run the full test suite** with `pnpm test`

## Known Compatibility Constraints

Tedify relies on several Slidev features that are most likely to be affected by upgrades:

- **`src` import feature**: Per-slide files use `--- src: ./slides/001.md ---` syntax
- **Per-slide frontmatter parsing**: Layout, transition, class, and clicks directives in individual slide files
- **Theme system**: Custom themes and UnoCSS integration
- **Plugin system**: Any custom Slidev plugins or addons

If any of these areas have breaking changes in a new Slidev version, the upgrade requires additional testing and potentially code changes in the generation pipeline.
