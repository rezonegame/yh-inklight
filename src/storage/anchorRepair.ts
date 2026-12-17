/** A repair changes only anchors and orphan flags, never the rest of a snapshot. */
import type { FileAnnotationDocument, TextAnchor } from "./types";

type RecordState = { id: string; anchor: TextAnchor; orphaned?: boolean };
export type AnchorChange = { path: string; target: string; before: RecordState[]; after: RecordState[] };

function related(doc: FileAnnotationDocument, target: string) {
  const matches = [...doc.highlights, ...doc.comments].filter(m => m.id === target);
  if (matches.length !== 1 || !target) throw new Error("无法唯一确认批注");
  const selected = matches[0];
  const same = (m: RecordState) => m.anchor.startOffset === selected.anchor.startOffset &&
    m.anchor.endOffset === selected.anchor.endOffset && m.anchor.selectedText === selected.anchor.selectedText;
  const note = doc.comments.find(item => item.id === target);
  const highlightId = note ? note.highlightId : target;
  const highlight = doc.highlights.find(h => h.id === highlightId);
  if (highlightId && !highlight) throw new Error("关联高亮已缺失");
  const legacy = doc.comments.filter(n => !n.highlightId && same(n));
  const nearby = doc.highlights.filter(same);
  if (legacy.length && nearby.length && (legacy.length !== 1 || nearby.length !== 1)) {
    throw new Error("旧批注关联不明确，已停止");
  }
  const parent = highlight ?? (legacy.length ? nearby[0] : undefined);
  const records = parent ? [parent, ...doc.comments.filter(n => n.highlightId === parent.id || legacy.includes(n))] : [selected];
  if (!records.every(same) || records.some(m => !m.id || [...doc.highlights, ...doc.comments].filter(x => x.id === m.id).length !== 1)) {
    throw new Error("关联记录不一致，已停止");
  }
  return records;
}

export function planRepair(doc: FileAnnotationDocument, target: string, next: TextAnchor): AnchorChange {
  const records = related(doc, target);
  if (!doc.filePath.toLowerCase().endsWith(".md") || !records.some(m => m.orphaned) || !next.selectedText.trim()) {
    throw new Error("仅可重新定位已失联的 Markdown 批注");
  }
  const before = records.map(({ id, anchor, orphaned }) => ({ id, anchor, orphaned }));
  const after = records.map(({ id }) => ({ id, anchor: next, orphaned: false }));
  return { path: doc.filePath, target, before, after };
}

export function applyRepair(doc: FileAnnotationDocument, change: AnchorChange): FileAnnotationDocument {
  const records = related(doc, change.target);
  const state = records.map(({ id, anchor, orphaned }) => ({ id, anchor, orphaned }));
  if (doc.filePath !== change.path || JSON.stringify(state) !== JSON.stringify(change.before)) {
    throw new Error("锚点或关联已变化，请重新确认");
  }
  const patches = new Map(change.after.map(item => [item.id, item]));
  const update = <T extends RecordState>(item: T) => patches.has(item.id) ? { ...item, ...patches.get(item.id) } : item;
  const result = { ...doc, highlights: doc.highlights.map(update), comments: doc.comments.map(update) };
  const next = related(result, change.target);
  if (next.length !== records.length || next.some(m => !patches.has(m.id))) throw new Error("新位置存在关联冲突");
  return result;
}
