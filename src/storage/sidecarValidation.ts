/**
 * [INPUT]: Raw sidecar, before defaults or repair.
 * [OUTPUT]: Reject incompatible values without discarding legacy/extension fields.
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */
import type { FileAnnotationDocument } from "./types";

const text = (v: unknown) => typeof v === "string" && v.trim().length > 0;
const offset = (v: number) => Number.isSafeInteger(v) && v >= 0;
const page = (v: number) => offset(v) && v > 0;
function requireValid(ok: unknown): asserts ok {
  if (!ok) throw new Error("批注数据结构异常");
}

function records<T extends { id: string }>(items: T[] | undefined, validate: (item: T) => void): void {
  if (items === undefined) return;
  requireValid(Array.isArray(items));
  const ids = new Set<string>();
  for (const item of items) {
    requireValid(text(item?.id) && !ids.has(item.id));
    ids.add(item.id);
    validate(item);
  }
}

export function validateSidecar(doc: FileAnnotationDocument): void {
  requireValid(doc && !Array.isArray(doc) && text(doc.filePath));
  requireValid(doc.highlights !== undefined || doc.comments !== undefined ||
    doc.pdfHighlights !== undefined || doc.epubHighlights !== undefined ||
    doc.pdfComments !== undefined || doc.epubComments !== undefined || doc.pdfProgress || doc.epubProgress ||
    doc.bookmarks !== undefined || doc.canvasNodes !== undefined || doc.readingNoteBinding);
  const markdown = ({ anchor: a }: FileAnnotationDocument["highlights"][number]) => {
    requireValid(a && offset(a.startOffset) && offset(a.endOffset) && a.endOffset >= a.startOffset &&
      typeof a.selectedText === "string" && typeof a.prefix === "string" && typeof a.suffix === "string");
  };
  const pdf = ({ anchor: a }: FileAnnotationDocument["pdfHighlights"][number]) => {
    requireValid(a && page(a.pageNumber) && typeof a.selectedText === "string" && Array.isArray(a.rects));
    for (const rect of a.rects) {
      requireValid(rect && page(rect.pageNumber) && [rect.left, rect.top, rect.width, rect.height].every(Number.isFinite)
        && rect.width >= 0 && rect.height >= 0);
    }
    const r = a.textRange;
    if (r !== undefined) requireValid(r && [r.beginIndex, r.beginOffset, r.endIndex, r.endOffset].every(offset));
  };
  const epub = ({ anchor: a }: Pick<FileAnnotationDocument["epubHighlights"][number], "anchor">) =>
    requireValid(a && text(a.cfiRange) && typeof a.selectedText === "string");
  records(doc.highlights, markdown);
  records(doc.pdfHighlights, pdf);
  records(doc.epubHighlights, epub);
  records(doc.comments, n => { markdown(n); requireValid(typeof n.content === "string"); });
  records(doc.pdfComments, n => { pdf(n); requireValid(typeof n.content === "string"); });
  records(doc.epubComments, n => { epub(n); requireValid(typeof n.note === "string"); });
  for (const notes of [doc.comments, doc.pdfComments, doc.epubComments]) {
    for (const n of notes ?? []) records(n.replies, r => requireValid(typeof r.content === "string"));
  }
  records(doc.bookmarks, () => undefined);
  if (doc.canvasNodes !== undefined) requireValid(Array.isArray(doc.canvasNodes));
  for (const p of [doc.pdfProgress, doc.epubProgress]) {
    if (p !== undefined) requireValid(p && Number.isFinite(p.percent) && p.percent >= 0 && p.percent <= 1);
  }
  const p = doc.pdfProgress;
  if (p) requireValid(page(p.pageNumber) && page(p.totalPages) && p.pageNumber <= p.totalPages);
  const e = doc.epubProgress;
  if (e) requireValid((e.cfi === undefined || typeof e.cfi === "string") &&
    (e.readingTimeSeconds === undefined || (Number.isFinite(e.readingTimeSeconds) && e.readingTimeSeconds >= 0)));
  const b = doc.readingNoteBinding;
  if (b !== undefined) requireValid(b && text(b.notePath) && /\.md$/i.test(b.notePath) &&
    !/(^|[\\/])\.\.([\\/]|$)|^([\\/]|[a-z]:)/i.test(b.notePath) &&
    (b.schemaVersion === undefined || b.schemaVersion === 1));
}
