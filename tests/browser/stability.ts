import { guardPaginatorResize, openBookFromBuffer } from "../../src/epub/EpubFoliateLoader";
import { EpubReaderView } from "../../src/epub/EpubReaderView";
import { normalizeEpubReadingProfile } from "../../src/storage/types";
import { ReadingLibraryView } from "../../src/epub/EpubBookshelfView";
import { EpubSearchController } from "../../src/epub/EpubSearch";
import { EpubPreviews, footnote } from "../../src/epub/EpubPreviews";
import { Component, Menu, Platform, TFile, editorInfoField } from "obsidian";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { createHighlightExtension } from "../../src/editor/highlightExtension";
import { refreshReadingViewHighlights, installReadingViewHighlights } from "../../src/editor/readingViewHighlight";
import { pdfSelections } from "./pdfSelection";
import { PdfAnnotationLayer } from "../../src/pdf/pdfAnnotationLayer";
import { AnnotationSidebarView } from "../../src/views/sidebarView";
import { DEFAULT_SETTINGS } from "../../src/storage/types";

const delay = (ms = 60) => new Promise(resolve => setTimeout(resolve, ms));
function assert(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message); }
const metrics: Record<string, unknown> = {};

// Only the fixture supplies Obsidian's DOM conveniences; the controllers below are production code.
for (const prototype of [Element.prototype, DocumentFragment.prototype]) {
  Object.assign(prototype, {
    createEl(this: Element, tag: string, options: any = {}) {
      const element = document.createElement(tag);
      const config = typeof options === "string" ? { cls: options } : options;
      if (config.cls) element.className = config.cls;
      if (config.text !== undefined) element.textContent = config.text;
      if (config.value !== undefined) (element as HTMLInputElement).value = config.value;
      for (const [name, value] of Object.entries(config.attr ?? {})) element.setAttribute(name, String(value));
      this.appendChild(element);
      return element;
    },
    createDiv(this: any, options: any) { return this.createEl("div", options); },
    createSpan(this: any, options: any) { return this.createEl("span", options); },
    empty(this: Element) { this.replaceChildren(); },
    addClass(this: Element, cls: string) { this.classList.add(cls); },
    removeClass(this: Element, cls: string) { this.classList.remove(cls); },
    toggleClass(this: Element, cls: string, active: boolean) { this.classList.toggle(cls, active); },
    setCssProps(this: HTMLElement, props: any) { Object.assign(this.style, props); },
    setText(this: Element, text: string) { this.textContent = text; },
  });
}

function anchor(source: string, text: string) {
  const startOffset = source.indexOf(text);
  return { startOffset, endOffset: startOffset + text.length, selectedText: text,
    prefix: source.slice(Math.max(0, startOffset - 20), startOffset), suffix: source.slice(startOffset + text.length, startOffset + text.length + 20) };
}

function annotationDocument(count: number, path = "samples/长文阅读与批注.md") {
  const highlights = Array.from({ length: count }, (_, i) => ({ id: `h-${i}`, color: "yellow", createdAt: "2026-10-23T00:00:00Z", anchor: { startOffset: i * 100, endOffset: i * 100 + 8, selectedText: `摘录 ${i}：阅读与思考`, prefix: "", suffix: "" } }));
  return { filePath: path, highlights, comments: highlights.map((h, i) => ({ id: `n-${i}`, highlightId: h.id, color: "yellow", anchor: h.anchor,
    content: `批注 ${i}：${i % 2 ? "需要进一步研究" : "这是一条洞见"}`, tagId: i % 2 ? "question" : "insight", createdAt: h.createdAt, updatedAt: h.createdAt })), pdfHighlights: [], pdfComments: [], epubHighlights: [], epubComments: [] } as any;
}

async function readingTests() {
  const root = document.createElement("article");
  document.body.appendChild(root);
  for (let i = 0; i < 500; i++) {
    const p = document.createElement("p");
    p.textContent = `unique-${String(i).padStart(4, "0")} ` + "plain text for a long reading paragraph. ".repeat(10);
    root.appendChild(p);
  }
  const source = root.textContent!;
  const marks = Array.from({ length: 500 }, (_, i) => ({ id: `mark-${i}`, color: "yellow" as const, anchor: anchor(source, `unique-${String(i).padStart(4, "0")}`) }));
  for (const count of [0, 100, 500]) {
    let walks = 0;
    const original = document.createTreeWalker;
    document.createTreeWalker = function (...args: Parameters<Document["createTreeWalker"]>) { walks++; return original.apply(document, args); };
    const start = performance.now();
    try { refreshReadingViewHighlights(root, marks.slice(0, count)); } finally { document.createTreeWalker = original; }
    metrics[`reading-${source.length}-${count}`] = { ms: Math.round(performance.now() - start), textWalks: walks };
    assert(root.querySelectorAll("mark.yh-highlight").length === count, `reading mark count ${count}`);
    assert(root.textContent === source, "reading changed source text");
    assert(walks === (count ? 1 : 0), "reading rebuilt the text index per annotation");
  }
  const missing = marks.map((mark, i) => ({ ...mark, id: `missing-${i}`, anchor: { ...mark.anchor, selectedText: "ZYXWVUTSRQPONMLKJIHGFEDCBA".repeat(2) } }));
  const start = performance.now();
  refreshReadingViewHighlights(root, missing);
  const elapsed = performance.now() - start;
  metrics.missing500 = Math.round(elapsed);
  assert(elapsed < 2000, "bounded reading projection still blocked the main thread");
  assert(root.querySelectorAll("mark").length === 0 && root.textContent === source, "missing quotes were drawn at a wrong location");
  root.replaceChildren();
  const paragraph = document.createElement("p");
  paragraph.append("before ");
  const strong = document.createElement("strong"); strong.textContent = "target"; paragraph.append(strong, " text after"); root.appendChild(paragraph);
  refreshReadingViewHighlights(root, [{ id: "cross", color: "green", anchor: anchor(root.textContent!, "target text") }]);
  assert([...root.querySelectorAll("mark")].map(mark => mark.textContent).join("") === "target text", "cross-node mark lost text");
  root.replaceChildren(document.createTextNode("--duplicate--duplicate--"));
  refreshReadingViewHighlights(root, [{ id: "duplicate", color: "green", anchor: anchor("duplicate", "duplicate") }]);
  assert(!root.querySelector("mark"), "ambiguous duplicate must not pick the first quote");
  root.replaceChildren(document.createTextNode("before target after"));
  let current: any[] = [{ id: "live", color: "blue", anchor: anchor(root.textContent!, "target") }];
  const children: Component[] = [];
  let changes = 0;
  const monitor = new MutationObserver(() => changes++);
  monitor.observe(root, { childList: true, subtree: true });
  installReadingViewHighlights({ root, marks: current, getMarks: () => current, context: { addChild(child: Component) { children.push(child); } } as any });
  await delay(180);
  const settled = changes;
  await delay(200);
  assert(changes === settled, "reading observer retriggers its own painting");
  root.firstChild!.textContent = "changed before ";
  await delay();
  assert(root.querySelector("mark")?.textContent === "target", "external text mutation did not repaint");
  current = [];
  refreshReadingViewHighlights(root, []);
  await delay(600);
  assert(!root.querySelector("mark"), "delayed mobile repaint restored a deleted annotation");
  monitor.disconnect();
  children.forEach(child => child.unload());
  root.remove();
}

async function editorTests() {
  let version = 0, reads = 0;
  const extension = createHighlightExtension({ getVersion: () => version, getDocument: () => {
    reads++; return { highlights: [{ id: "editor", color: "green", anchor: { startOffset: 0, endOffset: 6 } }], comments: [] } as any;
  }, rememberSelection: () => undefined });
  const parent = document.createElement("div"); document.body.appendChild(parent);
  const view = new EditorView({ parent, state: EditorState.create({ doc: "target text", extensions: [editorInfoField.init(() => ({ file: { path: "fixture.md" } } as any)), extension] }) });
  assert(reads === 1, "editor did not build initial highlights");
  view.dispatch({ selection: { anchor: 2 } });
  view.dispatch({ selection: { anchor: 3 } });
  assert(reads === 1, "cursor movement rebuilt the full annotation set");
  assert(parent.querySelector(".yh-highlight")?.textContent === "target", "editor highlight disappeared after cursor movement");
  version++; view.dispatch({}); assert(reads === 2, "store changes did not rebuild editor decoration");
  view.dispatch({ changes: { from: 0, insert: "before " } });
  assert(reads === 2, "ordinary typing rebuilt all editor decorations");
  assert(parent.querySelector(".yh-highlight")?.textContent === "target", "mapped editor highlight lost its quote");
  view.destroy(); parent.remove();
  metrics.editor = { cursorRebuilds: 0, dataAndEditRefresh: true };
}

async function pdfTests() {
  const host = document.createElement("div"); host.className = "workspace-leaf-content";
  const viewer = document.createElement("div"); viewer.className = "pdf-container";
  Object.assign(viewer.style, { height: "400px", overflow: "auto", position: "relative" });
  host.appendChild(viewer); document.body.appendChild(host);
  const pages = Array.from({ length: 1000 }, (_, index) => {
    const page = document.createElement("div"); page.dataset.pageNumber = String(index + 1); page.style.height = "600px"; page.textContent = `PDF page ${index + 1}`; viewer.appendChild(page); return page;
  });
  const file = Object.assign(new TFile(), { path: "fixture.pdf", extension: "pdf", name: "fixture.pdf" });
  let context: any = { file, viewerEl: viewer };
  let measured = 0;
  for (const page of pages) {
    const rect = page.getBoundingClientRect.bind(page);
    page.getBoundingClientRect = () => { measured++; return rect(); };
  }
  const data: any = annotationDocument(0, file.path);
  data.pdfHighlights = pages.map((_, index) => ({ id: `pdf-${index}`, color: "yellow", anchor: { pageNumber: index + 1, rects: [{ pageNumber: index + 1, left: 0.1, top: 0.2, width: 0.5, height: 0.03 }] } }));
  const component = new Component();
  let reads = 0;
  let deferred: ((doc: any) => void) | null = null;
  let wait = false;
  const layer = new PdfAnnotationLayer({ app: { workspace: { on() { return () => undefined; } }, vault: { on() { return () => undefined; } } } as any, component,
    viewerAdapter: { getLeafDocument: () => document, getContext: () => context, pages: () => pages, pageNumber: (page: HTMLElement) => Number(page.dataset.pageNumber), getActiveFile: () => context?.file, getViewState: () => ({ page: 1, totalPages: 12 }) } as any,
    getDocument: async () => { reads++; if (wait) return new Promise(resolve => { deferred = resolve; }); return data; },
    getCachedDocument: () => data, getProgress: async () => null, getSettings: () => ({ pdfProgressTracking: false }) as any,
  } as any);
  layer.register();
  await delay(150);
  const idle = reads;
  await delay(200);
  assert(reads === idle, "PDF observer is repainting at idle");
  const initialOverlays = host.querySelectorAll(".yh-pdf-highlight").length;
  assert(initialOverlays > 0 && initialOverlays < 12, "PDF must paint only visible pages");
  const unrelated = document.createElement("div"); unrelated.textContent = "unrelated sidebar change"; document.body.appendChild(unrelated);
  await delay(); assert(reads === idle, "PDF observes the whole document body"); unrelated.remove();
  const own = host.querySelector<HTMLElement>(".yh-pdf-highlight")!; own.style.opacity = "0.9";
  await delay(); assert(reads === idle, "own PDF highlight triggers rendering");
  const text = document.createElement("span"); text.textContent = "text layer ready"; pages[0].appendChild(text);
  await delay(); assert(reads > idle, "PDF page/text mutation no longer renders");
  measured = 0;
  viewer.scrollTop = 1200;
  await delay();
  assert(host.querySelector('[data-yh-id="pdf-2"]'), "PDF scrolling did not project the new visible page");
  assert(measured > 0 && measured < 80, "PDF scanned the entire 1000-page document: " + measured);
  metrics.pdfRects = measured;
  context = { file, viewerEl: host };
  layer.refresh(); await delay(120);
  const nestedIdle = reads;
  await delay(150);
  assert(reads === nestedIdle, "PDF self-loops when the viewer includes its overlay host");
  wait = true;
  layer.refresh(); await delay();
  assert(deferred, "PDF async fixture never started");
  layer.destroy(); context = null;
  deferred!(data); await delay();
  assert(!host.querySelector(".yh-pdf-layer"), "late PDF render recreated a destroyed overlay");
  component.unload(); host.remove();
  metrics.pdf = { idleReads: idle, initialOverlays, lateRenderDiscarded: true };
  let enabled = true, current: any = {file, viewer, page:17, total: 30};
  const written: any[] = [], jumps: number[] = [];
  const testLayer = new PdfAnnotationLayer({
    getSettings: () => ({pdfProgressTracking: enabled}),
    viewerAdapter: { getProgressState: () => current, goToPage: async (p: number) => { jumps.push(p); return true; },
      getActiveFile: () => current?.file, getLeafDocument: () => document, getContext: () => ({file:current.file, viewerEl:current.viewer}),
      getViewState: () => ({page:current.page,totalPages:current.total}), pages:()=>pages },
    saveProgress: async (f:any,p:any) => written.push([f.path,p.pageNumber,p.totalPages]),
    getProgress: async () => ({pageNumber:17})
  } as any);
  const real = window.setTimeout, timers: Function[] = [];
  try {
    window.setTimeout = ((fn: Function) => timers.push(fn)) as any;
    const scroll = () => (testLayer as any).updateCurrentPage();
    scroll();
    const restoring = testLayer.restoreProgress();
    current = {file:{path:"B.pdf"},viewer:host,page:2,total:4};
    await restoring;
    for (const fn of timers.splice(0)) await fn();
    assert(!written.length && !jumps.length, "slow A task crossed into B");
    scroll();
    current = {...current,viewer};
    for (const fn of timers.splice(0)) await fn();
    assert(!written.length,"same file, different window");
    current.page = 3; scroll(); enabled=false;
    for (const fn of timers.splice(0)) await fn();
    enabled=true; current.total=0; current.page=4; scroll();
    for (const fn of timers.splice(0)) await fn();
    assert(!written.length,"tracking disabled or unknown total");
    current.total=4; scroll();
    for (const fn of timers.splice(0)) await fn();
    assert(JSON.stringify(written)===JSON.stringify([["B.pdf",4,4]]),"lost valid page");
  } finally { window.setTimeout = real; testLayer.destroy(); }
}

async function mountSidebar(count = 500) {
  const appRoot = document.getElementById("app")!; appRoot.replaceChildren();
  const containerEl = document.createElement("div"); containerEl.className = "fixture-leaf";
  containerEl.appendChild(document.createElement("div"));
  const content = document.createElement("div"); content.className = "view-content"; containerEl.appendChild(content); appRoot.appendChild(containerEl);
  const file = Object.assign(new TFile(), { path: "samples/长文阅读与批注.md", name: "长文阅读与批注.md", basename: "长文阅读与批注", extension: "md" });
  let active: any = file;
  let documentData = annotationDocument(count, file.path);
  let reads = 0, collapsed = 0;
  let loader: (() => Promise<any>) | null = null;
  const workspace: any = { getActiveFile: () => active, on() { return () => undefined; }, rightSplit: { collapse() { collapsed++; } }, getLeaf: () => ({ async openFile() {} }) };
  const app = { workspace, vault: { getAbstractFileByPath: (path: string) => path === file.path ? file : null } };
  const store = { version: 1, async getDocument() { reads++; return loader ? loader() : documentData; }, async getIndexedDocuments() { reads++; return [documentData]; } };
  const view = new AnnotationSidebarView({ containerEl, app } as any, { store, settings: structuredClone(DEFAULT_SETTINGS) } as any);
  await view.onOpen();
  return { view, store, file, content, reads: () => reads, collapsed: () => collapsed, loseFocus: () => { active = null; }, setDocument: (data: any) => { documentData = data; store.version++; }, setLoader: (value: (() => Promise<any>) | null) => { loader = value; store.version++; } };
}

async function deletionMenuTests() {
  const fixture = await mountSidebar(1);
  let writes = 0, refreshes = 0, fail = true;
  const plugin = (fixture.view as any).plugin;
  plugin.refreshAnnotations = async () => { refreshes++; };
  plugin.store.deleteSelection = async (file: TFile, intent: any) => {
    assert(file === fixture.file && intent.scope === "pair", "unexpected deletion scope");
    writes++;
    if (fail) throw new Error("simulated write failure");
  };
  const actions = () => {
    fixture.content.querySelector(".yh-ov-card")!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true }));
    return (Menu as any).items.filter((i: any) => i.title.includes("删除"));
  };
  const pair = actions().find((i: any) => i.title === "删除高亮和关联批注");
  assert(pair, "missing explicit pair menu item");
  pair.click(); pair.click();
  await Promise.resolve();
  assert(writes === 1 && refreshes === 0, "failure refreshed or repeated");
  fail = false;
  actions()[0].click();
  await Promise.resolve();
  assert(Number(writes) === 2 && Number(refreshes) === 1, "retry or refresh failed");
  const data = annotationDocument(1);
  delete data.comments[0].highlightId;
  fixture.setDocument(data);
  await fixture.view.render();
  assert(actions().map((i: any) => i.title).join() === "仅删除高亮,仅删除此条批注", "inferred pair can cascade");
  data.comments[0].highlightId = "h-0";
  data.comments.push({ ...data.comments[0], id: "second" });
  fixture.setDocument(data);
  await fixture.view.render();
  assert(actions().map((i: any) => i.title).join() === "仅删除此条批注", "multi-comment parent can cascade");
  await fixture.view.onClose();
}

async function sidebarTests() {
  const { SelectionToolbar } = await import("../../src/editor/selectionToolbar");
  const toolbar = new SelectionToolbar({onHighlight() {}, onComment() {}, onCopy() {}, onOpenSidebar() {}});
  try {
    for (const cls of ["markdown-preview-view", "pdf-container"]) {
      const el = document.body.createDiv({cls, text:"selected body"});
      el.style.cssText = "position:fixed;bottom:10px";
      const range = document.createRange();
      range.selectNodeContents(el);
      const selection = window.getSelection()!;
      selection.removeAllRanges();
      selection.addRange(range);
      toolbar.showForSelection();
      const bar = document.querySelector<HTMLElement>(".yh-selection-toolbar.is-visible")!;
      const colors = bar.querySelectorAll("button[data-yh-color]");
      assert(colors.length === 6, "missing color choices");
      if (matchMedia("(pointer: coarse)").matches) {
        assert(bar.getBoundingClientRect().bottom < range.getBoundingClientRect().top, "selection obscured");
        assert(colors[5].getBoundingClientRect().bottom <= bar.querySelector(".yh-toolbar-action")!.getBoundingClientRect().top, "actions not separated");
      }
      selection.removeAllRanges();
      toolbar.hide();
      el.remove();
    }
  } finally { toolbar.destroy(); }
  await deletionMenuTests();
  const fixture = await mountSidebar();
  assert(fixture.content.querySelector(".yh-ov-title")?.textContent === "墨光批注", "missing annotation title");
  assert(!fixture.content.querySelector(".yh-ov-head [aria-label='阅读面板']"), "duplicate annotation navigation");
  assert(fixture.content.querySelectorAll(".yh-ov-card").length === 40, "sidebar eagerly mounted the whole library");
  assert(fixture.content.querySelector(".yh-ov-pagination")?.textContent?.includes("500"), "sidebar pagination lost results");
  const search = fixture.content.querySelector<HTMLInputElement>('input[type="search"]')!;
  fixture.loseFocus();
  search.value = "批注 499"; search.dispatchEvent(new Event("input")); await delay(240);
  assert(fixture.content.querySelectorAll(".yh-ov-card").length === 1, "search cannot find an item beyond page one");
  assert(search === fixture.content.querySelector('input[type="search"]'), "search rebuilt its input");
  assert(fixture.reads() === 1, "search reconstructed source documents despite a current cache");
  search.value = ""; search.dispatchEvent(new Event("input")); await delay(240);
  const tags = fixture.content.querySelector<HTMLSelectElement>(".yh-ov-tag-filter")!;
  assert(!tags.closest(".yh-ov-filter-row"), "mobile tags remain inside the collapsed filters");
  tags.value = "question"; tags.dispatchEvent(new Event("change")); await delay();
  assert(fixture.content.querySelector(".yh-ov-count")?.textContent?.includes("250"), "tag filtering changed its semantics");
  assert(fixture.reads() === 1, "tag selection bypassed the card cache");
  tags.value = "__all__"; tags.dispatchEvent(new Event("change")); await delay();
  fixture.content.querySelector<HTMLButtonElement>('[aria-label="下一页批注"]')!.click();
  assert(fixture.content.querySelector(".yh-ov-pagination")?.textContent?.includes("41"), "next page did not advance");
  fixture.content.querySelector<HTMLButtonElement>('[aria-label="Close panel"]')!.click();
  assert(fixture.collapsed() === 1 && fixture.content.querySelector(".yh-ov-pagination")?.textContent?.includes("41"), "mobile close detached the view or discarded state");
  let jumps = 0;
  (fixture.view as any).jumpTo = () => { jumps++; };
  const quote = fixture.content.querySelector<HTMLElement>(".yh-ov-quote")!;
  const range = document.createRange();
  range.selectNodeContents(quote);
  window.getSelection()!.removeAllRanges();
  window.getSelection()!.addRange(range);
  quote.click();
  assert(jumps === 0, "text selection triggered a jump");
  window.getSelection()!.removeAllRanges();
  quote.dispatchEvent(new PointerEvent("pointerdown"));
  quote.dispatchEvent(new MouseEvent("click", {detail:1, clientX:90}));
  assert(jumps === 0, "swipe triggered a jump");
  quote.click();
  fixture.content.querySelector<HTMLButtonElement>(".yh-ov-location")!.click();
  assert(Number(jumps) === 2, "quote or location failed to jump");
  let resolveOld: (data: any) => void = () => undefined;
  fixture.setLoader(() => new Promise(resolve => { resolveOld = resolve; }));
  const pending = (fixture.view as any).refreshList();
  fixture.setLoader(null); fixture.setDocument(annotationDocument(1));
  await (fixture.view as any).refreshList();
  resolveOld(annotationDocument(500)); await pending;
  assert(fixture.content.querySelectorAll(".yh-ov-card").length === 1, "old async query overwrote fresh results");
  let resolveClosed: (data: any) => void = () => undefined;
  fixture.setLoader(() => new Promise(resolve => { resolveClosed = resolve; }));
  const closing = (fixture.view as any).refreshList();
  await fixture.view.onClose(); resolveClosed(annotationDocument(500)); await closing;
  assert(fixture.content.querySelectorAll(".yh-ov-card").length === 1, "closed sidebar accepted a late render");
  metrics.sidebar = { pageSize: 40, searchBeyondFirstPage: true, cacheReadsBeforeInvalidation: 1, staleResultDiscarded: true };
}

async function engineTests(capture?: (name: string) => Promise<void>) {
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  root.style.height = "740px";
  const profile = normalizeEpubReadingProfile({});
  let attempts = 0;
  const store = { async saveEpubProgress() { if (++attempts === 1) throw Error("temporary"); } };
  const workspace = { on: () => () => undefined };
  const reader: any = new EpubReaderView({ containerEl: root, app:{workspace} } as any, store as any, DEFAULT_SETTINGS, () => {}, () => {},
    () => profile, async () => {}, async () => profile, {} as any, () => {});
  await reader.onOpen();
  try {
    const { View } = await import("foliate-js/view.js");
    const view = reader.foliateView = new View();
    reader.readerContainerEl.append(view);
    view.style.cssText = "display:block;height:100%;width:100%";
    reader.registerFoliateEvents(view);
    const html = '<html><body><h1 id="a">第一节</h1>' + "<p>一段示例正文</p>".repeat(100) +
      '<h1 id="b">第二节</h1><p>needle</p>' + "<p>末尾</p>".repeat(50) + "</body></html>";
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    const sections = [{ id: "one", size: html.length, load: () => url,
      createDocument: () => new DOMParser().parseFromString(html, "text/html") }];
    const toc = [{ label: "第一节", href: "one#a", subitems: [{ label: "第二节", href: "one#b" }] }];
    const target = (doc: Document, id: string) => doc.getElementById(id);
    await view.open({ sections, toc, metadata: { language: "zh" }, rendition: {},
      splitTOCHref: (href: string) => href.split("#"), getTOCFragment: target,
      resolveHref: (href: string) => ({ index: 0, anchor: (doc: Document) => target(doc, href.split("#")[1]) }),
    });
    guardPaginatorResize(view);
    const { chapters } = await import("../../src/epub/ReaderTools");
    reader.outline = chapters(toc, sections);
    reader.renderToolbar();
    if (matchMedia("(pointer: coarse)").matches) {
      for (const y of [10,innerHeight-15]) {
        reader.showContextMenu(20,y,"example","epubcfi(/6/2)");
        const menu = document.querySelector<HTMLElement>(".yh-epub-context-menu")!;
        const bounds = menu.getBoundingClientRect();
        assert(y < innerHeight/2 ? bounds.top > y : bounds.bottom < y, "selection covered");
        assert(menu.querySelectorAll(".yh-epub-context-dot").length === 6, "missing colors");
        reader.dismissContextMenu();
        assert(!menu.isConnected && !root.classList.contains("yh-selecting"), "selection cleanup");
      }
    }
    await view.goTo("one#a");
    await delay(200);
    reader.setSidebarOpen(true);
    await delay(350);
    await reader.jump("one#b");
    await delay(150);
    assert(reader.currentHref === "one#b" && reader.canJumpBack(), "fragment jump failed: " + reader.currentHref + " " + reader.jumps.length);
    const doc = view.renderer.getContents()[0].doc;
    const selected = doc.createRange();
    selected.selectNodeContents(doc.querySelector("#b + p"));
    assert(reader.reviewChapter(view.getCFI(0, selected))?.key === "one#b", "fragment review misclassified");
    selected.setStart(doc.querySelector("#a + p").firstChild, 0);
    assert(reader.reviewChapter(view.getCFI(0, selected)) === null, "cross-chapter review guessed");
    await capture?.("u1-toc");
    reader.jumpBack();
    await delay(350);
    assert(reader.currentHref === "one#a" && !reader.canJumpBack(), "jump back failed");
    reader.openSidebarTab("search");
    const input = root.querySelector<HTMLInputElement>(".yh-epub-search-input")!;
    input.value = "needle";
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    await delay(350);
    assert(root.querySelectorAll(".yh-epub-search-result").length === 1, "engine search failed: " + root.innerText);
    await capture?.("u1-search");
    reader.setSidebarOpen(false);
    URL.revokeObjectURL(url);
    view.close();
    await openBookFromBuffer(view, new TextEncoder().encode("示例文本\n".repeat(5)).buffer, "Book.txt");
    guardPaginatorResize(view);
    await view.goTo(0);
    root.style.width = "390px";
    reader.openSidebarTab("search");
    const visible = (selector:string) => [...root.querySelectorAll<HTMLElement>(selector)].filter(el => el.offsetWidth);
    assert(visible(".yh-epub-progress button").length === 2 && !visible(".yh-wide-action").length, "duplicate narrow navigation");
    root.querySelector<HTMLButtonElement>('.yh-epub-toolbar [aria-label="目录"]')!.click();
    assert(reader.activeSidebarTab === "toc", "directory did not replace search");
    reader.openSidebarTab("search");
    await capture?.("narrow-reader");
    const query = root.querySelector<HTMLInputElement>(".yh-epub-search-input")!;
    query.value = "示例";
    query.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    await delay(400);
    assert(reader.readerContainerEl.clientWidth >= 375, "search squeezed narrow desktop reader");
    assert(root.querySelectorAll(".yh-epub-search-result").length === 5, "TXT search failed");
    reader.setSidebarOpen(false);
  } finally {
    reader.progressFile = {path:"fixture.epub"};
    reader.currentCfi = "epubcfi(/6/2)";
    await reader.onClose();
    reader.unload();
    assert(attempts === 2 && !reader.cleanups.length, "final position must retry once and release listeners");
    root.remove();
  }
}

async function readerTests() {
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  root.innerHTML = '<a href="#n">1</a><aside role="doc-footnote" id="n">注释<a role="doc-backlink">返回</a><style>ignored</style></aside>';
  const link = root.querySelector("a")!;
  assert(footnote(link) === "注释", "footnote included hidden content");
  link.href = "other.xhtml#n";
  assert(!footnote(link), "cross chapter link intercepted");
  const preview = new EpubPreviews();
  const doc = document.implementation.createHTMLDocument();
  doc.body.innerHTML = '<a href="#n">1</a><aside role="doc-footnote" id="n">脚注内容</aside>';
  const reference = doc.querySelector("a")!;
  let visits = 0;
  reference.onclick = e => { visits++; e.preventDefault(); };
  for (let i = 0; i < 20; i++) {
    preview.attach({} as any, doc, false);
    reference.click();
    assert(document.querySelectorAll(".yh-book-preview").length === 1, "wrong preview count");
    document.querySelector<HTMLButtonElement>(".yh-book-preview button")!.click();
    assert(visits === i + 1 && !document.querySelector(".yh-book-preview"), "duplicate navigation");
    preview.dispose();
  }
  reference.click();
  assert(visits === 21 && !document.querySelector(".yh-book-preview"), "preview leaked after dispose");
  const calls: string[] = [];
  let marked = "";
  const view = {
    clearSearch() { marked = ""; },
    async *search({ query }: any) {
      calls.push(query);
      await delay(query === "slow" ? 100 : 5);
      marked = query;
      yield { label: query, subitems: Array.from({ length: query === "100" ? 100 : 1000 }, (_, i) => ({ cfi: String(i), excerpt: query })) };
    },
  };
  const controller = new EpubSearchController(root, { getFoliateView: () => view as any, getSearchContents: () => [], onNavigate() {} });
  controller.render();
  const input = root.querySelector("input")!;
  const search = (value: string) => {
    input.value = value;
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
  };
  search("slow"); await delay(30); search("new"); await delay(200);
  assert(marked === "new" && calls.length === 2 && root.querySelectorAll(".yh-epub-search-result").length === 100 &&
    root.innerText.includes("仅显示前 100 条"), "stale search or missing cap");
  search("100"); await delay();
  assert(root.innerText.includes("100 条结果"), "exactly 100 results truncated");
  search("slow"); await delay(20); controller.dispose(); await delay(150);
  assert(!marked && !root.querySelector(".yh-epub-search-result"), "late search leaked");
  root.remove();
}

async function libraryTests(capture?: (name: string) => Promise<void>) {
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  let opens = 0;
  const view: any = new ReadingLibraryView({} as any, {} as any, () => { opens++; }, () => { opens++; }, () => ({} as any), () => true,
    { getMany: async () => new Map() } as any, "fixture");
  view.contentEl = root;
  view.buildShell();
  assert(root.querySelector(".bookshelf-heading")?.firstChild?.textContent === "阅读资料库", "missing library title");
  assert(!root.querySelector(".bookshelf-heading button"), "duplicate library navigation");
  view.entries = Array.from({ length: 301 }, (_, i) => {
    const path = "非常长的路径/abc/" + i + ".pdf";
    return { file: { path, stat: { mtime: 1 } }, item: { path, extension: "pdf", kind: "pdf", parentPath: path,
      basename: (i % 2 ? "A".repeat(130) : "世界名著合集".repeat(10)) + i, progress: 1, lastRead: "2026-12-17" } };
  });
  Object.assign(view.entries[1].item,{kind:"ebook",extension:"epub",progress:0.42,readingTimeSeconds:10000000});
  Object.assign(view.entries[2].item,{status:"untracked"});
  view.entries[3].item.progress = 0;
  for (const width of [280, 320, 343, 344, 360, 390, 400, 430]) {
    root.style.width = width + "px";
    root.style.boxSizing = "border-box";
    for (const mode of ["list", "grid"]) {
      view.viewMode = mode;
      view.updateViewButtons();
      view.renderResults();
      if (width === 390) await capture?.("u1-" + mode);
      const rows = [...root.querySelectorAll<HTMLElement>(".bookshelf-item")];
      assert(rows.length === 40 && root.querySelector(".bookshelf-count")?.textContent === "301 / 301", "wrong initial batch");
      assert(rows.every(row => row.scrollWidth <= row.clientWidth + 1 && row.scrollHeight <= row.clientHeight + 1), "clipped row " + width);
      const detail = rows[0].querySelector<HTMLButtonElement>(".bookshelf-info")!;
      detail.click();
      assert(!opens && rows[0].innerText.includes(view.entries[0].item.path) && rows[0].innerText.includes("2026-12-17"), "wrong detail");
      detail.click();
      if (mode === "grid") assert((rows[0].offsetTop === rows[1].offsetTop) === (width >= 344), "column count " + width);
    }
  }
  const more = root.querySelector<HTMLButtonElement>(".bookshelf-more")!;
  while (more.isConnected && root.querySelectorAll(".bookshelf-item").length < 301) more.click();
  assert(root.querySelectorAll(".bookshelf-item").length === 301, "incomplete list");
  await view.onClose();
  let subscriptions = 0, scans = 0;
  const memory = () => (performance as any).memory?.usedJSHeapSize;
  const before = memory();
  for (let i=0;i<30;i++) {
    const listeners = new Set<Function>();
    const vault = {
      getFiles: () => { scans++; return []; },
      on: (_name:string, fn:Function) => { subscriptions++; listeners.add(fn); return () => subscriptions--; },
    };
    const store = {onSummaryChange(fn:Function) { listeners.add(fn); return () => listeners.delete(fn); }};
    const panel:any = new ReadingLibraryView({app:{vault},containerEl:root} as any,store as any,
      ()=>{},()=>{},()=>({} as any),()=>true,{} as any,"fixture");
    panel.contentEl=root;
    await panel.onOpen();
    const file=Object.assign(new TFile(),{path:"abc.md",extension:"md"});
    for (const listener of listeners) listener(file,file.path);
    assert(panel.renderTimer===null && panel.updateTimer===null,"unrelated markdown scheduled library work");
    panel.objectUrls.add(URL.createObjectURL(new Blob(["test"])));
    panel.refresh();
    await panel.onClose(); panel.unload();
    assert(!panel.entries.length && !panel.objectUrls.size && !subscriptions && !panel.cleanups.length &&
      panel.renderTimer===null && panel.updateTimer===null,"library retained state after close");
  }
  assert(scans===30,"unexpected background library scan");
  metrics.libraryCycles = {before,after:memory(),subscriptions,scans};
  root.remove();
}

(window as any).stability = {
  setMobile(value: boolean) { (Platform as any).isMobile = value; },
  async run(capture?: (name: string) => Promise<void>) {
    (Platform as any).isMobile = true;
    const results: any[] = [];
    for (const [name, run] of [["reading", readingTests], ["editor", editorTests], ["pdf", pdfTests], ["pdfSelections", pdfSelections], ["sidebar", sidebarTests], ["reader", readerTests], ["library", libraryTests], ["engine", engineTests]] as const) {
      try { await run(capture); results.push({ name, passed: true }); }
      catch (error) { results.push({ name, passed: false, error: String(error), stack: (error as Error).stack }); }
    }
    return { results, metrics };
  },
  mountSidebar,
};
