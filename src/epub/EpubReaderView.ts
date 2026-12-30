/**
 * [INPUT]: 依赖 Obsidian FileView/WorkspaceLeaf/TFile、foliate-js view API、
 *          storage/types 的 EPUB 标注/进度/主题类型、AnnotationStore 的 sidecar 持久化、
 *          EpubFoliateLoader 的引擎加载与 EpubStylesheetInliner 的安全过滤、
 *          EpubThemeManager 的主题颜色解析、设备独立排版 profile 服务与本机封面缓存
 * [OUTPUT]: 对外提供 EpubReaderView，将 foliate-js 渲染引擎嵌入 Obsidian leaf，
 *          承载分宽度导航、选区避让、分层目录、搜索、预览与会话返回、阅读区（iframe）、进度条、
 *          选区上下文菜单、标注 CRUD、进度持久化、前台会话计时及开书后异步封面缓存；搜索、选区、布局和 iframe 导航由专用控制器承载
 * [POS]: epub 模块的唯一视图入口，由插件主类通过 registerView 注册；SVG 高亮通过导出的 shadow parts 使用外部 CSS
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import { dockSelection } from "../editor/selectionToolbar";
import { chapters, Chapter, currentChapterIndex, matchingChapters, rememberJump, reviewSection, ReviewSection } from "./ReaderTools";
import { EpubPreviews } from "./EpubPreviews";
import { FileView, Notice, setIcon, TFile, WorkspaceLeaf } from "obsidian";

import {
	ANNOTATION_COLORS,
	AnnotationColor,
	AnnotationPluginSettings,
	COLOR_LABELS,
	EPUB_COLOR_MAP,
	EpubCfiAnchor,
	EpubCommentAnnotation,
	EpubFlowMode,
	EpubReadingProfile,
	EpubHighlightAnnotation,
	EpubHighlightStyle,
	EpubReadingProgress,
	EpubReadingTheme,
	normalizeEpubReadingProfile,
	SUPPORTED_BOOK_EXTENSIONS,
} from "../storage/types";
import { EpubProgressManager } from "./EpubProgressManager";
import { AnnotationStore } from "../storage/annotationStore";
import {
	normalizeCfi,
	normalizePercent,
	resolveChapterLabel,
	TocSpineEntry,
} from "./EpubChapterResolver";
import { inlineBlockedStylesheets, stripScriptsFromDocument } from "./EpubStylesheetInliner";
import { EpubThemeManager } from "./EpubThemeManager";
import {
	createFoliateView,
	guardPaginatorResize,
	FoliateViewHandle,
	openBookFromBuffer,
	showFoliateStart,
} from "./EpubFoliateLoader";
import { EpubNoteModal, EpubNoteResult } from "./EpubNoteModal";
import { legacyNoteTypeForTag } from "../tags/tagDomain";
import { EpubLayoutController } from "./EpubLayoutController";
import { EpubSearchController } from "./EpubSearch";
import { EpubSelectionController, EpubSelectionSnapshot } from "./EpubSelectionController";
import { EpubNavigationController } from "./EpubNavigationController";
import { EpubReadingSettingsModal } from "./EpubReadingSettingsModal";
import { BookCoverCache, extractFoliateCover } from "./BookCoverCache";

// ---- 常量 ----

/** 注册到 Obsidian workspace 的视图类型标识 */
export const EPUB_READER_VIEW_TYPE = "inklight-epub-reader";

/** 阅读时间 flush 间隔（毫秒） */
const READING_TIME_FLUSH_INTERVAL_MS = 60_000;

/** 鼠标滚轮翻页防抖延迟（毫秒） */
const WHEEL_DEBOUNCE_MS = 400;

/** 进度保存防抖延迟（毫秒） */
const PROGRESS_SAVE_DEBOUNCE_MS = 2_000;

/** 浮动上下文菜单消失延迟（毫秒） */
const CONTEXT_MENU_DISMISS_MS = 300;

// ---- 辅助类型 ----

interface FoliateRelocateDetail {
	cfi?: string;
	index?: number;
	fraction?: number;
	section?: { current?: number };
	range?: Range;
	tocItem?: { label?: string; href?: string };
}

interface FoliateLoadDetail {
	doc?: Document;
	index?: number;
}

interface FoliateDrawAnnotationDetail {
	annotation?: {
		value?: string;
		color?: AnnotationColor;
		style?: EpubHighlightStyle;
	};
	draw?: (
		drawer: (rects: Array<DOMRect | { left: number; top: number; width: number; height: number }>) => SVGElement,
		options?: unknown,
	) => void;
}

// ---- EpubReaderView ----

/**
 * yh-inklight EPUB 阅读器核心视图。
 *
 * 继承 Obsidian FileView，将 foliate-js <foliate-view> 嵌入 leaf 容器。
 * 负责：
 * - EPUB 文件加载与安全过滤
 * - 工具栏（字号/主题/翻页模式/导航）
 * - 侧边栏（目录/标注列表）
 * - 选区上下文菜单（画线/标注/AI）
 * - 标注 CRUD（通过 AnnotationStore）
 * - 阅读进度持久化与阅读时间追踪
 * - 键盘/滚轮导航
 */
export class EpubReaderView extends FileView {
	// ---- 依赖注入 ----

	private readonly store: AnnotationStore;
	private readonly pluginSettings: AnnotationPluginSettings;
	private readonly themeManager: EpubThemeManager;
	private readonly refreshAnnotations: (file: TFile) => void;
	private readonly offerAnnotationUndo: (file: TFile, annotationId: string, label: string) => void;
	private readonly getReadingProfile: () => EpubReadingProfile;
	private readonly saveReadingProfile: (profile: EpubReadingProfile) => Promise<void>;
	private readonly resetReadingProfile: () => Promise<EpubReadingProfile>;
	private readonly coverCache: BookCoverCache;
	private readonly refreshLibrary: (path: string) => void;

	// ---- foliate 实例 ----

	private foliateView: FoliateViewHandle | null = null;
	private readonly selectionController: EpubSelectionController;
	private readonly navigationController: EpubNavigationController;
	private layoutController: EpubLayoutController | null = null;
	/** 最近一次 foliate load 事件的 section doc，供侧栏全文搜索使用（getContents 不可靠时的可靠来源） */
	private currentLoadedDoc: Document | null = null;
	// 跟踪 foliate 高亮层实际已渲染的标注（id → 渲染时传入 foliate 的 meta）。
	// 全量刷新时据此 remove，不依赖 sidecar 缓存——否则外部删除（侧栏）后被删的标注无法从 foliate 层移除。
	private renderedAnnotationMeta = new Map<string, { value: string; id: string; color: AnnotationColor; style: EpubHighlightStyle }>();
	private currentCfi = "";
	private currentSectionIndex = 0;

	// ---- 状态 ----

	private outline: Chapter[] = [];
	private reviewCache = new Map<string, ReviewSection | null>();

	reviewChapter(cfi: string): ReviewSection | null {
		const view = this.foliateView;
		if (!view?.resolveCFI || !cfi?.startsWith("epubcfi(") || !cfi.includes("!")) return null;
		const cached = this.reviewCache.get(cfi);
		if (cached !== undefined) return cached;
		try {
			const target = view.resolveCFI(cfi) as { index: number; anchor?: (doc: Document) => Range };
			const doc = view.renderer?.getContents?.().find(item => item.index === target.index)?.doc;
			const result = reviewSection(this.outline, target, doc ?? undefined,
				range => view.getProgressOf?.(target.index, range)?.tocItem?.href);
			this.reviewCache.set(cfi, result);
			return result;
		} catch {
			this.reviewCache.set(cfi, null);
			return null;
		}
	}
	private currentHref = "";
	private chapterButtons: HTMLButtonElement[] = [];
	private activeChapter?: HTMLButtonElement;
	private readonly previews = new EpubPreviews();
	private readonly jumps: string[] = [];
	private navigating = false;
	private backButton?: HTMLButtonElement;
	private tocEntries: TocSpineEntry[] = [];
	private currentChapter = "";
	private currentPercent = 0;
	private currentFlowMode: EpubFlowMode = "scrolled";
	private currentFontSize = 16;
	private currentLineHeight = 1.7;
	private currentContentWidth = 760;
	private currentFontFamily: EpubReadingProfile["fontFamily"] = "publisher";
	private currentCustomFontEnabled = false;
	private currentCustomFontFamily = "";
	private currentEinkMode = false;
	private currentTextAlign: EpubReadingProfile["textAlign"] = "start";
	private currentTheme: EpubReadingTheme = "obsidian";
	private readingProfile: EpubReadingProfile;
	private sidebarOpen = false;
	private activeSidebarTab: "toc" | "search" = "toc";
	private searchController: EpubSearchController | null = null;
	private contextMenuEl: HTMLElement | null = null;
	private lastSelectedCfiRange = "";
	private lastSelectedText = "";
	private canvasSendBtn: HTMLElement | null = null;

	// ---- 定时器 / 追踪 ----

	private readonly clock = new EpubProgressManager();
	private get readingTimeSeconds(): number { return this.clock.seconds; }
	private bookSession = 0;
	private progressFile: TFile | null = null;
	private lastSaved = "";
	private readingTimeFlushTimer: number | null = null;
	private progressSaveTimer: number | null = null;
	private wheelDebounceTimer: number | null = null;
	private profileSaveTimer: number | null = null;
	private contextMenuDismissTimer: number | null = null;
	private resizeRestoreTimer: number | null = null;
	private resizeObserver: ResizeObserver | null = null;


	// ---- DOM 容器引用 ----

	private toolbarEl!: HTMLElement;
	private sidebarContainerEl!: HTMLElement;
	private sidebarContentEl!: HTMLElement;
	private sidebarBackdropEl!: HTMLElement;
	private readerContainerEl!: HTMLElement;
	private progressFill!: HTMLElement;
	private progressText!: HTMLElement;

	// ================================================================
	// 构造 & 生命周期
	// ================================================================

	constructor(
		leaf: WorkspaceLeaf,
		store: AnnotationStore,
		settings: AnnotationPluginSettings,
		refreshAnnotations: (file: TFile) => void,
		offerAnnotationUndo: (file: TFile, annotationId: string, label: string) => void,
		getReadingProfile: () => EpubReadingProfile,
		saveReadingProfile: (profile: EpubReadingProfile) => Promise<void>,
		resetReadingProfile: () => Promise<EpubReadingProfile>,
		coverCache: BookCoverCache,
		refreshLibrary: (path: string) => void,
		private readonly openOverview?: () => void,
		private readonly reviewReady?: (path: string) => void,
	) {
		super(leaf);
		this.store = store;
		this.pluginSettings = settings;
		this.refreshAnnotations = refreshAnnotations;
		this.offerAnnotationUndo = offerAnnotationUndo;
		this.getReadingProfile = getReadingProfile;
		this.saveReadingProfile = saveReadingProfile;
		this.resetReadingProfile = resetReadingProfile;
		this.coverCache = coverCache;
		this.refreshLibrary = refreshLibrary;
		this.themeManager = new EpubThemeManager();
		this.selectionController = new EpubSelectionController({
			getFoliateView: () => this.foliateView,
			getIframeForDocument: (doc) => this.findIframeForDocument(doc),
			onSelection: (snapshot) => this.handleTextSelected(snapshot),
		});
		this.navigationController = new EpubNavigationController({
			getView: () => this.foliateView,
			getFlow: () => this.currentFlowMode,
			onNavigate: () => {
				this.cancelRestore();
				this.dismissContextMenu();
			},
			onWheel: (event) => this.handleWheel(event),
		});
		this.readingProfile = getReadingProfile();
		this.applyProfileState(this.readingProfile);
	}

	private applyProfileState(profile: EpubReadingProfile): void {
		this.currentFlowMode = profile.flow;
		this.currentFontSize = profile.fontSize;
		this.currentLineHeight = profile.lineHeight;
		this.currentContentWidth = profile.contentWidth;
		this.currentFontFamily = profile.fontFamily;
		this.currentCustomFontEnabled = profile.customFontEnabled === true;
		this.currentCustomFontFamily = profile.customFontFamily ?? "";
		this.currentEinkMode = profile.einkMode === true;
		this.currentTextAlign = profile.textAlign;
		this.currentTheme = profile.theme;
		this.containerEl?.toggleClass("yh-epub-eink", this.currentEinkMode);
		this.contextMenuEl?.toggleClass("yh-epub-eink-context", this.currentEinkMode);
	}

	private updateReadingProfile(profile: EpubReadingProfile, persist = true): void {
		const next = normalizeEpubReadingProfile(profile);
		const flowChanged = next.flow !== this.readingProfile.flow;
		const previousCfi = this.currentCfi;
		const view = this.foliateView;
		this.readingProfile = next;
		this.applyProfileState(next);

		this.layoutController?.setLayout(next.flow, next.contentWidth);
		this.applyFoliateAppearance();
		if (view && previousCfi) this.scheduleResizeRestore(previousCfi);
		if (flowChanged && this.toolbarEl) {
			this.renderToolbar();
		}
		if (persist) {
			this.scheduleProfileSave();
		}
	}

	private scheduleProfileSave(): void {
		if (this.profileSaveTimer !== null) {
			window.clearTimeout(this.profileSaveTimer);
		}
		this.profileSaveTimer = window.setTimeout(() => {
			this.profileSaveTimer = null;
			void this.persistReadingProfile();
		}, 350);
	}

	private async flushProfileSave(): Promise<void> {
		if (this.profileSaveTimer === null) return;
		window.clearTimeout(this.profileSaveTimer);
		this.profileSaveTimer = null;
		await this.persistReadingProfile();
	}

	private async persistReadingProfile(): Promise<void> {
		try {
			await this.saveReadingProfile(this.readingProfile);
		} catch (error) {
			console.error("yh-inklight: EPUB reading profile save failed", error);
			new Notice("EPUB 阅读排版保存失败，请检查当前设备的排版设置");
		}
	}

	private openReadingSettings(): void {
		new EpubReadingSettingsModal(
			this.app,
			this.readingProfile,
			(profile) => this.updateReadingProfile(profile),
			async () => this.resetReadingProfile(),
		).open();
	}

	/** 视图类型标识，供 Obsidian workspace 路由 */
	override getViewType(): string {
		return EPUB_READER_VIEW_TYPE;
	}

	/** leaf 标签页显示的标题 */
	override getDisplayText(): string {
		return this.file?.basename ?? "EPUB Reader";
	}

	/** 声明此视图可以打开 EPUB 及 foliate 支持的所有电子书格式 */
	override canAcceptExtension(extension: string): boolean {
		return (SUPPORTED_BOOK_EXTENSIONS as readonly string[]).includes(extension.toLowerCase());
	}

	/** 视图打开时构建 DOM 骨架 */
	override async onOpen(): Promise<void> {
		this.containerEl.addClass("yh-epub-reader");
		this.containerEl.toggleClass("yh-epub-eink", this.currentEinkMode);
		this.buildLayout();
		this.startReadingTimeTracker();
	}

	/** 视图关闭时释放 foliate 资源与定时器 */
	override async onClose(): Promise<void> {
		this.bookSession++;
		await this.finishBook();
		await this.flushProfileSave();
		this.stopReadingTimeTracker();
		this.dismissContextMenu();
		this.destroyRendition();
		this.navigationController.dispose();
	}

	// ================================================================
	// 文件加载（FileView 核心）
	// ================================================================

	/**
	 * Obsidian FileView 文件加载钩子。
	 * 读取 EPUB 二进制内容 → foliate-js 解析 → 渲染 → 恢复进度。
	 *
	 * @param file - 用户打开的 EPUB TFile
	 */
	override async onLoadFile(file: TFile): Promise<void> {
		const session = ++this.bookSession;
		await this.finishBook();
		await this.flushProfileSave();
		if (session !== this.bookSession) return;
		this.destroyRendition();

		try {
			const sourceMtime = file.stat.mtime;
			const arrayBuffer = await this.app.vault.readBinary(file);
			if (session !== this.bookSession) return;
			const view = await createFoliateView(this.readerContainerEl);
			if (session !== this.bookSession) { view.close?.(); return; }
			this.foliateView = view;
			this.configureFoliateView(this.foliateView);
			this.registerFoliateEvents(this.foliateView);
			await openBookFromBuffer(this.foliateView, arrayBuffer, file.name);
			if (session !== this.bookSession) return;
			guardPaginatorResize(this.foliateView);
			// The overlay lives in the renderer's closed shadow root. Forward its
			// parts through foliate-view so Obsidian's styles.css can style it.
			const renderer = this.foliateView.renderer as unknown as HTMLElement | undefined;
			if (renderer) {
				const existingParts = renderer.getAttribute("exportparts") ?? "";
				renderer.setAttribute("exportparts", [existingParts, "yh-epub-annotation-fill", "yh-epub-annotation-line"].filter(Boolean).join(","));
			}
			void this.cacheOpenedBookCover(file.path, sourceMtime, this.foliateView.book);
			this.applyFoliateLayout();
			const book = this.foliateView.book;
			this.outline = chapters(book?.toc ?? [], book?.sections ?? []);
			this.tocEntries = this.outline.filter(r => r.spineIndex >= 0).sort((a, b) => a.spineIndex - b.spineIndex);
			this.resizeObserver?.observe(this.readerContainerEl);
			this.applyFoliateAppearance();

			await this.restoreProgress();
			if (session !== this.bookSession) return;
			this.progressFile = file;
			this.updateActivity();

			this.renderToolbar();
			this.renderSidebar();
		} catch (error) {
			if (session !== this.bookSession) return;
			console.error("yh-inklight: EPUB load failed", error);
			new Notice(`墨光 EPUB 加载失败: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

	private async cacheOpenedBookCover(path: string, sourceMtime: number, book: FoliateViewHandle["book"]): Promise<void> {
		const cover = await extractFoliateCover(book);
		if (cover && await this.coverCache.put(path, sourceMtime, cover)) this.refreshLibrary(path);
	}

	/**
	 * Obsidian FileView 文件卸载钩子。
	 * flush 阅读时间并销毁 foliate-view。
	 *
	 * @param _file - 即将卸载的 TFile（未使用）
	 */
	override async onUnloadFile(_file: TFile): Promise<void> {
		if (this.progressFile && _file !== this.progressFile) return;
		const session = ++this.bookSession;
		await this.finishBook();
		await this.flushProfileSave();
		if (session === this.bookSession) this.destroyRendition();
	}

	// ================================================================
	// 布局构建
	// ================================================================

	/**
	 * 构建完整的 DOM 布局骨架：
	 * 工具栏 → [侧边栏 | 阅读区] → 进度条
	 */
	private buildLayout(): void {
		this.containerEl.empty();

		this.toolbarEl = this.containerEl.createDiv({ cls: "yh-epub-toolbar" });

		const body = this.containerEl.createDiv({ cls: "yh-epub-body" });

		this.sidebarContainerEl = body.createDiv({ cls: "yh-epub-sidebar" });
		this.sidebarContainerEl.toggleClass("is-open", this.sidebarOpen);

		const sidebarTabs = this.sidebarContainerEl.createDiv({ cls: "yh-epub-sidebar-tabs" });
		const tocTab = sidebarTabs.createEl("button", {
			cls: "yh-epub-sidebar-tab is-active",
			text: "目录",
			attr: { type: "button", "data-tab": "toc" },
		});
		tocTab.addEventListener("click", () => this.setSidebarTab("toc"));
		const searchTab = sidebarTabs.createEl("button", {
			cls: "yh-epub-sidebar-tab",
			text: "搜索",
			attr: { type: "button", "data-tab": "search" },
		});
		searchTab.addEventListener("click", () => this.setSidebarTab("search"));

		this.sidebarContentEl = this.sidebarContainerEl.createDiv({ cls: "yh-epub-sidebar-content" });

		this.readerContainerEl = body.createDiv({ cls: "yh-epub-reader-area" });
		this.sidebarBackdropEl = body.createDiv({ cls: "yh-epub-sidebar-backdrop" });
		this.sidebarBackdropEl.addEventListener("click", () => this.setSidebarOpen(false));
		if (typeof ResizeObserver !== "undefined") {
			this.resizeObserver = new ResizeObserver(() => this.scheduleResizeRestore());
		}

		const progress = this.containerEl.createDiv({ cls: "yh-epub-progress" });
		this.progressFill = progress.createDiv({ cls: "yh-epub-progress-bar" }).createDiv({ cls: "yh-epub-progress-fill" });
		this.progressText = progress.createDiv({ cls: "yh-epub-progress-text" });
		for (const prev of [true, false]) {
			const title = prev ? "上一页" : "下一页";
			const button = progress.createEl("button", {
				cls: "yh-epub-toolbar-btn", attr: { type: "button", title, "aria-label": title },
			});
			setIcon(button, prev ? "chevron-left" : "chevron-right");
			button.onclick = () => prev ? this.prevPage() : this.nextPage();
			if (prev) progress.prepend(button);
		}

		this.navigationController.attachContainer(this.readerContainerEl);
	}

	// ================================================================
	// 工具栏
	// ================================================================

	/**
	 * 渲染工具栏：侧边栏切换、书名、阅读设置、搜索、翻页模式和导航按钮。
	 */
	private renderToolbar(): void {
		this.toolbarEl.empty();

		const toggleBtn = this.toolbarEl.createEl("button", {
			cls: "yh-epub-toolbar-btn",
			attr: { type: "button", title: "目录", "aria-label": "目录" },
		});
		setIcon(toggleBtn, "menu");
		const back = this.backButton = this.toolbarEl.createEl("button", {
			cls: "yh-epub-toolbar-btn", attr: { "aria-label": "回到跳转前", title: "回到跳转前" },
		});
		setIcon(back, "arrow-left");
		back.hidden = !this.canJumpBack();
		back.addEventListener("click", () => this.jumpBack());
		toggleBtn.addEventListener("click", () => this.toggleSidebar());

		this.toolbarEl.createDiv({
			cls: "yh-epub-toolbar-title",
			text: this.file?.basename ?? "",
			attr: { title: this.file?.basename ?? "" },
		});

		const settingsBtn = this.toolbarEl.createEl("button", {
			cls: "yh-epub-toolbar-btn",
			attr: { type: "button", title: "阅读排版设置", "aria-label": "阅读排版设置" },
		});
		settingsBtn.setText("Aa");
		settingsBtn.addEventListener("click", () => this.openReadingSettings());

		// 搜索按钮打开侧栏搜索标签，搜索输入框不再挂在工具栏中。
		const searchBtn = this.toolbarEl.createEl("button", {
			cls: "yh-epub-toolbar-btn",
			attr: { type: "button", title: "搜索全文", "aria-label": "搜索全文" },
		});
		setIcon(searchBtn, "search");
		this.toolbarEl.append(settingsBtn);
		searchBtn.addEventListener("click", () => this.openSidebarTab("search"));

		const flowBtn = this.toolbarEl.createEl("button", {
			cls: "yh-epub-toolbar-btn yh-wide-action",
			attr: { type: "button", "aria-label": "切换阅读流", title: this.currentFlowMode === "paginated" ? "切换为滚动" : "切换为分页" },
		});
		setIcon(flowBtn, this.currentFlowMode === "paginated" ? "align-justify" : "columns");
		flowBtn.addEventListener("click", () => this.toggleFlowMode());

		const prevBtn = this.toolbarEl.createEl("button", {
			cls: "yh-epub-toolbar-btn yh-wide-action",
			attr: { type: "button", title: "上一页", "aria-label": "上一页" },
		});
		setIcon(prevBtn, "chevron-left");
		prevBtn.addEventListener("click", () => this.prevPage());

		const nextBtn = this.toolbarEl.createEl("button", {
			cls: "yh-epub-toolbar-btn yh-wide-action",
			attr: { type: "button", title: "下一页", "aria-label": "下一页" },
		});
		setIcon(nextBtn, "chevron-right");
		nextBtn.addEventListener("click", () => this.nextPage());
	}

	// ================================================================
	// 侧边栏
	// ================================================================

	/**
	 * 切换侧边栏显示/隐藏。
	 */
	private toggleSidebar(): void {
		if (this.sidebarOpen && this.activeSidebarTab === "toc") this.setSidebarOpen(false);
		else this.openSidebarTab("toc");
	}

	private setSidebarOpen(open: boolean): void {
		this.sidebarOpen = open;
		this.sidebarContainerEl.toggleClass("is-open", open);
		this.sidebarBackdropEl.toggleClass("is-open", open);
		this.renderSidebar();
	}

	private setSidebarTab(tab: "toc" | "search"): void {
		this.activeSidebarTab = tab;
		this.sidebarContainerEl.querySelectorAll<HTMLElement>(".yh-epub-sidebar-tab").forEach((button) => {
			button.toggleClass("is-active", button.dataset.tab === tab);
		});
		this.renderSidebar();
	}

	private openSidebarTab(tab: "toc" | "search"): void {
		if (!this.sidebarOpen || this.activeSidebarTab !== tab) {
			this.sidebarOpen = true;
			this.sidebarContainerEl.addClass("is-open");
			this.sidebarBackdropEl.addClass("is-open");
			this.setSidebarTab(tab);
		}
		if (tab === "search") {
			this.searchController?.focus();
		}
	}

	/**
	 * 渲染侧边栏内容。搜索与目录共享同一侧栏入口，避免重复搜索 UI。
	 */
	private renderSidebar(): void {
		this.searchController?.dispose();
		this.searchController = null;
		this.sidebarContentEl.empty();
		this.activeChapter = undefined;
		this.chapterButtons = [];
		if (!this.sidebarOpen) return;
		if (this.activeSidebarTab === "search") {
			this.searchController = new EpubSearchController(this.sidebarContentEl, {
				getFoliateView: () => this.foliateView,
				getSearchContents: () => this.collectFoliateDocs().map((doc) => ({ doc })),
				onNavigate: (cfi) => void this.jump(cfi, true),
			});
			this.searchController.render();
			return;
		}
		this.renderTocList();
	}

	private annotationsDirty = false;

	/**
	 * 渲染目录列表，点击条目跳转到对应章节。
	 */
	private renderTocList(): void {
		const root = this.sidebarContentEl;
		if (!this.outline.length) {
			root.createDiv({ cls: "yh-epub-empty", text: "未找到目录信息。" });
			return;
		}
		const input = this.outline.length > 30 ? root.createEl("input", {
			cls: "yh-epub-search-input", attr: { type: "search", placeholder: "筛选目录", "aria-label": "筛选目录" },
		}) : null;
		const status = root.createDiv({ cls: "yh-reader-status", attr: { role: "status" } });
		const list = root.createDiv({ cls: "yh-epub-toc-list" });
		this.chapterButtons = this.outline.map(entry => {
			const item = list.createEl("button", { cls: "yh-epub-toc-item", text: entry.label, title: entry.label });
			item.disabled = !entry.href;
			item.style.paddingInlineStart = (8 + Math.min(entry.depth, 4) * 12) + "px";
			item.addEventListener("click", () => void this.jump(entry.href, true));
			return item;
		});
		const filter = () => {
			const visible = matchingChapters(this.outline, input?.value ?? "");
			this.chapterButtons.forEach((el, i) => el.hidden = !visible.has(i));
			status.setText(visible.size ? "显示 " + visible.size + " / " + this.outline.length : "没有匹配章节");
		};
		input?.addEventListener("input", filter);
		filter();
		this.markChapter();
		this.activeChapter?.scrollIntoView({ block: "nearest" });
	}

	private markChapter(): void {
		if (!this.chapterButtons.length) return;
		const next = this.chapterButtons[currentChapterIndex(this.outline, this.currentHref, this.currentSectionIndex)];
		if (next === this.activeChapter) return;
		this.activeChapter?.removeClass("is-current");
		this.activeChapter?.removeAttribute("aria-current");
		next?.addClass("is-current");
		next?.setAttribute("aria-current", "location");
		this.activeChapter = next;
	}

	private closeSidebarOnCoarsePointer(): void {
		if (this.containerEl.clientWidth <= 720 || window.matchMedia?.("(pointer: coarse)").matches) {
			this.setSidebarOpen(false);
		}
	}

	private cancelRestore(): void {
		if (this.resizeRestoreTimer !== null) window.clearTimeout(this.resizeRestoreTimer);
		this.resizeRestoreTimer = null;
		this.restoreAnchor = "";
	}

	private restoreAnchor = "";
	private scheduleResizeRestore(anchor = this.currentCfi): void {
		if (!this.foliateView || !anchor || this.navigating) return;
		if (this.resizeRestoreTimer !== null) window.clearTimeout(this.resizeRestoreTimer);
		this.restoreAnchor ||= anchor;
		this.resizeRestoreTimer = window.setTimeout(() => {
			const cfi = this.restoreAnchor;
			this.cancelRestore();
			this.layoutController?.apply();
			if (this.foliateView && cfi) {
				void this.foliateView.goTo(cfi);
			}
		}, 120);
	}

	// ================================================================
	// 兼容旧版书签数据（运行时入口已下线）
	// ================================================================

	/**
	 * 检查当前 CFI 是否已有书签。
	 */
	// ================================================================
	// foliate 事件注册
	// ================================================================

	/**
	 * 配置 foliate-view 的布局属性。
	 */
	private configureFoliateView(view: FoliateViewHandle): void {
		this.layoutController = new EpubLayoutController(view, this.currentFlowMode, this.currentContentWidth);
		this.layoutController.initialize();
	}

	/**
	 * 注册 foliate 事件：section load、位置变更、标注绘制、标注点击。
	 */
	private registerFoliateEvents(view: FoliateViewHandle): void {
		view.addEventListener("link", this.handleLink);
		view.addEventListener("load", this.handleFoliateLoad as EventListener);
		view.addEventListener("relocate", this.handleFoliateRelocate as EventListener);
		view.addEventListener("draw-annotation", this.handleFoliateDrawAnnotation as EventListener);
	}

	// ================================================================
	// 安全处理
	// ================================================================

	// （安全过滤已在 foliate load 事件中处理）

	// ================================================================
	// 选区事件 & 上下文菜单
	// ================================================================

	/**
	 * 处理 foliate 文本选区事件。
	 * 记录选区 CFI 和文本，在选区位置显示浮动上下文菜单。
	 *
	 * @param cfiRange - foliate 由 Range 生成的 CFI 范围字符串
	 * @param doc - foliate load 事件提供的 section document
	 */
	private handleTextSelected(snapshot: EpubSelectionSnapshot): void {
		if (!snapshot.text) {
			this.dismissContextMenu();
			return;
		}

		this.lastSelectedCfiRange = snapshot.cfiRange;
		this.lastSelectedText = snapshot.text;

		this.showContextMenu(
			snapshot.rect.left,
			snapshot.rect.top + snapshot.rect.height,
			snapshot.text,
			snapshot.cfiRange,
			snapshot.rect.top,
		);
	}

	/**
	 * 在指定位置显示浮动上下文菜单。
	 * 与 Markdown、PDF 共用高亮颜色顺序及批注、复制和总览操作。
	 *
	 * @param left - 菜单左侧像素位置（相对于视口）
	 * @param top - 菜单顶部像素位置（相对于视口）
	 * @param text - 选中的文本内容
	 * @param cfiRange - 选区的 CFI 范围
	 */
	private undock?: () => void;

	private showContextMenu(left: number, top: number, text: string, cfiRange: string, selectionTop = top): void {
		this.dismissContextMenu();

		const menu = document.body.createDiv({ cls: "yh-epub-context-menu" });
		menu.toggleClass("yh-epub-eink-context", this.currentEinkMode);

		const colorRow = menu.createDiv({ cls: "yh-epub-context-colors" });
		for (const color of ANNOTATION_COLORS) {
			const dot = colorRow.createEl("button", {
				cls: `yh-epub-context-dot yh-dot--${color}`,
				attr: {
					type: "button",
					title: `高亮 ${COLOR_LABELS[color]}`,
					"aria-label": `高亮 ${COLOR_LABELS[color]}`,
				},
			});
			dot.style.background = EPUB_COLOR_MAP[color];
			dot.addEventListener("click", () => {
				void this.createHighlight(color, cfiRange, text);
				this.dismissContextMenu();
			});
		}

		menu.createDiv({ cls: "yh-toolbar-sep" });
		const action = (label: string, icon: string, run: () => void) => {
			const button = menu.createEl("button", {
				cls: "yh-toolbar-action yh-epub-context-note-btn",
				attr: { type: "button", title: label, "aria-label": label },
			});
			setIcon(button, icon);
			button.onclick = () => { this.dismissContextMenu(); run(); };
		};
		action("添加批注", "message-square", () => void this.openNoteModal(cfiRange, text));
		action("复制", "copy", () => void navigator.clipboard.writeText(text).then(
			() => new Notice("已复制"), () => new Notice("复制失败")));
		if (this.openOverview) action("打开总览", "list", this.openOverview);

		document.body.appendChild(menu);
		const clampedLeft = Math.max(8, Math.min(left, window.innerWidth - menu.offsetWidth - 8));
		const clampedTop = Math.max(8, Math.min(top + 8, window.innerHeight - menu.offsetHeight - 8));
		menu.style.left = `${clampedLeft}px`;
		menu.style.top = `${clampedTop}px`;

		this.contextMenuEl = menu;
		this.undock = dockSelection(menu, () => ({ top: selectionTop, bottom: top }));
		this.containerEl.addClass("yh-selecting");

		// 点击菜单外部关闭（立即响应，不等 8 秒）
		this.contextMenuOutsideHandler = (ev: PointerEvent) => {
			if (this.contextMenuEl && ev.target instanceof Node && !this.contextMenuEl.contains(ev.target)) {
				this.dismissContextMenu();
			}
		};
		window.setTimeout(() => {
			if (this.contextMenuOutsideHandler) {
				document.addEventListener("pointerdown", this.contextMenuOutsideHandler, true);
			}
		}, 0);

		this.contextMenuDismissTimer = window.setTimeout(() => {
			this.dismissContextMenu();
		}, 8_000);
	}

	/**
	 * 销毁当前浮动上下文菜单。
	 */
	private contextMenuOutsideHandler: ((ev: PointerEvent) => void) | null = null;

	private dismissContextMenu(): void {
		if (this.contextMenuDismissTimer !== null) {
			window.clearTimeout(this.contextMenuDismissTimer);
			this.contextMenuDismissTimer = null;
		}
		if (this.contextMenuOutsideHandler) {
			document.removeEventListener("pointerdown", this.contextMenuOutsideHandler, true);
			this.contextMenuOutsideHandler = null;
		}

		if (this.contextMenuEl) {
			this.undock?.();
			this.undock = undefined;
			this.containerEl.removeClass("yh-selecting");
			this.contextMenuEl.remove();
			this.contextMenuEl = null;
		}
	}

	// ================================================================
	// 标注 CRUD
	// ================================================================

	/**
	 * 在当前选区创建指定颜色的高亮标注。
	 * 将标注保存到 sidecar 并渲染到 foliate 高亮层。
	 *
	 * @param color - 高亮颜色
	 * @param cfiRange - CFI 范围
	 * @param text - 选中的文本
	 */
	private async createHighlight(color: AnnotationColor, cfiRange: string, text: string): Promise<void> {
		if (!this.file || !this.foliateView) {
			return;
		}

		const chapter = this.currentChapter;
		const style = this.pluginSettings.epubHighlightStyle;
		const now = new Date().toISOString();
		const id = crypto.randomUUID();

		const annotation: EpubHighlightAnnotation = {
			id,
			type: "epub-highlight",
			color,
			style,
			anchor: { cfiRange, chapter, selectedText: text },
			createdAt: now,
		};

		try {
			await this.store.addEpubHighlight(this.file, annotation);
			this.renderAnnotationOnRendition(annotation);
			if (this.file) this.refreshAnnotations(this.file);
			this.offerAnnotationUndo(this.file, annotation.id, "高亮");
		} catch (error) {
			console.error("yh-inklight: EPUB highlight creation failed", error);
			new Notice("画线创建失败");
		}
	}

	/**
	 * 打开标注弹窗，让用户输入笔记内容后保存为 EpubCommentAnnotation。
	 *
	 * @param cfiRange - CFI 范围
	 * @param text - 选中的文本
	 */
	private openNoteModal(cfiRange: string, text: string): void {
		if (!this.file || !this.foliateView) {
			return;
		}

		const chapter = this.currentChapter;

		new EpubNoteModal(
			this.app,
			text,
			this.pluginSettings.annotationTags,
			{
				color: this.pluginSettings.defaultHighlightColor,
				style: this.pluginSettings.epubHighlightStyle,
			},
			async (result: EpubNoteResult) => {
				if (!result.note.trim()) {
					return;
				}
				const now = new Date().toISOString();
				const annotation: EpubCommentAnnotation = {
					id: crypto.randomUUID(),
					type: "epub-comment",
					color: result.color,
					style: result.style,
					anchor: { cfiRange, chapter, selectedText: text },
					note: result.note.trim(),
					tagId: result.tagId,
					tagLabelSnapshot: result.tagLabelSnapshot,
					// 保留旧字段，便于旧版插件读取内置标签。
					noteType: result.tagId ? legacyNoteTypeForTag(result.tagId) : undefined,
					createdAt: now,
					collapsed: false,
					author: this.pluginSettings.defaultAuthor,
					updatedAt: now,
					replies: [],
					resolved: false,
				};

				try {
					await this.store.addEpubComment(this.file!, annotation);
					this.renderAnnotationOnRendition(annotation);
					if (this.file) this.refreshAnnotations(this.file);
					this.offerAnnotationUndo(this.file!, annotation.id, "批注");
				} catch (error) {
					console.error("yh-inklight: EPUB comment creation failed", error);
					new Notice("标注创建失败");
				}
			},
		).open();
	}

	/**
	 * 将单个标注渲染到 foliate 的高亮层。
	 * 根据 EpubHighlightStyle 选择填充/下划线/波浪线样式。
	 *
	 * @param annotation - 高亮或评论标注
	 */
	private renderAnnotationOnRendition(annotation: { id: string; color: AnnotationColor; style: EpubHighlightStyle; anchor: EpubCfiAnchor }): void {
		if (!this.foliateView) {
			return;
		}

		const meta = {
			value: annotation.anchor.cfiRange,
			id: annotation.id,
			color: annotation.color,
			style: annotation.style,
		};
		this.renderedAnnotationMeta.set(annotation.id, meta);

		void this.foliateView.addAnnotation(meta);
	}

	/**
	 * 恢复已保存的所有标注到 foliate 高亮层。
	 * 在 book 加载完成后调用。
	 */
	private restoreAnnotations(): void {
		if (!this.file || !this.foliateView) {
			return;
		}

		const document = this.store.getCachedDocument(this.file.path);
		if (!document) {
			return;
		}

		for (const highlight of document.epubHighlights) {
			this.renderAnnotationOnRendition(highlight);
		}

		for (const comment of document.epubComments) {
			this.renderAnnotationOnRendition(comment);
		}
	}

	/**
	 * 删除指定标注并从 foliate 高亮层移除。
	 *
	 * @param annotationId - 要删除的标注 ID
	 */
	private async deleteAnnotation(annotationId: string): Promise<void> {
		if (!this.file) {
			return;
		}

		try {
			const document = this.store.getCachedDocument(this.file.path);
			const annotation = document
				? [...document.epubHighlights, ...document.epubComments].find((item) => item.id === annotationId)
				: null;
			await this.store.removeAnnotation(this.file, annotationId);
			if (annotation) {
				this.removeFoliateAnnotation(annotation);
			}
			this.refreshRenditionAnnotations();
			if (this.file) this.refreshAnnotations(this.file);
			new Notice("标注已删除");
		} catch (error) {
			console.error("yh-inklight: EPUB annotation deletion failed", error);
			new Notice("标注删除失败");
		}
	}

	/**
	 * 清除 foliate 上所有标注高亮，然后重新渲染已保存的标注。
	 * 用于标注增删后的全量刷新。
	 */
	private refreshRenditionAnnotations(): void {
		if (!this.foliateView || !this.file) {
			return;
		}

		// 用 tracked meta remove 所有已渲染标注，不依赖 sidecar 缓存——
		// 这样外部删除（侧栏）后被删的标注也能从 foliate 层正确移除，再按当前 sidecar 全量重绘。
		for (const meta of this.renderedAnnotationMeta.values()) {
			try {
				this.foliateView.deleteAnnotation(meta);
			} catch {
				/* foliate may already have cleared the overlay */
			}
		}
		this.renderedAnnotationMeta.clear();

		this.restoreAnnotations();
	}

	// ================================================================
	// 位置事件 & 进度
	// ================================================================

	/**
	 * 处理 foliate relocate 事件。
	 * 更新当前章节、百分比、进度条显示，并触发进度保存。
	 *
	 * @param detail - foliate relocate event detail
	 */
	private handleRelocated(detail: FoliateRelocateDetail): void {
		const cfi = normalizeCfi(detail?.cfi);
		const percent = normalizePercent(detail?.fraction ?? this.currentPercent);
		const spineIndex = detail.section?.current ?? detail.index ?? this.currentSectionIndex;
		const href = detail.tocItem?.href ?? "";
		const changed = this.currentHref !== href || this.currentSectionIndex !== spineIndex;

		this.currentCfi = cfi || this.currentCfi;
		this.currentSectionIndex = Number.isFinite(spineIndex) ? spineIndex : 0;
		this.currentHref = href;
		if (changed) this.markChapter();
		this.currentChapter = detail?.tocItem?.label ?? resolveChapterLabel(this.tocEntries, this.currentSectionIndex);
		this.currentPercent = percent;

		this.updateProgressBar(percent);
		this.debouncedSaveProgress(this.currentCfi, percent);
	}

	/**
	 * 更新底部进度条的填充和文本。
	 *
	 * @param percent - 当前进度百分比（0-1）
	 */
	private updateProgressBar(percent: number): void {
		const width = Math.round(percent * 100) + "%";
		const remaining = this.formatRemainingTime();
		const text = remaining ? width + "  ·  " + remaining : width;
		if (this.progressFill.style.width !== width) this.progressFill.style.width = width;
		if (this.progressText.textContent !== text) this.progressText.setText(text);
	}

	/**
	 * 格式化剩余阅读时间文本。
	 * 基于已用阅读时间和当前百分比进行估算。
	 *
	 * @returns 剩余时间字符串，如 "剩余约 23 分钟"；若数据不足则返回空字符串
	 */
	private formatRemainingTime(): string {
		if (this.currentPercent <= 0.01 || this.readingTimeSeconds < 60) {
			return "";
		}

		const remainingFraction = 1 - this.currentPercent;
		if (remainingFraction <= 0) {
			return "已读完";
		}

		const estimatedRemainingSeconds = (this.readingTimeSeconds / this.currentPercent) * remainingFraction;
		const estimatedRemainingMinutes = Math.round(estimatedRemainingSeconds / 60);

		if (estimatedRemainingMinutes < 1) {
			return "剩余不到 1 分钟";
		}

		return `剩余约 ${estimatedRemainingMinutes} 分钟`;
	}

	/**
	 * 防抖保存阅读进度。
	 * 避免高频 relocated 事件导致过多的磁盘写入。
	 *
	 * @param cfi - 当前位置的 CFI 字符串
	 * @param percent - 当前进度百分比
	 */
	private debouncedSaveProgress(cfi: string, percent: number): void {
		if (this.progressSaveTimer !== null) {
			window.clearTimeout(this.progressSaveTimer);
		}

		const session = this.bookSession;
		this.progressSaveTimer = window.setTimeout(() => {
			if (this.bookSession !== session || !this.clock.active) return;
			this.progressSaveTimer = null;
			void this.saveCurrentProgress(cfi, percent);
		}, PROGRESS_SAVE_DEBOUNCE_MS);
	}

	/**
	 * 立即保存当前阅读进度到 sidecar。
	 *
	 * @param cfiOverride - 可选的 CFI 覆盖值
	 * @param percentOverride - 可选的百分比覆盖值
	 */
	private async saveCurrentProgress(cfiOverride?: string, percentOverride?: number): Promise<void> {
		const file = this.progressFile;
		if (!file) return;
		const session = this.bookSession;
		const cfi = cfiOverride ?? this.currentCfi;
		const percent = percentOverride ?? this.currentPercent;

		if (!cfi && percent <= 0) {
			return;
		}

		const progress: EpubReadingProgress = {
			cfi,
			chapter: this.currentChapter,
			percent,
			lastRead: new Date().toISOString(),
			readingTimeSeconds: this.readingTimeSeconds,
			estimatedRemainingMinutes: this.estimateRemainingMinutes(),
		};

		const fingerprint = JSON.stringify([cfi, percent, progress.chapter, progress.readingTimeSeconds]);
		if (fingerprint === this.lastSaved) return;
		for (let attempt = 0; attempt < 2; attempt++) {
			try {
				await this.store.saveEpubProgress(file, progress);
				if (session === this.bookSession) this.lastSaved = fingerprint;
				return;
			} catch (error) {
				if (attempt || this.progressFile !== file || this.bookSession !== session) {
					console.error("yh-inklight: EPUB progress save failed", error);
					return;
				}
			}
		}
	}

	/**
	 * 估算剩余阅读分钟数。
	 *
	 * @returns 估算剩余分钟数；若数据不足则返回 undefined
	 */
	private estimateRemainingMinutes(): number | undefined {
		if (this.currentPercent <= 0.01 || this.readingTimeSeconds < 60) {
			return undefined;
		}

		const remainingFraction = 1 - this.currentPercent;
		if (remainingFraction <= 0) {
			return 0;
		}

		const estimatedRemainingSeconds = (this.readingTimeSeconds / this.currentPercent) * remainingFraction;
		return Math.round(estimatedRemainingSeconds / 60);
	}

	/**
	 * 从 sidecar 恢复上次阅读进度并跳转。
	 */
	private async restoreProgress(): Promise<void> {
		if (!this.file || !this.foliateView) {
			return;
		}

		const view = this.foliateView;
		const session = this.bookSession;
		const progress = (await this.store.getDocument(this.file)).epubProgress;
		if (session !== this.bookSession) return;
		this.clock.reset(progress?.readingTimeSeconds ?? 0);
		const cfi = normalizeCfi(progress?.cfi ?? "");
		if (cfi) {
			try {
				await view.goTo(cfi);
				if (session !== this.bookSession) return;
				this.currentCfi = cfi;
			} catch {
				if (session !== this.bookSession) return;
				await showFoliateStart(view);
			}
		} else {
			await showFoliateStart(view);
		}
		if (session !== this.bookSession) return;
		if (progress) this.currentPercent = normalizePercent(progress.percent);
		this.updateProgressBar(this.currentPercent);
		this.restoreAnnotations();
	}

	// ================================================================
	// 渲染事件
	// ================================================================

	/**
	 * 处理 foliate section 加载后的渲染刷新。
	 * 刷新标注渲染（确保标注在章节切换后仍然可见）。
	 */
	private handleRendered(): void {
		this.restoreAnnotations();
	}

	// ================================================================
	// 键盘 & 滚轮导航
	// ================================================================

	/**
	 * 处理鼠标滚轮事件。
	 * 在分页模式下通过滚轮翻页，带防抖保护。
	 *
	 * @param event - 滚轮事件
	 */
	private handleWheel(event: WheelEvent): void {
		if (this.currentFlowMode !== "paginated") {
			return;
		}

		event.preventDefault();

		if (this.wheelDebounceTimer !== null) {
			return;
		}

		this.wheelDebounceTimer = window.setTimeout(() => {
			this.wheelDebounceTimer = null;
		}, WHEEL_DEBOUNCE_MS);

		if (event.deltaY > 0) {
			this.nextPage();
		} else if (event.deltaY < 0) {
			this.prevPage();
		}
	}

	/**
	 * 翻到下一页。
	 */
	private nextPage(): void {
		this.cancelRestore();
		if (!this.foliateView) {
			return;
		}
		const action = this.foliateView.next ?? this.foliateView.goRight;
		void action?.call(this.foliateView);
	}

	/**
	 * 翻到上一页。
	 */
	private prevPage(): void {
		this.cancelRestore();
		if (!this.foliateView) {
			return;
		}
		const action = this.foliateView.prev ?? this.foliateView.goLeft;
		void action?.call(this.foliateView);
	}

	// ================================================================
	// 导航
	// ================================================================

	canJumpBack(): boolean {
		return this.jumps.length > 0 && !this.navigating;
	}

	jumpBack(): void {
		if (this.canJumpBack()) void this.jump(this.jumps[this.jumps.length - 1], false, true);
	}

	private async jump(target: string, close = false, back = false): Promise<void> {
		const view = this.foliateView;
		if (!view || this.navigating || !target) return;
		this.cancelRestore();
		const from = this.currentCfi;
		this.navigating = true;
		try {
			const result = await view.goTo(target);
			if (this.foliateView !== view) return;
			if (!result) throw new Error("Unresolved destination");
			if (back) this.jumps.pop();
			else if (from !== target && from !== this.currentCfi) rememberJump(this.jumps, from);
			if (close) this.closeSidebarOnCoarsePointer();
		} catch {
			if (this.foliateView === view) new Notice("无法定位到该位置。");
		} finally {
			if (this.foliateView === view) {
				this.navigating = false;
				if (this.backButton) this.backButton.hidden = !this.canJumpBack();
			}
		}
	}

	private handleLink = (event: Event): void => {
		const href = (event as CustomEvent<{ href?: string }>).detail?.href;
		if (href && !event.defaultPrevented && event.cancelable) {
			event.preventDefault();
			void this.jump(href);
		}
	};

	/**
	 * 导航到指定标注的位置。
	 *
	 * @param annotationId - 标注 ID
	 */
	private navigateToAnnotation(annotationId: string): void {
		if (!this.file || !this.foliateView) {
			return;
		}

		const document = this.store.getCachedDocument(this.file.path);
		if (!document) {
			return;
		}

		const allAnnotations = [...document.epubHighlights, ...document.epubComments];
		const annotation = allAnnotations.find((item) => item.id === annotationId);
		if (!annotation?.anchor.cfiRange) {
			return;
		}

		void this.jump(annotation.anchor.cfiRange);
	}

	// ================================================================
	// 字号 & 主题
	// ================================================================

	/**
	 * 快速切换翻页模式；完整排版设置在阅读设置面板中维护。
	 */
	private toggleFlowMode(): void {
		const nextMode: EpubFlowMode = this.currentFlowMode === "paginated" ? "scrolled" : "paginated";
		this.updateReadingProfile({ ...this.readingProfile, flow: nextMode });
	}

	// ================================================================
	// 阅读时间追踪
	// ================================================================

	/**
	 * 启动阅读时间追踪。
	 * 注册 visibilitychange/blur/focus 事件监听，启动定期 flush 定时器。
	 */
	private startReadingTimeTracker(): void {
		const doc = this.containerEl.ownerDocument;
		const win = doc.defaultView ?? window;
		this.registerEvent(this.app.workspace.on("active-leaf-change", () => {
			this.updateActivity();
			if (this.annotationsDirty && this.app.workspace.activeLeaf === this.leaf) this.refreshExternalAnnotations();
		}));
		this.registerDomEvent(doc, "visibilitychange", () => this.updateActivity());
		this.registerDomEvent(win, "blur", () => this.updateActivity(false));
		this.registerDomEvent(win, "focus", () => this.updateActivity());
		this.readingTimeFlushTimer = window.setInterval(() => {
			this.updateActivity();
			if (this.clock.active) void this.saveCurrentProgress();
		}, READING_TIME_FLUSH_INTERVAL_MS);
	}

	private updateActivity(focused = this.containerEl.ownerDocument.hasFocus()): void {
		const active = !!this.progressFile && this.app.workspace.activeLeaf === this.leaf &&
			!this.containerEl.ownerDocument.hidden && focused;
		if (this.clock.setActive(active)) void this.saveCurrentProgress();
	}

	private async finishBook(): Promise<void> {
		if (this.progressSaveTimer !== null) window.clearTimeout(this.progressSaveTimer);
		this.progressSaveTimer = null;
		this.clock.setActive(false);
		if (this.progressFile) await this.saveCurrentProgress();
		this.progressFile = null;
		this.lastSaved = "";
	}

	private stopReadingTimeTracker(): void {
		if (this.readingTimeFlushTimer !== null) window.clearInterval(this.readingTimeFlushTimer);
		this.readingTimeFlushTimer = null;
	}

	// ================================================================
	// 外部跳转（供共用 AnnotationSidebarView 的 jumpTo 调用）
	// ================================================================

	/**
	 * 导航到指定 CFI 位置。
	 * 供共用 AnnotationSidebarView 的「跳转」按钮调用，
	 * 实现从总览面板跳回 EPUB 正文对应位置。
	 *
	 * @param cfiRange - CFI 范围字符串
	 */
	navigateToCfi(cfiRange: string): void {
		void this.jump(cfiRange);
	}

	/**
	 * 外部标注变更后刷新本视图。
	 * 供共用 AnnotationSidebarView 删除/编辑 EPUB 标注后调用，
	 * 重新从 sidecar 读取标注并重绘 foliate 高亮层，保留当前目录和搜索状态。
	 */
	refreshExternalAnnotations(): void {
		if (!this.containerEl.getClientRects().length && this.app.workspace.activeLeaf !== this.leaf) {
			this.annotationsDirty = true;
			return;
		}
		this.annotationsDirty = false;
		if (!this.file || !this.foliateView) {
			return;
		}
		this.refreshRenditionAnnotations();
	}

	/** 设置页保存 EPUB 排版后，同步已打开的阅读视图。 */
	refreshExternalSettings(): void {
		// Debounced book settings are newer than the stored profile until their save runs.
		if (this.profileSaveTimer !== null) return;
		const next = this.getReadingProfile();
		if (JSON.stringify(next) === JSON.stringify(this.readingProfile)) {
			return;
		}
		this.updateReadingProfile(next, false);
	}

	// ================================================================
	// 脚注预览 & 段落模式（Phase 4-B P3，均未实现）
	// ================================================================

	// ================================================================
	// 资源清理
	// ================================================================

	/**
	 * 销毁 foliate-view 实例，释放资源。
	 */
	private destroyRendition(): void {
		this.annotationsDirty = false;
		this.resizeObserver?.disconnect();
		this.currentCfi = this.currentHref = this.currentChapter = "";
		this.currentSectionIndex = this.currentPercent = 0;
		this.clock.reset();
		if (this.progressFill) this.updateProgressBar(0);
		this.currentLoadedDoc = null;
		this.jumps.length = 0;
		this.navigating = false;
		this.reviewCache.clear();
		this.outline = [];
		this.tocEntries = [];
		this.chapterButtons = [];
		this.activeChapter = undefined;
		this.previews.dispose();
		this.cancelRestore();
		if (this.progressSaveTimer !== null) {
			window.clearTimeout(this.progressSaveTimer);
			this.progressSaveTimer = null;
		}

		if (this.wheelDebounceTimer !== null) {
			window.clearTimeout(this.wheelDebounceTimer);
			this.wheelDebounceTimer = null;
		}
		if (this.profileSaveTimer !== null) {
			window.clearTimeout(this.profileSaveTimer);
			this.profileSaveTimer = null;
		}
		this.searchController?.dispose();
		this.searchController = null;
		this.selectionController.dispose();
		this.navigationController.disposeDocuments();
		this.layoutController = null;

		if (this.foliateView) {
			try {
				this.foliateView.removeEventListener("link", this.handleLink);
				this.foliateView.removeEventListener("load", this.handleFoliateLoad as EventListener);
				this.foliateView.removeEventListener("relocate", this.handleFoliateRelocate as EventListener);
				this.foliateView.removeEventListener("draw-annotation", this.handleFoliateDrawAnnotation as EventListener);
				this.foliateView.close?.();
			} catch {
				/* foliate-view 可能已经销毁 */
			}
			this.foliateView = null;
		}
		this.renderedAnnotationMeta.clear();

		if (this.readerContainerEl) {
			this.readerContainerEl.empty();
		}
	}

	private handleFoliateLoad = (event: Event): void => {
		const detail = (event as CustomEvent<FoliateLoadDetail>).detail;
		const doc = detail?.doc;
		if (!doc) {
			return;
		}
		const index = typeof detail.index === "number" ? detail.index : this.currentSectionIndex;
		this.currentLoadedDoc = doc;
		// Deferred fragment lookups are retryable once their section is available.
		for (const [key, result] of this.reviewCache) if (!result) this.reviewCache.delete(key);
		if (this.file) this.reviewReady?.(this.file.path);
		stripScriptsFromDocument(doc);
		void inlineBlockedStylesheets({ document: doc });
		this.previews.attach(this.app, doc, this.currentEinkMode);
		this.selectionController.attach(doc, index);
		this.navigationController.attachDocument(doc);
		this.handleRendered();
	};

	private handleFoliateRelocate = (event: Event): void => {
		this.handleRelocated((event as CustomEvent<FoliateRelocateDetail>).detail ?? {});
	};

	private handleFoliateDrawAnnotation = (event: Event): void => {
		const detail = (event as CustomEvent<FoliateDrawAnnotationDetail>).detail;
		if (!detail?.annotation || typeof detail.draw !== "function") {
			return;
		}
		const color = detail.annotation.color ?? this.pluginSettings.defaultHighlightColor;
		const style = detail.annotation.style ?? this.pluginSettings.epubHighlightStyle;
		detail.draw((rects) => this.createAnnotationOverlay(rects, color, style));
	};

	private createAnnotationOverlay(
		rects: Array<DOMRect | { left: number; top: number; width: number; height: number }>,
		color: AnnotationColor,
		style: EpubHighlightStyle,
	): SVGElement {
		const svgNS = "http://www.w3.org/2000/svg";
		const group = activeDocument.createElementNS(svgNS, "g");
		const rgba = EPUB_COLOR_MAP[color];

		for (const rect of rects) {
			const x = Number(rect.left) || 0;
			const y = Number(rect.top) || 0;
			const width = Number(rect.width) || 0;
			const height = Number(rect.height) || 0;
			if (width <= 0 || height <= 0) {
				continue;
			}

			if (style === "fill") {
				const highlight = activeDocument.createElementNS(svgNS, "rect");
				highlight.setAttribute("x", String(x));
				highlight.setAttribute("y", String(y));
				highlight.setAttribute("width", String(width));
				highlight.setAttribute("height", String(height));
				highlight.setAttribute("rx", "2");
				highlight.setAttribute("fill", rgba);
				highlight.setAttribute("part", "yh-epub-annotation-fill");
				group.appendChild(highlight);
				continue;
			}

			const line = activeDocument.createElementNS(svgNS, "line");
			line.setAttribute("x1", String(x));
			line.setAttribute("x2", String(x + width));
			line.setAttribute("y1", String(y + height - 2));
			line.setAttribute("y2", String(y + height - 2));
			line.setAttribute("stroke", rgba);
			line.setAttribute("stroke-width", style === "wavy" ? "1.5" : "2");
			line.setAttribute("stroke-linecap", "round");
			if (style === "wavy") {
				line.setAttribute("stroke-dasharray", "2 2");
			}
			line.setAttribute("part", "yh-epub-annotation-line");
			group.appendChild(line);
		}

		return group;
	}

	private removeFoliateAnnotation(annotation: { id: string; color: AnnotationColor; style: EpubHighlightStyle; anchor: EpubCfiAnchor }): void {
		if (!this.foliateView) {
			return;
		}
		const meta = this.renderedAnnotationMeta.get(annotation.id) ?? {
			value: annotation.anchor.cfiRange,
			id: annotation.id,
			color: annotation.color,
			style: annotation.style,
		};
		try {
			this.foliateView.deleteAnnotation(meta);
		} catch {
			/* foliate may already have cleared the visible overlay */
		}
		this.renderedAnnotationMeta.delete(annotation.id);
	}

	private applyFoliateAppearance(): void {
		if (!this.foliateView || !this.layoutController) {
			return;
		}
		const colors = this.themeManager.resolveThemeColors(this.currentTheme);
		this.layoutController.applyAppearance(
			colors,
			this.currentFontSize,
			this.currentLineHeight,
			this.currentFontFamily,
			this.currentCustomFontEnabled,
			this.currentCustomFontFamily,
			this.currentTextAlign,
			this.currentEinkMode,
			this.readerContainerEl,
		);
	}

	private applyFoliateLayout(): void {
		this.layoutController?.apply();
	}

	private findIframeForDocument(doc: Document): HTMLIFrameElement | null {
		const frameElement = doc.defaultView?.frameElement;
		if (frameElement instanceof HTMLIFrameElement) {
			return frameElement;
		}

		const contentFrame = this.foliateView?.renderer?.getContents?.()
			.find((content) => content.doc === doc)?.doc?.defaultView?.frameElement;
		if (contentFrame instanceof HTMLIFrameElement) {
			return contentFrame;
		}

		const visit = (root: ParentNode): HTMLIFrameElement | null => {
			const iframes = Array.from(root.querySelectorAll("iframe"));
			for (const iframe of iframes) {
				try {
					if (iframe.contentDocument === doc) {
						return iframe as HTMLIFrameElement;
					}
				} catch {
					/* cross-origin iframes are not expected, but ignore defensively */
				}
			}
			const elements = Array.from(root.querySelectorAll("*"));
			for (const element of elements) {
				const shadowRoot = (element as HTMLElement).shadowRoot;
				if (!shadowRoot) {
					continue;
				}
				const found = visit(shadowRoot);
				if (found) {
					return found;
				}
			}
			return null;
		};
		return visit(this.readerContainerEl);
	}

	/**
	 * 穿透 shadow DOM 收集所有 foliate iframe 的 contentDocument，供全文搜索使用。
	 * currentLoadedDoc 可能因翻页被 foliate 清空，这里实时遍历最可靠。
	 */
	private collectFoliateDocs(): Document[] {
		const docs: Document[] = [];
		const seen = new Set<Document>();
		const visit = (root: ParentNode): void => {
			const iframes = Array.from(root.querySelectorAll("iframe"));
			for (const iframe of iframes) {
				try {
					const d = (iframe as HTMLIFrameElement).contentDocument;
					if (d && d.body && !seen.has(d)) {
						seen.add(d);
						docs.push(d);
					}
				} catch {
					/* cross-origin iframe, ignore */
				}
			}
			const elements = Array.from(root.querySelectorAll("*"));
			for (const element of elements) {
				const shadowRoot = (element as HTMLElement).shadowRoot;
				if (shadowRoot) {
					visit(shadowRoot);
				}
			}
		};
		visit(this.readerContainerEl);
		// 加上缓存的 currentLoadedDoc 兜底
		if (this.currentLoadedDoc?.body && !seen.has(this.currentLoadedDoc)) {
			docs.push(this.currentLoadedDoc);
		}
		return docs;
	}

}
