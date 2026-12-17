import test from "node:test";
import assert from "node:assert/strict";
import { TFile } from "obsidian";
import { createTextAnchor } from "../src/anchor/textAnchor";
import { planRepair, applyRepair } from "../src/storage/anchorRepair";
import { AnnotationStore } from "../src/storage/annotationStore";
import { chapters, reviewSection } from "../src/epub/ReaderTools";

function sample() {
  const source = "新的正文内容";
  const file = Object.assign(new TFile(), { path: "test.md", extension: "md", stat: { mtime: 5 } });
  const mark = { id: "h", orphaned: true, color: "yellow", createdAt: "before", anchor: createTextAnchor("旧正文", 0, 3) };
  const note = { ...mark, id: "n", highlightId: mark.id, tagId: "question", content: "comment" };
  const doc: any = { filePath: file.path, highlights: [mark], comments: [note] };
  const files = new Map<string,string>();
  const adapter = {
    exists: async (p: string) => files.has(p),
    read: async (p: string) => files.get(p)!,
    write: async (p: string, s: string) => files.set(p, s),
    process: async (p: string, fn: (raw: string) => string) => files.set(p, fn(files.get(p)!)),
  };
  const store = new AnnotationStore({ vault: { adapter, read: async () => source,
    getAbstractFileByPath: (p: string) => p === file.path ? file : null } } as any);
  const path = store.toSidecarPath(file.path);
  files.set(path, JSON.stringify(doc));
  const change = planRepair(doc, "h", createTextAnchor(source, 0, 4));
  return { store, doc, path, change, source, file, adapter, files };
}

test("repair preserves IDs and metadata; undo preserves later notes and edits", async () => {
  const { store, doc, path, change, source, file, files } = sample();
  await store.repairAnchors(file, change, source, () => true);
  assert.deepEqual(JSON.parse(files.get(path + ".bak")!), doc);
  const repaired = JSON.parse(files.get(path)!);
  assert.deepEqual(repaired.comments[0], { ...doc.comments[0], anchor: change.after[0].anchor, orphaned: false });
  repaired.comments[0].content = "later";
  repaired.highlights.push({ ...doc.highlights[0], id: "another" });
  files.set(path, JSON.stringify(repaired));
  await store.repairAnchors(file, { ...change, before: change.after, after: change.before }, source, () => true);
  const restored = JSON.parse(files.get(path)!);
  assert.equal(restored.highlights.length, 2);
  assert.deepEqual(restored.highlights[0], doc.highlights[0]);
  assert.deepEqual(restored.comments[0], { ...doc.comments[0], content: "later" });
});

test("repair refuses changed source, anchors, deleted records and ambiguous legacy matches", async () => {
  const { store, doc, path, change, source, file, files } = sample();
  const original = files.get(path);
  await assert.rejects(store.repairAnchors(file, change, source + "!", () => true));
  await assert.rejects(store.repairAnchors(file, change, source, () => false));
  assert.equal(files.get(path), original);
  assert.throws(() => applyRepair({ ...doc, comments: [] }, change));
  assert.throws(() => applyRepair({ ...doc, filePath: "other.md" }, change));
  assert.throws(() => applyRepair(applyRepair(doc, change), change));
  delete doc.comments[0].highlightId;
  doc.highlights.push({ ...doc.highlights[0], id: "other" });
  assert.throws(() => planRepair(doc, "h", change.after[0].anchor));
});

test("repair rejects external edit between backup and process", async () => {
  const { store, path, change, source, file, files, adapter } = sample();
  const process = adapter.process;
  adapter.process = async (p, fn) => { files.set(p, "external"); return process(p, fn); };
  await assert.rejects(store.repairAnchors(file, change, source, () => true));
  assert.equal(files.get(path), "external");
});

test("health inspection includes missing sources, cancels and writes nothing", async () => {
  const { store, doc, files, file } = sample();
  const missing = "missing.epub";
  files.set(store.toSidecarPath(missing), JSON.stringify({ ...doc, filePath: missing, readingNoteBinding: { notePath: "gone.md" } }));
  files.set(".obsidian-annotations/index.json", JSON.stringify({ version: 1, files: { [file.path]: {}, [missing]: {} } }));
  const before = [...files];
  const controller = new AbortController();
  const results = [];
  for await (const item of store.inspectAnnotations(controller.signal, new Set())) results.push(...item.issues.map(i => i.reason));
  assert.ok(["来源缺失", "已标记失联", "绑定笔记缺失"].every(reason => results.includes(reason)));
  const iter = store.inspectAnnotations(controller.signal, new Set());
  await iter.next();
  controller.abort();
  assert.ok((await iter.next()).done);
  assert.deepEqual([...files], before);
  assert.equal(store.version, 0);
});

test("chapter review separates identical titles and never loads an unopened document", () => {
  const rows = chapters(["a","b","c#x"].map(href => ({ href, label: "同名" })), ["a","b","c"].map(id => ({ id })));
  const match = (index: number) => reviewSection(rows, { index }, undefined, () => assert.fail());
  assert.equal(match(0)?.key, "a");
  assert.equal(match(1)?.key, "b");
  assert.equal(match(2), null);
  assert.equal(match(-1), null);
});
