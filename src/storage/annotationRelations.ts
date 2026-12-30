/**
 * [INPUT]: One sidecar, grouped by media type
 * [OUTPUT]: Read-only display associations, never deletion authority
 * [POS]: Shared by sidebar, PDF paint and reading notes
 * [PROTOCOL]: Keep storage/AGENTS.md in sync
 */
import type { FileAnnotationDocument, TextAnchor, PdfAnchor, EpubCfiAnchor } from "./types";

type RecordRef = { id: string; anchor: TextAnchor | PdfAnchor | EpubCfiAnchor; orphaned?: boolean };
type CommentRef = RecordRef & { createdAt: string; highlightId?: string };

export function conflictingIds(doc: FileAnnotationDocument): Set<string> {
  const seen = new Set<string>(), conflicts = new Set<string>();
  for (const list of [doc.highlights, doc.comments, doc.pdfHighlights, doc.pdfComments, doc.epubHighlights, doc.epubComments]) {
    for (const { id } of list ?? []) {
      if (seen.has(id)) conflicts.add(id);
      seen.add(id);
    }
  }
  return conflicts;
}

function location({ anchor: a, orphaned }: RecordRef): string | null {
  if (orphaned || !a.selectedText.trim()) return null;
  if ("startOffset" in a) return !a.pending && a.startOffset >= 0 && a.endOffset > a.startOffset
    ? JSON.stringify([a.startOffset, a.endOffset]) : null;
  if ("cfiRange" in a) return /^epubcfi\(\/\d+[^)]*\)$/.test(a.cfiRange) ? a.cfiRange : null;
  if (!(a.pageNumber > 0)) return null;
  if (a.textRange) {
    const { beginIndex, beginOffset, endIndex, endOffset } = a.textRange;
    return endIndex > beginIndex || (endIndex === beginIndex && endOffset > beginOffset)
      ? JSON.stringify([a.pageNumber, beginIndex, beginOffset, endIndex, endOffset]) : null;
  }
  return a.rects?.length && a.rects.every(r => r.width > 0 && r.height > 0)
    ? JSON.stringify([a.pageNumber, a.rects.map(r => [r.pageNumber, r.left, r.top, r.width, r.height])]) : null;
}

function unique<T extends RecordRef>(items: T[]) {
  const map = new Map<string, T | null>();
  for (const item of items) {
    const key = location(item);
    if (key) map.set(key, map.has(key) ? null : item);
  }
  return map;
}

export function associate<H extends RecordRef, C extends CommentRef>(highlights: H[], comments: C[], conflicts: Set<string>) {
  const primary = new Map<string, C>();
  const attached = new Set<C>();
  const parents = new Map(highlights.map(h => [h.id, h]));
  const legacy: C[] = [];
  for (const c of comments) {
    const id = c.highlightId;
    if (!id) { legacy.push(c); continue; }
    if (!parents.has(id) || conflicts.has(id) || conflicts.has(c.id)) continue;
    attached.add(c);
    const first = primary.get(id);
    if (!first || c.createdAt < first.createdAt || (c.createdAt === first.createdAt && c.id < first.id)) primary.set(id, c);
  }
  if (legacy.length && highlights.length) {
    const positions = unique(highlights);
    for (const [key, c] of unique(legacy)) {
      const h = positions.get(key);
      if (!h || !c || primary.has(h.id) || conflicts.has(h.id) || conflicts.has(c.id) ||
        h.anchor.selectedText !== c.anchor.selectedText) continue;
      primary.set(h.id, c);
      attached.add(c);
    }
  }
  // Additional explicit comments keep standalone cards, block IDs and links.
  const used = new Set(primary.values());
  return { primary, attached, remaining: comments.filter(c => !used.has(c)) };
}
