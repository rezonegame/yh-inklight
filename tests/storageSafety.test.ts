import assert from "node:assert/strict";
import test from "node:test";

import { TFile } from "obsidian";
import { applyDeletion, deletionChoices } from "../src/storage/annotationDeletion";
import { planRepair } from "../src/storage/anchorRepair";
import { createTextAnchor } from "../src/anchor/textAnchor";

import { AnnotationStore, AnnotationStoreReadError } from "../src/storage/annotationStore";
import { EpubHighlightAnnotation, FileAnnotationDocument } from "../src/storage/types";

class FakeFile extends TFile {
  path: string;
  name: string;
  basename: string;
  extension: string;
  parent = { path: "books" };

  constructor(path: string) {
    super();
    this.path = path;
    this.name = path.split("/").pop()!;
    this.basename = this.name.replace(/\.[^.]+$/, "");
    this.extension = this.name.split(".").pop()!;
  }
}

class FakeAdapter {
  readonly files = new Map<string, string>();
  failBackup = false;
  beforeProcess?: (path: string) => void;
  async process(path: string, update: (raw: string) => string) {
    if (path.endsWith("/index.json")) return this.write(path, update(this.files.get(path)!));
    this.beforeProcess?.(path);
    this.files.set(path, update(this.files.get(path)!));
  }

  async exists(path: string): Promise<boolean> {
    return this.files.has(path);
  }

  async mkdir(path: string): Promise<void> {
    this.files.set(`${path}/`, "");
  }

  async read(path: string): Promise<string> {
    const value = this.files.get(path);
    if (value === undefined) throw new Error(`Missing fake file: ${path}`);
    return value;
  }

  async write(path: string, value: string): Promise<void> {
    if (this.failBackup && path.endsWith(".bak")) {
      throw new Error("simulated backup failure");
    }
    this.files.set(path, value);
  }

  async remove(path: string): Promise<void> {
    this.files.delete(path);
  }

  async list(path: string): Promise<{ files: string[]; folders: string[] }> {
    const prefix = `${path}/`;
    return {
      files: [...this.files.keys()].filter((item) => item.startsWith(prefix) && !item.slice(prefix.length).includes("/")),
      folders: [],
    };
  }
}

class FakeVault {
  readonly adapter = new FakeAdapter();
  async read() { return "book manual"; }
  readonly source = new FakeFile("books/example.epub");
  readBinaryCalls = 0;

  getAbstractFileByPath(path: string): FakeFile | null {
    return path === this.source.path ? this.source : null;
  }

  async readBinary(): Promise<ArrayBuffer> {
    this.readBinaryCalls++;
    return new ArrayBuffer(0);
  }

  async cachedRead(): Promise<string> {
    return "book";
  }
}

test("library lookup skips hashing books without sidecars", async () => {
  const vault = new FakeVault();
  const store = new AnnotationStore(createApp(vault) as never);
  await store.initialize();
  assert.equal(await store.getExistingDocument(vault.source), null);
  assert.equal(vault.readBinaryCalls, 0);
  assert.equal(vault.adapter.files.has(store.toSidecarPath(vault.source.path)), false);
});

test("1000 books reuse summaries, bound documents and cancellable queries without unbounded retention", async () => {
  const vault = new FakeVault(), adapter = vault.adapter;
  const files = Array.from({length:1000}, (_,i) => new FakeFile("book"+i+".pdf"));
  const byPath = new Map(files.map(f=>[f.path,f]));
  vault.getAbstractFileByPath = path => byPath.get(path) ?? null;
  const store = new AnnotationStore(createApp(vault) as never);
  let reads=0;
  const read = adapter.read.bind(adapter);
  adapter.read = async path => { if (path.endsWith(".pdf.json")) reads++; return read(path); };
  Object.assign(adapter,{stat: async (path:string) => adapter.files.has(path) ? {mtime:1,size:adapter.files.get(path)!.length} : null});
  for (const f of files) adapter.files.set(store.toSidecarPath(f.path), JSON.stringify({
    filePath:f.path, pdfHighlights:[], pdfProgress:{pageNumber:1,totalPages:4,percent:0.25,lastRead:"2026-01-01"},
    readingNoteBinding: f === files[7] ? {notePath:"notes/a.md",schemaVersion:1} : undefined,
  }));
  await store.initialize();
  assert.equal(reads,1000);
  reads=0;
  const hot = new AnnotationStore(createApp(vault) as never);
  await hot.initialize();
  for (const f of files) assert.equal((await hot.getReadingSummary(f))?.pdfProgress?.percent,0.25);
  assert.equal(reads,0);
  assert.equal((await hot.getBoundDocuments("unrelated.md")).length,0);
  assert.equal(reads,0);
  assert.equal((await hot.getBoundDocuments("notes/a.md"))[0].filePath,files[7].path);
  assert.equal(reads,1);
  assert.deepEqual(await hot.getIndexedDocuments(()=>reads>5),[]);
  for (let i=0;i<10;i++) for (const f of files.slice(0,100)) await hot.getDocument(f);
  assert.ok(files.filter(f=>hot.getCachedDocument(f.path)).length<=64);
  const path=store.toSidecarPath(files[99].path);
  const doc=JSON.parse(adapter.files.get(path)!);
  doc.pdfProgress={...doc.pdfProgress,pageNumber:4,percent:1};
  adapter.files.set(path,JSON.stringify(doc));
  assert.equal((await hot.getReadingSummary(files[99]))?.pdfProgress?.percent,1);
  assert.equal((await hot.getDocument(files[99])).pdfProgress?.pageNumber,4);
});

test("progress-only opens never read a book binary, even on the first write", async () => {
  for (const ext of ["pdf","epub"]) {
    const vault = new FakeVault(), file=vault.source;
    file.path = "big."+ext; file.extension=ext;
    const store = new AnnotationStore(createApp(vault) as never);
    await store.initialize();
    await store.getDocument(file);
    const common = {percent:0.5,lastRead:timeForTest()};
    if (ext==="pdf") await store.savePdfProgress(file,{...common,pageNumber:2,totalPages:4});
    else await store.saveEpubProgress(file,{...common,cfi:"epubcfi(/6/2)",chapter:"A",readingTimeSeconds:20});
    assert.equal((await store.getFreshDocument(file)).fileHash,"");
    assert.equal(vault.readBinaryCalls,0);
  }
});

test("progress commits preserve 5000 external highlights, extensions, latest timestamp and backups", async () => {
  const { store, file, adapter, sidecar } = await seeded("book.epub");
  const snapshot = JSON.parse(adapter.files.get(sidecar)!);
  snapshot.epubHighlights = Array.from({length:5000},(_,i) => highlight(String(i).padStart(5,"0"),"固定锚点"));
  snapshot.extra = { keep: 1 };
  snapshot.epubProgress = { cfi: "latest", chapter: "", percent: 0.6, lastRead: "2026-05-01", readingTimeSeconds: 20 };
  const raw = JSON.stringify(snapshot);
  adapter.files.set(sidecar, raw);
  let events = 0;
  store.setAnnotationChangeListener(() => events++);
  const start = performance.now();
  await store.saveEpubProgress(file, { ...snapshot.epubProgress, lastRead:"2025-01-01", percent: 0.1 });
  console.log("bench progress 5000 fake adapter ms", performance.now() - start);
  const next = JSON.parse(adapter.files.get(sidecar)!);
  assert.deepEqual(next,{ ...snapshot, lastModified: next.lastModified });
  assert.equal(adapter.files.get(sidecar+".bak"),raw);
  assert.equal(events,0);
});

test("100 edits per plain, long, managed and empty Markdown do not hash or write even with an empty cache entry", async () => {
  for (const name of ["plain", "long", "managed", "empty"]) {
    const vault = new FakeVault(), file = vault.source;
    file.path = name + ".md"; file.extension = "md";
    const store = new AnnotationStore(createApp(vault) as never);
    await store.initialize();
    const sidecar = store.toSidecarPath(file.path);
    if (name === "empty") vault.adapter.files.set(sidecar, JSON.stringify({filePath:file.path,highlights:[],comments:[]}));
    let reads = 0, writes = 0;
    vault.cachedRead = async () => { reads++; return name === "long" ? "a".repeat(100000) : "book"; };
    const write = vault.adapter.write.bind(vault.adapter);
    vault.adapter.write = async (path,data) => { writes++; await write(path,data); };
    await store.getDocument(file);
    for (let i = 0; i < 100; i++) assert.equal(await store.relocateMarkdown(file), false);
    assert.deepEqual([reads,writes], [0,0]);
    await store.addHighlight(file, mark);
    const external = JSON.parse(vault.adapter.files.get(sidecar)!);
    await store.removeAnnotation(file, "h");
    assert.equal(await store.relocateMarkdown(file),false);
    vault.adapter.files.set(sidecar,JSON.stringify(external));
    vault.cachedRead = async () => "new book";
    assert.equal(await store.relocateMarkdown(file), true);
    assert.equal((await store.getFreshDocument(file)).highlights[0].anchor.startOffset,4);
  }
});

test("closing a Markdown session invalidates 20 delayed saves", async () => {
  const { store, vault, file, adapter, sidecar } = await seeded("a.md");
  await store.addHighlight(file, mark);
  const original = adapter.files.get(sidecar);
  const jobs = [];
  for (let i = 0; i < 20; i++) jobs.push(await pausedSave(store, vault, "edit " + i + " book"));
  store.cancelRelocations();
  for (const resume of jobs) assert.equal(await resume(), false);
  assert.equal(adapter.files.get(sidecar), original);
});

test("concurrent index change at compare retries with the new unrelated row", async () => {
  const { store, file, adapter } = await seeded("First.epub");
  const process = adapter.process.bind(adapter);
  let count = 0;
  adapter.process = async (path, change) => {
    if (path.endsWith("/index.json") && ++count === 1) {
      const external = JSON.parse(adapter.files.get(path)!);
      external.files["B.epub"] = { ...external.files[file.path], filePath: "B.epub", sidecarPath: store.toSidecarPath("B.epub") };
      adapter.files.set(path, JSON.stringify(external));
    }
    await process(path, change);
  };
  await store.addHighlight(file, mark);
  const index = JSON.parse(adapter.files.get(".obsidian-annotations/index.json")!);
  assert.equal(count, 2);
  assert.equal(index.files[file.path].highlightCount, 1);
  assert.ok(index.files["B.epub"]);
});

test("missing or incomplete index recovers without mutating sidecars; stale writers merge sources", async () => {
  const { file, vault, adapter, store, sidecar } = await seeded("A.epub");
  const b = new FakeFile("B.epub");
  vault.getAbstractFileByPath = path => path === b.path ? b : path === file.path ? file : null;
  const fresh = async () => {
    const next = new AnnotationStore(createApp(vault) as never);
    await next.initialize();
    return next;
  };
  const index = ".obsidian-annotations/index.json";
  const partial = adapter.files.get(index)!;
  adapter.files.delete(index);
  const other = await fresh();
  assert.equal((await other.getIndexedDocuments()).length, 1);
  await other.addEpubHighlight(b, highlight("second", "remote"));
  await store.addEpubHighlight(file, highlight("third", "local"));
  assert.deepEqual(Object.keys(JSON.parse(adapter.files.get(index)!).files).sort(), ["A.epub","B.epub"]);
  adapter.files.set(index, partial);
  const both = await fresh();
  assert.equal((await both.findAnnotationTargets("second")).length, 1);
  const original = new Map(adapter.files);
  for await (const _ of both.inspectAnnotations(new AbortController().signal, new Set())) { /* read-only */ }
  assert.deepEqual(adapter.files, original);
  assert.equal((await (await fresh()).getIndexedDocuments()).length, 2);
  assert.equal(adapter.files.get(sidecar), original.get(sidecar));
  assert.equal(adapter.files.get(index), original.get(index));
});

test("malformed collections, anchors, progress or bindings never replace valid backups", async () => {
  const { file, adapter, store, sidecar } = await seeded("A.epub");
  const valid = JSON.parse(adapter.files.get(sidecar)!);
  for (const change of [{ comments: null },{ epubHighlights: {} },{ epubHighlights: [{ id:"bad", anchor:{} }] },
    { epubHighlights: [...valid.epubHighlights, ...valid.epubHighlights] },{ highlights: [{...mark, id:""}] },
    { epubProgress: { percent: -1 } },{ readingNoteBinding:{ notePath: "" } }]) {
    adapter.files.set(sidecar, JSON.stringify({ ...valid, ...change }));
    const snapshot = new Map(adapter.files);
    await assert.rejects(store.addHighlight(file, mark));
    assert.deepEqual(adapter.files, snapshot);
  }
});

test("failed rebuild locks the index even when a later annotation succeeds", async () => {
  const { file, vault, adapter } = await seeded("A.epub");
  const path = ".obsidian-annotations/index.json";
  adapter.files.set(path, "not JSON");
  adapter.failBackup = true;
  const next = new AnnotationStore(createApp(vault) as never);
  await next.initialize();
  adapter.failBackup = false;
  await next.addHighlight(file, mark);
  assert.equal(adapter.files.get(path), "not JSON");
});

test("a changed reply during compare stops without replacing the primary x100", async () => {
  for (let i = 0; i < 100; i++) {
    const { store, file, adapter, sidecar, intent } = await paired();
    let calls = 0;
    adapter.beforeProcess = path => {
      calls++;
      const remote = JSON.parse(adapter.files.get(path)!);
      remote.comments[0].replies.push({ id: "late", content: "reply", createdAt: mark.createdAt });
      adapter.files.set(path, JSON.stringify(remote));
    };
    await assert.rejects(store.deleteSelection(file, intent), /冲突/);
    assert.equal(calls, 1);
    const actual = JSON.parse(adapter.files.get(sidecar)!);
    assert.equal(actual.highlights.length, 1);
    assert.equal(actual.comments[0].replies[0].id, "late");
  }
});

async function paired() {
  const ctx = await seeded("book.md");
  const { store, file } = ctx;
  await store.addHighlight(file, mark);
  const doc = await store.addComment(file, {
    ...mark, id: "n", highlightId: "h", content: "memo", tagId: "insight",
    replies: [], updatedAt: mark.createdAt, author: "test", resolved: false, collapsed: false,
    position: { offsetX: 0, offsetY: 0 },
  });
  const [intent] = deletionChoices(doc, "md", "h", "n");
  assert.equal(intent.scope, "pair");
  return { ...ctx, intent, doc };
}

test("explicit deletion performs one verified commit, not a second delete, for each format", async () => {
  for (const mode of ["md", "pdf", "epub"] as const) {
    const { file, adapter, store, doc, sidecar, vault } = await paired();
    const [h, n] = mode === "md" ? ["highlights", "comments"] : mode === "pdf" ? ["pdfHighlights", "pdfComments"] : ["epubHighlights", "epubComments"];
    const anchor = mode === "pdf" ? { pageNumber: 1, rects: [], selectedText: "book" }
      : mode === "epub" ? highlight("h", "book").anchor : mark.anchor;
    const d = { ...doc, highlights: [], comments: [], extra: { kept: true },
      [h]: [{ ...mark, anchor }, ...doc[h].filter(row => row.id !== mark.id)],
      [n]: [{ ...doc.comments[0], anchor, note: "memo" }] };
    const raw = JSON.stringify(d);
    adapter.files.set(sidecar, raw);
    const calls = { backup: 0, main: 0, verify: 0, index: 0, sync: 0 };
    store.setAnnotationChangeListener(() => calls.sync++);
    const write = adapter.write.bind(adapter), read = adapter.read.bind(adapter);
    adapter.write = async (path, data) => {
      if (path.endsWith(".bak")) calls.backup++;
      if (path.endsWith("/index.json")) calls.index++;
      await write(path, data);
    };
    adapter.beforeProcess = () => { if (++calls.main === 2) throw Error("no second write"); };
    adapter.read = async path => { if (path === sidecar && calls.main) calls.verify++; return read(path); };
    const version = store.version;
    const [intent] = deletionChoices(d, mode, "h", "n");
    const saved = await store.deleteSelection(file, intent);
    assert.deepEqual(calls, { backup: 1, main: 1, verify: 1, index: 1, sync: mode === "md" ? 0 : 1 });
    assert.equal(store.version, version + 1);
    assert.equal(adapter.files.get(sidecar + ".bak"), raw);
    assert.equal(saved[h].some(row => row.id === "h"), false);
    assert.equal(saved[n].length, 0);
    assert.equal(saved.extra.kept, true);
    const reload = new AnnotationStore(createApp(vault) as never);
    await reload.initialize();
    assert.equal(await reload.findAnnotationTarget(file.path, "h"), null);
    assert.equal(await reload.findAnnotationTarget(file.path, "n"), null);
    assert.equal((await reload.findAnnotationTarget(file.path, "original"))?.id, "original");
    assert.equal((await reload.getIndexedDocuments()).length, 1);
  }
});

test("inferred cards only offer single targets; explicit multi-comment cards never remove the parent", async () => {
  const { doc, store, file } = await paired();
  for (const mode of ["md", "pdf", "epub"] as const) {
    const h = mode === "md" ? "highlights" : mode + "Highlights";
    const n = mode === "md" ? "comments" : mode + "Comments";
    const data = { ...doc, highlights: [], comments: [], [h]: [mark], [n]: [{ ...doc.comments[0], highlightId: undefined }] };
    const options = deletionChoices(data, mode, "h", "n");
    assert.deepEqual(options.map(i => i.scope), ["highlight", "note"]);
    assert.throws(() => applyDeletion(data, { ...options[0], scope: "pair" }));
    for (const intent of options) {
      const result = applyDeletion(data, intent);
      assert.equal(result[h].length + result[n].length, 1);
      assert.equal(result[n].length, intent.scope === "note" ? 0 : 1);
    }
  }
  const multi = await store.addComment(file, { ...doc.comments[0], id: "other" });
  const choices = deletionChoices(multi, "md", "h", "n");
  assert.deepEqual(choices.map(choice => choice.scope), ["note"]);
  await assert.rejects(store.removeAnnotation(file, "h"), /冲突/);
  const after = await store.deleteSelection(file, choices[0]);
  assert.deepEqual(after.highlights.map(h => h.id), ["h"]);
  assert.deepEqual(after.comments.map(n => n.id), ["other"]);
  await store.removeAnnotation(file, "other");
  assert.equal((await store.getFreshDocument(file)).highlights.length, 1);
});

test("invalid membership, renamed or replaced source prevents deletion without touching backups", async () => {
  const { doc, store, file, adapter, vault, sidecar, intent } = await paired();
  const old = adapter.files.get(sidecar + ".bak");
  for (const changed of [
    { ...doc, comments: [] }, { ...doc, highlights: [] }, { ...doc, pdfComments: doc.comments },
    { ...doc, pdfHighlights: [{ ...mark, id: "" }] }, { ...doc, pdfHighlights: "bad" },
    { ...doc, comments: [{ ...doc.comments[0], highlightId: "different" }] },
    { ...doc, comments: [{ ...doc.comments[0], replies: [{ id: "r", content: "new" }] }] },
  ]) {
    const raw = JSON.stringify(changed);
    adapter.files.set(sidecar, raw);
    await assert.rejects(store.deleteSelection(file, intent));
    assert.equal(adapter.files.get(sidecar), raw);
    assert.equal(adapter.files.get(sidecar + ".bak"), old);
  }
  adapter.files.set(sidecar, JSON.stringify(doc));
  const before = new Map(adapter.files);
  file.path = "Book.md";
  await assert.rejects(store.deleteSelection(file, intent));
  file.path = doc.filePath;
  vault.getAbstractFileByPath = () => new FakeFile(doc.filePath);
  await assert.rejects(store.deleteSelection(file, intent));
  assert.deepEqual(adapter.files, before);
});

test("racing writers preserve unrelated edits, refuse new children and serialize double clicks x100", async () => {
  for (let i = 0; i < 100; i++) {
    const { file, vault, store, intent, adapter, sidecar, doc } = await paired();
    const other = new AnnotationStore(createApp(vault) as never);
    await other.initialize();
    await other.addComment(file, { ...doc.comments[0], id: "other" });
    await assert.rejects(store.deleteSelection(file, intent), /冲突/);
    await other.removeAnnotation(file, "other");
    let attempts = 0, incoming = "";
    adapter.beforeProcess = path => {
      if (++attempts !== 1) return;
      const remote = JSON.parse(adapter.files.get(path)!);
      remote.epubProgress = { percent: 0.8 };
      remote.readingNoteBinding = { notePath: "handwritten.md" };
      remote.highlights.push({ ...mark, id: "new" });
      incoming = JSON.stringify(remote);
      adapter.files.set(path, incoming);
    };
    const both = await Promise.allSettled([store.deleteSelection(file, intent), store.deleteSelection(file, intent)]);
    assert.deepEqual(both.map(outcome => outcome.status), ["fulfilled", "rejected"]);
    assert.equal(attempts, 2);
    assert.equal(adapter.files.get(sidecar + ".bak"), incoming);
    const after = await other.getFreshDocument(file);
    assert.equal(after.readingNoteBinding?.notePath, "handwritten.md");
    assert.equal(after.epubProgress?.percent, 0.8);
    assert.deepEqual(after.highlights.map(h => h.id), ["new"]);
    assert.deepEqual(after.comments, []);
  }
});

test("delete failure before replacement leaves the original intact and retryable", async () => {
  for (const stage of ["backup", "verify backup", "process"]) {
    const { store, file, adapter, sidecar, intent } = await paired();
    const raw = adapter.files.get(sidecar), version = store.version;
    const read = adapter.read.bind(adapter);
    adapter.failBackup = stage === "backup";
    if (stage === "verify backup") adapter.read = async path => path.endsWith(".bak") ? "bad" : read(path);
    if (stage === "process") adapter.beforeProcess = () => { throw Error("not written"); };
    await assert.rejects(store.deleteSelection(file, intent));
    assert.equal(adapter.files.get(sidecar), raw);
    assert.equal(store.version, version);
    adapter.beforeProcess = undefined;
    adapter.failBackup = false;
    adapter.read = read;
    await store.deleteSelection(file, intent);
    assert.equal(adapter.files.get(sidecar + ".bak"), raw);
  }
});

test("unknown replacement is never replayed, even after restart; only exact verified states unlock", async () => {
  for (const landed of [true, false]) {
    const { vault, store, file, sidecar, adapter, intent } = await paired();
    const local = new Map();
    const storage = {
      getItem: (key: string) => local.get(key) ?? null,
      setItem: (key: string, value: string) => local.set(key, value),
      removeItem: (key: string) => local.delete(key),
    };
    const writer = new AnnotationStore({ vault } as never, undefined, storage, "vault1");
    const before = adapter.files.get(sidecar);
    const process = adapter.process.bind(adapter);
    adapter.process = async (path, change) => {
      const next = change(adapter.files.get(path)!);
      if (landed) adapter.files.set(path, next);
      throw Error("write acknowledgement lost");
    };
    await assert.rejects(writer.deleteSelection(file, intent));
    assert.equal(writer.version, 0);
    assert.equal(local.size, 1);
    const actual = adapter.files.get(sidecar);
    adapter.files.set(sidecar, JSON.stringify({ ...JSON.parse(actual!), extra: true }));
    const frozen = new Map(adapter.files);
    adapter.process = process;
    const reader = new AnnotationStore({ vault } as never, undefined, storage, "vault1");
    await reader.initialize();
    await assert.rejects(reader.addHighlight(file, { ...mark, id: "retry" }));
    assert.deepEqual(adapter.files, frozen);
    adapter.files.set(sidecar, actual!);
    const result = await reader.getDocument(file);
    assert.equal(result.highlights.length, Number(!landed));
    assert.equal(result.comments.length, Number(!landed));
    assert.equal(adapter.files.get(sidecar + ".bak"), before);
    assert.equal(local.size, 0);
    assert.equal(store.version, 3);
  }
});

function createApp(vault: FakeVault): { vault: FakeVault } {
  return { vault };
}

function highlight(id: string, text: string): EpubHighlightAnnotation {
  return {
    id,
    type: "epub-highlight",
    color: "yellow",
    style: "fill",
    anchor: { cfiRange: `epubcfi(/${id})`, chapter: "第一章", selectedText: text },
    createdAt: "2026-09-04T08:00:00.000Z",
  };
}

test("AnnotationStore preserves a remote record and writes the previous sidecar to backup", async () => {
  const vault = new FakeVault();
  const store = new AnnotationStore(createApp(vault) as never);
  await store.initialize();
  await store.addEpubHighlight(vault.source, highlight("first", "第一条"));

  const sidecarPath = store.toSidecarPath(vault.source.path);
  const disk = JSON.parse(vault.adapter.files.get(sidecarPath)!) as FileAnnotationDocument;
  disk.epubHighlights.push(highlight("remote", "另一设备"));
  vault.adapter.files.set(sidecarPath, JSON.stringify(disk, null, 2));

  await store.addEpubHighlight(vault.source, highlight("second", "第二条"));

  const merged = JSON.parse(vault.adapter.files.get(sidecarPath)!) as FileAnnotationDocument;
  const backup = JSON.parse(vault.adapter.files.get(`${sidecarPath}.bak`)!) as FileAnnotationDocument;
  assert.deepEqual(merged.epubHighlights.map((item) => item.id), ["first", "second", "remote"]);
  assert.deepEqual(backup.epubHighlights.map((item) => item.id), ["first", "remote"]);
});

test("AnnotationStore refuses to overwrite a corrupted sidecar", async () => {
  const vault = new FakeVault();
  const store = new AnnotationStore(createApp(vault) as never);
  await store.initialize();
  await store.addEpubHighlight(vault.source, highlight("first", "第一条"));

  const sidecarPath = store.toSidecarPath(vault.source.path);
  vault.adapter.files.set(sidecarPath, "{broken");

  await assert.rejects(
    store.addEpubHighlight(vault.source, highlight("second", "第二条")),
    (error: unknown) => error instanceof AnnotationStoreReadError,
  );
  assert.equal(vault.adapter.files.get(sidecarPath), "{broken");
});

test("AnnotationStore rebuilds a corrupted derived index without reading backup files", async () => {
  const vault = new FakeVault();
  const firstStore = new AnnotationStore(createApp(vault) as never);
  await firstStore.initialize();
  await firstStore.addEpubHighlight(vault.source, highlight("first", "第一条"));
  vault.adapter.files.set(".obsidian-annotations/index.json", "{broken");

  const secondStore = new AnnotationStore(createApp(vault) as never);
  await secondStore.initialize();

  const documents = await secondStore.getIndexedDocuments();
  assert.equal(documents.length, 1);
  assert.equal(documents[0]?.epubHighlights[0]?.id, "first");
  assert.equal(await vault.adapter.exists(".obsidian-annotations/index.json.bak"), true);
});

test("AnnotationStore does not change the main sidecar when backup creation fails", async () => {
  const vault = new FakeVault();
  const store = new AnnotationStore(createApp(vault) as never);
  await store.initialize();
  await store.addEpubHighlight(vault.source, highlight("first", "第一条"));

  const sidecarPath = store.toSidecarPath(vault.source.path);
  const before = vault.adapter.files.get(sidecarPath);
  vault.adapter.failBackup = true;

  await assert.rejects(store.addEpubHighlight(vault.source, highlight("second", "第二条")));
  assert.equal(vault.adapter.files.get(sidecarPath), before);
});

test("annotation change listener ignores progress and only runs after a successful write", async () => {
  const vault = new FakeVault();
  const store = new AnnotationStore(createApp(vault) as never);
  await store.initialize();
  const changed: string[] = [];
  store.setAnnotationChangeListener((file) => changed.push(file.path));
  await store.saveEpubProgress(vault.source, {
    cfi: "epubcfi(/6/2)", chapter: "第一章", percent: 0.2,
    lastRead: timeForTest(), readingTimeSeconds: 10,
  });
  assert.deepEqual(changed, []);
  await store.addEpubHighlight(vault.source, highlight("first", "第一条"));
  assert.deepEqual(changed, [vault.source.path]);
  await store.removeAnnotation(vault.source, "first");
  assert.deepEqual(changed, [vault.source.path, vault.source.path]);
  await store.addEpubHighlight(vault.source, highlight("again", "重新添加"));
  assert.equal(changed.length, 3);
  vault.adapter.failBackup = true;
  await assert.rejects(store.removeAnnotation(vault.source, "again"));
  assert.equal(changed.length, 3);
});

test("source rename does not rename a bound reading note with a legacy export filename", async () => {
  const vault = new FakeVault();
  const note = new FakeFile("books/example-notes.md");
  const originalLookup = vault.getAbstractFileByPath.bind(vault);
  vault.getAbstractFileByPath = (path: string) => path === note.path ? note : originalLookup(path);
  const store = new AnnotationStore(createApp(vault) as never);
  await store.initialize();
  await store.addEpubHighlight(vault.source, highlight("first", "第一条"));
  await store.mutateDocument(vault.source, (document) => ({
    ...document,
    readingNoteBinding: { notePath: note.path, schemaVersion: 1, boundAt: timeForTest() },
  }));
  const oldPath = vault.source.path;
  vault.source.path = "books/renamed.epub";
  await store.migrateFilePath(oldPath, vault.source);
  assert.equal((await store.getFreshDocument(vault.source)).readingNoteBinding?.notePath, note.path);
  assert.equal(note.path, "books/example-notes.md");
});

function timeForTest(): string {
  return "2026-09-25T08:00:00.000Z";
}

for (const stage of ["backup", "copy", "index", "note", "remove", "case-index"]) {
  test("rename survives restart after failure at " + stage, async () => {
    const { vault, file, store, sidecar, adapter } = await seeded("Before.epub");
    file.path = stage === "case-index" ? "before.epub" : "books/after.epub";
    const target = store.toSidecarPath(file.path);
    const raw = adapter.files.get(sidecar);
    const write = adapter.write.bind(adapter);
    const remove = adapter.remove.bind(adapter);
    adapter.failBackup = stage === "backup";
    adapter.write = async (path, data) => {
      if ((stage === "copy" && path === target) || (stage.endsWith("index") && path.endsWith("/index.json"))) throw Error(stage);
      await write(path, data);
    };
    if (stage === "remove") adapter.remove = async () => { throw Error(stage); };
    await assert.rejects(store.migrateFilePath("Before.epub", file, async () => {
      if (stage === "note") throw Error(stage);
    }));
    assert.equal(adapter.files.get(stage === "case-index" ? sidecar + ".bak" : sidecar), raw);
    adapter.failBackup = false;
    adapter.write = write;
    adapter.remove = remove;
    const restarted = new AnnotationStore(createApp(vault) as never);
    await restarted.initialize();
    await restarted.migrateFilePath("Before.epub", file);
    const [doc] = await restarted.getIndexedDocuments();
    assert.equal(doc.filePath, file.path);
    assert.deepEqual(doc.epubHighlights.map(h => h.id), ["original"]);
    if (target !== sidecar) assert.equal(adapter.files.has(sidecar), false);
  });
}

test("remote edits before cleanup prevent deletion", async () => {
  const { file, store, sidecar, adapter } = await seeded("before.epub");
  file.path = "after.epub";
  const remote = JSON.parse(adapter.files.get(sidecar)!);
  remote.epubHighlights.push(highlight("remote", "并发"));
  await assert.rejects(store.migrateFilePath("before.epub", file, async () => {
    adapter.files.set(sidecar, JSON.stringify(remote));
  }));
  assert.equal(adapter.files.get(sidecar), JSON.stringify(remote));
});

test("unknown sidecar owner blocks rename without replacing backups", async () => {
  const { file, store, sidecar, adapter } = await seeded("before.epub");
  adapter.files.set(sidecar, "{}");
  adapter.files.set(sidecar + ".bak", "recoverable");
  file.path = "after.epub";
  const snapshot = new Map(adapter.files);
  await assert.rejects(store.migrateFilePath("before.epub", file));
  assert.deepEqual(adapter.files, snapshot);
});

async function seeded(path: string) {
  const vault = new FakeVault();
  const file = vault.source;
  file.path = path;
  file.extension = path.split(".").pop()!;
  const store = new AnnotationStore(createApp(vault) as never);
  await store.initialize();
  await store.addEpubHighlight(file, highlight("original", "保留"));
  return { vault, store, file, adapter: vault.adapter, sidecar: store.toSidecarPath(path) };
}

for (const name of ["Test.md", "Book.epub", "PDF.pdf", "长路径".repeat(35) + "/Book.epub"]) {
  test("case-only rename keeps one verified sidecar: " + name.slice(-12), async () => {
    const { vault, store, file, adapter, sidecar } = await seeded(name);
    const before = adapter.files.get(sidecar);
    assert.ok(before);
    adapter.remove = async () => assert.fail("same sidecar must not be removed");
    file.path = name.toLowerCase();
    await store.migrateFilePath(name, file);
    assert.equal(adapter.files.get(sidecar + ".bak"), before);
    assert.equal(store.getCachedDocument(name), null);
    const cold = new AnnotationStore(createApp(vault) as never);
    await cold.initialize();
    const docs = await cold.getIndexedDocuments();
    assert.deepEqual(docs.map(d => d.filePath), [file.path]);
    assert.equal(docs[0].epubHighlights[0].id, "original");
  });
}

for (const [a,b] of [["a/b.md","a__b.md"],["a__b.md","a/b.md"],["Book.epub","book.epub"]]) {
  test("foreign owner blocked on disk and in cache: " + a, async () => {
    const { vault, store, file, adapter } = await seeded(a);
    const foreign = new FakeFile(b);
    vault.getAbstractFileByPath = p => p === a ? file : p === b ? foreign : null;
    const snapshot = new Map(adapter.files);
    assert.equal(store.getCachedDocument(b), null);
    for (const reader of [store, new AnnotationStore(createApp(vault) as never)]) {
      await assert.rejects(reader.getDocument(foreign));
      await assert.rejects(reader.addEpubHighlight(foreign, highlight("wrong", "冲突")));
    }
    assert.deepEqual(adapter.files, snapshot);
  });
}

test("migration never overwrites an occupied destination", async () => {
  const { store, file, adapter, sidecar } = await seeded("old.pdf");
  file.path = "other/new.pdf";
  adapter.files.set(store.toSidecarPath(file.path), JSON.stringify({ ...JSON.parse(adapter.files.get(sidecar)!), filePath: file.path }));
  const snapshot = new Map(adapter.files);
  await assert.rejects(store.migrateFilePath("old.pdf", file));
  assert.deepEqual(adapter.files, snapshot);
});

test("rapid moves serialize with additions and reject stale saves", async () => {
  const { store, file, adapter, sidecar } = await seeded("a.epub");
  const stale = new FakeFile(file.path);
  file.path = "b.epub";
  const first = store.migrateFilePath("a.epub", file);
  file.path = "other/c.epub";
  await Promise.all([first, store.migrateFilePath("b.epub", file),
    store.addEpubHighlight(file, highlight("during", "追加"))]);
  await assert.rejects(store.addEpubHighlight(stale, highlight("stale", "旧路径")));
  assert.equal(adapter.files.has(sidecar), false);
  assert.equal(adapter.files.has(store.toSidecarPath("b.epub")), false);
  assert.deepEqual((await store.getFreshDocument(file)).epubHighlights.map(h => h.id).sort(), ["during", "original"]);
});

async function pausedSave(store: AnnotationStore, vault: FakeVault, source: string) {
  let release!: () => void;
  let started!: () => void;
  const pause = new Promise<void>(resolve => { release = resolve; });
  const ready = new Promise<void>(resolve => { started = resolve; });
  vault.cachedRead = async () => { started(); await pause; return source; };
  const task = store.relocateMarkdown(vault.source);
  await ready;
  vault.cachedRead = async () => "book";
  return () => { release(); return task; };
}

const mark = { id: "h", color: "yellow" as const, createdAt: "2026-01-01", anchor: createTextAnchor("book", 0, 4) };

for (const undo of [false, true]) {
  test("delayed Markdown save preserves " + (undo ? "undo" : "addition"), async () => {
    for (let i = 0; i < 100; i++) {
      const { vault, store, file } = await seeded("a.md");
      if (undo) await store.addHighlight(file, mark);
      else await store.addHighlight(file, { ...mark, id: "existing" });
      const resume = await pausedSave(store, vault, "new book");
      if (undo) await store.removeAnnotation(file, "h");
      else await store.addHighlight(file, mark);
      assert.equal(await resume(), true);
      assert.deepEqual((await store.getFreshDocument(file)).highlights.map(h => h.id), undo ? [] : ["existing", "h"]);
      const cold = new AnnotationStore(createApp(vault) as never);
      await cold.initialize();
      assert.equal(!!await cold.findAnnotationTarget(file.path, "h"), !undo);
    }
  });
}

test("late relocation respects comments, reverse completion, manual repair and rename x100", async () => {
  for (let i = 0; i < 100; i++) {
    const { vault, store, file, adapter, sidecar } = await seeded("a.md");
    Object.assign(file, { stat: { mtime: 1 } });
    await store.addComment(file, { ...mark, content: "first", replies: [], author: "test", resolved: false,
      collapsed: false, updatedAt: mark.createdAt, position: { offsetX: 1, offsetY: 1 } });
    const stale = await pausedSave(store, vault, "old book");
    const current = await pausedSave(store, vault, "latest book");
    await store.updateCommentContent(file, "h", "edited");
    await store.mutateDocument(file, doc => ({ ...doc, comments: doc.comments.map(c => ({ ...c, tagId: "tag" })) }));
    assert.equal(await current(), true);
    assert.equal(await stale(), false);
    const doc = await store.getFreshDocument(file);
    assert.equal(doc.comments[0].anchor.startOffset, 7);
    assert.equal(doc.comments[0].tagId, "tag");
    assert.equal(doc.comments[0].content, "edited");
    vault.cachedRead = async () => "latest book";
    assert.equal(doc.fileHash, await store.hashFile(file));
    const orphan = await store.mutateDocument(file, d => ({ ...d, comments: d.comments.map(c => ({ ...c, orphaned: true })) }));
    const delayed = await pausedSave(store, vault, "book manual");
    const before = orphan.comments[0];
    const anchor = createTextAnchor("book manual", 5, 11);
    await store.repairAnchors(file, planRepair(orphan, "h", anchor), "book manual", () => true);
    await delayed();
    await store.updateComment(file, { ...before, content: "late edit" }, before);
    assert.equal((await store.getFreshDocument(file)).comments[0].content, "late edit");
    assert.deepEqual((await store.getFreshDocument(file)).comments[0].anchor, anchor);
    const renamed = await pausedSave(store, vault, "late");
    file.path = "b.md";
    await store.migrateFilePath("a.md", file);
    assert.equal(await renamed(), false);
    assert.equal(adapter.files.has(sidecar), false);
    assert.deepEqual((await store.getFreshDocument(file)).comments[0].anchor, anchor);
  }
});

test("external interleaving retries, refuses conflicts, then recovers x100", async () => {
  for (let i = 0; i < 100; i++) {
    const { store, vault, file, adapter, sidecar } = await seeded("a.md");
    await store.addHighlight(file, mark);
    const other = new AnnotationStore(createApp(vault) as never);
    await other.initialize();
    await other.getDocument(file);
    let calls = 0;
    adapter.beforeProcess = path => {
      if (++calls !== 1) return;
      const remote = JSON.parse(adapter.files.get(path)!);
      remote.highlights[0].color = "green";
      adapter.files.set(path, JSON.stringify(remote));
    };
    await store.addHighlight(file, { ...mark, id: "second" });
    assert.equal(calls, 2);
    assert.equal((await store.getDocument(file)).highlights[0].color, "green");
    await assert.rejects(other.mutateDocument(file, d => ({ ...d, highlights: [{ ...mark, color: "pink" }] })), /冲突/);
    await assert.rejects(store.addHighlight(file, { ...mark, color: "blue" }), /冲突/);
    calls = 0;
    adapter.beforeProcess = path => { calls++; adapter.files.set(path, adapter.files.get(path)! + " "); };
    await assert.rejects(store.removeAnnotation(file, "h"), /变化/);
    assert.equal(calls, 3);
    adapter.beforeProcess = undefined;
    await store.removeAnnotation(file, "h");
    assert.deepEqual(JSON.parse(adapter.files.get(sidecar)!).highlights.map((h: typeof mark) => h.id), ["second"]);
  }
});

test("queued PDF selections and read races stop before backup, primary, index or notifications", async () => {
  const { store, file, adapter, sidecar } = await seeded("a.pdf");
  const baseline = new Map(adapter.files);
  const mark = { id: "p", color: "green" as const, createdAt: "now",
    anchor: { pageNumber: 1, selectedText: "first", rects: [{pageNumber:1, left:.1, top:.1, width:.2, height:.1}] } };
  const note = { ...mark, id: "c", author:"me", content:"text", replies:[], resolved:false, collapsed:false,
    updatedAt:"now", position:{offsetX:0,offsetY:0} };
  const original = adapter.write.bind(adapter);
  let writes = 0, notified = 0, valid = true;
  adapter.write = (key, value) => { writes++; return original(key, value); };
  store.setAnnotationChangeListener(() => notified++);
  const read = adapter.read.bind(adapter);
  for (let i = 0; i < 100; i++) {
    valid = true;
    const queued = store.addPdfHighlight(file, mark, () => valid);
    valid = false;
    await assert.rejects(queued);
    valid = true;
    adapter.read = async key => {
      const result = await read(key);
      if (key === sidecar) valid = false;
      return result;
    };
    await assert.rejects(store.addPdfComment(file, note, () => valid));
  }
  assert.equal(writes, 0);
  assert.equal(notified, 0);
  assert.deepEqual(adapter.files, baseline);
  adapter.read = read;
  valid = true;
  await store.addPdfHighlight(file, mark, () => valid);
  assert.equal(notified, 1);
  adapter.beforeProcess = () => { valid = false; };
  await assert.rejects(store.addPdfComment(file, note, () => valid));
  assert.equal(notified, 1);
  assert.deepEqual(JSON.parse(adapter.files.get(sidecar)!).pdfComments, []);
  adapter.beforeProcess = undefined;
  valid = true;
  const process = adapter.process.bind(adapter);
  adapter.process = async (key, update) => { await process(key,update); valid = false; };
  await store.addPdfComment(file, note, () => valid);
  assert.equal(notified, 2);
  const doc = await store.getFreshDocument(file);
  assert.deepEqual(doc.pdfComments.map(c=>c.id), ["c"]);
  assert.deepEqual(doc.pdfHighlights.map(h=>h.id), ["p"]);
});

test("verified primary write survives index failure and readback failure never reports success", async () => {
  const { store, file, adapter, sidecar } = await seeded("example.epub");
  let notified = 0;
  store.setAnnotationChangeListener(() => notified++);
  const write = adapter.write.bind(adapter);
  adapter.write = async (path, value) => {
    if (path.endsWith("/index.json")) throw new Error("index unavailable");
    return write(path, value);
  };
  const version = store.version;
  await store.addEpubHighlight(file, highlight("new", "committed"));
  assert.equal(store.version, version + 1);
  assert.equal(notified, 1);
  assert.equal((await store.getDocument(file)).epubHighlights.length, 2);
  adapter.write = write;
  const read = adapter.read.bind(adapter);
  adapter.beforeProcess = () => {
    adapter.read = async path => path === sidecar ? "{broken" : read(path);
  };
  await assert.rejects(store.removeAnnotation(file, "new"));
  assert.equal(store.version, version + 1);
  assert.equal(notified, 1);
  adapter.read = read;
  adapter.beforeProcess = undefined;
  await store.addEpubHighlight(file, highlight("next", "retry"));
  assert.deepEqual((await store.getFreshDocument(file)).epubHighlights.map(h => h.id), ["original", "next"]);
});
