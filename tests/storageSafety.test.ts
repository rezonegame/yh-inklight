import assert from "node:assert/strict";
import test from "node:test";

import { TFile } from "obsidian";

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
  const stale = await store.getDocument(file);
  file.path = "b.epub";
  const first = store.migrateFilePath("a.epub", file);
  file.path = "other/c.epub";
  await Promise.all([first, store.migrateFilePath("b.epub", file),
    store.addEpubHighlight(file, highlight("during", "追加"))]);
  await assert.rejects(store.saveDocument(stale));
  assert.equal(adapter.files.has(sidecar), false);
  assert.equal(adapter.files.has(store.toSidecarPath("b.epub")), false);
  assert.deepEqual((await store.getFreshDocument(file)).epubHighlights.map(h => h.id).sort(), ["during", "original"]);
});
