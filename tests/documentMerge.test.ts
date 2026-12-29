import assert from "node:assert/strict";
import test from "node:test";

import { mergeAnnotationDocuments } from "../src/storage/documentMerge";
import { FileAnnotationDocument } from "../src/storage/types";

function document(overrides: Partial<FileAnnotationDocument> = {}): FileAnnotationDocument {
  return {
    filePath: "books/example.epub",
    fileHash: "hash",
    lastModified: "2026-09-04T08:00:00.000Z",
    highlights: [],
    comments: [],
    pdfHighlights: [],
    pdfComments: [],
    epubHighlights: [],
    epubComments: [],
    bookmarks: [],
    canvasNodes: [],
    ...overrides,
  };
}

function epubHighlight(id: string, text: string) {
  return {
    id,
    type: "epub-highlight" as const,
    color: "yellow" as const,
    style: "fill" as const,
    anchor: { cfiRange: `epubcfi(/${id})`, chapter: "第一章", selectedText: text },
    createdAt: "2026-09-04T08:00:00.000Z",
  };
}

function epubProgress(lastRead: string, percent: number) {
  return {
    cfi: "epubcfi(/6/2)",
    chapter: "第一章",
    percent,
    lastRead,
    readingTimeSeconds: 10,
  };
}

test("preserves records added to disk by another device", () => {
  const base = document({ epubHighlights: [epubHighlight("local", "旧内容")] });
  const intended = document({ epubHighlights: [epubHighlight("local", "旧内容"), epubHighlight("new", "本地新增")] });
  const disk = document({ epubHighlights: [epubHighlight("local", "旧内容"), epubHighlight("remote", "另一设备新增")] });

  const merged = mergeAnnotationDocuments(base, intended, disk);

  assert.deepEqual(merged.epubHighlights.map((item) => item.id), ["local", "new", "remote"]);
});

test("large stable IDs preserve order, changes, remote additions and extensions", () => {
  for (const n of [100, 1000, 5000]) {
    const base = document({epubHighlights: Array.from({length:n},(_,i)=>({
      ...epubHighlight(String(i).padStart(5,"0"), "固定摘录"), extra: { intact: true },
    }))});
    for (const changed of [false,true]) {
      const local = structuredClone(base), disk = structuredClone(base);
      if (changed) {
        local.epubHighlights = local.epubHighlights.filter((h,i) => {
          if (!(i % 10)) h.anchor.selectedText = "更改";
          return i % 10 !== 9;
        });
        disk.epubHighlights.push(epubHighlight("remote","外部"));
      }
      const times: number[] = [];
      for (let i=0; i<5; i++) {
        const start=performance.now();
        const result=mergeAnnotationDocuments(base,local,disk);
        times.push(performance.now()-start);
        assert.deepEqual(result.epubHighlights, changed ? [...local.epubHighlights, disk.epubHighlights.at(-1)] : base.epubHighlights);
      }
      console.log("bench merge",n,changed,times.sort((a,b)=>a-b)[2]);
    }
  }
});

test("applies a local deletion only to the deleted stable ID", () => {
  const base = document({ epubHighlights: [epubHighlight("remove", "删除"), epubHighlight("keep", "保留")] });
  const intended = document({ epubHighlights: [epubHighlight("keep", "保留")] });
  const disk = document({ epubHighlights: [epubHighlight("remove", "删除"), epubHighlight("keep", "保留"), epubHighlight("remote", "远端")] });

  const merged = mergeAnnotationDocuments(base, intended, disk);

  assert.deepEqual(merged.epubHighlights.map((item) => item.id), ["keep", "remote"]);
});

test("keeps the most recent progress when local and disk progress differ", () => {
  const base = document({ epubProgress: epubProgress("2026-09-04T08:00:00.000Z", 0.1) });
  const intended = document({ epubProgress: epubProgress("2026-09-04T08:05:00.000Z", 0.2) });
  const disk = document({ epubProgress: epubProgress("2026-09-04T08:10:00.000Z", 0.3) });

  const merged = mergeAnnotationDocuments(base, intended, disk);

  assert.equal(merged.epubProgress?.percent, 0.3);
  assert.equal(merged.epubProgress?.lastRead, "2026-09-04T08:10:00.000Z");
});

test("keeps a disk progress update when the local operation changed annotations only", () => {
  const base = document({ epubProgress: epubProgress("2026-09-04T08:00:00.000Z", 0.1) });
  const intended = document({
    epubProgress: base.epubProgress,
    epubHighlights: [epubHighlight("local", "本地批注")],
  });
  const disk = document({ epubProgress: epubProgress("2026-09-04T08:10:00.000Z", 0.3) });

  const merged = mergeAnnotationDocuments(base, intended, disk);

  assert.equal(merged.epubProgress?.percent, 0.3);
  assert.equal(merged.epubHighlights[0]?.id, "local");
});

test("reading note binding survives unrelated writes and concurrent binding wins", () => {
  const binding = { notePath: "notes/book.md", schemaVersion: 1 as const, boundAt: "2026-09-24T00:00:00Z" };
  const base = document();
  const disk = document({ readingNoteBinding: binding });
  const unrelated = mergeAnnotationDocuments(base, document({ epubHighlights: [epubHighlight("new", "text")] }), disk);
  assert.deepEqual(unrelated.readingNoteBinding, binding);
  const competing = mergeAnnotationDocuments(base, document({ readingNoteBinding: { ...binding, notePath: "other.md" } }), disk);
  assert.deepEqual(competing.readingNoteBinding, binding);
});
