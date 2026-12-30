# yh-InkLight

Read and annotate Markdown, PDF, and EPUB in Obsidian. Highlights, notes, tags, and reading progress are stored in separate sidecar JSON files so annotations do not change the original documents.

Requires **Obsidian 1.7.2 or later**. [中文说明](README.zh-CN.md).

**0.25.4**: Tap a quote to return to the source, use bottom navigation in narrow EPUB panes, and inspect library paths without opening books.

Use the highlighter and books icons in the left ribbon to open annotations and the reading library.

## Features

- **Markdown annotations:** highlight text in Live Preview and Reading View, add comments, and jump back to the source.
- **PDF annotations:** display highlights as overlays, attach notes, and navigate to the original page.
- **EPUB reading:** read with the bundled foliate-js engine, switch between pagination and scrolling, search within books, and customize fonts, spacing, width, alignment, and themes.
- **Unified annotation sidebar:** browse Markdown, PDF, and EPUB annotations together in 40-item pages; search all results, filter by color, type, and visible tag controls; edit comments; and export Markdown summaries.
- **Lighter reading on long documents:** reuse text indexes, avoid rebuilding editor highlights on cursor moves, bound visual fuzzy matching, and limit PDF overlays to visible pages without changing source documents.
- **Mobile sidebar:** keep the reading source and filters when the drawer closes, use larger touch controls, and adapt to the visible keyboard viewport. Real Android/iOS device validation is still pending.
- **Reading library:** browse books and PDFs with search, reading-status filters, progress, recent reading, and a cover grid.
- **Reading notes:** link PDFs and ebooks to generated Markdown notes. Annotation changes update only the explicitly managed section and preserve handwritten content outside it.
- **Return to source:** exported annotations use `obsidian://inklight` links to return to the relevant text, PDF page, or EPUB location.
- **Device preferences:** desktop, tablet, and phone keep their own EPUB layout preferences. An optional high-contrast e-ink mode applies to the plugin's reading interface.

## Installation and updates

Install [yh-InkLight from Obsidian's community directory](https://obsidian.md/plugins?id=yh-inklight) or open **Settings → Community plugins → Browse**, search for **yh-InkLight**, then install and enable it.

For stable updates, open **Settings → Community plugins → Check for updates** and update **yh-InkLight**. No additional update plugin is needed. [GitHub Releases](https://github.com/rezonegame/yh-inklight/releases) hosts the release files and version history.

After updating the EPUB engine, fully quit and restart Obsidian to reload its custom elements. To show EPUB files in the file explorer, enable **Detect all file extensions** under Files and links.

## Usage

Select text in a supported reader to highlight it or attach a comment. Open the annotation sidebar to browse, filter, edit, export, or return to annotations. Open the reading library to find books and PDFs in the vault.

To change where **Export annotations** saves Markdown summaries, set **批注导出文件夹** in the plugin settings. Use a vault-relative folder, enter `/` for the vault root, or leave it blank to keep the original locations: alongside the source for single-file exports and at the root for vault-wide exports. This setting does not move existing files or change where synchronized reading notes are created.

Use the command palette for highlight, comment, annotation overview, reading library, and reading-note actions. Configure highlight colors, annotation tags, EPUB layout, reading-note folder, and PDF progress under **Settings -> yh-InkLight**.

## Storage and permissions

- Annotation data and reading progress are stored in `<vault>/.obsidian-annotations/` as sidecar JSON files. The plugin reads source documents and scans vault file paths to build its reading library.
- Generated reading notes and exported summaries are Markdown files inside the vault. Only a generated note's marked managed region is automatically synchronized; handwritten sections are preserved.
- EPUB layout preferences use device-local `localStorage`. Cover thumbnails use device-local IndexedDB. These caches are separate from annotation sidecars.
- Copy actions write selected text or annotation links to the clipboard.
- The EPUB engine is bundled in the release. No plugin account or subscription is required. Annotation storage does not depend on an external service.

Back up `.obsidian-annotations/` together with your vault to preserve annotations. Removing sidecars does not remove the original documents, but does remove the stored annotations and progress.

## Development

```sh
npm ci
npm run dev
npm run verify
npm run build
```

`npm run verify` runs the existing tests, TypeScript checks, Obsidian ESLint rules, and release metadata checks. Test built assets in a separate Obsidian vault.

Optional browser/performance regression instructions are in [tests/browser/README.md](tests/browser/README.md). They use synthetic documents and test API shims, not a real vault or a mobile-device certification.

## Release notes

### 0.25.4

- Sidebar and reading notes now prioritize explicit links and match legacy quotes only at unique, precise locations. Ambiguous items can appear separately. Multiple comments remain searchable and exportable.
- On mobile, tap a quote or location to jump. More actions includes editing. Touch selection controls can dock above the text. In a narrow EPUB pane, find scrolling and pagination under Aa.
- In the library, use the information icon for full paths and dates. Visible ebook rows can use locally cached covers. No new network access or sidecar migration.
- Update via Community plugins. Minimum Obsidian 1.7.2. Mobile layout checks use simulation, not device certification.

### 0.24.26

- Rebuild missing index entries from valid sidecars, skip damaged sources, and merge concurrent index changes. Invalid annotations are not silently replaced with empty records.
- Keep original quotes when Markdown text is ambiguous. Map highlights while typing, limit relocation work, and avoid extra writes for notes without Markdown annotations.
- Preserve concurrent edits when saving progress. Limit PDF measurements to the visible area and bind pending progress to its own viewer. Count ebook time in the focused reading session and avoid rereading a whole book for progress.
- Reuse derived library summaries and update only affected views. Limit retained documents and cover data, and release resources when closing a view.

Update through Community plugins. Back up `.obsidian-annotations` first. The first open can take longer while older indexes gain summaries. If a source is skipped, keep both its JSON and backup for inspection. The plugin ID and minimum Obsidian version (1.7.2) are unchanged.

### 0.24.17

- Removing an explicitly linked pair now saves once, with both original records in the backup. A shared quote, page or EPUB location alone never authorizes deleting both. When several notes reference one highlight, select an individual note.
- If a record changes, refresh and review the card. If a write cannot be confirmed, keep the sidecar and its `.bak` together. Do not repeat the deletion. Refresh annotations after checking sync; writes stay paused until the original or intended result can be verified against the backup. Recovery uses local verification fingerprints, not a second copy of your excerpts.
- Update via Community plugins. No data migration or change to the minimum Obsidian version.

### 0.24.16

- Switching tabs, closing the viewer or clearing a PDF selection no longer reuses an earlier excerpt. Select the text again in the active PDF.
- Notes bind to the selection before the dialog opens. If the source changes before saving, the draft remains available to copy. No sidecar migration or change to the minimum Obsidian version.

### 0.24.15

- Markdown saves update only matching anchors. Sidebar edits retain concurrent changes to other fields. Conflicting edits stop with a notice; keep your draft and compare before retrying.
- Index failures are reported separately from annotation writes. No data migration required. Back up `.obsidian-annotations` before updating; external sync is not a transaction.

### 0.24.14

- Move desktop footnote positioning into CSS. Add Obsidian ESLint checks to local and CI verification. No annotation storage changes.

### 0.24.13

- Case-only renames update the existing annotation file in place. Moves verify the destination before cleanup. No bulk migration or new storage format.
- Conflicting paths stop the operation instead of mixing annotations. Back up `.obsidian-annotations` and check the source paths before retrying.

### 0.24.12

- Restored both panel titles and removed the duplicate navigation bar. Library counts, panel actions and commands remain available.

### 0.24.11

- Filter current EPUB cards by chapter alongside tags. Ambiguous or unavailable locations stay unassigned; unopened chapters are not parsed.
- Run **批注健康检查** from the command palette or sidebar filters. This read-only check inspects indexed sidecars and bound notes, not the full text of every book.
- On a disconnected Markdown card choose **重新定位**, select a passage in the same note in editing mode, then use the locate icon or **用选区重新定位失联批注**. Review both excerpts before saving. Undo is available for 15 seconds while the source and anchors remain unchanged.
- Aligned selection controls across formats and clarified manual export versus synced reading note folders.

### 0.24.7

- Added a dedicated library ribbon icon beside the existing annotation shortcut.
- Switch between the two sidebar views without rebuilding the library. Existing commands remain available.

### 0.24.6

- Navigate nested EPUB sections, filter long tables of contents and return to previous jumps in the current window. Search by chapter with up to 100 displayed hits and clear temporary highlights.
- Preview semantic footnotes in the loaded document and zoom embedded images. Other links retain normal navigation.
- Export filtered annotations across pages as separate numbered Markdown snapshots, with existing tags and source links.
- Refresh the reader, sidebar and library layout. Library results load in batches of 40; filters still search all entries.
- Keep the book at full width under narrow panels, restore missing toolbar icons and fix TXT search highlight ranges.

### 0.23.9

- Choose a vault folder for current-file and vault-wide Markdown annotation exports. New folders are created when needed; leaving the setting blank preserves the old destinations.
- Re-export updates only an unchanged summary generated for the same source and format. Existing notes, edited summaries, and unmarked legacy exports are preserved by choosing a numbered filename.

### 0.23.8

- Reduce repeated Markdown text traversal and self-triggered repainting. Add a shared budget only for visual fuzzy fallback; optimize full matching with conservative pruning while preserving legacy match thresholds and search windows.
- Keep editor decorations on selection/viewport-only updates. Observe only the current native PDF viewer, skip own overlay mutations, reuse page geometry, paint nearby visible pages, and discard stale asynchronous renders.
- Cache sidebar cards and render 40 per page; keyword/tag filtering still covers the complete result set. Preserve the source document, reject stale results, and clean up Markdown render components per page.
- Keep tag filtering visible, preserve mobile drawer state, use 44px touch actions, and account for keyboard/short viewports and preferred system text size.
- 91 automated tests plus isolated Chromium DOM/layout checks. Target environment reports Obsidian 1.14.5; Android/iOS hardware and full native-reader device workflows are not verified. No storage migration or new production dependencies.

### 0.23.7

- Move EPUB annotation styles into styles.css, exporting shadow parts so highlight blending and pointer behavior remain correct inside the reader.

### 0.23.6

- Address community review errors: preserve workspace leaf positions on unload; render toolbar icons through Obsidian's icon API; use standard settings headings and SVG style helpers; and remove a malformed CSS fragment.
- Build the annotation undo notice from a DocumentFragment so it does not require a notification API newer than the declared minimum app version.
- Provide this English README with the full Chinese documentation preserved separately, and correct the author profile link.

### 0.23.5

- Use the directory display name **yh-InkLight** and an English summary.
- Correct the minimum Obsidian version to 1.7.2. The plugin ID remains `yh-inklight`.
- Reading and annotation behavior remains the same as 0.23.4.

See [the Chinese documentation](README.zh-CN.md) and [GitHub releases](https://github.com/rezonegame/yh-inklight/releases) for earlier changes.

## License and attribution

MIT. See [LICENSE](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md).

- [foliate-js](https://github.com/johnfactotum/foliate-js) provides the ebook rendering engine.
- [obsidian-pdf-plus](https://github.com/RyotaUshio/obsidian-pdf-plus) informed the adapted PDF text-layer offset implementation described in the third-party notices.
- Earlier integration work is documented in [the Chinese README](README.zh-CN.md).
