/**
 * [INPUT]: Markdown 原文、选区 offset 与整份文档共享的定位预算
 * [OUTPUT]: 对外提供 createTextAnchor、resolveTextAnchor、relocateDocumentAnchors
 * [POS]: anchor 模块的文本锚点算法核心，承担非侵入式注释的定位恢复
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import { FileAnnotationDocument, LocatedAnchor, TextAnchor } from "../storage/types";
import { findBestFuzzyMatch, FuzzyMatchBudget, matchBudget, withinBudget } from "./fuzzyMatch";

const CONTEXT_LENGTH = 20;

export function createTextAnchor(source: string, startOffset: number, endOffset: number): TextAnchor {
  return makeAnchor(normalizeLineEndings(source), startOffset, endOffset);
}

function makeAnchor(normalizedSource: string, startOffset: number, endOffset: number): TextAnchor {
  const start = Math.max(0, Math.min(startOffset, normalizedSource.length));
  const end = Math.max(start, Math.min(endOffset, normalizedSource.length));

  return {
    startOffset: start,
    endOffset: end,
    selectedText: normalizedSource.slice(start, end),
    prefix: normalizedSource.slice(Math.max(0, start - CONTEXT_LENGTH), start),
    suffix: normalizedSource.slice(end, Math.min(normalizedSource.length, end + CONTEXT_LENGTH)),
    isCode: isCodeSelection(normalizedSource, start, end),
  };
}

export function resolveTextAnchor(source: string, anchor: TextAnchor, budget = matchBudget()): LocatedAnchor {
  return locate(normalizeLineEndings(source), anchor, budget);
}

function locate(source: string, original: TextAnchor, budget: FuzzyMatchBudget): LocatedAnchor {
  if (!original.pending && original.selectedText.trim() && source.slice(original.startOffset, original.endOffset) === original.selectedText) {
    return { anchor: original, orphaned: false, confidence: 1 };
  }
  const anchor = normalizeAnchor(original);
  const { startOffset: start, endOffset: end, selectedText: quote } = anchor;
  const missing = (pending = false): LocatedAnchor => ({
    anchor: pending ? { ...original, pending: budget.reason ?? "distance" } : original,
    orphaned: true, confidence: 0,
  });
  if (!source || !quote.trim()) return missing();
  if (source.slice(start, end) === quote) {
    delete anchor.pending;
    return { anchor, orphaned: false, confidence: 1 };
  }
  const result = bestQuote(source, anchor, budget);
  if (result === undefined) return missing(true);
  if (result === null) return missing();
  let match = result;
  if (!match) {
    if (quote.length > 256) return missing();
    const fuzzy = findBestFuzzyMatch(source, quote, start, budget);
    if (!fuzzy) return missing(!!budget.reason);
    if (contextScore(source, anchor, fuzzy.startOffset, fuzzy.endOffset) < 0.5) return missing();
    match = fuzzy;
  }
  const next = { ...original, ...makeAnchor(source, match.startOffset, match.endOffset) };
  delete next.pending;
  return { anchor: next, orphaned: false, confidence: match.confidence };
}

function contextScore(source: string, anchor: TextAnchor, start: number, end: number): number {
  const pre = anchor.prefix.slice(-CONTEXT_LENGTH), post = anchor.suffix.slice(0, CONTEXT_LENGTH);
  let left = 0, right = 0;
  while (left < pre.length && pre[pre.length - 1 - left] === source[start - 1 - left]) left++;
  while (right < post.length && post[right] === source[end + right]) right++;
  return (left / (pre.length || 1) + right / (post.length || 1)) / 2;
}

// false = absent (fuzzy may run); null = ambiguous; undefined = budget interrupted.
export function bestQuote(source: string, anchor: TextAnchor, budget: FuzzyMatchBudget) {
  const quote = anchor.selectedText;
  if (!quote) return null;
  if (!withinBudget(budget)) return undefined;
  let best = -1, runner = -1, position = -1;
  for (let at = source.indexOf(quote); at >= 0; at = source.indexOf(quote, at + 1)) {
    if (!withinBudget(budget)) return undefined;
    if (budget.candidates !== undefined) {
      if (!budget.candidates) { budget.reason = "candidates"; return undefined; }
      budget.candidates--;
    }
    const score = contextScore(source, anchor, at, at + quote.length);
    if (score > best) {
      runner = best;
      best = score;
      position = at;
    } else runner = Math.max(runner, score);
    if (runner === 1) return null;
  }
  if (position < 0) return false;
  if (runner >= 0 && (best < 0.4 || best - runner < 0.15)) return null;
  return { startOffset: position, endOffset: position + quote.length, confidence: 1 };
}

export function relocateDocumentAnchors(source: string, document: FileAnnotationDocument): FileAnnotationDocument {
  const text = normalizeLineEndings(source);
  const budget = matchBudget();
  const move = <T extends { anchor: TextAnchor; orphaned?: boolean }>(item: T): T => {
    if (item.orphaned && !item.anchor.pending) return item;
    const { anchor, orphaned } = locate(text, item.anchor, budget);
    return { ...item, anchor, orphaned };
  };
  return { ...document, highlights: document.highlights.map(move), comments: document.comments.map(move) };
}

function normalizeAnchor(anchor: TextAnchor): TextAnchor {
  return {
    ...anchor,
    selectedText: normalizeLineEndings(anchor.selectedText),
    prefix: normalizeLineEndings(anchor.prefix),
    suffix: normalizeLineEndings(anchor.suffix),
  };
}

function isCodeSelection(source: string, start: number, end: number): boolean {
  const selectedText = source.slice(start, end);
  return isInsideFencedCode(source, start) || hasCodeIndent(selectedText);
}

function isInsideFencedCode(source: string, offset: number): boolean {
  const before = source.slice(0, offset);
  const fenceMatches = before.match(/^```/gm);
  return Boolean(fenceMatches && fenceMatches.length % 2 === 1);
}

function hasCodeIndent(text: string): boolean {
  return /^[ \t]{2,}/m.test(text) || /\n[ \t]{2,}\S/.test(text);
}

function normalizeLineEndings(content: string): string {
  return content.replace(/\r\n/g, "\n");
}
