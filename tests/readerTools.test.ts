import test from "node:test";
import assert from "node:assert/strict";
import { chapters, currentChapterIndex, matchingChapters, rememberJump } from "../src/epub/ReaderTools";
import { snippet } from "../src/epub/EpubSearch";

test("TOC preserves parent paths, fragment identity and ambiguous locations", () => {
  const rows = chapters([{ label: "Group", subitems: [
    { label: "Intro", href: "a.xhtml#i" }, { label: "End", href: "a.xhtml#e" },
    { label: "Remote", href: "https://example.org" },
  ] }], [{ id: "a.xhtml" }]);
  assert.deepEqual([...matchingChapters(rows, "END")].sort(), [0, 2]);
  assert.equal(currentChapterIndex(rows, "a.xhtml#e", 0), 2);
  assert.equal(currentChapterIndex(rows, "", 0), -1);
  assert.equal(rows[3].href, "");
});

test("jump origins are bounded and distinct", () => {
  const stack: string[] = [];
  for (let i = 0; i < 24; i++) rememberJump(stack, String(i));
  rememberJump(stack, "5");
  assert.equal(stack.length, 20);
  assert.equal(stack[0], "4");
  assert.equal(stack.pop(), "5");
});

test("long snippets retain the match", () => {
  const result = snippet("x".repeat(400) + "中文" + "y".repeat(300), "中文");
  assert.ok(result.includes("中文") && result.length <= 122);
});
