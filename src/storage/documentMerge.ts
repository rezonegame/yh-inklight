/**
 * [INPUT]: sidecar 文档的旧快照、本地修改结果与磁盘最新快照
 * [OUTPUT]: 按稳定 ID 线性保序合并、按字段比较，拒绝同字段冲突；只向仍匹配的锚点应用定位补丁
 * [POS]: storage 纯逻辑层，不依赖 Obsidian runtime
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import { FileAnnotationDocument } from "./types";

const ARRAY_FIELDS = [
  "highlights",
  "comments",
  "pdfHighlights",
  "pdfComments",
  "epubHighlights",
  "epubComments",
  "bookmarks",
  "canvasNodes",
] as const;

type WithId = { id: string };

export class AnnotationConflict extends Error {
  constructor(id: string) {
    super("批注已发生冲突，请核对后重试：" + id);
  }
}

type Mark = FileAnnotationDocument["highlights"][number];

export function anchorPatches(before: Mark[], after: Mark[]) {
  const patches = new Map(before.map(({ id, anchor, orphaned }, i) => [
    id, { anchor, orphaned, next: after[i].anchor, flag: after[i].orphaned },
  ]));
  return <T extends Mark>(item: T): T => {
    const patch = patches.get(item.id);
    if (!patch || patch.orphaned !== item.orphaned || !documentsEqual(patch.anchor, item.anchor)) return item;
    return { ...item, anchor: patch.next, orphaned: patch.flag };
  };
}

/**
 * Merge one updater result onto the document that was actually on disk.
 * The updater result is treated as a set of explicit local operations when
 * compared with base, so unrelated records written by another device survive.
 */
export function mergeAnnotationDocuments(
  base: FileAnnotationDocument,
  intended: FileAnnotationDocument,
  disk: FileAnnotationDocument,
): FileAnnotationDocument {
  const merged = { ...disk };

  for (const field of ARRAY_FIELDS) {
    merged[field] = mergeIdArray(
      base[field] as WithId[],
      intended[field] as WithId[],
      disk[field] as WithId[],
    ) as never;
  }

  merged.filePath = intended.filePath || disk.filePath || base.filePath;
  merged.fileHash = intended.fileHash !== base.fileHash ? intended.fileHash : disk.fileHash || intended.fileHash;
  merged.lastModified = latestTimestamp(intended.lastModified, disk.lastModified, base.lastModified);

  if (!documentsEqual(intended.epubProgress, base.epubProgress)) {
    merged.epubProgress = latestProgress(intended.epubProgress, disk.epubProgress);
  } else {
    merged.epubProgress = disk.epubProgress;
  }

  if (!documentsEqual(intended.pdfProgress, base.pdfProgress)) {
    merged.pdfProgress = latestProgress(intended.pdfProgress, disk.pdfProgress);
  } else {
    merged.pdfProgress = disk.pdfProgress;
  }

  if (!documentsEqual(intended.canvasBinding, base.canvasBinding)) {
    merged.canvasBinding = intended.canvasBinding;
  } else {
    merged.canvasBinding = disk.canvasBinding;
  }

  if (!documentsEqual(intended.readingNoteBinding, base.readingNoteBinding)) {
    merged.readingNoteBinding = !documentsEqual(disk.readingNoteBinding, base.readingNoteBinding)
      ? disk.readingNoteBinding
      : intended.readingNoteBinding;
  } else {
    merged.readingNoteBinding = disk.readingNoteBinding;
  }

  return merged;
}

export function mergeEdit<T extends WithId>(before: T, edited: T, current: T[]): T[] {
  if (before.id !== edited.id || !current.some(item => item.id === before.id)) throw new AnnotationConflict(before.id);
  const merged = mergeIdArray([before], [edited], current.filter(item => item.id === before.id));
  return current.map(item => item.id === before.id ? merged[0] : item);
}

function mergeIdArray<T extends WithId>(base: T[], intended: T[], disk: T[]): T[] {
  const baseById = new Map(base.map((item) => [item.id, item]));
  const intendedById = new Map(intended.map((item) => [item.id, item]));
  const diskById = new Map(disk.map((item) => [item.id, item]));
  if (baseById.size !== base.length || intendedById.size !== intended.length || diskById.size !== disk.length) {
    throw new AnnotationConflict("重复 ID");
  }
  const result = new Map(diskById);
  for (const [id, original] of baseById) {
    if (intendedById.has(id)) continue;
    if (diskById.has(id) && !documentsEqual(original, diskById.get(id))) throw new AnnotationConflict(id);
    result.delete(id);
  }
  for (const [id, item] of intendedById) {
    const original = baseById.get(id);
    const remote = diskById.get(id);
    if (documentsEqual(item, original) || documentsEqual(item, remote)) continue;
    if (documentsEqual(original, remote)) {
      result.set(id, item);
      continue;
    }
    if (!original || !remote) throw new AnnotationConflict(id);
    const merged = { ...remote };
    for (const key of new Set([...Object.keys(original), ...Object.keys(item)] as (keyof T)[])) {
      if (documentsEqual(item[key], original[key])) continue;
      if (!documentsEqual(remote[key], original[key]) && !documentsEqual(remote[key], item[key])) {
        if (key === "updatedAt") {
          Object.assign(merged, { updatedAt: latestTimestamp(String(item[key]), String(remote[key])) });
          continue;
        }
        throw new AnnotationConflict(id);
      }
      if (key in item) merged[key] = item[key];
      else delete merged[key];
    }
    result.set(id, merged);
  }

  const orderedIds = new Set<string>();
  for (const item of intended) {
    if (result.has(item.id)) orderedIds.add(item.id);
  }
  for (const item of disk) {
    if (result.has(item.id)) orderedIds.add(item.id);
  }

  return Array.from(orderedIds, id => result.get(id)!);
}

export function latestProgress<T extends { lastRead?: string }>(intended: T | undefined, disk: T | undefined): T | undefined {
  if (!intended) return disk;
  if (!disk) return intended;
  return timestampValue(intended.lastRead) >= timestampValue(disk.lastRead) ? intended : disk;
}

function latestTimestamp(...values: Array<string | undefined>): string {
  return values.reduce<string>((latest, value) => {
    if (!value) return latest;
    return timestampValue(value) >= timestampValue(latest) ? value! : latest;
  }, "");
}

function timestampValue(value: string | undefined): number {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function documentsEqual(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (!left || !right || typeof left !== "object" || typeof right !== "object") return false;
  if (Array.isArray(left) !== Array.isArray(right)) return false;
  const a = left as Record<string, unknown>, b = right as Record<string, unknown>;
  // Sidecars are JSON values. Missing optional properties and undefined serialize identically.
  for (const key in a) {
    if (Object.prototype.hasOwnProperty.call(a, key) && !documentsEqual(a[key], b[key])) return false;
  }
  for (const key in b) {
    if (Object.prototype.hasOwnProperty.call(b, key) && b[key] !== undefined && !Object.prototype.hasOwnProperty.call(a, key)) return false;
  }
  return true;
}
