/**
 * [INPUT]: 依赖 Reading View 渲染 DOM、TextAnchor 数据与 fuzzyMatch 的容错定位能力
 * [OUTPUT]: 对外提供 installReadingViewHighlights，在非 CodeMirror 阅读模式中注入视觉高亮
 * [POS]: editor 阅读投影层；单次文本索引、共享候选与模糊预算及观察器暂停防止重复重绘
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import { MarkdownPostProcessorContext, MarkdownRenderChild, Platform } from "obsidian";

import { bestQuote } from "../anchor/textAnchor";
import { findBestFuzzyMatch, FuzzyMatchBudget, matchBudget } from "../anchor/fuzzyMatch";
import { AnnotationColor, CommentAnnotation, HighlightAnnotation, TextAnchor } from "../storage/types";
import { highlightBackground } from "./highlightColors";

export type ReadingMark = Pick<HighlightAnnotation | CommentAnnotation, "id" | "color" | "anchor" | "orphaned">;

interface InstallReadingHighlightsOptions {
  root: HTMLElement;
  context: MarkdownPostProcessorContext;
  marks: ReadingMark[];
  getMarks?: () => ReadingMark[];
}

interface TextSegment {
  node: Text;
  start: number;
  end: number;
}

interface RenderedRange {
  start: number;
  end: number;
}

interface NormalizedIndex {
  text: string;
  map: number[];
}

const MARK_SELECTOR = ".yh-reading-highlight, mark.yh-highlight";
const MOBILE_RENDER_DELAYS = [0, 80, 220, 520, 900];
const DESKTOP_RENDER_DELAYS = [0, 40, 160];
const projections = new Set<{ root: HTMLElement; pause: () => void; resume: () => void }>();

export function installReadingViewHighlights(options: InstallReadingHighlightsOptions): void {
  const component = new MarkdownRenderChild(options.root);
  let frame: number | null = null;
  let disposed = false;
  let dirty = true;

  const render = (): void => {
    if (disposed || !dirty) {
      return;
    }

    if (frame !== null) {
      cancelAnimationFrame(frame);
    }

    frame = requestAnimationFrame(() => {
      frame = null;
      if (disposed || !dirty) return;
      dirty = false;
      refreshReadingViewHighlights(options.root, options.getMarks?.() ?? options.marks);
    });
  };

  const delays = Platform.isMobile ? MOBILE_RENDER_DELAYS : DESKTOP_RENDER_DELAYS;
  for (const delay of delays) {
    const timer = window.setTimeout(render, delay);
    component.register(() => window.clearTimeout(timer));
  }

  const observer = new MutationObserver((mutations) => {
    if (!mutations.length) return;
    dirty = true;
    render();
  });
  const projection = {
    root: options.root,
    pause: () => observer.disconnect(),
    resume: () => {
      if (disposed) return;
      dirty = false;
      observer.observe(options.root, { childList: true, subtree: true, characterData: true });
    },
  };
  projection.resume();
  dirty = true;
  projections.add(projection);

  component.register(() => {
    disposed = true;
    if (frame !== null) {
      cancelAnimationFrame(frame);
    }
    observer.disconnect();
    projections.delete(projection);
  });
  options.context.addChild(component);
}

export function refreshReadingViewHighlights(root: HTMLElement, marks: ReadingMark[]): void {
  const callouts = calloutRoots(root);
  const roots = [root, ...callouts];
  const paused = [...projections].filter((item) => roots.some((target) => target.contains(item.root) || item.root.contains(target)));
  for (const item of paused) item.pause();
  try {
    unwrapReadingHighlights(root);
    const budget = matchBudget();
    const rendered = renderReadingHighlights(root, marks, budget);
    for (const callout of callouts) {
      const remaining = marks.filter(mark => !rendered.has(mark.id));
      if (remaining.length) for (const id of renderReadingHighlights(callout, remaining, budget)) rendered.add(id);
    }
  } finally {
    for (const item of paused) item.resume();
  }
}

function renderReadingHighlights(root: HTMLElement, marks: ReadingMark[], budget: FuzzyMatchBudget): Set<string> {
  const liveMarks = marks
    .filter((mark) => !mark.orphaned && mark.anchor.selectedText.trim())
    .sort((left, right) => right.anchor.selectedText.length - left.anchor.selectedText.length);

  const rendered = new Set(Array.from(root.querySelectorAll<HTMLElement>(MARK_SELECTOR)).map(element => element.dataset.yhId!));
  if (!liveMarks.length) return rendered;
  const snapshot = collectText(root);
  const normalized = { value: undefined as NormalizedIndex | undefined };
  const planned: Array<{ range: RenderedRange; mark: ReadingMark }> = [];
  for (const mark of liveMarks) {
    if (rendered.has(mark.id)) {
      continue;
    }

    const range = locateRenderedRange(snapshot.text, mark.anchor, normalized, budget);
    if (range && !planned.some(item => item.range.start < range.end && item.range.end > range.start)) {
      planned.push({ range, mark });
    }
  }
  // Right-to-left wrapping preserves the original text-node offsets after splitting.
  for (const { range, mark } of planned.sort((a, b) => b.range.start - a.range.start)) {
    wrapRange(snapshot.segments, range, mark.color, mark.id);
    rendered.add(mark.id);
  }
  return rendered;
}

function calloutRoots(root: HTMLElement): HTMLElement[] {
  const roots = new Set<HTMLElement>();

  if (root.matches(".callout")) {
    roots.add(root);
  }

  const parentCallout = root.closest<HTMLElement>(".callout");
  if (parentCallout) {
    roots.add(parentCallout);
  }

  for (const callout of Array.from(root.querySelectorAll<HTMLElement>(".callout"))) {
    roots.add(callout);
  }

  return Array.from(roots);
}

function unwrapReadingHighlights(root: HTMLElement): void {
  const parents = new Set<Node>();
  for (const mark of Array.from(root.querySelectorAll<HTMLElement>(MARK_SELECTOR))) {
    const parent = mark.parentNode;
    if (!parent) {
      continue;
    }

    while (mark.firstChild) {
      parent.insertBefore(mark.firstChild, mark);
    }
    parent.removeChild(mark);
    parents.add(parent);
  }
  for (const parent of parents) parent.normalize();
}

function locateRenderedRange(renderedText: string, anchor: TextAnchor, normalized: { value?: NormalizedIndex }, budget: FuzzyMatchBudget): RenderedRange | null {
  if (!renderedText) return null;
  const { startOffset: start, endOffset: end } = anchor;
  if (renderedText.slice(start, end) === anchor.selectedText) return { start, end };
  const exact = bestQuote(renderedText, anchor, budget);
  if (exact !== false) return exact ? { start: exact.startOffset, end: exact.endOffset } : null;
  normalized.value ??= normalizeWithMap(renderedText);
  const clean = normalized.value;
  const found = bestQuote(clean.text, {
    ...anchor, selectedText: normalizeWithMap(anchor.selectedText).text,
    prefix: normalizeWithMap(anchor.prefix).text, suffix: normalizeWithMap(anchor.suffix).text,
  }, budget);
  if (found !== false) return found ? { start: clean.map[found.startOffset], end: clean.map[found.endOffset - 1] + 1 } : null;
  const fuzzy = findBestFuzzyMatch(renderedText, anchor.selectedText, anchor.startOffset, budget);
  return fuzzy ? { start: fuzzy.startOffset, end: fuzzy.endOffset } : null;
}

function normalizeWithMap(value: string): NormalizedIndex {
  let text = "";
  const map: number[] = [];
  let pendingSpace = false;

  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (/\s/.test(char)) {
      pendingSpace = text.length > 0;
      continue;
    }

    if (pendingSpace) {
      text += " ";
      map.push(index);
      pendingSpace = false;
    }

    text += char.toLowerCase();
    map.push(index);
  }

  return { text: text.trim(), map };
}

function collectText(root: HTMLElement): { text: string; segments: TextSegment[] } {
  const segments: TextSegment[] = [];
  let text = "";
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) {
        return NodeFilter.FILTER_REJECT;
      }

      const tag = parent.tagName.toLowerCase();
      if (["script", "style"].includes(tag)) {
        return NodeFilter.FILTER_REJECT;
      }

      if (parent.closest(`${MARK_SELECTOR}, mark.yh-highlight, pre, textarea, input`)) {
        return NodeFilter.FILTER_REJECT;
      }

      if (!node.textContent) {
        return NodeFilter.FILTER_REJECT;
      }

      return NodeFilter.FILTER_ACCEPT;
    },
  });

  let node = walker.nextNode() as Text | null;
  while (node) {
    const start = text.length;
    text += node.textContent ?? "";
    segments.push({ node, start, end: text.length });
    node = walker.nextNode() as Text | null;
  }

  return { text, segments };
}

function wrapRange(segments: TextSegment[], range: RenderedRange, color: AnnotationColor, id: string): boolean {
  const touched = segments.filter((segment) => segment.end > range.start && segment.start < range.end);
  if (!touched.length) {
    return false;
  }

  for (const segment of touched) {
    const localStart = Math.max(0, range.start - segment.start);
    const localEnd = Math.min(segment.node.length, range.end - segment.start);
    if (localStart >= localEnd || !segment.node.parentNode) {
      continue;
    }

    const selected = splitTextRange(segment.node, localStart, localEnd);
    const mark = selected.ownerDocument.createElement("mark");
    mark.className = `yh-reading-highlight yh-highlight yh-highlight--${color}`;
    mark.dataset.yhColor = color;
    mark.dataset.yhId = id;
    mark.style.setProperty("background-color", highlightBackground(color), "important");
    mark.tabIndex = 0;
    selected.parentNode?.insertBefore(mark, selected);
    mark.appendChild(selected);
  }

  return true;
}

function splitTextRange(node: Text, start: number, end: number): Text {
  let selected = node;
  if (start > 0) {
    selected = selected.splitText(start);
  }

  const selectedLength = end - start;
  if (selectedLength < selected.length) {
    selected.splitText(selectedLength);
  }

  return selected;
}
