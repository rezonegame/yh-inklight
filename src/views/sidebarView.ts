/**
 * [INPUT]: 依赖 Obsidian ItemView、AnnotationStore 数据与插件主类回调
 * [OUTPUT]: 对外提供 AnnotationSidebarView，移动端引文回跳；将当前文件或全库 annotation 合并为可筛选、可跳转、可导出的总览卡片，并提供打开/确认阅读笔记入口和导出结果提示；编辑与删除保留原始基准，菜单明示删除范围
 * [POS]: 右侧 Leaf 按来源刷新；来源保持、派生卡片缓存、分页与移动抽屉交互，过期异步查询不可回写
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import { associate, conflictingIds } from "../storage/annotationRelations";
import { Component, ItemView, MarkdownRenderer, MarkdownView, Menu, Notice, Platform, setIcon, TFile, WorkspaceLeaf } from "obsidian";

import type OverlayAnnotationsPlugin from "../../main";
import { isReadingNoteSource } from "../readingNotes/readingNoteBinding";
import { deletionChoices, DeletionIntent } from "../storage/annotationDeletion";
import { formatTime } from "../utils/format";
import {
  ANNOTATION_COLORS,
  AnnotationColor,
  AnnotationExportFormat,
  AnnotationSortMode,
  COLOR_LABELS,
  CommentAnnotation,
  EpubCommentAnnotation,
  EpubHighlightAnnotation,
  FileAnnotationDocument,
  HighlightAnnotation,
  PdfCommentAnnotation,
  PdfHighlightAnnotation,
} from "../storage/types";
import {
  legacyNoteTypeForTag,
  legacyTitleForTag,
  resolveAnnotationTag,
  ResolvedAnnotationTag,
} from "../tags/tagDomain";

export const ANNOTATION_SIDEBAR_VIEW = "yh-inklight-sidebar";

type AnnotationKind = "highlight" | "note";
type AnnotationMode = "md" | "pdf" | "epub";
type AnnotationScope = "current" | "all";
type TypeFilter = "all" | "orphaned" | AnnotationKind;
type TagFilter = "__all__" | "__untagged__" | string;

const ALL_TAGS_FILTER = "__all__";
const UNTAGGED_FILTER = "__untagged__";

type SidebarCard =
  | {
      id: string;
      kind: "highlight";
      mode: AnnotationMode;
      sourcePath: string;
      color: AnnotationColor;
      text: string;
      content: string;
      createdAt: string;
      startOffset: number;
      pageNumber: number | null;
      cfiRange?: string;
      chapter?: string;
      orphaned?: boolean;
      isCode: boolean;
      highlight: HighlightAnnotation | PdfHighlightAnnotation | EpubHighlightAnnotation;
      note: CommentAnnotation | PdfCommentAnnotation | EpubCommentAnnotation | null;
    }
  | {
      id: string;
      kind: "note";
      mode: AnnotationMode;
      sourcePath: string;
      color: AnnotationColor;
      text: string;
      content: string;
      createdAt: string;
      startOffset: number;
      pageNumber: number | null;
      cfiRange?: string;
      chapter?: string;
      orphaned?: boolean;
      isCode: boolean;
      highlight: null;
      note: CommentAnnotation | PdfCommentAnnotation | EpubCommentAnnotation;
    };

export class AnnotationSidebarView extends ItemView {
	private filtersOpen = !Platform.isMobile;
  private annotationScope: AnnotationScope = "current";
  private query = "";
  private color: AnnotationColor | "all" = "all";
  private chapter = "";
  private chapterKeys = new Map<string, string>();
  private type: TypeFilter = "all";
  private tag: TagFilter = ALL_TAGS_FILTER;
  private sort: AnnotationSortMode = "document";
  private exportFormat: AnnotationExportFormat = "summary";
  private renderToken = 0;
  private renderTimer: number | null = null;
  private searchTimer: number | null = null;
  private sourcePath: string | null = null;
  private page = 0;
  private readonly pageSize = 40;
  private closed = false;
  private cardComponent: Component | null = null;
  private viewportCleanup: (() => void) | null = null;
  private readonly deleting = new WeakSet<SidebarCard>();
  private readonly cardSources = new WeakMap<SidebarCard, FileAnnotationDocument>();
  private cardCache: { key: string; documents: FileAnnotationDocument[]; cards: SidebarCard[] } | null = null;

  constructor(leaf: WorkspaceLeaf, private readonly plugin: OverlayAnnotationsPlugin) {
    super(leaf);
  }

  getViewType(): string {
    return ANNOTATION_SIDEBAR_VIEW;
  }

  getDisplayText(): string {
    return "墨光批注";
  }

  getIcon(): string {
    return "yh-inklight-icon";
  }

  setSourceFile(file: TFile | null): void {
    if (file && (file.extension === "md" || isReadingNoteSource(file))) {
      if (this.sourcePath !== file.path) { this.page = 0; this.chapter = ""; }
      this.sourcePath = file.path;
    }
  }

  async onOpen(): Promise<void> {
    this.closed = false;
    this.containerEl.addClass("yh-sidebar");
    const viewport = this.containerEl.ownerDocument.defaultView?.visualViewport;
    if (Platform.isMobile && viewport) {
      const resize = () => this.syncViewport();
      viewport.addEventListener("resize", resize);
      viewport.addEventListener("scroll", resize);
      const cleanup = () => { viewport.removeEventListener("resize", resize); viewport.removeEventListener("scroll", resize); };
      this.viewportCleanup = cleanup;
      this.register(cleanup);
    }
    this.registerEvent(this.app.workspace.on("file-open", () => {
      const before = this.sourcePath;
      this.sourceFile();
      if (before !== this.sourcePath) { this.page = 0; void this.render(); }
    }));
    await this.render();
  }

  async onClose(): Promise<void> {
    this.closed = true;
    this.renderToken++;
    if (this.renderTimer !== null) window.clearTimeout(this.renderTimer);
    if (this.searchTimer !== null) window.clearTimeout(this.searchTimer);
    this.renderTimer = this.searchTimer = null;
    this.cardCache = null;
    this.viewportCleanup?.();
    this.viewportCleanup = null;
    if (this.cardComponent) { this.removeChild(this.cardComponent); this.cardComponent = null; }
  }

  private syncViewport(): void {
    if (this.closed || !Platform.isMobile) return;
    const root = (this.containerEl.children[1] ?? this.containerEl) as HTMLElement;
    const viewport = root.ownerDocument.defaultView?.visualViewport;
    if (!viewport) return;
    const available = Math.max(0, viewport.offsetTop + viewport.height - root.getBoundingClientRect().top);
    root.style.setProperty("--yh-ov-available-height", `${available}px`);
    root.toggleClass("is-short", available < 500);
  }

  private sourceFile(): TFile | null {
    const active = this.app.workspace.getActiveFile();
    this.setSourceFile(active);
    const file = this.sourcePath ? this.app.vault.getAbstractFileByPath(this.sourcePath) : null;
    return file instanceof TFile ? file : null;
  }

  private async loadCards(file: TFile | null, token?: number): Promise<{ documents: FileAnnotationDocument[]; cards: SidebarCard[] }> {
    const key = `${this.plugin.store.version}:${this.annotationScope}:${file?.path ?? ""}`;
    if (this.cardCache?.key === key) return this.cardCache;
    const documents = this.annotationScope === "all" ? await this.plugin.store.getIndexedDocuments(() => this.closed || (token !== undefined && this.renderToken !== token)) : file ? [await this.plugin.store.getDocument(file)] : [];
    const result = { key, documents, cards: documents.flatMap(document => this.buildCards(document)) };
    if (!this.closed && (token === undefined || token === this.renderToken) && documents.length <= 64 && result.cards.length <= 2000 && key === `${this.plugin.store.version}:${this.annotationScope}:${this.sourceFile()?.path ?? ""}`) this.cardCache = result;
    return result;
  }

  refreshChapterReview(path: string): void {
    if (this.sourcePath === path && this.annotationScope === "current" && path.toLowerCase().endsWith(".epub")) {
      this.requestRender();
    }
  }

  refreshSource(path?: string): void {
    if (path && this.annotationScope === "current" && path !== this.sourcePath) return;
    this.cardCache = null;
    this.requestRender();
  }

  requestRender(): void {
    if (this.closed) return;
    if (this.renderTimer !== null) {
      window.clearTimeout(this.renderTimer);
    }
    this.renderTimer = window.setTimeout(() => {
      this.renderTimer = null;
      void this.refreshList();
    }, 0);
  }

  async render(): Promise<void> {
    if (this.closed) return;
    const token = ++this.renderToken;
    const container = this.containerEl.children[1] ?? this.containerEl;
    const file = this.sourceFile();
    const { documents, cards: rawCards } = await this.loadCards(file, token);
    if (token !== this.renderToken || this.closed || this.sourceFile()?.path !== file?.path) return;
    if (this.searchTimer !== null) { window.clearTimeout(this.searchTimer); this.searchTimer = null; }
    if (this.cardComponent) { this.removeChild(this.cardComponent); this.cardComponent = null; }
    container.empty();
    container.addClass("yh-overview");
    (container as HTMLElement).dataset.sourcePath = file?.path ?? "";

    this.renderHeader(container, file);
    container.toggleClass("yh-touch", Platform.isMobile);
    if (file && this.annotationScope === "current") container.createDiv({ cls: "yh-ov-source-context", text: file.name, attr: { title: file.path } });

    if (this.annotationScope === "current" && !file) {
      this.renderControls(container, []);
      container.createDiv({ cls: "yh-empty", text: "请先打开库内的 Markdown、PDF 或电子书。" });
      this.renderExportFooter(container, null);
      return;
    }

    this.renderControls(container, rawCards);
    const cards = this.filterCards(rawCards);
    const highlightCount = rawCards.filter((card) => card.kind === "highlight" && !card.orphaned).length;
    const noteCount = rawCards.filter((card) => card.note && !card.orphaned).length;
    const scopeLabel = this.annotationScope === "all" ? `${documents.length} 个文件${this.plugin.store.skippedSources ? ` · 跳过 ${this.plugin.store.skippedSources}` : ""}` : "当前文件";
    container.createDiv({ cls: "yh-ov-count", text: `${scopeLabel} · ${highlightCount} 高亮 · ${noteCount} 笔记 · ${this.chapter ? "章节内 " : "筛选 "}${cards.length}` });

    const list = container.createDiv({ cls: "yh-ov-list" });
    this.renderPage(list, cards);

    this.renderExportFooter(container, this.annotationScope === "current" ? file : null);
    this.syncViewport();
  }

  /**
   * 只刷新卡片列表（不重建搜索框等控件），用于搜索输入时保持焦点。
   */
  private async refreshList(): Promise<void> {
    if (this.closed) return;
    const root = this.containerEl.children[1] ?? this.containerEl;
    const list = root.querySelector<HTMLElement>(".yh-ov-list");
    if (!list) {
      await this.render();
      return;
    }
    const file = this.sourceFile();
    if ((root as HTMLElement).dataset.sourcePath !== (file?.path ?? "")) { this.page = 0; await this.render(); return; }
    if (this.annotationScope === "current" && !file) {
      await this.render();
      return;
    }
    const token = ++this.renderToken;
    const { documents, cards: rawCards } = await this.loadCards(file, token);
    if (this.closed || token !== this.renderToken || this.sourceFile()?.path !== file?.path) return;
    const tagSelect = root.querySelector<HTMLSelectElement>(".yh-ov-tag-filter");
    if (tagSelect) this.updateTagOptions(tagSelect, rawCards);
    this.updateChapterOptions(root, rawCards);
    const cards = this.filterCards(rawCards);

    const scrollTop = list.scrollTop;
    this.renderPage(list, cards);
    list.scrollTop = scrollTop;

    const countEl = root.querySelector<HTMLElement>(".yh-ov-count");
    if (countEl) {
      const highlightCount = rawCards.filter((card) => card.kind === "highlight" && !card.orphaned).length;
      const noteCount = rawCards.filter((card) => card.note && !card.orphaned).length;
      const scopeLabel = this.annotationScope === "all" ? `${documents.length} 个文件${this.plugin.store.skippedSources ? ` · 跳过 ${this.plugin.store.skippedSources}` : ""}` : "当前文件";
      countEl.textContent = `${scopeLabel} · ${highlightCount} 高亮 · ${noteCount} 笔记 · ${this.chapter ? "章节内 " : "筛选 "}${cards.length}`;
    }
  }

  private renderPage(list: HTMLElement, cards: SidebarCard[]): void {
    if (this.cardComponent) this.removeChild(this.cardComponent);
    this.cardComponent = this.addChild(new Component());
    this.page = Math.min(this.page, Math.max(0, Math.ceil(cards.length / this.pageSize) - 1));
    list.empty();
    for (const card of cards.slice(this.page * this.pageSize, (this.page + 1) * this.pageSize)) this.renderCard(list, card);
    if (!cards.length) {
      const filtered = this.query || this.chapter || this.type !== "all" || this.color !== "all" || this.tag !== ALL_TAGS_FILTER;
      const empty = list.createDiv({ cls: "yh-empty", text: filtered ? "没有匹配的批注" : "暂无批注" });
      if (filtered) empty.createEl("button", { text: "清空筛选" }).onclick = () => {
        this.query = this.chapter = "";
        this.color = this.type = "all";
        this.tag = ALL_TAGS_FILTER;
        this.page = 0;
        void this.render();
      };
    }
    const root = list.parentElement!;
    let pager = root.querySelector<HTMLElement>(".yh-ov-pagination");
    if (!pager) { pager = root.createDiv({ cls: "yh-ov-pagination" }); list.after(pager); }
    pager.empty();
    pager.hidden = cards.length <= this.pageSize;
    const previous = pager.createEl("button", { cls: "yh-icon-btn", attr: { type: "button", title: "上一页批注", "aria-label": "上一页批注" } });
    setIcon(previous, "chevron-left");
    previous.disabled = this.page === 0;
    pager.createSpan({ text: `${cards.length ? this.page * this.pageSize + 1 : 0}–${Math.min(cards.length, (this.page + 1) * this.pageSize)} / ${cards.length}`, attr: { "aria-live": "polite" } });
    const next = pager.createEl("button", { cls: "yh-icon-btn", attr: { type: "button", title: "下一页批注", "aria-label": "下一页批注" } });
    setIcon(next, "chevron-right");
    next.disabled = (this.page + 1) * this.pageSize >= cards.length;
    previous.onclick = () => { this.page--; this.renderPage(list, cards); list.scrollTop = 0; };
    next.onclick = () => { this.page++; this.renderPage(list, cards); list.scrollTop = 0; };
  }

  private buildCards(document: FileAnnotationDocument): SidebarCard[] {
    const conflicts = conflictingIds(document);
    const md = associate(document.highlights, document.comments, conflicts);
    const pdf = associate(document.pdfHighlights, document.pdfComments, conflicts);
    const epub = associate(document.epubHighlights, document.epubComments, conflicts);
    const cards: SidebarCard[] = [];

    for (const highlight of document.highlights) {
      const note = md.primary.get(highlight.id) ?? null;
      cards.push({
        id: highlight.id,
        kind: "highlight",
        mode: "md",
        sourcePath: document.filePath,
        color: highlight.color,
        text: highlight.anchor.selectedText,
        content: note?.content ?? "",
        createdAt: highlight.createdAt,
        startOffset: highlight.anchor.startOffset,
        pageNumber: null,
        orphaned: highlight.orphaned || note?.orphaned,
        isCode: isCodeAnchor(highlight.anchor),
        highlight,
        note,
      });
    }

    for (const highlight of document.pdfHighlights) {
      const note = pdf.primary.get(highlight.id) ?? null;
      cards.push({
        id: highlight.id,
        kind: "highlight",
        mode: "pdf",
        sourcePath: document.filePath,
        color: highlight.color,
        text: highlight.anchor.selectedText,
        content: note?.content ?? "",
        createdAt: highlight.createdAt,
        startOffset: Number.MAX_SAFE_INTEGER,
        pageNumber: highlight.anchor.pageNumber,
        orphaned: highlight.orphaned || note?.orphaned,
        isCode: false,
        highlight,
        note,
      });
    }

    for (const highlight of document.epubHighlights) {
      const note = epub.primary.get(highlight.id) ?? null;
      cards.push({
        id: highlight.id,
        kind: "highlight",
        mode: "epub",
        sourcePath: document.filePath,
        color: highlight.color,
        text: highlight.anchor.selectedText,
        content: note?.note ?? "",
        createdAt: highlight.createdAt,
        startOffset: Number.MAX_SAFE_INTEGER,
        pageNumber: null,
        cfiRange: highlight.anchor.cfiRange,
        chapter: highlight.anchor.chapter,
        orphaned: highlight.orphaned || note?.orphaned,
        isCode: false,
        highlight,
        note,
      });
    }

    for (const note of md.remaining) {
      cards.push({
        id: note.id,
        kind: "note",
        mode: "md",
        sourcePath: document.filePath,
        color: note.color,
        text: note.anchor.selectedText,
        content: note.content,
        createdAt: note.createdAt,
        startOffset: note.anchor.startOffset,
        pageNumber: null,
        orphaned: note.orphaned,
        isCode: isCodeAnchor(note.anchor),
        highlight: null,
        note,
      });
    }

    for (const note of pdf.remaining) {
      cards.push({
        id: note.id,
        kind: "note",
        mode: "pdf",
        sourcePath: document.filePath,
        color: note.color,
        text: note.anchor.selectedText,
        content: note.content,
        createdAt: note.createdAt,
        startOffset: Number.MAX_SAFE_INTEGER,
        pageNumber: note.anchor.pageNumber,
        orphaned: note.orphaned,
        isCode: false,
        highlight: null,
        note,
      });
    }

    for (const note of epub.remaining) {
      cards.push({
        id: note.id,
        kind: "note",
        mode: "epub",
        sourcePath: document.filePath,
        color: note.color,
        text: note.anchor.selectedText,
        content: note.note,
        createdAt: note.createdAt,
        startOffset: Number.MAX_SAFE_INTEGER,
        pageNumber: null,
        cfiRange: note.anchor.cfiRange,
        chapter: note.anchor.chapter,
        orphaned: note.orphaned,
        isCode: false,
        highlight: null,
        note,
      });
    }

    for (const card of cards) this.cardSources.set(card, document);
    return cards;
  }

  private renderHeader(container: Element, file: TFile | null): void {
    const header = container.createDiv({ cls: "yh-ov-head" });
    header.createSpan({ cls: "yh-ov-title", text: "墨光批注" });
    const actions = header.createDiv({ cls: "yh-ov-head-actions" });

    if (file && isReadingNoteSource(file)) {
      const notebook = actions.createEl("button", { cls: "yh-icon-btn", attr: { title: "打开阅读笔记", "aria-label": "打开阅读笔记" } });
      setIcon(notebook, "book-open");
      notebook.onclick = () => { void this.plugin.openCurrentReadingNote(file); };
      const fileMenu = actions.createEl("button", {
        cls: "yh-icon-btn",
        attr: { type: "button", title: "当前文件", "aria-label": "当前文件菜单" },
      });
      setIcon(fileMenu, "more-vertical");
      fileMenu.addEventListener("click", (event) => {
        const menu = new Menu();
        menu.addItem((item) => item
          .setTitle("确认当前阅读笔记绑定")
          .setIcon("link")
          .onClick(() => { void this.plugin.confirmCurrentReadingNoteBinding(file); }));
        menu.showAtMouseEvent(event);
      });
    }

    const refresh = actions.createEl("button", {
      cls: "yh-icon-btn yh-ov-refresh",
      attr: { type: "button", title: "Refresh", "aria-label": "Refresh annotations" },
    });
    setIcon(refresh, "refresh-cw");
    refresh.addEventListener("click", () => {
      this.cardCache = null;
      void this.refreshList().catch(() => new Notice("无法刷新批注，请核对来源及备份。"));
    });

    const close = actions.createEl("button", {
      cls: "yh-icon-btn yh-ov-close",
      attr: { type: "button", title: "Close panel", "aria-label": "Close panel" },
    });
    setIcon(close, "x");
    close.addEventListener("click", () => {
      if (Platform.isMobile) this.app.workspace.rightSplit.collapse();
      else void this.leaf.detach();
    });
  }

  private renderControls(container: Element, cards: SidebarCard[]): void {
    const searchRow = container.createDiv({ cls: "yh-ov-search-row" });
    const search = searchRow.createEl("input", {
      cls: "yh-ov-search",
      attr: { type: "search", placeholder: "搜索批注...", "aria-label": "搜索批注" },
    });
    search.value = this.query;
    search.addEventListener("input", () => {
      this.query = search.value;
      this.page = 0;
      if (this.searchTimer !== null) {
        window.clearTimeout(this.searchTimer);
      }
      this.searchTimer = window.setTimeout(() => {
        this.searchTimer = null;
        void this.refreshList();
      }, 200);
    });

    const scope = searchRow.createEl("select", { cls: "yh-filter-select", attr: { "aria-label": "批注范围" } });
    scope.createEl("option", { text: "当前文件", value: "current" });
    scope.createEl("option", { text: "全库", value: "all" });
    scope.value = this.annotationScope;
    scope.addEventListener("change", async () => {
      this.annotationScope = scope.value as AnnotationScope;
      this.page = 0;
      await this.render();
    });

    const tag = searchRow.createEl("select", { cls: "yh-filter-select yh-ov-tag-filter", attr: { title: "按标签筛选", "aria-label": "按标签筛选" } });
    this.updateTagOptions(tag, cards);
    tag.addEventListener("change", async () => {
      this.tag = tag.value;
      this.page = 0;
      await this.refreshList();
    });

    const filterButton = searchRow.createEl("button", {
      cls: "yh-icon-btn",
      attr: { type: "button", title: "筛选", "aria-label": "展开或收起筛选" },
    });
    setIcon(filterButton, "filter");
    filterButton.toggleClass("is-active", this.filtersOpen || !!this.chapter);
    filterButton.setAttribute("aria-expanded", String(this.filtersOpen));

    const filterRow = container.createDiv({ cls: "yh-ov-filter-row" });
    filterRow.toggleClass("is-open", this.filtersOpen);
    container.toggleClass("has-filters", this.filtersOpen);
    filterButton.addEventListener("click", () => {
      this.filtersOpen = !this.filtersOpen;
      filterRow.toggleClass("is-open", this.filtersOpen);
      container.toggleClass("has-filters", this.filtersOpen);
      filterButton.toggleClass("is-active", this.filtersOpen || !!this.chapter);
      filterButton.setAttribute("aria-expanded", String(this.filtersOpen));
    });
    const color = filterRow.createEl("select", { cls: "yh-filter-select" });
    color.createEl("option", { text: "全部颜色", value: "all" });
    for (const item of ANNOTATION_COLORS) {
      color.createEl("option", { text: COLOR_LABELS[item], value: item });
    }
    color.value = this.color;
    color.addEventListener("change", async () => {
      this.color = color.value as AnnotationColor | "all";
      this.page = 0;
      await this.refreshList();
    });

    const type = filterRow.createEl("select", { cls: "yh-filter-select", attr: { "aria-label": "批注类型" } });
    type.createEl("option", { text: "全部类型", value: "all" });
    type.createEl("option", { text: "高亮", value: "highlight" });
    type.createEl("option", { text: "笔记", value: "note" });
    type.createEl("option", { text: "已失联", value: "orphaned" });
    type.value = this.type;
    type.addEventListener("change", async () => {
      this.type = type.value as TypeFilter;
      this.page = 0;
      await this.refreshList();
    });

    const sort = filterRow.createEl("select", { cls: "yh-filter-select" });
    const sortOptions = { document: "文档顺序", newest: "最新优先", oldest: "最早优先" } as const;
    for (const item of ["document", "newest", "oldest"] as const) {
      sort.createEl("option", { text: sortOptions[item], value: item });
    }
    sort.value = this.sort;
    sort.addEventListener("change", async () => {
      this.sort = sort.value as AnnotationSortMode;
      this.page = 0;
      await this.refreshList();
    });

    const exportFormat = filterRow.createEl("select", { cls: "yh-filter-select" });
    exportFormat.createEl("option", { text: "默认摘要", value: "summary" });
    exportFormat.createEl("option", { text: "按颜色分组", value: "by-color" });
    exportFormat.createEl("option", { text: "只导出笔记", value: "notes-only" });
    this.updateChapterOptions(container, cards);
    const health = filterRow.createEl("button", { cls: "yh-health-action", text: "批注健康检查", attr: { type: "button" } });
    health.onclick = () => this.plugin.showAnnotationHealth();
    exportFormat.value = this.exportFormat;
    exportFormat.addEventListener("change", async () => {
      this.exportFormat = exportFormat.value as AnnotationExportFormat;
      await this.render();
    });
  }

  private updateChapterOptions(root: Element, cards: SidebarCard[]): void {
    const source = this.sourcePath;
    let select = root.querySelector<HTMLSelectElement>(".yh-review-chapter");
    this.chapterKeys.clear();
    if (this.annotationScope !== "current" || !source?.toLowerCase().endsWith(".epub")) {
      this.chapter = "";
      select?.remove();
      return;
    }
    const reader = this.plugin.chapterReader(source);
    const counts = new Map<string, { label: string; count: number }>();
    for (const card of cards) {
      if (card.mode !== "epub") continue;
      const section = reader?.reviewChapter(card.cfiRange ?? "");
      const key = section?.key ?? "";
      this.chapterKeys.set(card.id, key);
      const group = counts.get(key) ?? { label: section?.label ?? "未定位", count: 0 };
      group.count++;
      counts.set(key, group);
    }
    if (!select) {
      select = root.querySelector<HTMLElement>(".yh-ov-filter-row")!.createEl("select", { cls: "yh-filter-select yh-review-chapter", attr: { "aria-label": "章节回顾" } });
      select.addEventListener("change", () => {
        this.chapter = select!.value;
        root.querySelector(".yh-ov-search-row button")?.toggleClass("is-active", !!this.chapter || this.filtersOpen);
        this.page = 0;
        void this.refreshList();
      });
    }
    const options = [["", "全部章节（" + this.chapterKeys.size + "）"]];
    for (const [key, group] of [...counts].sort((a,b) => a[1].label.localeCompare(b[1].label, "zh", { numeric: true }))) {
      options.push(["chapter:" + key, group.label + "（" + group.count + "）"]);
    }
    if (this.chapter && !options.some(([key]) => key === this.chapter)) options.push([this.chapter, "当前章节（0）"]);
    const signature = JSON.stringify(options);
    if (select.dataset.options !== signature) {
      select.empty();
      for (const [value, text] of options) select.createEl("option", { value, text });
      select.dataset.options = signature;
    }
    select.value = this.chapter;
  }

  private updateTagOptions(select: HTMLSelectElement, cards: SidebarCard[]): void {
    const tags = this.availableTags(cards);
    if (this.tag !== ALL_TAGS_FILTER && this.tag !== UNTAGGED_FILTER && !tags.some(tag => tag.id === this.tag)) this.tag = ALL_TAGS_FILTER;
    const options = [{ id: ALL_TAGS_FILTER, name: "全部标签" }, { id: UNTAGGED_FILTER, name: "未分类" }, ...tags.map(tag => ({ id: tag.id, name: `${tag.name}${tag.unavailable ? "（已停用）" : ""}` }))];
    if (Array.from(select.options).map(option => `${option.value}:${option.text}`).join("|") !== options.map(option => `${option.id}:${option.name}`).join("|")) {
      select.empty();
      for (const option of options) select.createEl("option", { value: option.id, text: option.name });
    }
    select.value = this.tag;
  }

  private renderCard(list: Element, cardData: SidebarCard): void {
    const file = this.fileForCard(cardData);
    const card = list.createDiv({
      cls: `yh-ov-card yh-ov-card--${cardData.color}`,
      attr: this.cardAttributes(cardData),
    });
    card.toggleClass("is-orphaned", !!cardData.orphaned);

    const head = card.createDiv({ cls: "yh-ov-card-head" });
    head.createSpan({ cls: `yh-ov-label yh-label--${cardData.color}`, text: COLOR_LABELS[cardData.color] });
    const location = head.createEl("button", { cls: "yh-ov-location", text: cardData.mode === "epub"
      ? cardData.chapter?.trim() || "EPUB" : cardData.pageNumber ? "第 " + cardData.pageNumber + " 页" : "Markdown" });
    location.disabled = !file;
    if (cardData.orphaned) head.createSpan({ cls: "yh-health-warning", text: "已失联" });
    const resolvedTag = this.cardTag(cardData);
    const tag = head.createSpan({ cls: "yh-ov-tag", text: resolvedTag?.name ?? "未分类" });
    if (resolvedTag) {
      tag.dataset.tagId = resolvedTag.id;
      if (resolvedTag.unavailable) {
        tag.addClass("is-unavailable");
      }
      tag.empty();
      const icon = tag.createSpan({ cls: "yh-ov-tag-icon" });
      setIcon(icon, resolvedTag.icon);
      tag.createSpan({ text: resolvedTag.name });
    }
    head.createSpan({ cls: "yh-ov-time", text: formatTime(cardData.createdAt) });

    const quote = card.createDiv({ cls: "yh-ov-quote" });
    quote.textContent = cardData.text;
    quote.toggleClass("is-code", cardData.isCode || isCodeLikeText(cardData.text));
    this.addExpandToggle(quote, card);
    if (cardData.content) {
      const content = card.createDiv({ cls: "yh-ov-content" });
      void MarkdownRenderer.render(this.app, cardData.content, content, cardData.sourcePath, this.cardComponent ?? this).then(() => {
        this.addExpandToggle(content, card);
      });
    }

    if (this.annotationScope === "all") card.createDiv({ cls: "yh-ov-source", text: cardData.sourcePath });

    const actions = card.createDiv({ cls: "yh-ov-actions" });
    if (cardData.note) {
      const edit = actions.createEl("button", {
        cls: "yh-ov-btn yh-ov-btn--icon",
        attr: { type: "button", title: "编辑笔记", "data-action": "edit-note" },
      });
      setIcon(edit, "pencil");
      edit.disabled = !file;
      edit.addEventListener("click", () => {
        if (file) {
          this.openInlineEditor(card, file, cardData, cardData.content);
        }
      });
    } else if (cardData.highlight) {
      const addNote = actions.createEl("button", {
        cls: "yh-ov-btn",
        text: "添加笔记",
        attr: { type: "button", "data-action": "add-note" },
      });
      addNote.disabled = !file;
      addNote.addEventListener("click", () => {
        if (file) {
          addNote.addClass("hidden");
          this.openInlineEditor(card, file, cardData, "");
        }
      });
    }

    const jump = actions.createEl("button", {
      cls: "yh-ov-btn",
      text: "跳转",
      attr: { type: "button", "data-action": "jump" },
    });
    const repair = cardData.mode === "md" && cardData.orphaned;
    if (repair) jump.setText("重新定位");
    jump.disabled = !file;
    jump.addEventListener("click", () => {
      if (file) {
        if (repair) {
          this.plugin.repair.start(file, cardData.id);
          if (Platform.isMobile) this.app.workspace.rightSplit.collapse();
          return;
        }
        this.jumpTo(file, cardData.startOffset, cardData.pageNumber, cardData.mode, cardData.cfiRange);
      }
    });

    location.onclick = () => jump.click();
    if (repair) location.setText("重新定位");
    if (!cardData.text) quote.hidden = true;
    if (file && cardData.text) {
      quote.tabIndex = 0;
      quote.setAttribute("role", "button");
      quote.setAttribute("title", jump.textContent ?? "跳转");
      let press: PointerEvent | null = null;
      quote.onpointerdown = event => { press = event; };
      quote.onpointercancel = () => { press = null; };
      quote.onkeydown = event => {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); jump.click(); }
      };
      quote.onclick = event => {
        if (event.target !== quote || quote.ownerDocument.getSelection()?.isCollapsed === false) return;
        if (event.detail && (!press || event.timeStamp - press.timeStamp > 450 ||
          Math.hypot(event.clientX - press.clientX, event.clientY - press.clientY) > 8)) return;
        jump.click();
      };
    }
    const more = (Platform.isMobile ? head : actions).createEl("button", {
      cls: "yh-ov-btn yh-ov-btn--icon",
      attr: { type: "button", title: "More annotation actions", "aria-label": "More annotation actions" },
    });
    setIcon(more, "ellipsis");
    more.disabled = !file;
    const show = (position: MouseEvent | {x:number;y:number}) => {
      if (file) this.openCardMenu(file, cardData, position, actions, more);
    };
    more.addEventListener("click", () => {
      if (file) {
        const rect = more.getBoundingClientRect();
        show({ x: rect.right, y: rect.bottom });
      }
    });
    card.addEventListener("contextmenu", (event) => {
      if (!file) {
        return;
      }
      if (event.target === quote && (Platform.isMobile || !quote.ownerDocument.getSelection()?.isCollapsed)) return;
      event.preventDefault();
      show(event);
    });

    const edit = card.createDiv({ cls: "yh-ov-edit hidden" });
    const tagSelect = edit.createEl("select", { cls: "yh-ov-tag-select", attr: { "aria-label": "笔记标签" } });
    tagSelect.addClass("hidden");
    const textarea = edit.createEl("textarea", {
      cls: "yh-ov-textarea",
      attr: { placeholder: "写下你的想法..." },
    });
    const editActions = edit.createDiv({ cls: "yh-ov-edit-actions" });
    editActions.createEl("button", { cls: "yh-ov-save", text: "保存", attr: { type: "button" } });
    editActions.createEl("button", { cls: "yh-ov-cancel", text: "取消", attr: { type: "button" } });
  }

  private cardAttributes(card: SidebarCard): Record<string, string> {
    const attrs: Record<string, string> = { "data-id": card.id, "data-source-path": card.sourcePath };
    if (card.highlight) {
      attrs["data-highlight-id"] = card.highlight.id;
    }
    if (card.note) {
      attrs["data-note-id"] = card.note.id;
    }
    return attrs;
  }

  private availableTags(cards: SidebarCard[]): ResolvedAnnotationTag[] {
    const tags = new Map<string, ResolvedAnnotationTag>();
    for (const definition of this.plugin.settings.annotationTags) {
      if (definition.enabled) {
        tags.set(definition.id, { ...definition, unavailable: false });
      }
    }
    for (const card of cards) {
      const tag = this.cardTag(card);
      if (tag) {
        tags.set(tag.id, tag);
      }
    }
    return [...tags.values()].sort((left, right) => {
      const leftOrder = this.plugin.settings.annotationTags.findIndex((tag) => tag.id === left.id);
      const rightOrder = this.plugin.settings.annotationTags.findIndex((tag) => tag.id === right.id);
      return (leftOrder < 0 ? Number.MAX_SAFE_INTEGER : leftOrder) - (rightOrder < 0 ? Number.MAX_SAFE_INTEGER : rightOrder) || left.name.localeCompare(right.name);
    });
  }

  private openCardMenu(file: TFile, card: SidebarCard, position: MouseEvent | { x: number; y: number }, actions: HTMLElement, trigger: HTMLElement): void {
    const menu = new Menu();
    menu.onHide?.(() => trigger.focus({ preventScroll: true }));
    if (Platform.isMobile) {
      const jump = actions.querySelector<HTMLButtonElement>('[data-action="jump"]');
      menu.addItem(item => item.setTitle(jump?.textContent ?? "跳转").setIcon("locate").onClick(() => jump?.click()));
      menu.addItem(item => item.setTitle(card.note ? "编辑笔记" : "添加笔记").setIcon("pencil").onClick(() =>
        actions.querySelector<HTMLButtonElement>('[data-action="add-note"],[data-action="edit-note"]')?.click()));
    }
    const targetId = card.highlight?.id ?? card.note?.id ?? card.id;
    menu.addItem((item) => {
      item.setTitle("Copy annotation link").setIcon("link").onClick(() => {
        void this.plugin.copyAnnotationLink(card.sourcePath, targetId);
      });
    });
    const labels = { pair: "删除高亮和关联批注", highlight: "仅删除高亮", note: "仅删除此条批注" };
    const source = this.cardSources.get(card);
    try {
      const choices = source ? deletionChoices(source, card.mode, card.highlight?.id ?? null, card.note?.id ?? null) : [];
      for (const intent of choices) {
        menu.addItem(item => item.setTitle(labels[intent.scope]).setIcon("trash-2").onClick(() => {
          void this.deleteCard(file, card, intent);
        }));
      }
      if (!choices.length) new Notice("关联关系不明确，请刷新并核对批注。");
    } catch {
      new Notice("批注编号或关联异常，已停止删除。请刷新核对。");
    }
    if (position instanceof MouseEvent) {
      menu.showAtMouseEvent(position);
    } else {
      menu.showAtPosition(position);
    }
  }

  private openInlineEditor(card: HTMLElement, file: TFile, cardData: SidebarCard, initialValue: string): void {
    const edit = card.querySelector<HTMLElement>(".yh-ov-edit");
    const tagSelect = card.querySelector<HTMLSelectElement>(".yh-ov-tag-select");
    const textarea = card.querySelector<HTMLTextAreaElement>(".yh-ov-textarea");
    const save = card.querySelector<HTMLButtonElement>(".yh-ov-save");
    const cancel = card.querySelector<HTMLButtonElement>(".yh-ov-cancel");
    const addNote = card.querySelector<HTMLElement>('[data-action="add-note"]');
    if (!edit || !textarea || !save || !cancel || !tagSelect) {
      return;
    }

    tagSelect.empty();
    const currentTag = this.cardTag(cardData);
    const selectableTags = this.plugin.settings.annotationTags.filter((tag) => tag.enabled || tag.id === currentTag?.id);
    for (const tag of selectableTags) {
      const suffix = tag.enabled ? "" : "（已停用）";
      tagSelect.createEl("option", { text: `${tag.name}${suffix}`, value: tag.id });
    }
    tagSelect.value = currentTag?.id && selectableTags.some((tag) => tag.id === currentTag.id)
      ? currentTag.id
      : selectableTags[0]?.id ?? "";
    tagSelect.toggleClass("hidden", selectableTags.length === 0);
    textarea.value = initialValue;
    edit.removeClass("hidden");
    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);

    const saveContent = async (): Promise<void> => {
      await this.saveCardContent(file, cardData, textarea.value, tagSelect.value);
      await this.plugin.refreshAnnotations(file);
    };

    save.onclick = () => {
      void saveContent();
    };
    cancel.onclick = () => {
      textarea.value = initialValue;
      edit.addClass("hidden");
      addNote?.removeClass("hidden");
    };
    textarea.onkeydown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        void saveContent();
      }
      if (event.key === "Escape") {
        textarea.value = initialValue;
        edit.addClass("hidden");
        addNote?.removeClass("hidden");
      }
    };
  }

  private addExpandToggle(contentEl: HTMLElement, wrapperEl: HTMLElement): void {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const lineHeight = parseFloat(getComputedStyle(contentEl).lineHeight);
        const threshold = lineHeight * 3 + 10;
        if (contentEl.scrollHeight <= threshold + 2) {
          return;
        }

        const button = document.createElement("span");
        button.className = "yh-ov-expand-btn";
        button.textContent = "展开";
        button.tabIndex = 0;
        button.setAttribute("role", "button");
        contentEl.insertAdjacentElement("afterend", button);
        const toggle = (): void => {
          const expanded = contentEl.hasClass("expanded");
          contentEl.toggleClass("expanded", !expanded);
          button.setText(expanded ? "展开" : "收起");
        };
        button.addEventListener("click", toggle);
        button.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            toggle();
          }
        });
      });
    });
  }

  private async saveCardContent(file: TFile, card: SidebarCard, content: string, tagId: string): Promise<void> {
    const tag = this.plugin.settings.annotationTags.find((item) => item.id === tagId);
    const tagFields = tag
      ? { tagId: tag.id, tagLabelSnapshot: tag.name }
      : {};
    if (card.note && card.mode === "pdf") {
      await this.plugin.store.updatePdfComment(file, {
        ...(card.note as PdfCommentAnnotation),
        content,
        ...tagFields,
        title: tag ? legacyTitleForTag(tag.id) ?? (card.note as PdfCommentAnnotation).title : (card.note as PdfCommentAnnotation).title,
        updatedAt: new Date().toISOString(),
      }, card.note as PdfCommentAnnotation);
      return;
    }

    if (card.note && card.mode === "md") {
      await this.plugin.store.updateComment(file, {
        ...(card.note as CommentAnnotation),
        content,
        ...tagFields,
        title: tag ? legacyTitleForTag(tag.id) ?? (card.note as CommentAnnotation).title : (card.note as CommentAnnotation).title,
        updatedAt: new Date().toISOString(),
      }, card.note as CommentAnnotation);
      return;
    }

    if (card.note && card.mode === "epub") {
      await this.plugin.store.updateEpubComment(file, {
        ...(card.note as EpubCommentAnnotation),
        note: content,
        ...tagFields,
        noteType: tag ? legacyNoteTypeForTag(tag.id) ?? (card.note as EpubCommentAnnotation).noteType : (card.note as EpubCommentAnnotation).noteType,
        updatedAt: new Date().toISOString(),
      }, card.note as EpubCommentAnnotation);
      return;
    }

    if (card.highlight && card.mode === "pdf") {
      const now = new Date().toISOString();
      const highlight = card.highlight as PdfHighlightAnnotation;
      await this.plugin.store.addPdfComment(file, {
        id: crypto.randomUUID(),
        highlightId: highlight.id,
        anchor: highlight.anchor,
        content,
        ...tagFields,
        title: tag ? legacyTitleForTag(tag.id) : undefined,
        color: highlight.color,
        position: { offsetX: 20, offsetY: 0 },
        collapsed: false,
        author: this.plugin.settings.defaultAuthor,
        createdAt: now,
        updatedAt: now,
        replies: [],
        resolved: false,
      });
      return;
    }

    if (card.highlight && card.mode === "md") {
      const now = new Date().toISOString();
      const highlight = card.highlight as HighlightAnnotation;
      await this.plugin.store.addComment(file, {
        id: crypto.randomUUID(),
        highlightId: highlight.id,
        anchor: highlight.anchor,
        content,
        ...tagFields,
        title: tag ? legacyTitleForTag(tag.id) : undefined,
        color: highlight.color,
        position: { offsetX: 20, offsetY: 0 },
        collapsed: false,
        author: this.plugin.settings.defaultAuthor,
        createdAt: now,
        updatedAt: now,
        replies: [],
        resolved: false,
      });
      return;
    }

    if (card.highlight && card.mode === "epub") {
      const now = new Date().toISOString();
      const highlight = card.highlight as EpubHighlightAnnotation;
      await this.plugin.store.addEpubComment(file, {
        id: crypto.randomUUID(),
        type: "epub-comment",
        color: highlight.color,
        style: highlight.style,
        anchor: highlight.anchor,
        note: content,
        ...tagFields,
        noteType: tag ? legacyNoteTypeForTag(tag.id) : undefined,
        createdAt: now,
        collapsed: false,
        author: this.plugin.settings.defaultAuthor,
        updatedAt: now,
        replies: [],
        resolved: false,
      });
    }
  }

  private async deleteCard(file: TFile, card: SidebarCard, intent: DeletionIntent): Promise<void> {
    if (this.closed || this.deleting.has(card)) return;
    this.deleting.add(card);
    let committed = false;
    try {
      await this.plugin.store.deleteSelection(file, intent);
      committed = true;
      await this.plugin.refreshAnnotations(file);
    } catch (error) {
      this.cardCache = null;
      console.error("yh-inklight: card deletion or refresh failed", error);
      if (committed) new Notice("删除已保存，但界面刷新失败，请重新打开批注侧栏。");
      else if (this.fileForCard(card) !== file || file.path !== intent.path) new Notice("来源已变化，请刷新核对。");
    } finally {
      this.deleting.delete(card);
    }
  }

  private fileForCard(card: SidebarCard): TFile | null {
    const file = this.app.vault.getAbstractFileByPath(card.sourcePath);
    return file instanceof TFile ? file : null;
  }

  private filterCards(cards: SidebarCard[]): SidebarCard[] {
    return cards
      .filter(card => !this.chapter || (card.mode === "epub" && this.chapter === "chapter:" + this.chapterKeys.get(card.id)))
      .filter((card) => this.color === "all" || card.color === this.color)
      .filter((card) => {
        if (this.type === "orphaned") return !!card.orphaned;
        if (this.type === "all") {
          return true;
        }
        if (this.type === "highlight") {
          return card.kind === "highlight";
        }
        return Boolean(card.note);
      })
      .filter((card) => {
        if (this.tag === ALL_TAGS_FILTER) {
          return true;
        }
        const tag = this.cardTag(card);
        if (this.tag === UNTAGGED_FILTER) {
          return tag === null;
        }
        return tag?.id === this.tag;
      })
      .filter((card) => {
        if (!this.query) return true;
        const haystack = `${card.sourcePath} ${card.text} ${card.content}`.toLowerCase();
        return haystack.includes(this.query.toLowerCase());
      })
      .sort((a, b) => {
        if (this.sort === "newest") {
          return this.cardUpdatedAt(b).localeCompare(this.cardUpdatedAt(a));
        }
        if (this.sort === "oldest") {
          return this.cardUpdatedAt(a).localeCompare(this.cardUpdatedAt(b));
        }
        return a.sourcePath.localeCompare(b.sourcePath) || (a.pageNumber ?? 0) - (b.pageNumber ?? 0) || a.startOffset - b.startOffset;
      });
  }

  private cardUpdatedAt(card: SidebarCard): string {
    return card.note?.updatedAt ?? card.createdAt;
  }

  private cardTag(card: SidebarCard): ResolvedAnnotationTag | null {
    const note = card.note;
    if (!note) {
      return null;
    }
    return resolveAnnotationTag(this.plugin.settings.annotationTags, {
      tagId: note.tagId,
      tagLabelSnapshot: note.tagLabelSnapshot,
      title: "title" in note ? note.title : undefined,
      noteType: "noteType" in note ? note.noteType : undefined,
    });
  }

  private renderExportFooter(container: Element, file: TFile | null): void {
    const footer = container.createDiv({ cls: "yh-ov-foot" });
    const exportButton = footer.createEl("button", { cls: "yh-export-btn", text: "↑ 导出批注", attr: { type: "button" } });
    exportButton.disabled = this.annotationScope === "current" && !file;
    exportButton.addEventListener("click", async event => {
      const state = () => JSON.stringify([this.annotationScope, this.annotationScope === "current" ? this.sourceFile()?.path : "",
        this.query, this.chapter, this.color, this.type, this.tag, this.exportFormat, this.plugin.settings.exportFolder, this.plugin.store.version]);
      const snapshot = state();
      const valid = () => !this.closed && snapshot === state() && (this.annotationScope === "all" || (!!file && this.sourceFile()?.path === file.path));
      const folder = this.plugin.settings.exportFolder;
      const full = () => this.annotationScope === "all"
        ? this.plugin.store.exportAllNotes(this.exportFormat, folder)
        : this.plugin.store.exportNotes(file!, this.exportFormat, folder);
      const fail = (error: unknown) => new Notice("批注导出失败：" + (error instanceof Error ? error.message : String(error)));
      const run = async (write: () => Promise<TFile>) => {
        exportButton.disabled = true;
        try {
          if (!valid()) throw new Error("批注或筛选条件已变化，请重新确认");
          const exported = await write();
          new Notice("已导出笔记至 " + exported.path);
        } catch (error) { fail(error); }
        finally { exportButton.disabled = false; }
      };
      if (!this.query && !this.chapter && this.color === "all" && this.type === "all" && this.tag === ALL_TAGS_FILTER) {
        await run(full);
        return;
      }
      try {
        const { documents, cards } = await this.loadCards(this.sourceFile());
        if (!valid()) throw new Error("请重新确认筛选范围");
        const selection = this.plugin.store.prepareFilteredExport(documents, this.filterCards(cards), this.exportFormat);
        const menu = new Menu();
        menu.addItem(item => item.setTitle(`当前筛选结果（${selection.cardCount} 张卡片 · ${selection.count} 条）`)
          .setDisabled(!selection.count).onClick(() => run(() => selection.write(file, folder, valid))));
        menu.addItem(item => item.setTitle("原范围全部").onClick(() => run(full)));
        menu.showAtMouseEvent(event);
      } catch (error) { fail(error); }
    });
    footer.createDiv({ cls: "yh-ov-export-note", text: this.exportFormatLabel() });
  }

  private exportFormatLabel(): string {
    const labels: Record<AnnotationExportFormat, string> = {
      summary: "导出为 Markdown 摘要",
      "by-color": "按颜色分组导出",
      "notes-only": "只导出带笔记的批注",
    };
    return labels[this.exportFormat];
  }

  private async jumpTo(
    file: TFile,
    offset: number,
    pageNumber: number | null,
    mode: AnnotationMode = "md",
    cfiRange?: string,
  ): Promise<void> {
    const leaf = this.app.workspace.getLeaf(false);
    await leaf.openFile(file);
    if (Platform.isMobile) this.app.workspace.rightSplit.collapse();

    if (mode === "epub" && cfiRange) {
      // 统一走 plugin 的跳转入口（含轮询重试），不再自行 setTimeout 查 leaf
      this.plugin.navigateEpubToCfi(file, cfiRange);
      return;
    }

    if (file.extension.toLowerCase() === "pdf") {
      window.setTimeout(() => {
        document.dispatchEvent(new CustomEvent("yh-pdf-goto-page", { detail: { page: pageNumber } }));
      }, 120);
      return;
    }

    const view = leaf.view instanceof MarkdownView ? leaf.view : this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view) {
      return;
    }

    const pos = view.editor.offsetToPos(offset);
    view.editor.setCursor(pos);
    view.editor.scrollIntoView({ from: pos, to: pos }, true);
    view.containerEl.addClass("yh-flash-target");
    window.setTimeout(() => view.containerEl.removeClass("yh-flash-target"), 850);
  }
}

function isCodeAnchor(anchor: HighlightAnnotation["anchor"] | PdfHighlightAnnotation["anchor"]): boolean {
  return "isCode" in anchor && Boolean(anchor.isCode);
}

function isCodeLikeText(text: string): boolean {
  return /^[ \t]{2,}/m.test(text) || /\n[ \t]{2,}\S/.test(text);
}
