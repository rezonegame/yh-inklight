/**
 * [INPUT]: 依赖 Obsidian Plugin API、CM6 扩展、sidecar AnnotationStore、锚点算法、视图与设置模块
 * [OUTPUT]: 对外提供 OverlayAnnotationsPlugin 主类，装配健康检查、Markdown 手动定位及按文件合并修订后重定位，注册批注与阅读资料库独立 ribbon 图标、命令、浮动工具栏、高亮、窄屏弹层、侧栏、EPUB 阅读排版设置、设备 profile、封面缓存、阅读笔记绑定/同步/迁移和按路径排队的改名事件
 * [POS]: 插件装配根，协调模块，PDF 评论在开窗前锁定来源，不修改用户 Markdown 原文；撤销只针对原文件的单条记录，通知使用 DocumentFragment，卸载保留视图布局
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import { addIcon, Editor, MarkdownPostProcessorContext, MarkdownView, Modal, Notice, Platform, Plugin, TFile, TFolder } from "obsidian";

import { AnchorRepairView } from "./src/views/anchorRepairView";
import { AnnotationHealth } from "./src/views/annotationHealth";
import { createTextAnchor } from "./src/anchor/textAnchor";
import { createHighlightExtension } from "./src/editor/highlightExtension";
import { installReadingViewHighlights, refreshReadingViewHighlights } from "./src/editor/readingViewHighlight";
import { SelectionToolbar } from "./src/editor/selectionToolbar";
import { PdfAnnotationLayer } from "./src/pdf/pdfAnnotationLayer";
import { PdfViewerAdapter } from "./src/pdf/pdfViewerAdapter";
import { AnnotationLinkService } from "./src/links/annotationLinkService";
import { readProtocolParam } from "./src/links/annotationLink";
import { AnnotationSettingsTab } from "./src/settings/settingsTab";
import { AnnotationStore } from "./src/storage/annotationStore";
import { normalizeExportFolder } from "./src/storage/exportDestination";
import {
  AnnotationTagDefinition,
  legacyTitleForTag,
  normalizeAnnotationTags,
  resolveAnnotationTag,
} from "./src/tags/tagDomain";
import {
  AnnotationColor,
  AnnotationPluginSettings,
  CommentAnnotation,
  createEpubReadingProfileFromLegacy,
  DEFAULT_SETTINGS,
  EpubReadingProfile,
  HighlightAnnotation,
  normalizeEpubReadingProfile,
  PdfAnchor,
  SelectionSnapshot,
  SUPPORTED_BOOK_EXTENSIONS,
  TextAnchor,
} from "./src/storage/types";
import { AnnotationPopover } from "./src/views/annotationPopover";
import { ANNOTATION_SIDEBAR_VIEW, AnnotationSidebarView } from "./src/views/sidebarView";
import { EpubReaderView, EPUB_READER_VIEW_TYPE } from "./src/epub/EpubReaderView";
import { ReadingLibraryView, EPUB_BOOKSHELF_VIEW_TYPE } from "./src/epub/EpubBookshelfView";
import { BookCoverCache } from "./src/epub/BookCoverCache";
import { registerEpubGotoHandler } from "./src/epub/EpubGotoHandler";
import { ReadingNoteBindingService, isReadingNoteSource, normalizeReadingNoteFolder } from "./src/readingNotes/readingNoteBinding";
import { ReadingNoteSync } from "./src/readingNotes/readingNoteSync";
import { ReadingNoteLifecycle } from "./src/readingNotes/readingNoteLifecycle";
import { readReadingNoteIdentity } from "./src/readingNotes/readingNoteIdentity";
import {
  detectReaderDeviceClass,
  EpubDeviceProfileStorage,
  EpubDeviceProfileStore,
  getEpubDeviceProfileStorageKey,
} from "./src/epub/EpubDeviceProfileStore";

interface CommentModalValue {
  tagId: string;
  tagLabelSnapshot: string;
  legacyTitle?: string;
  content: string;
}

const YH_INKLIGHT_ICON = `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none">
    <path
      d="M18 27h19c7.2 0 13 5.8 13 13v38c-3.6-2.9-8-4.4-13-4.4H18V27Z"
      fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width="6"
      stroke-linejoin="round"/>
    <path
      d="M82 27H63c-7.2 0-13 5.8-13 13v38c3.6-2.9 8-4.4 13-4.4h19V27Z"
      fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width="6"
      stroke-linejoin="round"/>
    <path d="M50 40.5V78" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
    <path
      d="M50 11c-5.4 8.1-9.2 13-9.2 18.3a9.2 9.2 0 0 0 18.4 0C59.2 24 55.4 19.1 50 11Z"
      fill="currentColor"/>
    <path d="M28 48h13M28 59h10M59 48h13M62 59h10"
      stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
  </svg>
`;

export default class OverlayAnnotationsPlugin extends Plugin {
  settings: AnnotationPluginSettings = DEFAULT_SETTINGS;
  store!: AnnotationStore;
  private readingNotes!: ReadingNoteBindingService;
  private readingNoteSync!: ReadingNoteSync;
  private readingNoteLifecycle!: ReadingNoteLifecycle;
  private lastOpenedReadingNote: { sourcePath: string; notePath: string } | null = null;

  private toolbar!: SelectionToolbar;
  private popover!: AnnotationPopover;
  private pdfLayer!: PdfAnnotationLayer;
  private pdfViewerAdapter!: PdfViewerAdapter;
  private annotationLinks!: AnnotationLinkService;
  private epubDeviceProfileStore!: EpubDeviceProfileStore;
  private bookCoverCache!: BookCoverCache;
  repair!: AnchorRepairView;
  private lastSelection: SelectionSnapshot | null = null;
  private annotationUndo: {
    file: TFile;
    filePath: string;
    annotationId: string;
    label: string;
    timer: number;
    notice: Notice;
  } | null = null;

  async onload(): Promise<void> {
    addIcon("yh-inklight-icon", YH_INKLIGHT_ICON);
    await this.loadSettings();
    this.epubDeviceProfileStore = new EpubDeviceProfileStore(
      detectReaderDeviceClass(Platform, window.innerWidth),
      this.getLocalStorage(),
      getEpubDeviceProfileStorageKey(this.manifest.id, this.app.vault.getName()),
      (message) => new Notice(message, 7000),
    );
    const vaultKey = this.getLocalVaultKey();
    this.bookCoverCache = new BookCoverCache(vaultKey, this.getIndexedDb());
    console.info(`yh-inklight loaded v${this.manifest.version}`);
    this.store = new AnnotationStore(this.app, () => this.settings.annotationTags, this.getLocalStorage(), vaultKey);
    await this.store.initialize();
    this.readingNotes = new ReadingNoteBindingService(this.app, this.store);
    this.readingNoteSync = new ReadingNoteSync(
      this.app, this.store, this.readingNotes,
      () => this.settings.readingNoteFolder,
      () => this.settings.annotationTags,
    );
    this.readingNoteLifecycle = new ReadingNoteLifecycle(
      this.app, this.store, this.readingNoteSync, () => this.settings.annotationTags,
    );
    this.store.setAnnotationChangeListener((file) => this.readingNoteSync.schedule(file));

    this.registerView(ANNOTATION_SIDEBAR_VIEW, (leaf) => new AnnotationSidebarView(leaf, this));
    this.registerView(
      EPUB_READER_VIEW_TYPE,
      (leaf) => new EpubReaderView(
        leaf,
        this.store,
        this.settings,
        () => this.refreshAnnotations(),
        (file, annotationId, label) => this.offerAnnotationUndo(file, annotationId, label),
        () => this.getEpubReadingProfile(),
        (profile) => this.updateEpubReadingProfile(profile),
        () => this.resetEpubReadingProfile(),
        this.bookCoverCache,
        (path) => this.refreshReadingLibrary(path),
        () => void this.activateSidebar(),
        path => {
          for (const panel of this.app.workspace.getLeavesOfType(ANNOTATION_SIDEBAR_VIEW)) {
            if (panel.view instanceof AnnotationSidebarView) panel.view.refreshChapterReview(path);
          }
        },
      ),
    );
    // 把 foliate 支持的所有电子书格式绑定到阅读器视图：registerView 只注册视图工厂，
    // 还需要 registerExtensions 告诉 Obsidian「.epub/.mobi/... 用本视图打开」。
    // 参考 ob-epub-reader 与 obsidian-weave-reader 的实现；用 try/catch 防止
    // 与其他插件扩展冲突时抛错导致插件加载失败。
    try {
      this.registerExtensions([...SUPPORTED_BOOK_EXTENSIONS], EPUB_READER_VIEW_TYPE);
    } catch (error) {
      console.warn("yh-inklight: 注册电子书扩展名失败（可能与其他插件冲突）", error);
    }
    this.registerView(
      EPUB_BOOKSHELF_VIEW_TYPE,
      (leaf) => new ReadingLibraryView(
        leaf,
        this.store,
        (file) => this.openEpubBook(file),
        (file) => this.openEpubBook(file),
        () => this.getEpubReadingProfile(),
        () => this.settings.pdfProgressTracking,
        this.bookCoverCache,
        `${this.manifest.id}:library-view:v1:${encodeURIComponent(vaultKey)}`,
      ),
    );
    this.registerEditorExtension([
      createHighlightExtension({
        getDocument: (filePath) => this.store.getCachedDocument(filePath),
        getVersion: () => this.store.version,
        rememberSelection: (filePath, startOffset, endOffset, selectedText) => {
          this.lastSelection = { filePath, startOffset, endOffset, selectedText };
        },
      }),
    ]);

    this.repair = new AnchorRepairView(this.app, this.store, (file) => this.refreshAnnotations(file));
    this.toolbar = new SelectionToolbar({
      repair: this.repair,
      onHighlight: (color, pdf) => this.createHighlight(color, pdf),
      onComment: (pdf) => this.createComment(pdf),
      onCopy: () => this.copySelection(),
      onOpenSidebar: () => this.activateSidebar(),
    });
    this.popover = new AnnotationPopover({ app: this.app, component: this });
    this.pdfViewerAdapter = new PdfViewerAdapter(this.app, this);
    this.pdfLayer = new PdfAnnotationLayer({
      app: this.app,
      component: this,
      getSettings: () => this.settings,
      getDocument: (file) => this.store.getDocument(file),
      getCachedDocument: (filePath) => this.store.getCachedDocument(filePath),
      addHighlight: async (file, highlight, valid) => {
        await this.store.addPdfHighlight(file, highlight, valid);
        await this.refreshAnnotations();
        this.offerAnnotationUndo(file, highlight.id, "高亮");
      },
      addComment: async (file, comment, valid) => {
        await this.store.addPdfComment(file, comment, valid);
        await this.refreshAnnotations();
        this.offerAnnotationUndo(file, comment.id, "批注");
      },
      updateComment: async (file, comment) => {
        await this.store.updatePdfComment(file, comment);
        await this.refreshAnnotations();
      },
      deleteAnnotation: async (file, annotationId) => {
        await this.store.removeAnnotation(file, annotationId);
        await this.refreshAnnotations();
      },
      saveProgress: async (file, progress) => {
        await this.store.savePdfProgress(file, progress);
      },
      getProgress: (file) => this.store.getPdfProgress(file),
      viewerAdapter: this.pdfViewerAdapter,
    });
    this.annotationLinks = new AnnotationLinkService(this.app, this.store, {
      openMarkdown: (file, anchor, id) => this.openMarkdownAtAnchor(file, anchor, id),
      openPdf: (file, anchor) => this.openPdfAtAnchor(file, anchor),
      openEpub: (file, anchor, id) => this.openEpubAtAnchor(file, anchor.cfiRange, id),
    });

    this.addSettingTab(new AnnotationSettingsTab(this));
    this.registerRibbonIcons();
    this.registerCommands();
    this.registerEvents();
    this.pdfLayer.register();
    // Phase 5：保留批注卡片跳页桥接；侧栏 PDF 工具按钮直接调用插件公开方法。
    // 用 register 注册解绑，避免热重载/启用循环时监听器累积泄漏。
    const gotoPageHandler = (event: Event): void => {
      const detail = (event as CustomEvent).detail as { page: number } | undefined;
      if (!detail?.page || detail.page < 1) return;
      void this.gotoPdfPage(detail.page);
    };
    document.addEventListener("yh-pdf-goto-page", gotoPageHandler);
    this.register(() => document.removeEventListener("yh-pdf-goto-page", gotoPageHandler));
    // Phase 4-B P1: EPUB 双向溯源 + 摘录导出
    registerEpubGotoHandler(this, (file, cfi) => this.openEpubAtCfi(file, cfi));
    this.registerObsidianProtocolHandler("inklight", (params) => {
      void this.annotationLinks.open({
        file: readProtocolParam(params.file),
        id: readProtocolParam(params.id),
      });
    });
    this.registerObsidianProtocolHandler("inklight-epub", (params) => {
      const filePath = readProtocolParam(params.file);
      const cfi = readProtocolParam(params.cfi);
      if (filePath && cfi) {
        void this.annotationLinks.openLegacyEpub(filePath, cfi);
      }
    });
    this.registerMarkdownPostProcessor((element, context) => this.renderReadingHighlights(element, context));
  }

  onunload(): void {
    this.clearRelocationTimers();
    this.store?.cancelRelocations();
    this.health?.close();
    this.repair?.dispose();
    this.readingNoteSync?.dispose();
    this.toolbar?.destroy();
    this.popover?.destroy();
    void this.bookCoverCache?.close();
  }

  async loadSettings(): Promise<void> {
    const stored = (await this.loadData()) ?? {};
    const storedSettings = stored as Partial<AnnotationPluginSettings>;
    const readingProfile = storedSettings.epubReadingProfile
      ? normalizeEpubReadingProfile(storedSettings.epubReadingProfile)
      : createEpubReadingProfileFromLegacy(storedSettings);
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...stored,
      annotationTags: normalizeAnnotationTags((stored as Partial<AnnotationPluginSettings>).annotationTags),
      epubReadingProfile: readingProfile,
      readingNoteFolder: normalizeReadingNoteFolder(storedSettings.readingNoteFolder ?? DEFAULT_SETTINGS.readingNoteFolder)
        ?? DEFAULT_SETTINGS.readingNoteFolder,
      exportFolder: normalizeExportFolder(storedSettings.exportFolder) ?? DEFAULT_SETTINGS.exportFolder,
    };
    if (!storedSettings.epubReadingProfile) {
      try {
        await this.saveData(this.settings);
      } catch (error) {
        console.warn("yh-inklight: EPUB 阅读排版迁移保存失败，将在下次启动重试", error);
      }
    }
  }

  async saveSettings(): Promise<void> {
    if (!this.settings.pdfProgressTracking) this.pdfLayer?.cancelProgress();
    await this.saveData(this.settings);
    await this.refreshAnnotations();
  }

  getEpubReadingProfile(): EpubReadingProfile {
    const globalProfile = this.settings.epubReadingProfile
      ? normalizeEpubReadingProfile(this.settings.epubReadingProfile)
      : createEpubReadingProfileFromLegacy(this.settings);
    return this.epubDeviceProfileStore?.getProfile(globalProfile) ?? globalProfile;
  }

  getEpubReadingDeviceLabel(): string {
    return this.epubDeviceProfileStore?.getDeviceLabel() ?? "桌面";
  }

  async updateEpubReadingProfile(profile: EpubReadingProfile): Promise<void> {
    const normalized = normalizeEpubReadingProfile(profile);
    if (!this.epubDeviceProfileStore) {
      this.settings.epubReadingProfile = normalized;
      await this.saveSettings();
      return;
    }
    if (this.epubDeviceProfileStore.setProfile(normalized)) {
      await this.refreshAnnotations();
    }
  }

  async resetEpubReadingProfile(): Promise<EpubReadingProfile> {
    if (this.epubDeviceProfileStore?.resetCurrentProfile()) {
      await this.refreshAnnotations();
    }
    return this.getEpubReadingProfile();
  }

  private getLocalStorage(): EpubDeviceProfileStorage | null {
    try {
      return window.localStorage;
    } catch (error) {
      console.warn("yh-inklight: localStorage unavailable", error);
      return null;
    }
  }

  private getIndexedDb(): IDBFactory | null {
    try { return window.indexedDB ?? null; } catch { return null; }
  }

  private getLocalVaultKey(): string {
    try {
      const adapter = this.app.vault.adapter as { getBasePath?: () => string };
      return adapter.getBasePath?.() || this.app.vault.getName();
    } catch {
      return this.app.vault.getName();
    }
  }

  private refreshReadingLibrary(coverPath?: string): void {
    for (const leaf of this.app.workspace.getLeavesOfType(EPUB_BOOKSHELF_VIEW_TYPE)) {
      if (leaf.view instanceof ReadingLibraryView) {
        if (coverPath) leaf.view.coverUpdated(coverPath);
        else leaf.view.refresh();
      }
    }
  }

  async refreshAnnotations(changedFile?: TFile): Promise<void> {
    if (changedFile?.extension === "pdf") this.pdfLayer.refresh();
    this.app.workspace.updateOptions();
    for (const leaf of this.app.workspace.getLeavesOfType(ANNOTATION_SIDEBAR_VIEW)) {
      const view = leaf.view;
      if (view instanceof AnnotationSidebarView) {
        view.requestRender();
      }
    }
    for (const leaf of this.app.workspace.getLeavesOfType(EPUB_BOOKSHELF_VIEW_TYPE)) {
      const view = leaf.view;
      if (view instanceof ReadingLibraryView) {
        view.refresh();
      }
    }
    // 从墨光批注侧栏删除/编辑 EPUB 标注后，刷新打开的 EpubReaderView 高亮层
    for (const leaf of this.app.workspace.getLeavesOfType(EPUB_READER_VIEW_TYPE)) {
      const view = leaf.view;
      if (view instanceof EpubReaderView) {
        view.refreshExternalAnnotations();
        view.refreshExternalSettings();
      }
    }
    // 刷新 Markdown 阅读视图高亮：从侧栏删除/编辑 MD 批注后，阅读区高亮 DOM 也需同步移除。
    // 只刷新当前活动 markdown 文件以控制开销（其余文件在切到时由 active-leaf-change 兜底）。
    const activeFile = changedFile ?? this.app.workspace.getActiveFile();
    if (activeFile && activeFile.extension === "md") {
      await this.refreshActiveReadingViewHighlights(activeFile.path);
    }
  }

  /** 跳转到 PDF 指定页（侧栏批注卡片和深链回跳共用）。 */
  async gotoPdfPage(pageNumber: number): Promise<void> {
    const ok = await this.pdfViewerAdapter.goToPage(pageNumber, { flash: true, block: "center" });
    if (!ok) {
      new Notice(`未找到第 ${pageNumber} 页`);
    }
  }

  private registerRibbonIcons(): void {
    const icon = this.addRibbonIcon("highlighter", "打开墨光批注", () => {
      void this.activateSidebar();
    });
    icon.addClass("yh-ribbon-icon");
    this.addRibbonIcon("library", "打开阅读资料库", () => {
      void this.activateBookshelf();
    }).addClass("yh-library-ribbon");
  }

  private registerCommands(): void {
    this.addCommand({
      id: "confirm-anchor-repair",
      name: "用选区重新定位失联批注",
      checkCallback: checking => {
        if (!this.repair.available()) return false;
        if (!checking) void this.repair.confirmSelection();
        return true;
      },
    });
    this.addCommand({
      id: "annotation-health",
      name: "批注健康检查",
      callback: () => this.showAnnotationHealth(),
    });
    this.addCommand({
      id: "epub-jump-back",
      name: "电子书：回到跳转前",
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(EpubReaderView);
        if (!view?.canJumpBack()) return false;
        if (!checking) view.jumpBack();
        return true;
      },
    });

    this.addCommand({
      id: "open-current-reading-note",
      name: "打开当前阅读笔记",
      callback: () => { void this.openCurrentReadingNote(); },
    });
    this.addCommand({
      id: "confirm-current-reading-note-binding",
      name: "确认当前阅读笔记绑定",
      callback: () => { void this.confirmCurrentReadingNoteBinding(); },
    });
    this.addCommand({
      id: "highlight-selection",
      name: "高亮选中文本",
      hotkeys: [{ modifiers: ["Mod", "Shift"], key: "h" }],
      callback: () => this.createHighlight(this.settings.defaultHighlightColor),
    });

    this.addCommand({
      id: "add-sticky-note",
      name: "为选中文本添加便签",
      hotkeys: [{ modifiers: ["Mod", "Alt"], key: "m" }],
      callback: () => this.createComment(),
    });

    this.addCommand({
      id: "open-annotation-sidebar",
      name: "打开批注总览",
      callback: () => this.activateSidebar(),
    });

    this.addCommand({
      id: "open-epub-bookshelf",
      name: "打开阅读资料库",
      callback: () => this.activateBookshelf(),
    });

    // Phase 5 P3：PDF 目录
    this.addCommand({
      id: "show-pdf-outline",
      name: "显示 PDF 目录",
      callback: async () => {
        if (!this.pdfLayer.isPdfActive()) {
          new Notice("请先打开一个 PDF 文件");
          return;
        }
        const outline = await this.pdfLayer.getOutline();
        if (outline.length === 0) {
          new Notice("该 PDF 没有目录");
          return;
        }
        const lines = outline.map((item) => {
          const pageInfo = item.pageNumber > 0 ? ` → p.${item.pageNumber}` : "";
          const children = item.children
            .filter((c) => c.pageNumber > 0)
            .map((c) => `  └ ${c.title} → p.${c.pageNumber}`)
            .join("\n");
          return `${item.title}${pageInfo}${children ? "\n" + children : ""}`;
        });
        new Notice(`PDF 目录（${outline.length} 项）：\n${lines.slice(0, 8).join("\n")}`);
      },
    });

    this.addCommand({
      id: "test-annotation-storage",
      name: "测试墨光批注存储",
      callback: async () => {
        try {
          const path = await this.store.testWriteAccess();
          new Notice(`墨光批注存储可写：${path}`);
        } catch {
          new Notice("墨光批注存储不可写，请检查 .obsidian-annotations 目录权限或同步状态。");
        }
      },
    });
  }

  async openCurrentReadingNote(file = this.app.workspace.getActiveFile()): Promise<void> {
    if (!file) {
      new Notice("请先打开 PDF 或电子书文件");
      return;
    }
    if (file.path === this.lastOpenedReadingNote?.notePath) {
      const source = this.app.vault.getAbstractFileByPath(this.lastOpenedReadingNote.sourcePath);
      if (source instanceof TFile) file = source;
    }
    try {
      const note = await this.readingNotes.openOrCreate(file, this.settings.readingNoteFolder);
      this.lastOpenedReadingNote = { sourcePath: file.path, notePath: note.path };
      await this.app.workspace.getLeaf("tab").openFile(note);
      this.readingNoteSync.schedule(file, 0);
    } catch (error) {
      new Notice(error instanceof Error ? error.message : "阅读笔记打开失败");
      console.error("yh-inklight: reading note binding failed", error);
    }
  }

  async confirmCurrentReadingNoteBinding(file = this.app.workspace.getActiveFile()): Promise<void> {
    if (!file || !isReadingNoteSource(file)) {
      new Notice("请先打开 PDF 或电子书文件");
      return;
    }
    try {
      const document = await this.store.getFreshDocument(file);
      const notePath = document.readingNoteBinding?.notePath;
      const note = notePath ? this.app.vault.getAbstractFileByPath(notePath) : null;
      if (!(note instanceof TFile)) throw new Error("当前文件没有可确认的阅读笔记绑定");
      const identity = readReadingNoteIdentity(await this.app.vault.read(note));
      if (identity.sourcePath === file.path) {
        new Notice("阅读笔记来源已与当前文件一致");
        return;
      }
      const confirmed = await new ConfirmReadingNoteBindingModal(this.app, note.path, identity.sourcePath, file.path).openAndRead();
      if (!confirmed) return;
      await this.readingNotes.confirmSource(file);
      this.readingNoteSync.schedule(file, 0);
      new Notice("已确认阅读笔记来源，正在同步批注");
    } catch (error) {
      new Notice(error instanceof Error ? error.message : "阅读笔记绑定确认失败");
      console.error("yh-inklight: reading note confirmation failed", error);
    }
  }

  private readonly relocationTimers = new Map<TFile, number>();

  private clearRelocationTimers(): void {
    for (const timer of this.relocationTimers.values()) window.clearTimeout(timer);
    this.relocationTimers.clear();
  }

  private registerEvents(): void {
    this.registerEvent(this.app.vault.on("delete", (file) => {
      if (this.lastOpenedReadingNote
        && (this.lastOpenedReadingNote.notePath === file.path
          || this.lastOpenedReadingNote.notePath.startsWith(`${file.path}/`))) {
        this.lastOpenedReadingNote = null;
      }
      void this.readingNoteLifecycle.onNoteDeleted(file).catch((error) => {
        console.error("yh-inklight: reading note delete migration failed", error);
        new Notice("阅读笔记绑定清理失败，请检查 sidecar 状态");
      });
      if (file instanceof TFile && (SUPPORTED_BOOK_EXTENSIONS as readonly string[]).includes(file.extension.toLowerCase())) {
        void this.bookCoverCache.remove(file.path);
      } else if (file instanceof TFolder) {
        void this.bookCoverCache.removeUnder(file.path);
      }
    }));
    this.registerEvent(this.app.vault.on("rename", (file, oldPath) => {
      if (this.lastOpenedReadingNote?.notePath === oldPath
        || this.lastOpenedReadingNote?.notePath.startsWith(`${oldPath}/`)) {
        this.lastOpenedReadingNote.notePath = `${file.path}${this.lastOpenedReadingNote.notePath.slice(oldPath.length)}`;
      }
      void this.readingNoteLifecycle.onNoteRenamed(file, oldPath).catch((error) => {
        console.error("yh-inklight: reading note rename migration failed", error);
        new Notice("阅读笔记路径迁移失败，请检查绑定状态");
      });
      const oldExtension = oldPath.split(".").pop()?.toLowerCase() ?? "";
      if (file instanceof TFile && (SUPPORTED_BOOK_EXTENSIONS as readonly string[]).includes(oldExtension)) {
        void this.bookCoverCache.remove(oldPath);
      } else if (file instanceof TFolder) {
        void this.bookCoverCache.removeUnder(oldPath);
      }
    }));
    this.registerDomEvent(document, "click", (event) => {
      void this.handleAnnotationClick(event);
    });

    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (!(file instanceof TFile) || file.extension !== "md") return;
        this.store.invalidateRelocation(file);
        window.clearTimeout(this.relocationTimers.get(file));
        const path = file.path;
        this.relocationTimers.set(file, window.setTimeout(() => {
          this.relocationTimers.delete(file);
          if (file.path !== path || this.app.vault.getAbstractFileByPath(path) !== file) return;
          void this.store.relocateMarkdown(file).then(changed => {
            if (changed) return this.refreshAnnotations(file);
          }).catch(error => console.error("yh-inklight: Markdown relocation failed", error));
        }, 160));
      }),
    );

    this.registerEvent(
      this.app.vault.on("rename", async (file, oldPath) => {
        if (!this.settings.migrateOnRename || !(file instanceof TFile)) {
          return;
        }

        const ext = file.extension.toLowerCase();
        const isMarkdown = ext === "md";
        const isBook = (SUPPORTED_BOOK_EXTENSIONS as readonly string[]).includes(ext);
        if (!isMarkdown && !isBook && ext !== "pdf") {
          return;
        }

        const destination = file.path;
        try {
          this.readingNoteSync.cancel(oldPath);
          await this.store.migrateFilePath(oldPath, file, document =>
            this.readingNoteLifecycle.onSourceRenamed(file, oldPath, document));
          if (this.lastOpenedReadingNote?.sourcePath === oldPath) {
            this.lastOpenedReadingNote.sourcePath = destination;
          }
          if (file.path === destination) await this.refreshAnnotations();
        } catch (error) {
          console.error("yh-inklight: file rename migration failed", error);
          new Notice("批注迁移未完成，请备份 .obsidian-annotations 并核对来源与阅读笔记", 8000);
        }
      }),
    );

    this.registerEvent(
      this.app.workspace.on("file-open", async (file) => {
        this.clearRelocationTimers();
        this.store.cancelRelocations();
        if (file instanceof TFile && ["md", "pdf"].includes(file.extension.toLowerCase())) {
          this.popover.hide();
          await this.store.getDocument(file);
          await this.refreshAnnotations();
        }
      }),
    );
  }


  private targetsPdf(fromPdfToolbar: boolean): boolean {
    const workspace = this.app.workspace;
    return fromPdfToolbar || workspace.activeLeaf?.view.getViewType() === "pdf" ||
      workspace.getActiveFile()?.extension.toLowerCase() === "pdf" ||
      !!activeDocument.getSelection()?.anchorNode?.parentElement?.closest(".pdf-embed, .pdf-container, .pdf-viewer");
  }

  private async createHighlight(color: AnnotationColor, fromPdfToolbar = false): Promise<void> {
    if (this.targetsPdf(fromPdfToolbar)) {
      this.toolbar.hide();
      await this.pdfLayer.createHighlight(color);
      return;
    }

    const snapshot = await this.resolveSelection();

    if (!snapshot) {
      new Notice("请先选中文本。");
      return;
    }

    const file = this.app.vault.getAbstractFileByPath(snapshot.filePath);
    if (!(file instanceof TFile)) {
      return;
    }

    const highlight: HighlightAnnotation = {
      id: crypto.randomUUID(),
      color,
      anchor: createAnchorForSnapshot(await this.app.vault.cachedRead(file), snapshot),
      createdAt: new Date().toISOString(),
    };

    await this.store.addHighlight(file, highlight);
    await this.refreshAnnotations(file);
    this.offerAnnotationUndo(file, highlight.id, "高亮");
    this.toolbar.hide();
  }

  private async createComment(fromPdfToolbar = false): Promise<void> {
    if (this.targetsPdf(fromPdfToolbar)) {
      this.toolbar.hide();
      const intent = this.pdfLayer.beginSelection();
      if (!intent) return;
      try {
        await new CommentModal(this.app, this.settings.annotationTags, "", "", undefined,
          note => this.pdfLayer.createComment(intent, this.settings.defaultHighlightColor,
            note.content, this.settings.defaultAuthor, note.legacyTitle, note.tagId, note.tagLabelSnapshot),
        ).openAndRead();
      } finally {
        this.pdfLayer.cancelSelection(intent);
      }
      return;
    }

    const snapshot = await this.resolveSelection();
    if (!snapshot) {
      new Notice("请先选中文本。");
      return;
    }

    const file = this.app.vault.getAbstractFileByPath(snapshot.filePath);
    if (!(file instanceof TFile)) {
      return;
    }

    const note = await new CommentModal(this.app, this.settings.annotationTags, "", "").openAndRead();
    if (note === null) {
      return;
    }

    const now = new Date().toISOString();
    const comment: CommentAnnotation = {
      id: crypto.randomUUID(),
      anchor: createAnchorForSnapshot(await this.app.vault.cachedRead(file), snapshot),
      title: note.legacyTitle,
      tagId: note.tagId,
      tagLabelSnapshot: note.tagLabelSnapshot,
      content: note.content,
      color: this.settings.defaultHighlightColor,
      position: { offsetX: 20, offsetY: 0 },
      collapsed: false,
      author: this.settings.defaultAuthor,
      createdAt: now,
      updatedAt: now,
      replies: [],
      resolved: false,
    };

    await this.store.addComment(file, comment);
    await this.refreshAnnotations(file);
    this.toolbar.hide();
  }

  private async refreshActiveReadingViewHighlights(filePath: string): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(filePath);
    if (!(file instanceof TFile)) {
      return;
    }

    const document = this.store.getCachedDocument(filePath) ?? (await this.store.getDocument(file));
    const marks = [...document.highlights, ...document.comments].filter((item) => !item.orphaned);

    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const view = leaf.view;
      if (!(view instanceof MarkdownView) || view.file?.path !== filePath) {
        continue;
      }

      const previewRoot = findPreviewRoot(view);
      if (previewRoot) {
        refreshReadingViewHighlights(previewRoot, marks);
        continue;
      }

      const previewMode = (view as MarkdownView & { previewMode?: { rerender?: (force?: boolean) => Promise<void> } })
        .previewMode;
      if (previewMode?.rerender) {
        await previewMode.rerender(true);
        const rerenderedRoot = findPreviewRoot(view);
        if (rerenderedRoot) {
          refreshReadingViewHighlights(rerenderedRoot, marks);
        }
      }
    }
  }

  private offerAnnotationUndo(file: TFile, annotationId: string, label: string): void {
    this.clearAnnotationUndo();

    const message = createFragment();
    message.appendChild(createSpan({ text: `已添加${label} ` }));
    const undoButton = createEl("button", {
      cls: "mod-cta",
      text: "撤销",
      attr: { type: "button" },
    });
    message.appendChild(undoButton);
    const notice = new Notice(message, 7000);
    const timer = window.setTimeout(() => {
      if (this.annotationUndo?.annotationId === annotationId) {
        this.annotationUndo = null;
      }
    }, 7000);
    this.annotationUndo = { file, filePath: file.path, annotationId, label, timer, notice };

    undoButton.addEventListener("click", () => {
      void this.undoLatestHighlight(annotationId);
    });
  }

  private async undoLatestHighlight(annotationId: string): Promise<void> {
    const pending = this.annotationUndo;
    if (!pending || pending.annotationId !== annotationId) {
      return;
    }

    this.clearAnnotationUndo();
    const file = this.app.vault.getAbstractFileByPath(pending.filePath);
    if (!(file instanceof TFile) || file !== pending.file || file.path !== pending.filePath) {
      new Notice("来源已变化，无法撤销。");
      return;
    }
    try {
      await this.store.removeAnnotation(file, pending.annotationId);
    } catch {
      new Notice("未确认撤销，请刷新并核对批注及其关联。");
      return;
    }
    try {
      await this.refreshAnnotationPresentation(file);
      await this.refreshAnnotations();
      new Notice(`已撤销${pending.label}`);
    } catch {
      new Notice("撤销已保存，请刷新批注视图。");
    }
  }

  private clearAnnotationUndo(): void {
    if (!this.annotationUndo) {
      return;
    }

    window.clearTimeout(this.annotationUndo.timer);
    this.annotationUndo.notice.hide();
    this.annotationUndo = null;
  }

  private async refreshAnnotationPresentation(file: TFile): Promise<void> {
    if (file.extension === "md") {
      await this.refreshActiveReadingViewHighlights(file.path);
      return;
    }

    if (file.extension === "pdf") {
      this.pdfLayer.refresh();
      return;
    }

    if ((SUPPORTED_BOOK_EXTENSIONS as readonly string[]).includes(file.extension.toLowerCase())) {
      for (const leaf of this.app.workspace.getLeavesOfType(EPUB_READER_VIEW_TYPE)) {
        const view = leaf.view;
        if (view instanceof EpubReaderView && view.file?.path === file.path) {
          view.refreshAnnotationsFromStore();
        }
      }
    }
  }

  private async resolveSelection(): Promise<SelectionSnapshot | null> {
    const editor = this.activeEditor();
    if (editor?.file) {
      const selectedText = editor.editor.getSelection();
      if (selectedText) {
        const from = editor.editor.posToOffset(editor.editor.getCursor("from"));
        const to = editor.editor.posToOffset(editor.editor.getCursor("to"));
        this.lastSelection = { filePath: editor.file.path, startOffset: from, endOffset: to, selectedText };
        return this.lastSelection;
      }
    }

    const file = this.app.workspace.getActiveFile();
    const selection = window.getSelection();
    const selectedText = selection?.toString().replace(/\r\n/g, "\n").trim() ?? "";

    if (file && selectedText) {
      const source = await this.app.vault.cachedRead(file);
      const located = locateRenderedSelectionInSource(
        source,
        selectedText,
        selection ? renderedOccurrenceBeforeSelection(selection, selectedText) : 0,
        selection ? isSelectionInsideCallout(selection) : false,
      );

      if (located) {
        this.lastSelection = {
          filePath: file.path,
          startOffset: located.startOffset,
          endOffset: located.endOffset,
          selectedText,
        };
        return this.lastSelection;
      }
    }

    if (file && this.lastSelection?.filePath === file.path) {
      return this.lastSelection;
    }

    this.lastSelection = null;
    return null;
  }

  private activeEditor(): { editor: Editor; file: TFile | null } | null {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    return view ? { editor: view.editor, file: view.file } : null;
  }

  private health?: AnnotationHealth;
  showAnnotationHealth(): void {
    this.health?.close();
    this.health = new AnnotationHealth(this.app, this.store);
    this.health.open();
  }

  chapterReader(path: string): EpubReaderView | undefined {
    for (const leaf of this.app.workspace.getLeavesOfType(EPUB_READER_VIEW_TYPE)) {
      if (leaf.view instanceof EpubReaderView && leaf.view.file?.path === path) return leaf.view;
    }
    return undefined;
  }

  async activateSidebar(): Promise<void> {
    const sourceFile = this.app.workspace.getActiveFile();
    let leaf = this.app.workspace.getLeavesOfType(ANNOTATION_SIDEBAR_VIEW)[0];
    if (!leaf) {
      const nextLeaf = this.app.workspace.getRightLeaf(false);
      if (!nextLeaf) {
        return;
      }
      leaf = nextLeaf;
      await leaf.setViewState({ type: ANNOTATION_SIDEBAR_VIEW, active: true });
    }
    await this.app.workspace.revealLeaf(leaf);
    const view = leaf.view;
    if (view instanceof AnnotationSidebarView) {
      view.setSourceFile(sourceFile);
      view.requestRender();
    }
  }

  async activateBookshelf(): Promise<void> {
    let leaf = this.app.workspace.getLeavesOfType(EPUB_BOOKSHELF_VIEW_TYPE)[0];
    if (!leaf) {
      const nextLeaf = this.app.workspace.getRightLeaf(false);
      if (!nextLeaf) {
        return;
      }
      leaf = nextLeaf;
      await leaf.setViewState({ type: EPUB_BOOKSHELF_VIEW_TYPE, active: true });
    }
    // The library already tracks vault and store changes. Keep its loaded rows on return.
    await this.app.workspace.revealLeaf(leaf);
  }

  async openEpubBook(file: TFile): Promise<void> {
    const leaf = this.app.workspace.getLeaf("tab");
    await leaf.openFile(file);
    this.app.workspace.revealLeaf(leaf);
  }

  async copyAnnotationLink(filePath: string, annotationId: string): Promise<void> {
    await navigator.clipboard.writeText(this.annotationLinks.createUri(filePath, annotationId));
    new Notice("已复制批注链接");
  }

  private async openMarkdownAtAnchor(file: TFile, anchor: TextAnchor, annotationId: string): Promise<boolean> {
    const leaf = this.app.workspace.getLeaf("tab");
    await leaf.openFile(file);
    this.app.workspace.revealLeaf(leaf);
    const view = leaf.view instanceof MarkdownView ? leaf.view : this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view) {
      return false;
    }
    const from = view.editor.offsetToPos(anchor.startOffset);
    const to = view.editor.offsetToPos(anchor.endOffset);
    view.editor.setSelection(from, to);
    view.editor.scrollIntoView({ from, to }, true);
    window.setTimeout(() => {
      const target = document.querySelector<HTMLElement>(`[data-yh-id="${CSS.escape(annotationId)}"]`);
      target?.addClass("yh-flash-target");
      window.setTimeout(() => target?.removeClass("yh-flash-target"), 850);
    }, 100);
    return true;
  }

  private async openPdfAtAnchor(file: TFile, anchor: PdfAnchor): Promise<boolean> {
    const leaf = this.app.workspace.getLeaf("tab");
    await leaf.openFile(file);
    this.app.workspace.revealLeaf(leaf);
    for (let attempt = 0; attempt < 30; attempt += 1) {
      if (this.pdfLayer.isPdfActive() && (await this.pdfViewerAdapter.goToPage(anchor.pageNumber, { flash: true, block: "center" }))) {
        return true;
      }
      await new Promise<void>((resolve) => window.setTimeout(resolve, 100));
    }
    new Notice("PDF 阅读视图未能及时就绪");
    return false;
  }

  private async openEpubAtAnchor(file: TFile, cfi: string, annotationId: string): Promise<boolean> {
    const leaf = this.app.workspace.getLeaf("tab");
    await leaf.openFile(file);
    this.app.workspace.revealLeaf(leaf);
    const opened = await this.navigateEpubToCfi(file, cfi);
    if (opened && annotationId) {
      window.setTimeout(() => {
        const target = document.querySelector<HTMLElement>(`[data-yh-id="${CSS.escape(annotationId)}"]`);
        target?.addClass("yh-flash-target");
        window.setTimeout(() => target?.removeClass("yh-flash-target"), 850);
      }, 100);
    }
    return opened;
  }

  /**
   * 打开 EPUB 文件并导航到指定 CFI 位置。
   * 供 EpubGotoHandler（摘录回跳）和 Obsidian 协议处理器调用。
   */
  async openEpubAtCfi(filePath: string, cfi: string): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(filePath);
    if (!(file instanceof TFile) || !(SUPPORTED_BOOK_EXTENSIONS as readonly string[]).includes(file.extension.toLowerCase())) {
      new Notice("无法找到对应的电子书文件");
      return;
    }

    await this.openEpubAtAnchor(file, cfi, "");
  }

  /**
   * 在已打开的 EPUB 视图中导航到指定 CFI。
   * 统一的跳转入口：openEpubAtCfi（摘录回跳/协议跳转）与侧栏 jumpTo 的 epub 分支都走这里，
   * 避免重复的「查 leaf → 调 navigateToCfi → 重试」逻辑散落多处。
   * 含轮询重试：视图刚 openFile 后 navigateToCfi 可能尚未就绪，每 200ms 重试直至成功。
   */
  async navigateEpubToCfi(file: TFile, cfi: string): Promise<boolean> {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const epubLeaf = this.app.workspace.getLeavesOfType(EPUB_READER_VIEW_TYPE).find(
        (l) => (l.view as { file?: TFile }).file?.path === file.path,
      );
      const epubView = epubLeaf?.view as { navigateToCfi?: (cfi: string) => void } | undefined;
      if (typeof epubView?.navigateToCfi === "function") {
        epubView.navigateToCfi(cfi);
        return true;
      }
      await new Promise<void>((resolve) => window.setTimeout(resolve, 100));
    }
    new Notice("电子书阅读视图未能及时就绪");
    return false;
  }

  private copySelection(): void {
    const text = window.getSelection()?.toString() || this.activeEditor()?.editor.getSelection() || "";
    if (text) {
      navigator.clipboard.writeText(text);
      new Notice("Copied selection");
    }
  }

  private async handleAnnotationClick(event: MouseEvent): Promise<void> {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      this.popover.hide();
      return;
    }

    const mark = target.closest<HTMLElement>(".yh-highlight, .yh-reading-highlight");
    if (!mark) {
      if (!target.closest(".yh-annotation-popover")) {
        this.popover.hide();
      }
      return;
    }

    const annotationId = mark.dataset.yhId;
    const file = this.app.workspace.getActiveFile();
    if (!annotationId || !(file instanceof TFile)) {
      return;
    }

    const document = this.store.getCachedDocument(file.path) ?? (await this.store.getDocument(file));
    const primary =
      document.comments.find((comment) => comment.id === annotationId) ??
      document.highlights.find((highlight) => highlight.id === annotationId);
    if (!primary) {
      unwrapStaleHighlight(mark);
      return;
    }

    const sameAnchorComments = document.comments.filter((comment) => {
      return (
        comment.id !== primary.id &&
        !comment.orphaned &&
        comment.anchor.startOffset === primary.anchor.startOffset &&
        comment.anchor.endOffset === primary.anchor.endOffset
      );
    });
    const items = [primary, ...sameAnchorComments].map((annotation) => AnnotationPopover.itemFromAnnotation(annotation));

    event.preventDefault();
    event.stopPropagation();
    this.popover.show({
      rect: mark.getBoundingClientRect(),
      sourcePath: file.path,
      items,
    });
  }

  private async renderReadingHighlights(element: HTMLElement, context: MarkdownPostProcessorContext): Promise<void> {
    if (!context.sourcePath) {
      return;
    }

    await sleep(100);

    const file = this.app.vault.getAbstractFileByPath(context.sourcePath);
    if (!(file instanceof TFile)) {
      return;
    }

    const document = await this.store.getDocument(file);
    const marks = [...document.highlights, ...document.comments].filter((item) => !item.orphaned);
    installReadingViewHighlights({ root: element, context, marks,
      getMarks: () => {
        const latest = this.store.getCachedDocument(file.path);
        return latest ? [...latest.highlights, ...latest.comments].filter((item) => !item.orphaned) : marks;
      },
    });
  }
}

function locateRenderedSelectionInSource(
  source: string,
  selectedText: string,
  occurrenceIndex = 0,
  preferRendered = false,
): { startOffset: number; endOffset: number } | null {
  const exact = nthIndexOf(source, selectedText, occurrenceIndex);
  if (exact >= 0) {
    return {
      startOffset: exact,
      endOffset: exact + selectedText.length,
    };
  }

  if (preferRendered) {
    const rendered = locateSelectionIgnoringQuoteMarkers(source, selectedText, occurrenceIndex);
    if (rendered) {
      return rendered;
    }
  }

  return locateSelectionIgnoringQuoteMarkers(source, selectedText, occurrenceIndex);
}

function createAnchorForSnapshot(source: string, snapshot: SelectionSnapshot) {
  const anchor = createTextAnchor(source, snapshot.startOffset, snapshot.endOffset);
  const selectedText = snapshot.selectedText.replace(/\r\n/g, "\n").trim();
  const sourceText = anchor.selectedText.replace(/\r\n/g, "\n").trim();
  if (!selectedText || selectedText === sourceText) {
    return anchor;
  }

  return {
    ...anchor,
    selectedText,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function findPreviewRoot(view: MarkdownView): HTMLElement | null {
  const previewMode = (
    view as MarkdownView & {
      previewMode?: {
        containerEl?: HTMLElement;
      };
    }
  ).previewMode;

  return (
    view.containerEl.querySelector<HTMLElement>(".markdown-preview-view") ??
    view.containerEl.querySelector<HTMLElement>(".markdown-preview-section") ??
    view.containerEl.querySelector<HTMLElement>(".mod-preview") ??
    previewMode?.containerEl?.querySelector<HTMLElement>(".markdown-preview-section") ??
    previewMode?.containerEl ??
    null
  );
}

function unwrapStaleHighlight(mark: HTMLElement): void {
  const parent = mark.parentNode;
  if (!parent) {
    mark.remove();
    return;
  }

  while (mark.firstChild) {
    parent.insertBefore(mark.firstChild, mark);
  }
  parent.removeChild(mark);
  parent.normalize();
}

function locateSelectionIgnoringQuoteMarkers(
  source: string,
  selectedText: string,
  occurrenceIndex = 0,
): { startOffset: number; endOffset: number } | null {
  const normalizedSelection = selectedText.replace(/\r\n/g, "\n");
  const sourceToRendered: number[] = [];
  let rendered = "";
  let lineStart = true;
  let quotePrefix = false;
  let index = 0;

  while (index < source.length) {
    const char = source[index];

    if (lineStart && char === ">") {
      quotePrefix = true;
      lineStart = false;
      index += 1;
      continue;
    }

    if (quotePrefix && char === " ") {
      quotePrefix = false;
      index += 1;
      continue;
    }

    if (!quotePrefix && char === "[" && source.slice(index).match(/^\[![\w-]+\]/)) {
      while (index < source.length && source[index] !== "\n") {
        index += 1;
      }
      quotePrefix = false;
      continue;
    }

    quotePrefix = false;
    rendered += char;
    sourceToRendered.push(index);
    lineStart = char === "\n";
    index += 1;
  }

  const renderedStart = nthIndexOf(rendered, normalizedSelection, occurrenceIndex);
  if (renderedStart < 0) {
    return null;
  }

  const renderedEnd = renderedStart + normalizedSelection.length - 1;
  return {
    startOffset: sourceToRendered[renderedStart],
    endOffset: sourceToRendered[renderedEnd] + 1,
  };
}

function renderedOccurrenceBeforeSelection(selection: Selection, selectedText: string): number {
  if (!selection.rangeCount || !selectedText) {
    return 0;
  }

  const range = selection.getRangeAt(0);
  const root = selectionRoot(range);
  if (!root) {
    return 0;
  }

  const before = document.createRange();
  before.selectNodeContents(root);
  before.setEnd(range.startContainer, range.startOffset);
  const beforeText = before.toString().replace(/\r\n/g, "\n");
  before.detach();
  return countOccurrences(beforeText, selectedText);
}

function selectionRoot(range: Range): HTMLElement | null {
  const container =
    range.commonAncestorContainer instanceof HTMLElement
      ? range.commonAncestorContainer
      : range.commonAncestorContainer.parentElement;

  return (
    container?.closest<HTMLElement>(".markdown-preview-view") ??
    container?.closest<HTMLElement>(".markdown-preview-section") ??
    container?.closest<HTMLElement>(".mod-preview") ??
    null
  );
}

function isSelectionInsideCallout(selection: Selection): boolean {
  if (!selection.rangeCount) {
    return false;
  }

  const range = selection.getRangeAt(0);
  const container =
    range.commonAncestorContainer instanceof HTMLElement
      ? range.commonAncestorContainer
      : range.commonAncestorContainer.parentElement;

  return Boolean(container?.closest(".callout, .callout-content"));
}

function countOccurrences(source: string, target: string): number {
  if (!target) {
    return 0;
  }

  let count = 0;
  let cursor = source.indexOf(target);
  while (cursor >= 0) {
    count += 1;
    cursor = source.indexOf(target, cursor + target.length);
  }
  return count;
}

function nthIndexOf(source: string, target: string, occurrenceIndex: number): number {
  if (!target) {
    return -1;
  }

  let cursor = source.indexOf(target);
  let seen = 0;
  while (cursor >= 0) {
    if (seen >= occurrenceIndex) {
      return cursor;
    }
    seen += 1;
    cursor = source.indexOf(target, cursor + target.length);
  }
  return -1;
}

class ConfirmReadingNoteBindingModal extends Modal {
  private resolveResult: ((confirmed: boolean) => void) | null = null;

  constructor(
    app: OverlayAnnotationsPlugin["app"],
    private readonly notePath: string,
    private readonly previousSource: string,
    private readonly nextSource: string,
  ) {
    super(app);
  }

  openAndRead(): Promise<boolean> {
    return new Promise((resolve) => {
      this.resolveResult = resolve;
      this.open();
    });
  }

  onOpen(): void {
    this.contentEl.empty();
    this.contentEl.createEl("h2", { text: "确认阅读笔记绑定" });
    this.contentEl.createEl("p", { text: `阅读笔记：${this.notePath}` });
    this.contentEl.createEl("p", { text: `笔记当前来源：${this.previousSource}` });
    this.contentEl.createEl("p", { text: `将改为：${this.nextSource}` });
    const actions = this.contentEl.createDiv({ cls: "modal-button-container" });
    actions.createEl("button", { text: "取消" }).addEventListener("click", () => this.close());
    actions.createEl("button", { text: "确认绑定", cls: "mod-cta" }).addEventListener("click", () => {
      this.resolveResult?.(true);
      this.resolveResult = null;
      this.close();
    });
  }

  onClose(): void {
    this.resolveResult?.(false);
    this.resolveResult = null;
    this.contentEl.empty();
  }
}

class CommentModal extends Modal {
  private value: CommentModalValue | null = null;
  private resolve!: (value: CommentModalValue | null) => void;

  constructor(
    app: OverlayAnnotationsPlugin["app"],
    private readonly tags: AnnotationTagDefinition[],
    private readonly initialTitle: string,
    private readonly initialContent: string,
    private readonly initialTagId?: string,
    private readonly submitPdf?: (value: CommentModalValue) => Promise<boolean>,
  ) {
    super(app);
  }

  openAndRead(): Promise<CommentModalValue | null> {
    this.open();
    return new Promise((resolve) => {
      this.resolve = resolve;
    });
  }

  onOpen(): void {
    this.contentEl.empty();
    this.contentEl.createEl("h2", { text: "便签" });

    const titleRow = this.contentEl.createDiv({ cls: "yh-modal-row" });
    titleRow.createEl("label", { cls: "yh-modal-label", text: "标签" });
    const tagSelect = titleRow.createEl("select", { cls: "yh-modal-select" });
    const resolvedInitial = resolveAnnotationTag(this.tags, { tagId: this.initialTagId, title: this.initialTitle });
    const selectableTags = this.tags.filter((tag) => tag.enabled || tag.id === resolvedInitial?.id);
    for (const tag of selectableTags) {
      const suffix = tag.enabled ? "" : "（已停用）";
      tagSelect.createEl("option", { text: `${tag.name}${suffix}`, attr: { value: tag.id } });
    }
    tagSelect.value = resolvedInitial?.id ?? selectableTags[0]?.id ?? "";

    const contentRow = this.contentEl.createDiv({ cls: "yh-modal-row" });
    contentRow.createEl("label", { cls: "yh-modal-label", text: "笔记" });
    const input = contentRow.createEl("textarea", {
      cls: "yh-modal-textarea",
      attr: { rows: "8", placeholder: "写下你的想法..." },
    });
    input.value = this.initialContent;

    const actions = this.contentEl.createDiv({ cls: "yh-modal-actions" });
    const cancel = actions.createEl("button", { text: "取消", cls: "yh-modal-cancel", attr: { type: "button" } });
    const save = actions.createEl("button", { text: "保存", cls: "yh-modal-save", attr: { type: "button" } });
    const cancelValue = (): void => {
      if (cancel.disabled) return;
      this.value = null;
      this.close();
    };
    const saveValue = (): void => {
      if (save.disabled) return;
      const tag = this.tags.find((item) => item.id === tagSelect.value);
      if (!tag) {
        return;
      }
      const value = { tagId: tag.id, tagLabelSnapshot: tag.name, legacyTitle: legacyTitleForTag(tag.id), content: input.value.trim() };
      if (this.submitPdf) {
        save.disabled = cancel.disabled = input.readOnly = tagSelect.disabled = true;
        void this.submitPdf(value).then(saved => {
          if (!this.contentEl.isConnected) return;
          if (saved) {
            this.value = value;
            this.close();
            return;
          }
          cancel.disabled = input.readOnly = false;
          cancel.setText("关闭");
          this.contentEl.createEl("p", { text: "未确认保存。请先复制草稿，核对原 PDF 后重新选择文字。", attr: { role: "alert" } });
          input.focus();
        });
        return;
      }
      this.value = value;
      this.close();
    };
    cancel.addEventListener("click", cancelValue);
    save.addEventListener("click", saveValue);
    input.addEventListener("keydown", (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        saveValue();
      }
      if (event.key === "Escape") {
        event.preventDefault();
        cancelValue();
      }
    });
  }

  onClose(): void {
    this.resolve?.(this.value);
  }
}
