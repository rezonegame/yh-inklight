/**
 * [INPUT]: 依赖 Obsidian workspace/vault、PDF viewer DOM selection、storage/types 的 PDF 注释模型
 * [OUTPUT]: 对外提供 PdfAnnotationLayer，在 PDF 页面上绘制非侵入式高亮与弹层批注
 * [POS]: 按查看器隔离进度、单次选区意图与可见页投影；仅观察当前 viewer，隔离自身 DOM 并拒绝过期异步渲染
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import { associate, conflictingIds } from "../storage/annotationRelations";
import { App, Component, MarkdownRenderer, Notice, setIcon, TFile } from "obsidian";

import {
  AnnotationColor,
  AnnotationPluginSettings,
  FileAnnotationDocument,
  PdfCommentAnnotation,
  PdfHighlightAnnotation,
  PdfReadingProgress,
} from "../storage/types";
import { PdfViewerAdapter } from "./pdfViewerAdapter";
import { PdfSelectionIntent, takePdfSelection } from "./pdfSelection";

interface PdfAnnotationLayerOptions {
  app: App;
  component: Component;
  getSettings: () => AnnotationPluginSettings;
  getDocument: (file: TFile) => Promise<FileAnnotationDocument>;
  getCachedDocument: (filePath: string) => FileAnnotationDocument | null;
  addHighlight: (file: TFile, highlight: PdfHighlightAnnotation, valid: () => boolean) => Promise<void>;
  addComment: (file: TFile, comment: PdfCommentAnnotation, valid: () => boolean) => Promise<void>;
  updateComment: (file: TFile, comment: PdfCommentAnnotation) => Promise<void>;
  deleteAnnotation: (file: TFile, annotationId: string) => Promise<void>;
  saveProgress: (file: TFile, progress: PdfReadingProgress) => Promise<void>;
  getProgress: (file: TFile) => Promise<PdfReadingProgress | null>;
  viewerAdapter: PdfViewerAdapter;
}

export class PdfAnnotationLayer {
  private root: HTMLElement | null = null;
  private popover: HTMLElement | null = null;
  private observer: MutationObserver | null = null;
  private frame: number | null = null;
  private intent: PdfSelectionIntent | null = null;
  private selectionDocument: Document | null = null;
  private submitting = false;
  private currentPage = 0;
  private progressRevision = 0;
  private progressViewer: HTMLElement | null = null;
  private pageIndex = new Map<number, { id: string; color: AnnotationColor; rect: PdfHighlightAnnotation["anchor"]["rects"][number] }[]>();
  private indexedDocument: FileAnnotationDocument | null = null;
  private progressSaveTimer: number | null = null;
  private sessionFilePath = "";
  private lifecycleHost: HTMLElement | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private renderRevision = 0;
  private disposed = false;
  private overlaySignature = "";

  constructor(private readonly options: PdfAnnotationLayerOptions) {}

  private get viewerAdapter(): PdfViewerAdapter {
    return this.options.viewerAdapter;
  }

  register(): void {
    const { app, component } = this.options;
    this.watchSelectionDocument();
    component.registerEvent(app.workspace.on("file-open", () => this.changeSource()));
    component.registerEvent(app.workspace.on("window-close", (_, win) => {
      if (this.selectionDocument?.defaultView === win) this.changeSource();
    }));
    const sourceChanged = (file: unknown) => {
      if (this.intent?.file === file || app.workspace.getActiveFile() === file) this.changeSource();
    };
    component.registerEvent(app.vault.on("rename", sourceChanged));
    component.registerEvent(app.vault.on("modify", sourceChanged));
    component.registerEvent(app.vault.on("delete", sourceChanged));
    this.options.component.registerDomEvent(document, "click", (event) => {
      void this.handleClick(event);
    });
    this.options.component.registerEvent(
      this.options.app.workspace.on("active-leaf-change", () => {
        this.changeSource();
        this.scheduleRender();
      }),
    );
    this.options.component.registerEvent(
      this.options.app.workspace.on("layout-change", () => this.scheduleRender()),
    );
    // 全局滚动：检测 PDF 页面切换 → 更新进度
    this.options.component.registerDomEvent(document, "scroll", (event) => {
      if (this.lifecycleHost && event.target instanceof Node && this.lifecycleHost.contains(event.target)) {
        this.updateCurrentPage();
        this.scheduleRender();
      }
    }, { passive: true, capture: true });

    this.observer = new MutationObserver((records) => {
      if (records.some(record => !isPdfOverlayMutation(record))) this.scheduleRender();
    });
    if (typeof ResizeObserver !== "undefined") this.resizeObserver = new ResizeObserver(() => this.scheduleRender());
    this.options.component.register(() => this.destroy());
    this.scheduleRender();
  }

  private readonly onSelectionChange = (): void => {
    const selection = this.selectionDocument?.getSelection();
    if (this.intent && selection && !selection.isCollapsed && selection.anchorNode?.parentElement?.closest(".textLayer")) {
      this.intent = null;
    }
  };

  private watchSelectionDocument(): void {
    const doc = this.disposed ? null : this.viewerAdapter.getLeafDocument();
    if (doc === this.selectionDocument) return;
    this.selectionDocument?.removeEventListener("selectionchange", this.onSelectionChange);
    this.selectionDocument = doc;
    doc?.addEventListener("selectionchange", this.onSelectionChange);
  }

  private changeSource(): void {
    this.cancelProgress();
    this.intent = null;
    const previous = this.selectionDocument;
    this.watchSelectionDocument();
    // A background leaf can retain a native DOM selection when switching back.
    for (const doc of new Set([previous, this.selectionDocument])) {
      const selection = doc?.getSelection();
      if (selection?.anchorNode?.parentElement?.closest(".workspace-leaf-content[data-type='pdf'] .textLayer")) {
        selection.removeAllRanges();
      }
    }
  }

  beginSelection(): PdfSelectionIntent | null {
    if (this.disposed) return null;
    this.watchSelectionDocument();
    const source = this.viewerAdapter.getSelectionContext();
    const intent = source && takePdfSelection(source);
    if (!intent) {
      new Notice("请在当前 PDF 中重新选中文字。");
      return null;
    }
    this.intent = intent;
    this.submitting = false;
    return this.intent;
  }

  cancelSelection(intent: PdfSelectionIntent): void {
    if (this.intent === intent) this.intent = null;
  }

  private async submit(intent: PdfSelectionIntent, add: (valid: () => boolean) => Promise<void>): Promise<boolean> {
    const valid = () => !this.disposed && this.intent === intent && intent.current(this.viewerAdapter.getSelectionContext());
    if (this.submitting && this.intent === intent) return false;
    if (!valid()) {
      new Notice("PDF 或选区已变化，请重新选中文字。");
      return false;
    }
    this.submitting = true;
    try {
      await add(valid);
      this.scheduleRender();
      return true;
    } catch (error) {
      if (!valid()) new Notice("PDF 或选区已变化，请核对批注后重新选择。");
      else {
        new Notice("未能确认 PDF 批注已保存，请核对批注列表后再操作。");
        console.error("yh-inklight: PDF annotation not confirmed", error);
      }
      return false;
    } finally {
      this.cancelSelection(intent);
    }
  }

  async createHighlight(color: AnnotationColor): Promise<boolean> {
    const intent = this.beginSelection();
    if (!intent) return false;
    return this.submit(intent, valid => this.options.addHighlight(intent.file, {
      id: crypto.randomUUID(),
      color,
      anchor: intent.anchor,
      createdAt: new Date().toISOString(),
    }, valid));
  }

  async createComment(
    intent: PdfSelectionIntent,
    color: AnnotationColor,
    content: string,
    author: string,
    title = "",
    tagId?: string,
    tagLabelSnapshot?: string,
  ): Promise<boolean> {
    const now = new Date().toISOString();
    return this.submit(intent, valid => this.options.addComment(intent.file, {
      id: crypto.randomUUID(),
      anchor: intent.anchor,
      title,
      tagId,
      tagLabelSnapshot,
      content,
      color,
      position: { offsetX: 0, offsetY: 0 },
      collapsed: false,
      author,
      createdAt: now,
      updatedAt: now,
      replies: [],
      resolved: false,
    }, valid));
  }

  isPdfActive(): boolean {
    return this.viewerAdapter.isPdfActive();
  }

  refresh(): void {
    this.scheduleRender();
  }

  /** 实时计算当前视口中心的页码（不依赖缓存的 currentPage）。 */
  private computeCurrentPage(): number {
    return this.viewerAdapter.getCurrentPageNumber();
  }

  /** 当前正在阅读的页码（供主命令调用）。 */
  getCurrentPageNumber(): number {
    // 实时计算，不依赖可能过期的缓存
    const live = this.computeCurrentPage();
    if (live >= 1) {
      this.currentPage = live;
    }
    return this.currentPage;
  }

  /** 当前打开的 PDF 文件（供主命令调用）。 */
  getActiveFile(): TFile | null {
    return this.viewerAdapter.getActiveFile();
  }

  // ===== PDF 目录（Phase 5 P3） =====

  /** 获取 PDF 大纲/目录（来自 pdf.js）。 */
  async getOutline(): Promise<Array<{ title: string; pageNumber: number; children: Array<{ title: string; pageNumber: number }> }>> {
    const result: Array<{ title: string; pageNumber: number; children: Array<{ title: string; pageNumber: number }> }> = [];
    try {
      const pdfViewerApp = (window as unknown as Record<string, unknown>).PDFViewerApp as Record<string, unknown> | undefined;
      const pdfViewer = pdfViewerApp?.pdfViewer as Record<string, unknown> | undefined;
      const pdfDocument = pdfViewer?.pdfDocument as { getOutline?: () => Promise<Array<Record<string, unknown>>> } | undefined;
      if (!pdfDocument?.getOutline) return result;
      const outline = await pdfDocument.getOutline();
      if (!Array.isArray(outline)) return result;
      for (const item of outline) {
        const title = String(item.title ?? "");
        if (!title) continue;
        const pageNum = await this.outlineDestToPage(item);
        const children: Array<{ title: string; pageNumber: number }> = [];
        if (Array.isArray(item.items)) {
          for (const child of item.items) {
            const childTitle = String(child.title ?? "");
            if (!childTitle) continue;
            children.push({ title: childTitle, pageNumber: await this.outlineDestToPage(child) });
          }
        }
        result.push({ title, pageNumber: pageNum, children });
      }
    } catch (e) {
      console.warn("yh-inklight: PDF getOutline failed", e);
    }
    return result;
  }

  /** 解析 pdf.js outline item 的目标页码。 */
  private async outlineDestToPage(item: Record<string, unknown>): Promise<number> {
    try {
      const dest = item.dest;
      if (typeof dest === "string") {
        const pdfViewerApp = (window as unknown as Record<string, unknown>).PDFViewerApp as Record<string, unknown> | undefined;
        const pdfViewer = pdfViewerApp?.pdfViewer as Record<string, unknown> | undefined;
        const pdfDocument = pdfViewer?.pdfDocument as { getPageIndex?: (dest: string) => Promise<number> } | undefined;
        if (pdfDocument?.getPageIndex) {
          const idx = await pdfDocument.getPageIndex(dest);
          return idx >= 0 ? idx + 1 : 0;
        }
      }
      if (Array.isArray(dest) && dest.length > 0) {
        const ref = dest[0] as { num?: number } | undefined;
        if (ref?.num !== undefined) {
          const pdfViewerApp = (window as unknown as Record<string, unknown>).PDFViewerApp as Record<string, unknown> | undefined;
          const pdfViewer = pdfViewerApp?.pdfViewer as Record<string, unknown> | undefined;
          const pdfDocument = pdfViewer?.pdfDocument as { getPageIndex?: (ref: { num?: number }) => Promise<number> } | undefined;
          if (pdfDocument?.getPageIndex) {
            const idx = await pdfDocument.getPageIndex(ref);
            return idx >= 0 ? idx + 1 : 0;
          }
        }
      }
    } catch { /* ignore */ }
    return 0;
  }


  // ===== PDF 阅读进度（Phase 5 P1） =====

  cancelProgress(): void {
    this.progressRevision++;
    if (this.progressSaveTimer !== null) window.clearTimeout(this.progressSaveTimer);
    this.progressSaveTimer = null;
    this.progressViewer = null;
    this.sessionFilePath = "";
    this.currentPage = 0;
  }

  private progressState() {
    if (this.disposed || !this.options.getSettings().pdfProgressTracking) return null;
    const state = this.viewerAdapter.getProgressState();
    if (!state || state.page < 1 || state.page > state.total || state.viewer.ownerDocument.hidden) return null;
    return state;
  }

  private captureProgress() {
    const state = this.progressState();
    if (!state) return null;
    const path = state.file.path;
    const revision = ++this.progressRevision;
    const valid = () => {
      const live = this.progressState();
      return this.progressRevision === revision && live?.file === state.file && live.file.path === path &&
        live.viewer === state.viewer && live.pdf === state.pdf && live.total === state.total;
    };
    this.sessionFilePath = path;
    this.progressViewer = state.viewer;
    return { ...state, valid };
  }

  async restoreProgress(): Promise<void> {
    const session = this.captureProgress();
    if (!session) return;
    const progress = await this.options.getProgress(session.file);
    if (!progress || !session.valid() || progress.pageNumber < 1 || progress.pageNumber > session.total) return;
    const moved = await this.viewerAdapter.goToPage(progress.pageNumber, { flash: true, block: "center", valid: session.valid });
    if (moved && session.valid()) this.currentPage = progress.pageNumber;
  }

  private updateCurrentPage(): void {
    const state = this.progressState();
    if (!state) { this.cancelProgress(); return; }
    if (state.page === this.currentPage && this.progressViewer === state.viewer && state.file.path === this.sessionFilePath) return;
    const session = this.captureProgress();
    if (!session) return;
    this.currentPage = session.page;
    if (this.progressSaveTimer !== null) window.clearTimeout(this.progressSaveTimer);
    this.progressSaveTimer = window.setTimeout(() => {
      this.progressSaveTimer = null;
      if (!session.valid() || this.progressState()?.page !== session.page) return;
      void this.options.saveProgress(session.file, {
        pageNumber: session.page, totalPages: session.total, percent: session.page / session.total,
        lastRead: new Date().toISOString(),
      }).catch(error => console.warn("yh-inklight: PDF progress", error));
    }, 2000);
  }

  destroy(): void {
    this.disposed = true;
    this.indexedDocument = null;
    this.pageIndex.clear();
    this.changeSource();
    this.renderRevision++;
    if (this.frame !== null) {
      cancelAnimationFrame(this.frame);
    }
    if (this.progressSaveTimer !== null) {
      window.clearTimeout(this.progressSaveTimer);
    }
    this.observer?.disconnect();
    this.resizeObserver?.disconnect();
    this.lifecycleHost = null;
    this.root?.remove();
    this.popover?.remove();
  }

  private scheduleRender = (): void => {
    if (this.disposed) return;
    this.renderRevision++;
    if (this.frame !== null) {
      return;
    }
    this.frame = requestAnimationFrame(() => {
      this.frame = null;
      void this.render();
    });
  };

  private async render(): Promise<void> {
    const revision = this.renderRevision;
    if (this.disposed) return;
    const context = this.viewerAdapter.getContext();
    if (!context) {
      this.observer?.disconnect();
      this.resizeObserver?.disconnect();
      this.lifecycleHost = null;
      this.root?.remove();
      this.root = null;
      return;
    }
    const { file, viewerEl: viewer } = context;
    this.attachViewerLifecycle(context.viewerEl);

    const document = await this.options.getDocument(file);
    const current = this.viewerAdapter.getContext();
    if (this.disposed || revision !== this.renderRevision || current?.viewerEl !== viewer || current.file.path !== file.path) return;
    const host = viewer.closest<HTMLElement>(".workspace-leaf-content") ?? viewer;
    if (!host.classList.contains("yh-pdf-host")) host.addClass("yh-pdf-host");

    if (!this.root || this.root.parentElement !== host) {
      this.root?.remove();
      this.root = host.createDiv({ cls: "yh-pdf-layer" });
      this.overlaySignature = "";
    }

    this.renderHighlights(host, document);
    if (this.sessionFilePath !== file.path || this.progressViewer !== viewer) {
      void this.restoreProgress().catch(error => console.warn("yh-inklight: PDF restore", error));
    }
  }

  private renderHighlights(host: HTMLElement, document: FileAnnotationDocument): void {
    if (!this.root) {
      return;
    }

    const hostRect = host.getBoundingClientRect();
    const viewerRect = this.lifecycleHost?.getBoundingClientRect();
    if (!viewerRect) return;
    if (this.indexedDocument !== document) {
      this.indexedDocument = document;
      this.pageIndex.clear();
      const active = document.pdfHighlights.filter(h => !h.orphaned);
      const { attached } = associate(active, document.pdfComments, conflictingIds(document));
      for (const item of [...active, ...document.pdfComments.filter(c => !attached.has(c))]) {
        if (item.orphaned) continue;
        for (const rect of item.anchor.rects) {
          const bucket = this.pageIndex.get(rect.pageNumber) ?? [];
          bucket.push({ id: item.id, color: item.color, rect });
          this.pageIndex.set(rect.pageNumber, bucket);
        }
      }
    }
    const pages = this.pages();
    // Native pages are in reading order. Locate the first buffered row and
    // remeasure only the visible band so zoom/rotation never reuse stale bounds.
    let lo = 0, hi = pages.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (pages[mid].getBoundingClientRect().bottom < viewerRect.top - 200) lo = mid + 1;
      else hi = mid;
    }
    const overlays: Array<{ id: string; color: AnnotationColor; left: number; top: number; width: number; height: number }> = [];
    for (let i = lo; i < pages.length; i++) {
      const page = pages[i];
      const box = page.getBoundingClientRect();
      if (box.top > viewerRect.bottom + 200) break;
      if (box.right < viewerRect.left - 200 || box.left > viewerRect.right + 200 || !box.height) continue;
      for (const { id, color, rect } of this.pageIndex.get(this.pageNumber(page)) ?? []) {
        overlays.push({ id, color, left: box.left - hostRect.left + rect.left * box.width,
          top: box.top - hostRect.top + rect.top * box.height, width: rect.width * box.width, height: rect.height * box.height });
      }
    }
    const signature = JSON.stringify(overlays);
    if (signature === this.overlaySignature && this.root.childElementCount === overlays.length) return;
    const fragment = this.root.ownerDocument.createDocumentFragment();
    for (const overlay of overlays) {
      const highlight = this.root.ownerDocument.createElement("div");
      highlight.className = `yh-pdf-highlight yh-pdf-highlight--${overlay.color}`;
      highlight.dataset.yhId = overlay.id;
      highlight.dataset.yhColor = overlay.color;
      for (const name of ["left", "top", "width", "height"] as const) highlight.style[name] = `${overlay[name]}px`;
      highlight.style.setProperty("background-color", pdfHighlightBackground(overlay.color), "important");
      fragment.appendChild(highlight);
    }
    this.observer?.disconnect();
    this.root.replaceChildren(fragment);
    this.overlaySignature = signature;
    this.observeViewer();
  }

  private attachViewerLifecycle(host: HTMLElement): void {
    if (this.lifecycleHost === host) {
      return;
    }

    this.observer?.disconnect();
    this.resizeObserver?.disconnect();
    this.lifecycleHost = host;
    this.observeViewer();
    this.resizeObserver?.observe(host);
  }

  private observeViewer(): void {
    if (!this.disposed && this.lifecycleHost) this.observer?.observe(this.lifecycleHost, {
      childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"],
    });
  }

  private async handleClick(event: MouseEvent): Promise<void> {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }

    const highlight = target.closest<HTMLElement>(".yh-pdf-highlight");
    if (!highlight) {
      if (!target.closest(".yh-pdf-popover")) {
        this.hidePopover();
      }
      return;
    }

    const file = this.activePdfFile();
    const id = highlight.dataset.yhId;
    if (!file || !id) {
      return;
    }

    const document = this.options.getCachedDocument(file.path) ?? (await this.options.getDocument(file));
    const annotation =
      document.pdfComments.find((item) => item.id === id) ?? document.pdfHighlights.find((item) => item.id === id);
    if (!annotation) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    this.showPopover(file.path, highlight.getBoundingClientRect(), annotation);
  }

  private showPopover(sourcePath: string, rect: DOMRect, annotation: PdfHighlightAnnotation | PdfCommentAnnotation): void {
    this.hidePopover();
    this.popover = document.body.createDiv({ cls: "yh-pdf-popover yh-annotation-popover is-visible" });
    const header = this.popover.createDiv({ cls: "yh-popover-header" });
    header.createSpan({ cls: "yh-popover-title", text: `PDF 第 ${annotation.anchor.pageNumber} 页` });
    const close = header.createEl("button", { cls: "yh-icon-button", attr: { type: "button", title: "关闭" } });
    setIcon(close, "x");
    close.addEventListener("click", () => this.hidePopover());

    const card = this.popover.createDiv({
      cls: "yh-popover-card",
      attr: { "data-yh-color": annotation.color, "data-yh-id": annotation.id },
    });
    card.createDiv({ cls: "yh-popover-quote", text: annotation.anchor.selectedText });
    if ("content" in annotation && annotation.content) {
      const body = card.createDiv({ cls: "yh-popover-body" });
      MarkdownRenderer.render(this.options.app, annotation.content, body, sourcePath, this.options.component);
    }

    const width = Math.min(320, window.innerWidth - 24);
    this.popover.style.width = `${width}px`;
    this.popover.style.left = `${Math.max(12, Math.min(window.innerWidth - width - 12, rect.left))}px`;
    this.popover.style.top = `${Math.max(12, Math.min(window.innerHeight - 240, rect.bottom + 8))}px`;
  }

  private hidePopover(): void {
    this.popover?.remove();
    this.popover = null;
  }

  private pages(): HTMLElement[] {
    return this.viewerAdapter.pages();
  }

  private pageNumber(page: HTMLElement): number {
    return this.viewerAdapter.pageNumber(page);
  }

  private activePdfFile(): TFile | null {
    return this.viewerAdapter.getActiveFile();
  }
}

export function isPdfOverlayMutation(record: MutationRecord): boolean {
  const own = (node: Node): boolean => {
    const element = node.nodeType === 1 ? node as Element : node.parentElement;
    return Boolean(element?.closest(".yh-pdf-layer, .yh-pdf-popover"));
  };
  if (own(record.target)) return true;
  const changed = [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)];
  return changed.length > 0 && changed.every(own);
}

function pdfHighlightBackground(color: AnnotationColor): string {
  const colors: Record<AnnotationColor, string> = {
    yellow: "rgba(255, 213, 0, 0.35)",
    orange: "rgba(255, 140, 0, 0.35)",
    pink: "rgba(255, 105, 180, 0.35)",
    green: "rgba(82, 196, 26, 0.35)",
    blue: "rgba(22, 119, 255, 0.35)",
    purple: "rgba(114, 46, 209, 0.35)",
  };

  return colors[color] ?? colors.yellow;
}
