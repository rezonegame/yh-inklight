/** Unified ebook/PDF library with visible cached thumbnails and incremental progress summaries. Keep the view ID so saved Obsidian layouts survive. */
import { ItemView, TFile, WorkspaceLeaf, setIcon } from "obsidian";
import { AnnotationStore } from "../storage/annotationStore";
import { EpubReadingProfile, SUPPORTED_BOOK_EXTENSIONS } from "../storage/types";
import {
  createReadingLibraryItem, DEFAULT_READING_LIBRARY_QUERY, queryReadingLibrary,
  normalizeLibraryViewMode, LibraryViewMode, ReadingLibraryItem, ReadingLibraryQuery,
} from "./readingLibrary";
import { BookCoverCache } from "./BookCoverCache";

export const EPUB_BOOKSHELF_VIEW_TYPE = "inklight-epub-bookshelf";

export class ReadingLibraryView extends ItemView {
  private renderTimer: number | null = null;
  private searchTimer?: number;
  private thumbnails?: IntersectionObserver;
  private observer?: IntersectionObserver;
  private generation = 0;
  private readonly pending = new Set<TFile>();
  private updateTimer: number | null = null;
  private unsubscribe?: () => void;
  private closed = false;
  private entries: Array<{ file: TFile; item: ReadingLibraryItem }> = [];
  private query: ReadingLibraryQuery = { ...DEFAULT_READING_LIBRARY_QUERY };
  private resultsEl!: HTMLElement;
  private countEl!: HTMLElement;
  private formatSelect!: HTMLSelectElement;
  private parentSelect!: HTMLSelectElement;
  private viewMode: LibraryViewMode = "list";
  private listButton!: HTMLButtonElement;
  private gridButton!: HTMLButtonElement;
  private coverGeneration = 0;
  private objectUrls = new Set<string>();
  private coverMemory = new Map<string, { mtime: number; blob: Blob }>();
  private coverChecked = new Map<string, number>();

  constructor(
    leaf: WorkspaceLeaf,
    private readonly store: AnnotationStore,
    private readonly openBook: (file: TFile) => void,
    private readonly openPdf: (file: TFile) => void,
    private readonly getReadingProfile: () => EpubReadingProfile,
    private readonly isPdfProgressTrackingEnabled: () => boolean,
    private readonly coverCache: BookCoverCache,
    private readonly viewModeStorageKey: string,
  ) {
    super(leaf);

  }

  getViewType(): string { return EPUB_BOOKSHELF_VIEW_TYPE; }
  getDisplayText(): string { return "阅读资料库"; }
  getIcon(): string { return "library"; }

  async onOpen(): Promise<void> {
    this.closed = false;
    this.viewMode = this.readViewMode();
    this.buildShell();
    const relevant = (ext: string) => ext === "pdf" || (SUPPORTED_BOOK_EXTENSIONS as readonly string[]).includes(ext);
    const filesChanged = (file: unknown) => {
      if (!(file instanceof TFile) || relevant(file.extension.toLowerCase())) this.refresh();
    };
    this.registerEvent(this.app.vault.on("create", filesChanged));
    this.registerEvent(this.app.vault.on("delete", filesChanged));
    this.registerEvent(this.app.vault.on("rename", (file, oldPath) => {
      if (relevant(oldPath.split(".").pop()?.toLowerCase() ?? "")) this.refresh();
      else filesChanged(file);
    }));
    this.registerEvent(this.app.vault.on("modify", filesChanged));
    this.unsubscribe = this.store.onSummaryChange(file => {
      if (file.extension === "md") return;
      this.pending.add(file);
      if (this.updateTimer !== null) return;
      this.updateTimer = window.setTimeout(() => {
        this.updateTimer = null;
        const files = [...this.pending];
        this.pending.clear();
        void this.updateEntries(files);
      }, 250);
    });
    this.register(this.unsubscribe);
    await this.render();
  }

  async onClose(): Promise<void> {
    this.closed = true;
    this.unsubscribe?.();
    this.unsubscribe = undefined;
    this.entries = [];
    this.generation++;
    this.pending.clear();
    if (this.updateTimer !== null) window.clearTimeout(this.updateTimer);
    this.updateTimer = null;
    this.observer?.disconnect();
    this.thumbnails?.disconnect();
    window.clearTimeout(this.searchTimer);
    this.coverGeneration++;
    this.releaseObjectUrls();
    this.coverMemory.clear();
    this.coverChecked.clear();
    if (this.renderTimer !== null) window.clearTimeout(this.renderTimer);
    this.renderTimer = null;
    this.contentEl.empty();
  }

  refresh(delay = 150): void {
    if (this.closed) return;
    if (this.renderTimer !== null && delay > 150) return;
    if (this.renderTimer !== null) window.clearTimeout(this.renderTimer);
    this.renderTimer = window.setTimeout(() => {
      this.renderTimer = null;
      void this.render();
    }, delay);
  }

  coverUpdated(path: string): void {
    this.coverMemory.delete(path);
    this.coverChecked.delete(path);
    this.refresh();
  }

  private async updateEntries(files: TFile[]): Promise<void> {
    const generation = this.generation;
    let changed = false;
    for (const file of files) {
      const entry = this.entries.find(row => row.file === file);
      if (!entry) continue;
      const item = await this.item(file);
      if (generation !== this.generation) return;
      if (JSON.stringify(item) !== JSON.stringify(entry.item)) {
        entry.item = item;
        changed = true;
      }
    }
    if (changed) this.renderResults();
  }

  private async item(file: TFile): Promise<ReadingLibraryItem> {
    const summary = await this.store.getReadingSummary(file).catch(error => {
      console.warn("yh-inklight: cannot read progress", error);
      return undefined;
    });
    return createReadingLibraryItem({ path:file.path, basename:file.basename, extension:file.extension,
      parentPath:file.parent?.path ?? "" }, summary?.epubProgress, summary?.pdfProgress, this.isPdfProgressTrackingEnabled());
  }

  private async render(): Promise<void> {
    const generation = ++this.generation;
    const files = this.app.vault.getFiles()
      .filter((file) => file.extension.toLowerCase() === "pdf"
        || (SUPPORTED_BOOK_EXTENSIONS as readonly string[]).includes(file.extension.toLowerCase()))
      .sort((a, b) => a.path.localeCompare(b.path));
    const items: Array<{ file: TFile; item: ReadingLibraryItem }> = [];
    for (let i = 0; i < files.length; i += 32) {
      const batch = files.slice(i, i + 32);
      items.push(...await Promise.all(batch.map(async file => ({ file, item: await this.item(file) }))));
      if (generation !== this.generation) return;
    }
    if (generation !== this.generation) return;
    this.entries = items;
    this.contentEl.toggleClass("yh-epub-eink", this.getReadingProfile().einkMode === true);
    this.updateOptions();
    this.renderResults();
  }

  private buildShell(): void {
    const container = this.contentEl;
    container.empty();
    container.addClass("yh-epub-bookshelf-view");
    const top = container.createDiv({ cls: "bookshelf-top" });
    const heading = top.createEl("h4", { cls: "bookshelf-heading", text: "阅读资料库" });
    this.countEl = heading.createSpan({ cls: "bookshelf-count" });
    const controls = container.createDiv({ cls: "bookshelf-controls" });
    const search = controls.createEl("input", {
      cls: "bookshelf-search",
      attr: { type: "search", placeholder: "搜索名称或路径", "aria-label": "搜索资料库" },
    });
    search.addEventListener("input", () => {
      this.query.search = search.value;
      window.clearTimeout(this.searchTimer);
      this.searchTimer = window.setTimeout(() => this.renderResults(), 180);
    });
    const filters = controls.createDiv({ cls: "bookshelf-filters" });
    this.createSelect(filters, "阅读状态", [
      ["all", "全部"], ["recent", "最近"], ["unstarted", "未开始"],
      ["reading", "在读"], ["finished", "已读"], ["untracked", "未记录"],
    ], (value) => { this.query.status = value as ReadingLibraryQuery["status"]; this.renderResults(); });
    const advanced = controls.createDiv({ cls: "bookshelf-advanced" });
    advanced.hidden = true;
    this.formatSelect = this.createSelect(advanced, "格式", [["all", "全部格式"]],
      (value) => { this.query.format = value; this.renderResults(); });
    this.parentSelect = this.createSelect(advanced, "父目录", [["", "全部目录"]],
      (value) => { this.query.parentPath = value === "" ? null : decodeURIComponent(value.slice(2)); this.renderResults(); });
    this.createSelect(filters, "排序", [["recent", "最近阅读"], ["title", "标题"], ["progress", "进度"]],
      (value) => { this.query.sort = value as ReadingLibraryQuery["sort"]; this.renderResults(); });
    const toggle = filters.createEl("button", { cls: "bookshelf-refine", attr: { "aria-label": "格式与目录", title: "格式与目录", "aria-expanded": "false" } });
    setIcon(toggle, "list-filter");
    toggle.onclick = () => {
      advanced.hidden = !advanced.hidden;
      toggle.setAttribute("aria-expanded", String(!advanced.hidden));
    };
    const viewSwitch = top.createDiv({ cls: "bookshelf-view-switch", attr: { role: "group", "aria-label": "资料库视图" } });
    this.listButton = this.createViewButton(viewSwitch, "list", "列表视图", "list");
    this.gridButton = this.createViewButton(viewSwitch, "grid", "封面网格", "layout-grid");
    this.updateViewButtons();
    this.resultsEl = container.createDiv({ cls: "bookshelf-results" });
  }

  private createViewButton(parent: HTMLElement, mode: LibraryViewMode, label: string, icon: string): HTMLButtonElement {
    const button = parent.createEl("button", { cls: "bookshelf-view-button", attr: { type: "button", title: label, "aria-label": label } });
    setIcon(button, icon);
    button.addEventListener("click", () => {
      if (this.viewMode === mode) return;
      this.viewMode = mode;
      try { window.localStorage.setItem(this.viewModeStorageKey, mode); }
      catch (error) { console.warn("yh-inklight: cannot save local library view", error); }
      this.updateViewButtons();
      this.renderResults();
    });
    return button;
  }

  private readViewMode(): LibraryViewMode {
    try { return normalizeLibraryViewMode(window.localStorage.getItem(this.viewModeStorageKey)); }
    catch { return "list"; }
  }

  private updateViewButtons(): void {
    this.listButton.setAttribute("aria-pressed", String(this.viewMode === "list"));
    this.gridButton.setAttribute("aria-pressed", String(this.viewMode === "grid"));
  }

  private createSelect(
    parent: HTMLElement, label: string, options: Array<[string, string]>, onChange: (value: string) => void,
  ): HTMLSelectElement {
    const select = parent.createEl("select", { cls: "bookshelf-select", attr: { "aria-label": label, title: label } });
    for (const [value, text] of options) select.createEl("option", { value, text });
    select.addEventListener("change", () => onChange(select.value));
    return select;
  }

  private updateOptions(): void {
    const formats = [...new Set(this.entries.map(({ item }) => item.extension.toLowerCase()))].sort();
    const parents = [...new Set(this.entries.map(({ item }) => item.parentPath))].sort((a, b) => a.localeCompare(b));
    this.formatSelect.replaceChildren();
    this.formatSelect.createEl("option", { value: "all", text: "全部格式" });
    for (const format of formats) this.formatSelect.createEl("option", { value: format, text: format.toUpperCase() });
    if (this.query.format !== "all" && !formats.includes(this.query.format)) this.query.format = "all";
    this.formatSelect.value = this.query.format;
    this.parentSelect.replaceChildren();
    this.parentSelect.createEl("option", { value: "", text: "全部目录" });
    for (const path of parents) this.parentSelect.createEl("option", { value: `p:${encodeURIComponent(path)}`, text: path || "/" });
    if (this.query.parentPath !== null && !parents.includes(this.query.parentPath)) this.query.parentPath = null;
    this.parentSelect.value = this.query.parentPath === null ? "" : `p:${encodeURIComponent(this.query.parentPath)}`;
  }

  private renderResults(): void {
    window.clearTimeout(this.searchTimer);
    this.observer?.disconnect();
    this.thumbnails?.disconnect();
    const coverGeneration = ++this.coverGeneration;
    this.releaseObjectUrls();
    const selected = queryReadingLibrary(this.entries.map(({ item }) => item), this.query);
    const files = new Map(this.entries.map(({ file }) => [file.path, file]));
    this.countEl.textContent = `${selected.length} / ${this.entries.length}`;
    this.resultsEl.empty();
    if (selected.length === 0) {
      this.resultsEl.createEl("p", { cls: "bookshelf-empty",
        text: this.entries.length === 0 ? "Vault 中没有找到电子书或 PDF 文件。" : "没有符合条件的文件。" });
      return;
    }
    const list = this.resultsEl.createDiv({ cls: "bookshelf-list" });
    list.toggleClass("bookshelf-grid", this.viewMode === "grid");
    const visible = new WeakMap<Element, {file:TFile; element:HTMLElement}>();
    if (this.viewMode === "list" && typeof IntersectionObserver !== "undefined") {
      this.thumbnails = new IntersectionObserver((entries, observer) => {
        if (coverGeneration !== this.coverGeneration) return;
        const batch: Array<{file:TFile; element:HTMLElement}> = [];
        for (const {target, isIntersecting} of entries) {
          const slot = visible.get(target);
          if (!isIntersecting || !slot || slot.element.offsetWidth < 38) continue;
          observer.unobserve(target);
          batch.push(slot);
        }
        if (batch.length) void this.loadCovers(batch, coverGeneration).catch(() => undefined);
      });
    }
    let offset = 0;
    const more = this.resultsEl.createEl("button", { cls: "bookshelf-more", text: "加载更多" });
    const append = () => {
      if (coverGeneration !== this.coverGeneration) return;
      const coverSlots: Array<{ file: TFile; element: HTMLElement }> = [];
      for (const item of selected.slice(offset, offset + 40)) {
        const file = files.get(item.path);
        if (!file) continue;
        const row = list.createDiv({ cls: "bookshelf-item" });
        if (this.viewMode === "grid") {
          const cover = row.createDiv({ cls: "bookshelf-cover" });
          const initial = cover.createSpan({ cls: "bookshelf-cover-initial" });
          if (item.kind === "pdf") setIcon(initial, "file-text");
          else initial.setText(Array.from(item.basename.trim())[0] ?? "·");
          cover.createSpan({ cls: "bookshelf-cover-format", text: item.extension.toUpperCase() });
          if (item.kind === "ebook") coverSlots.push({ file, element: cover });
        } else {
          const icon = row.createSpan({ cls: "bookshelf-file-icon" });
          setIcon(icon, item.kind === "pdf" ? "file-text" : "book-open");
          if (item.kind === "ebook" && this.thumbnails) {
            visible.set(icon, {file, element:icon});
            this.thumbnails.observe(icon);
          }
        }
        const body = row.createDiv({ cls: "bookshelf-body", attr: { title: item.path } });
        const title = body.createDiv({ cls: "bookshelf-title", text: item.basename,
          attr: {role:"button", tabindex:"0", "aria-label":item.path} });
        body.createDiv({ cls: "bookshelf-path", text: `${item.extension.toUpperCase()} · ${item.parentPath || "/"}` });
        const meta = body.createDiv({ cls: "bookshelf-meta" });
        if (item.status === "untracked") {
          meta.createSpan({ text: "未记录进度" });
        } else {
          const wrap = meta.createDiv({ cls: "bookshelf-progress-wrap" });
          const bar = wrap.createDiv({ cls: "bookshelf-progress-bar" });
          bar.createDiv().setCssProps({ width: `${Math.round((item.progress ?? 0) * 100)}%` });
          wrap.createSpan({ cls: "bookshelf-percent", text: `${Math.round((item.progress ?? 0) * 100)}%` });
        }
        if (item.lastRead) meta.createDiv({ cls: "bookshelf-last-read", text: item.lastRead.slice(0, 10), attr: { title: "最近阅读：" + item.lastRead } });
        if (item.readingTimeSeconds && item.readingTimeSeconds > 0) {
          meta.createDiv({ cls: "bookshelf-reading-time", text: `已读 ${formatReadingTime(item.readingTimeSeconds)}` });
        }
        const open = () => item.kind === "pdf" ? this.openPdf(file) : this.openBook(file);
        const info = row.createEl("button", {cls:"bookshelf-info", attr: {title:"文件详情", "aria-label":"文件详情", "aria-expanded":"false"}});
        setIcon(info, "info");
        info.onclick = event => {
          event.stopPropagation();
          const expanded = row.classList.toggle("is-expanded");
          info.setAttribute("aria-expanded", String(expanded));
          const path = body.querySelector<HTMLElement>(".bookshelf-path");
          if (path) path.textContent = expanded ? item.path : item.extension.toUpperCase() + " · " + (item.parentPath || "/");
          const date = meta.querySelector<HTMLElement>(".bookshelf-last-read");
          if (date && item.lastRead) date.textContent = expanded ? item.lastRead : item.lastRead.slice(0, 10);
        };
        row.addEventListener("click", open);
        title.addEventListener("keydown", (event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          open();
        });
      }
      if (coverSlots.length > 0) void this.loadCovers(coverSlots, coverGeneration).catch(() => undefined);
      offset += 40;
      if (offset >= selected.length) {
        more.remove();
        this.observer?.disconnect();
      }
    };
    more.onclick = append;
    append();
    if (offset < selected.length && typeof IntersectionObserver !== "undefined") {
      this.observer = new IntersectionObserver(entries => {
        if (entries.some(e => e.isIntersecting)) append();
      }, { rootMargin: "320px" });
      this.observer.observe(more);
    }
  }

  private async loadCovers(slots: Array<{ file: TFile; element: HTMLElement }>, generation: number): Promise<void> {
    const pending = slots.map(({ file }) => ({ file, mtime: file.stat.mtime })).filter(({ file, mtime }) => {
      const cached = this.coverMemory.get(file.path);
      if (cached && cached.mtime !== mtime) this.coverMemory.delete(file.path);
      return this.coverChecked.get(file.path) !== mtime;
    });
    if (pending.length > 0) {
      const covers = await this.coverCache.getMany(pending.map(({ file, mtime }) => ({ path: file.path, mtime })));
      if (generation !== this.coverGeneration) return;
      for (const { file, mtime } of pending) {
        this.coverChecked.set(file.path, mtime);
        const blob = covers.get(file.path);
        if (blob) this.coverMemory.set(file.path, { mtime, blob });
        while (this.coverChecked.size > 512) this.coverChecked.delete(this.coverChecked.keys().next().value!);
      }
    }
    if (generation !== this.coverGeneration) return;
    for (const { file, element } of slots) {
      const cached = this.coverMemory.get(file.path);
      if (!cached || cached.mtime !== file.stat.mtime) continue;
      const blob = cached.blob;
      const url = URL.createObjectURL(blob);
      this.objectUrls.add(url);
      const image = element.createEl("img", { attr: { alt: "" } });
      image.onload = () => {
        if (generation === this.coverGeneration) element.addClass("has-image");
        if (this.objectUrls.delete(url)) URL.revokeObjectURL(url);
      };
      image.onerror = () => {
        element.removeClass("has-image");
        image.remove();
        URL.revokeObjectURL(url);
        this.objectUrls.delete(url);
      };
      image.src = url;
    }
    let bytes = Array.from(this.coverMemory.values()).reduce((sum, entry) => sum + entry.blob.size, 0);
    for (const [path, entry] of this.coverMemory) {
      if (bytes <= 12 * 1024 * 1024 && this.coverMemory.size <= 80) break;
      bytes -= entry.blob.size;
      this.coverMemory.delete(path);
      this.coverChecked.delete(path);
    }
  }

  private releaseObjectUrls(): void {
    for (const url of this.objectUrls) URL.revokeObjectURL(url);
    this.objectUrls.clear();
  }
}

function formatReadingTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  return `${hours > 0 ? `${hours}小时` : ""}${minutes > 0 || hours > 0 ? `${minutes}分` : ""}${secs}秒`;
}
