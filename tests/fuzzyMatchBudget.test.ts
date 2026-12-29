import assert from "node:assert/strict";
import test from "node:test";
import { findBestFuzzyMatch } from "../src/anchor/fuzzyMatch";
import { referenceFuzzyMatch } from "./support/fuzzy-reference";

test("bounded visual matching never changes an exact quote or the legacy result", () => {
  const source = "A short paragraph with a colour in the middle and an ending.";
  assert.deepEqual(findBestFuzzyMatch(source, "a colour", 0, { comparisons: 0, cells: 0 }), { startOffset: 23, endOffset: 31, confidence: 1 });
  const legacy = findBestFuzzyMatch(source, "a color", 23);
  assert.ok(legacy);
  assert.deepEqual(findBestFuzzyMatch(source, "a color", 23, { comparisons: 10_000, cells: 10_000_000 }), legacy);
});

import { createTextAnchor, relocateDocumentAnchors, resolveTextAnchor } from "../src/anchor/textAnchor";
import type { FileAnnotationDocument } from "../src/storage/types";

test("duplicate exact quotes never fall through to a first fuzzy hit", () => {
  const anchor = createTextAnchor("before quote after", 7, 12);
  const budget = { comparisons: 256, cells: 250000, candidates: 2048, strict: true };
  const deferred = resolveTextAnchor("changed ".repeat(200) + "quote", anchor, { ...budget, deadline: -1 });
  assert.deepEqual(deferred.anchor, { ...anchor, pending: "deadline" });
  assert.equal(deferred.orphaned, true);
  for (const source of ["---before quote after---before quote after", "xquoteY zquoteK", ""]) {
    const result = resolveTextAnchor(source, anchor, budget);
    assert.ok(result.orphaned);
    assert.deepEqual(result.anchor, anchor);
  }
  const moved = resolveTextAnchor("unrelated quote / before quote after", anchor, budget);
  assert.equal(moved.anchor.startOffset, 25);
  assert.equal(moved.orphaned, false);
  const code = createTextAnchor("```\r\n中文🙂\r\n```", 4, 8);
  assert.equal(code.isCode, true);
  assert.equal(resolveTextAnchor("!!!```\r\n中文🙂\r\n```", code, budget).anchor.startOffset, 7);
  assert.equal(resolveTextAnchor("abcd", createTextAnchor("", 0, 0)).orphaned, true);
});

test("100k UTF-16: shared search cap preserves deferred quotes and direct hits", async () => {
  const source = "第一段文字用于对照阅读区中的高亮。".repeat(6000).slice(0, 100000);
  const deleted = createTextAnchor("要找的这一整段内容已经被删除", 0, 14);
  for (const [count, missing] of [[100, 1], [1000, 10]]) {
    const highlights = Array.from({length: count}, (_, i) =>
      ({ id: String(i), anchor: createTextAnchor(source, i * 97, i * 97 + 7) }));
    const doc = { highlights: [...Array.from({length: missing}, (_, i) => ({id:"x"+i, anchor:deleted})), ...highlights], comments: [] } as unknown as FileAnnotationDocument;
    const start = performance.now();
    let slice = start, longest = 0, yields = 0;
    const moved = await relocateDocumentAnchors(source, doc, () => true, async () => {
      longest = Math.max(longest, performance.now() - slice);
      yields++;
      await new Promise(resolve => setTimeout(resolve, 0));
      slice = performance.now();
    });
    assert.ok(moved);
    longest = Math.max(longest, performance.now() - slice);
    console.log("relocation ms", count, performance.now()-start, "longest",longest,"yields",yields);
    if (count === 1000) {
      assert.ok(yields >= 7);
      let valid = true;
      assert.equal(await relocateDocumentAnchors(source,doc,()=>valid,async()=>{ valid = false; }),null);
    }
    assert.ok(moved.highlights.slice(0,missing).every(x => x.orphaned && x.anchor.pending && x.anchor.selectedText === deleted.selectedText));
    assert.deepEqual(moved.highlights.slice(missing).map(h=>h.anchor), highlights.map(h=>h.anchor));
    assert.ok(moved.highlights.slice(missing).every(x => !x.orphaned));
  }
});

test("shared visual budgets bound work and reject incomplete approximate searches", () => {
  const budget = { comparisons: 256, cells: 250_000, exhausted: false };
  const source = "abcdefghij ".repeat(20_000);
  assert.equal(findBestFuzzyMatch(source, "ZYXWVUTSRQPONMLKJIHGFEDCBA".repeat(2), 0, budget), null);
  assert.equal(budget.exhausted, true);
  assert.ok(budget.cells >= 0 && budget.comparisons >= 0);
  const remaining = { ...budget };
  for (let i = 0; i < 500; i++) assert.equal(findBestFuzzyMatch(source, "missing quote", 0, budget), null);
  assert.deepEqual(budget, remaining);
  assert.equal(findBestFuzzyMatch(source, "abcdefghij", 0, budget)?.confidence, 1);
});

test("running out of visual budget cannot produce a low-confidence early match", () => {
  assert.equal(findBestFuzzyMatch("a small change at the beginning followed by more text", "a smoll change", 0, { comparisons: 1, cells: 100_000 }), null);
});

test("pruning preserves legacy match positions and confidence across Unicode and edited quotes", () => {
  let seed = 20261023;
  const random = (max: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % max; };
  const alphabet = "abcde 中国测试\n ΑΒγß🙂";
  for (let i = 0; i < 180; i++) {
    const source = Array.from({ length: 80 + random(80) }, () => alphabet[random(alphabet.length)]).join("");
    const start = random(50);
    const quote = source.slice(start, start + 5 + random(15));
    const target = i % 3 === 0 ? quote.toUpperCase() : i % 3 === 1 ? `${quote.slice(0, 2)}#${quote.slice(3)}` : quote.slice(1);
    const expected = random(300);
    assert.deepEqual(findBestFuzzyMatch(source, target, expected), referenceFuzzyMatch(source, target, expected), `case ${i}`);
  }
});
