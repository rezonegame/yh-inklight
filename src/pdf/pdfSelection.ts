/**
 * [INPUT]: Native leaf-local PDF text layer and its document selection
 * [OUTPUT]: A value-only anchor and a revocable source check for one action
 * [POS]: Captures only on demand. No Range or detached page survives capture.
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */
import type { PdfAnchor } from "../storage/types";
import { loadedPdfPage, type PdfViewerAdapter } from "./pdfViewerAdapter";
import { textRangeFromSelection } from "./textLayerAnchor";

type Source = NonNullable<ReturnType<PdfViewerAdapter["getSelectionContext"]>>;
export interface PdfSelectionIntent {
  file: Source["file"];
  anchor: PdfAnchor;
  current: (source: Source | null) => boolean;
}

const excluded = ".internal-embed, .pdf-embed, .sidebar, .modal-container, input, textarea, [contenteditable=true]";
function pageFor(node: Node, viewer: HTMLElement): HTMLElement | null {
  const element = node.nodeType === 1 ? node as Element : node.parentElement;
  const page = element?.closest(".textLayer")?.closest<HTMLElement>(".page[data-page-number]");
  if (!page || element?.closest(excluded) || page.closest(".pdfViewer") !== viewer) return null;
  return page;
}

function ownsPage(source: Source, page: HTMLElement, number: number): boolean {
  return loadedPdfPage(source.child, number) === page && page.isConnected && page.closest(".pdfViewer") === source.viewer;
}

// Weak keys let a draft remember identity without pinning detached pages or a closed window.
function sourceCheck(source: Source, pages: Map<number, HTMLElement>): PdfSelectionIntent["current"] {
  const { path, stat: { mtime, size } } = source.file;
  const identities = new WeakSet<object>([source.file, source.doc, source.leaf, source.viewer, source.child]);
  const pdf = source.pdf;
  if (pdf && typeof pdf === "object") identities.add(pdf);
  const numbers = [...pages.keys()];
  for (const page of pages.values()) {
    identities.add(page);
    const layer = page.querySelector(".textLayer");
    if (layer) identities.add(layer);
  }
  const hasPdf = !!pdf;
  return next => {
    if (!next || !identities.has(next.file) || !identities.has(next.doc) || !identities.has(next.leaf) ||
      !identities.has(next.viewer) || !identities.has(next.child) || next.file.path !== path ||
      next.file.stat.mtime !== mtime || next.file.stat.size !== size ||
      (hasPdf ? !next.pdf || typeof next.pdf !== "object" || !identities.has(next.pdf) : !!next.pdf)) return false;
    return numbers.every(number => {
      const page = loadedPdfPage(next.child, number);
      const layer = page?.querySelector(".textLayer");
      return !!page && !!layer && identities.has(page) && identities.has(layer) && page.isConnected &&
        Number(page.dataset.pageNumber) === number && page.closest(".pdfViewer") === next.viewer;
    });
  };
}

export function takePdfSelection(source: Source): PdfSelectionIntent | null {
  const { doc, viewer, file } = source;
  const selection = doc.getSelection();
  const selectedText = selection?.toString().trim();
  if (!selection || selection.isCollapsed || !selectedText || doc.activeElement?.matches("input, textarea, [contenteditable=true]")) return null;
  const pages = new Map<number, HTMLElement>();
  const rects: PdfAnchor["rects"] = [];
  let textRange: PdfAnchor["textRange"];
  for (let i = 0; i < selection.rangeCount; i++) {
    const range = selection.getRangeAt(i);
    const first = pageFor(range.startContainer, viewer);
    const last = pageFor(range.endContainer, viewer);
    if (!first || !last) return null;
    const start = Number(first.dataset.pageNumber);
    const end = Number(last.dataset.pageNumber);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 1 || end < start ||
        !ownsPage(source, first, start) || !ownsPage(source, last, end)) return null;
    if (first === last) textRange ??= textRangeFromSelection(first, range) ?? undefined;

    // Range.getClientRects() across pages can include entire canvas/page boxes.
    // Clamp to each text layer before reading geometry, including off-screen lines.
    let page: HTMLElement | null = first;
    for (let number = start; number <= end; number++) {
      if (!page || Number(page.dataset.pageNumber) !== number || !ownsPage(source, page, number)) return null;
      const layer = page.querySelector<HTMLElement>(".textLayer");
      if (!layer || layer.closest(excluded) || !layer.hasChildNodes() ||
          (page === first && !layer.contains(range.startContainer)) ||
          (page === last && !layer.contains(range.endContainer))) return null;
      const part = range.cloneRange();
      if (page !== first) part.setStart(layer, 0);
      if (page !== last) part.setEnd(layer, layer.childNodes.length);
      const box = page.getBoundingClientRect();
      if (!box.width || !box.height) return null;
      const before = rects.length;
      for (const rect of Array.from(part.getClientRects())) {
        if (rect.width < 1 || rect.height < 1) continue;
        const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
        if (!(x >= box.left && x <= box.right && y >= box.top && y <= box.bottom)) return null;
        const left = Math.max(0, (rect.left - box.left) / box.width);
        const top = Math.max(0, (rect.top - box.top) / box.height);
        const width = Math.min(1, (rect.right - box.left) / box.width) - left;
        const height = Math.min(1, (rect.bottom - box.top) / box.height) - top;
        rects.push({ pageNumber: number, left, top, width, height });
      }
      if (rects.length === before) return null;
      pages.set(number, page);
      page = page.nextElementSibling as HTMLElement | null;
    }
  }
  if (!rects.length) return null;
  const intent = { file, anchor: { selectedText, rects, pageNumber: rects[0].pageNumber, textRange }, current: sourceCheck(source, pages) };
  selection.removeAllRanges();
  return intent;
}
