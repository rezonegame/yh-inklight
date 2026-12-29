/**
 * [INPUT]: 不可变的展示快照、用户明确选择的删除范围与磁盘最新文档
 * [OUTPUT]: 只删除已核对的稳定 ID，不从文字或位置推断删除关系
 * [POS]: storage 纯逻辑；队列、备份与回读由 AnnotationStore 负责
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import type { FileAnnotationDocument } from "./types";
import { AnnotationConflict } from "./documentMerge";

const fields = {
  md: ["highlights", "comments"],
  pdf: ["pdfHighlights", "pdfComments"],
  epub: ["epubHighlights", "epubComments"],
} as const;

type Mode = keyof typeof fields;
type Collection = typeof fields[Mode][number];
type Entry = { id: string; highlightId?: string };
type Member = { field: Collection; entry: Entry };

export interface DeletionIntent {
  path: string;
  mode: Mode;
  highlight: string | null;
  note: string | null;
  scope: "pair" | "highlight" | "note";
  snapshot: string;
}

function conflict(): never {
  throw new AnnotationConflict("删除目标或关联已变化，请刷新核对");
}

function members(doc: FileAnnotationDocument) {
  const rows = new Map<string, Member>();
  for (const field of Object.values(fields).flat()) {
    if (!Array.isArray(doc[field])) conflict();
    for (const entry of doc[field] as Entry[]) {
      if (typeof entry?.id !== "string" || !entry.id.trim() || rows.has(entry.id)) conflict();
      rows.set(entry.id, { field, entry });
    }
  }
  return rows;
}

// Only explicit references authorize deleting both records. The rest of the
// displayed card and the parent's other children are guards, not targets.
function inspect(rows: Map<string, Member>, mode: Mode, h: string | null, n: string | null) {
  const [highlights, comments] = fields[mode];
  const get = (id: string | null, field: Collection) => {
    if (id === null) return null;
    const row = rows.get(id);
    if (!row || row.field !== field) conflict();
    return row.entry;
  };
  const note = get(n, comments);
  if (note?.highlightId != null && h !== null && note.highlightId !== h) conflict();
  const parent = get(h ?? note?.highlightId ?? null, highlights);
  if (!parent && !note) conflict();
  const children: Entry[] = [];
  if (parent) {
    for (const { entry, field } of rows.values()) {
      if (entry.highlightId !== parent.id) continue;
      if (field !== comments) conflict();
      children.push(entry);
    }
  }
  const scopes: DeletionIntent["scope"][] = [];
  if (h !== null && !children.length) scopes.push("highlight");
  if (note) scopes.push("note");
  if (h !== null && note?.highlightId === h && children.length === 1) scopes.unshift("pair");
  return { snapshot: JSON.stringify([parent, note, children]), scopes };
}

export function deletionChoices(doc: FileAnnotationDocument, mode: Mode, highlight: string | null, note: string | null): DeletionIntent[] {
  const { snapshot, scopes } = inspect(members(doc), mode, highlight, note);
  return scopes.map(scope => ({ path: doc.filePath, mode, highlight, note, scope, snapshot }));
}

export function singleDeletion(doc: FileAnnotationDocument, id: string): DeletionIntent {
  const row = members(doc).get(id);
  for (const mode of Object.keys(fields) as Mode[]) {
    const [highlight, note] = fields[mode];
    if (row?.field === highlight || row?.field === note) {
      return deletionChoices(doc, mode, row.field === highlight ? id : null, row.field === note ? id : null)[0] ?? conflict();
    }
  }
  return conflict();
}

export function applyDeletion(doc: FileAnnotationDocument, intent: DeletionIntent): FileAnnotationDocument {
  const { path, mode, highlight, note, scope, snapshot } = intent;
  const current = inspect(members(doc), mode, highlight, note);
  if (path !== doc.filePath || snapshot !== current.snapshot || !current.scopes.includes(scope)) conflict();
  const [highlights, comments] = fields[mode];
  return {
    ...doc,
    ...(scope !== "note" && { [highlights]: doc[highlights].filter(item => item.id !== highlight) }),
    ...(scope !== "highlight" && { [comments]: doc[comments].filter(item => item.id !== note) }),
    lastModified: new Date().toISOString(),
  };
}
