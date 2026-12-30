/**
 * [INPUT]: 依赖 obsidian App/Vault/Adapter 的文件读写能力，依赖 storage/types 的 sidecar JSON 合约
 * [OUTPUT]: 对外提供 AnnotationStore，负责按来源隔离的批注 sidecar、限额文档缓存、可重建摘要与按需哈希、空白 Markdown 零写入、修订校验、冲突重试、关联删除与写后核对、改名保护、结构校验、增量索引恢复、缓存与阅读笔记绑定；支持只读诊断、带备份的锚点修复、可选导出目录和同名文件保护
 * [POS]: storage 模块的唯一持久化入口，隔离原始 Markdown 与注释数据，PDF 新增写入前复查选区来源
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import { conflictingIds } from "./annotationRelations";
import { App, normalizePath, Notice, TFile, TFolder } from "obsidian";

import { assertReadingNoteIdentity } from "../readingNotes/readingNoteIdentity";
import { createAnnotationUri } from "../links/annotationLink";
import { AnnotationTagDefinition, resolveAnnotationTag } from "../tags/tagDomain";
import { AnchorChange, applyRepair } from "./anchorRepair";
import { relocateDocumentAnchors } from "../anchor/textAnchor";
import { anchorPatches, AnnotationConflict, latestProgress, mergeAnnotationDocuments, mergeEdit } from "./documentMerge";
import { applyDeletion, DeletionIntent, singleDeletion } from "./annotationDeletion";
import { validateSidecar } from "./sidecarValidation";
import { normalizeExportFolder } from "./exportDestination";
import {
  AnnotationIndex,
  AnnotationIndexEntry,
  AnnotationColor,
  AnnotationExportFormat,
  CommentAnnotation,
  EMPTY_INDEX,
  FileAnnotationDocument,
  HighlightAnnotation,
  PdfCommentAnnotation,
  PdfHighlightAnnotation,
  PdfReadingProgress,
  EpubHighlightAnnotation,
  EpubCommentAnnotation,
  EpubReadingProgress,
  EpubCfiAnchor,
  PdfAnchor,
  TextAnchor,
} from "./types";

const STORE_DIR = ".obsidian-annotations";
const INDEX_PATH = normalizePath(`${STORE_DIR}/index.json`);
const INDEX_BACKUP_PATH = normalizePath(`${INDEX_PATH}.bak`);
const MAX_LEGACY_SIDECAR_NAME_LENGTH = 180;
const MAX_COMPACT_SIDECAR_PREFIX_LENGTH = 96;
const EXPORT_MARKER = /^<!-- yh-inklight:export:v1 ([a-f0-9]{64}) ([a-f0-9]{64})( custom)? -->\r?\n/;

interface ExportDocumentSource {
  filePath: string;
  document: FileAnnotationDocument;
}

interface ExportEntry {
  id: string;
  kind: "highlight" | "note";
  mode: "md" | "pdf" | "epub";
  sourcePath: string;
  color: AnnotationColor;
  text: string;
  content: string;
  createdAt: string;
  pageNumber: number | null;
  chapter?: string;
  cfiRange?: string;
  startOffset: number;
  pdfRects?: string;
  tagName?: string;
}

export type StoredAnnotationTarget = {
  filePath: string;
  id: string;
  mode: "md" | "pdf" | "epub";
  anchor: TextAnchor | PdfAnchor | EpubCfiAnchor;
};

export class AnnotationStoreReadError extends Error {
  constructor(readonly path: string, readonly originalError: unknown) {
    super(`Failed to read annotation sidecar JSON: ${path}`);
    this.name = "AnnotationStoreReadError";
  }
}

export class AnnotationStoreWriteError extends Error {
  constructor(readonly path: string, readonly originalError: unknown) {
    super(`Failed to write annotation sidecar JSON: ${path}`);
    this.name = "AnnotationStoreWriteError";
  }
}

interface PendingDelete { source: string; before: string; after: string }

export class AnnotationStore {
  private readonly recoveryKey: string;
  private readonly unverified = new Map<string, PendingDelete>();
  private readonly documents = new Map<string, FileAnnotationDocument>();
  private readonly costs = new Map<string, number>();
  private readonly stamps = new Map<string, string>();
  private readonly listeners = new Set<(file: TFile) => void>();
  private readonly documentWrites = new Map<string, Promise<unknown>>();
  private indexWriteTail: Promise<unknown> = Promise.resolve();
  private index: AnnotationIndex = EMPTY_INDEX;
  private indexLocked = false;
  private readonly invalidPaths = new Set<string>();
  skippedSources = 0;
  private changeVersion = 0;
  private readonly revisions = new WeakMap<TFile, number>();
  private annotationChangeListener: ((file: TFile) => void) | null = null;

  constructor(
    private readonly app: App,
    private readonly getAnnotationTags: () => AnnotationTagDefinition[] = () => [],
    private readonly local: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null = null,
    vaultKey = "",
  ) {
    this.recoveryKey = "yh-inklight:pending-deletions:" + vaultKey;
    try {
      const saved: unknown = JSON.parse(local?.getItem(this.recoveryKey) ?? "null");
      if (Array.isArray(saved)) {
        for (const item of saved) {
          if (!Array.isArray(item) || typeof item[0] !== "string") continue;
          const pending = item[1] as Partial<PendingDelete> | null;
          if (typeof pending?.source === "string" && typeof pending.before === "string" && typeof pending.after === "string") {
            const { source, before, after } = pending;
            this.unverified.set(item[0], { source, before, after });
          }
        }
      }
    } catch {
      new Notice("本机核对记录不可用，如有未确认的删除请先核对备份。");
    }
  }

  get version(): number {
    return this.changeVersion;
  }

  setAnnotationChangeListener(listener: (file: TFile) => void): void {
    this.annotationChangeListener = listener;
  }

  async initialize(): Promise<void> {
    await this.ensureStoreDir();
    this.indexLocked = false;
    try {
      await this.enqueueIndexWrite(() => this.reconcileIndex());
    } catch (error) {
      this.indexLocked = true;
      new Notice("索引无法恢复，已暂停索引写入。请保留批注和备份，检查权限后重启。", 10000);
      console.error("yh-inklight: index recovery stopped", error);
    }
  }

  onSummaryChange(listener: (file: TFile) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private forget(path: string): void {
    this.documents.delete(path);
    this.costs.delete(path);
    this.stamps.delete(path);
  }

  private remember(path: string, doc: FileAnnotationDocument, stamp: string): void {
    this.forget(path);
    this.documents.set(path, doc);
    this.stamps.set(path, stamp);
    const cost = JSON.stringify(doc).length * 2;
    this.costs.set(path, cost);
    let bytes = Array.from(this.costs.values()).reduce((sum, v) => sum + v, 0);
    if (this.documents.size <= 64 && bytes <= 16 * 1024 * 1024) return;
    const open = new Set<string>();
    this.app.workspace?.iterateAllLeaves?.(leaf => {
      const view = leaf.view as {file?: TFile};
      if (view.file) open.add(view.file.path);
    });
    for (const [key, size] of this.costs) {
      if (this.documents.size <= 64 && bytes <= 16 * 1024 * 1024) break;
      const sidecar = this.toSidecarPath(key);
      if (key === path || open.has(key) || this.documentWrites.has(sidecar) || this.unverified.has(sidecar)) continue;
      this.forget(key);
      bytes -= size;
    }
  }

  private async stamp(path: string): Promise<string> {
    const stat = await this.app.vault.adapter.stat?.(this.toSidecarPath(path)).catch(() => null);
    return stat ? stat.mtime + ":" + stat.size : "";
  }

  private async summaryEntry(doc: FileAnnotationDocument, path: string): Promise<AnnotationIndexEntry> {
    const stat = await this.app.vault.adapter.stat?.(path);
    return { ...this.toIndexEntry(doc, path), summary: {
      mtime: stat?.mtime ?? 0, size: stat?.size ?? 0,
      notePath: doc.readingNoteBinding?.notePath,
      epubProgress: doc.epubProgress, pdfProgress: doc.pdfProgress,
    } };
  }

  async getReadingSummary(file: TFile): Promise<AnnotationIndexEntry["summary"]> {
    const path = file.path;
    const row = this.index.files[path];
    const stamp = await this.stamp(path);
    if (row?.summary && stamp && stamp === row.summary.mtime + ":" + row.summary.size) return row.summary;
    if (!row && !stamp && !(await this.app.vault.adapter.exists(this.toSidecarPath(path)))) return undefined;
    const doc = await this.getExistingDocument(file);
    if (!doc || path !== file.path) return undefined;
    const next = await this.summaryEntry(doc, this.toSidecarPath(path));
    if (this.index.files[path] === row && stamp === (next.summary!.mtime + ":" + next.summary!.size)) {
      this.index = { ...this.index, files: { ...this.index.files, [path]: next } };
    }
    return next.summary;
  }

  async getBoundDocuments(note: string): Promise<FileAnnotationDocument[]> {
    const result: FileAnnotationDocument[] = [];
    for (const path of Object.keys(this.index.files)) {
      const file = this.app.vault.getAbstractFileByPath(path);
      if (!(file instanceof TFile) || file.extension === "md") continue;
      try {
        const target = (await this.getReadingSummary(file))?.notePath;
        if (target === note || target?.startsWith(note + "/")) {
          const doc = await this.getExistingDocument(file);
          if (doc) result.push(doc);
        }
      } catch { new Notice("无法核对阅读笔记绑定：" + path); }
    }
    return result;
  }

  getCachedDocument(filePath: string): FileAnnotationDocument | null {
    return this.documents.get(this.toCacheKey(filePath)) ?? null;
  }

  async getExistingDocument(file: TFile): Promise<FileAnnotationDocument | null> {
    const path = file.path;
    const sidecar = this.toSidecarPath(path);
    await this.documentWrites.get(sidecar);
    if (this.unverified.has(sidecar)) await this.getDocument(file);
    if (!(await this.app.vault.adapter.exists(sidecar))) return null;
    return this.getFreshDocument(file);
  }

  // Diagnostics deliberately bypass getDocument, which may hash an unopened book.
  async *inspectAnnotations(signal: AbortSignal, loaded: ReadonlySet<string>) {
    if (signal.aborted) return;
    const index = await this.app.vault.adapter.exists(INDEX_PATH) ? await this.readExistingJson<unknown>(INDEX_PATH) : this.index;
    if (!isAnnotationIndex(index)) throw new Error("索引格式异常");
    const paths = Object.keys(index.files);
    for (const path of this.invalidPaths) paths.push(path);
    for (let i = 0; i < paths.length; i++) {
      if (signal.aborted) return;
      const path = paths[i];
      const issues: { reason: string; excerpt: string; id?: string }[] = [];
      const exists = this.app.vault.getAbstractFileByPath(path) instanceof TFile;
      if (!exists) issues.push({ reason: "来源缺失", excerpt: "请核对来源文件路径" });
      try {
        const raw = await this.readExistingJson<FileAnnotationDocument>(this.toSidecarPath(path));
        if (raw.filePath !== path) throw new Error("来源不匹配");
        validateSidecar(raw);
        const doc = this.normalizeDocument(raw, path);
        const marks = [...doc.highlights, ...doc.comments, ...doc.pdfHighlights, ...doc.pdfComments,
          ...doc.epubHighlights, ...doc.epubComments];
        for (const mark of marks) {
          if (mark.orphaned) issues.push({ reason: "已标记失联", id: mark.id, excerpt: mark.anchor.selectedText.slice(0, 160) });
        }
        if (exists && marks.some(m => !m.orphaned)) {
          issues.push({ reason: loaded.has(path) ? "锚点尚未验证" : "来源暂未加载",
            excerpt: "未重新核对正文 · " + marks.filter(m => !m.orphaned).length + " 条" });
        }
        const notePath = doc.readingNoteBinding?.notePath;
        if (notePath && !signal.aborted) {
          const note = this.app.vault.getAbstractFileByPath(notePath);
          if (!(note instanceof TFile) || note.extension !== "md") {
            issues.push({ reason: "绑定笔记缺失", excerpt: notePath });
          } else {
            try { assertReadingNoteIdentity(await this.app.vault.read(note), path); }
            catch { issues.push({ reason: "笔记来源或受管区异常", excerpt: notePath }); }
          }
        }
      } catch { issues.push({ reason: "批注文件缺失或异常", excerpt: "检查 sidecar 和备份" }); }
      if (signal.aborted) return;
      yield { path, issues, completed: i + 1, total: paths.length };
      if ((i + 1) % 10 === 0) await new Promise(resolve => setTimeout(resolve, 0));
    }
  }

  async getIndexedDocuments(cancelled: () => boolean = () => false): Promise<FileAnnotationDocument[]> {
    const documents: FileAnnotationDocument[] = [];
    const filePaths = Object.keys(this.index.files).sort((left, right) => left.localeCompare(right));

    let skipped = this.invalidPaths.size;
    let processed = 0;
    for (const filePath of filePaths) {
      if (cancelled()) return [];
      if (++processed % 32 === 0) await new Promise(resolve => setTimeout(resolve, 0));
      const file = this.app.vault.getAbstractFileByPath(filePath);
      if (!(file instanceof TFile)) { skipped++; continue; }
      try {
        const document = await this.getExistingDocument(file);
        if (!document) { skipped++; continue; }
        documents.push(document);
      } catch { skipped++; }
    }
    this.skippedSources = skipped;
    if (skipped || this.indexLocked) new Notice(this.indexLocked ? "索引不可用，全库结果可能不完整。" : "全库查询已跳过 " + skipped + " 个异常或缺失的来源。");
    return documents;
  }

  async getDocument(file: TFile): Promise<FileAnnotationDocument> {
    const filePath = this.normalizeVaultPath(file.path);
    const sidecar = this.toSidecarPath(filePath);
    await this.documentWrites.get(sidecar);
    if (this.unverified.has(sidecar)) await this.enqueueDocument(filePath, () => this.checkDelete(sidecar), filePath, true);
    if (file.path !== filePath) return this.getDocument(file);
    const cacheKey = this.toCacheKey(filePath);
    const stamp = await this.stamp(filePath);
    const cached = this.documents.get(cacheKey);
    if (cached && this.stamps.get(cacheKey) === stamp) return cached;
    if (cached) {
      this.forget(cacheKey);
      this.changeVersion++;
    }

    const document = await this.readDocumentFromDisk(file);
    if (file.path !== filePath || this.documentWrites.has(this.toSidecarPath(filePath))) return this.getDocument(file);
    const committed = this.documents.get(cacheKey);
    if (committed) return committed;
    this.remember(cacheKey, document, stamp);
    return document;
  }

  async getFreshDocument(file: TFile): Promise<FileAnnotationDocument> {
    await this.documentWrites.get(this.toSidecarPath(file.path));
    return this.readDocumentFromDisk(file);
  }

  async repairAnchors(file: TFile, change: AnchorChange, source: string, valid: () => boolean): Promise<void> {
    await this.enqueueDocument(change.path, async () => {
      const vault = this.app.vault;
      const adapter = vault.adapter;
      const path = this.toSidecarPath(change.path);
      const check = () => {
        if (file.extension !== "md" || file.path !== change.path || vault.getAbstractFileByPath(change.path) !== file || !valid())
          throw new Error("来源或编辑内容已变化，操作已停止");
      };
      check();
      const raw = await adapter.read(path);
      const disk = JSON.parse(raw) as FileAnnotationDocument;
      validateSidecar(disk);
      const next = applyRepair(disk, change);
      if ((await vault.read(file)).replace(/\r\n?/g, "\n") !== source) throw new Error("原文已变化，请保存后重试");
      check();
      const backup = this.toBackupPath(path);
      await adapter.write(backup, raw);
      if (await adapter.read(backup) !== raw) throw new Error("备份校验失败");
      const mtime = file.stat.mtime;
      if ((await vault.read(file)).replace(/\r\n?/g, "\n") !== source) throw new Error("原文已变化");
      const content = JSON.stringify(next, null, 2);
      await adapter.process(path, latest => {
        check();
        if (latest !== raw || file.stat.mtime !== mtime) throw new Error("文件已变化，请重新确认");
        return content;
      });
      this.forget(this.toCacheKey(file.path));
      if (await adapter.read(path) !== content) throw new Error("写入后内容已变化，请重新检查");
      this.changeVersion++;
      // Counts, timestamps and file hash are unchanged, so the index stays untouched.
      this.remember(this.toCacheKey(file.path), this.normalizeDocument(next, file.path), await this.stamp(file.path));
    });
  }

  private relocationSession = 0;

  invalidateRelocation(file: TFile): void {
    this.revisions.set(file, (this.revisions.get(file) ?? 0) + 1);
  }

  cancelRelocations(): void {
    this.relocationSession++;
  }

  async relocateMarkdown(file: TFile): Promise<boolean> {
    const session = this.relocationSession;
    const path = file.path;
    const revision = file.stat?.mtime;
    const generation = (this.revisions.get(file) ?? 0) + 1;
    this.revisions.set(file, generation);
    const valid = () => this.relocationSession === session && this.revisions.get(file) === generation && file.stat?.mtime === revision &&
      file.path === path && this.app.vault.getAbstractFileByPath(path) === file;
    const snapshot = await this.getExistingDocument(file);
    if (!valid() || !snapshot || (!snapshot.highlights.length && !snapshot.comments.length)) return false;
    const source = await this.app.vault.cachedRead(file);
    if (!valid()) return false;
    const fileHash = await this.hashString(source);
    if (!valid()) return false;
    const moved = await relocateDocumentAnchors(source, snapshot, valid);
    if (!moved || !valid()) return false;
    const highlight = anchorPatches(snapshot.highlights, moved.highlights);
    const comment = anchorPatches(snapshot.comments, moved.comments);
    return this.enqueueDocument(path, async () => {
      const result = await this.commitChanges(file, disk => ({
        ...disk, fileHash, lastModified: new Date().toISOString(),
        highlights: disk.highlights.map(highlight),
        comments: disk.comments.map(comment),
      }), valid);
      return !!result;
    });
  }

  async mutateDocument(
    file: TFile,
    updater: (document: FileAnnotationDocument) => FileAnnotationDocument,
    sourceValid?: () => boolean,
  ): Promise<FileAnnotationDocument> {
    const path = file.path;
    return this.enqueueDocument(path, async () => {
      const valid = () => file.path === path && this.app.vault.getAbstractFileByPath(path) === file && (sourceValid?.() ?? true);
      if (!valid()) throw new Error("来源已改名，请重试");
      const base = this.documents.get(this.toCacheKey(path)) ?? await this.readDocumentFromDisk(file);
      let intended: FileAnnotationDocument;
      try {
        intended = this.normalizeDocument(updater(cloneDocument(base)), path);
      } catch (error) {
        if (error instanceof AnnotationConflict) new Notice(error.message);
        throw error;
      }
      const result = await this.commitChanges(file, disk => mergeAnnotationDocuments(base, intended, disk), valid);
      if (!result) throw new Error("来源已改名，请重试");
      return result;
    });
  }

  async findAnnotationTarget(filePath: string, annotationId: string): Promise<StoredAnnotationTarget | null> {
    const file = this.app.vault.getAbstractFileByPath(this.normalizeVaultPath(filePath));
    if (!(file instanceof TFile)) {
      return null;
    }
    return this.findTargetInDocument(file.path, await this.getDocument(file), annotationId);
  }

  async findAnnotationTargets(annotationId: string): Promise<StoredAnnotationTarget[]> {
    const results: StoredAnnotationTarget[] = [];
    for (const filePath of Object.keys(this.index.files)) {
      const file = this.app.vault.getAbstractFileByPath(filePath);
      if (!(file instanceof TFile)) {
        continue;
      }
      let doc: FileAnnotationDocument;
      try { doc = await this.getFreshDocument(file); } catch { continue; }
      const target = this.findTargetInDocument(file.path, doc, annotationId);
      if (target) {
        results.push(target);
      }
    }
    return results;
  }

  private async commitChanges(
    file: TFile,
    derive: (disk: FileAnnotationDocument) => FileAnnotationDocument,
    valid: () => boolean,
    deleting = false,
  ): Promise<FileAnnotationDocument | null> {
    const path = file.path;
    const key = this.toCacheKey(path);
    const adapter = this.app.vault.adapter;
    const sidecar = this.toSidecarPath(path);
    const changed = new Error("写入期间批注已变化");
    let submitted: { before: string; after: string } | undefined;
    try {
      await this.ensureStoreDir();
      for (let attempt = 0; attempt < 3; attempt++) {
        if (!valid()) return null;
        const { raw, disk } = await this.readSnapshot(file);
        if (!valid()) return null;
        const next = this.normalizeDocument(derive(disk), path);
        if (!next.fileHash && file.extension === "md" && (next.highlights.length || next.comments.length)) {
          next.fileHash = await this.hashFile(file);
          if (!valid()) return null;
        }
        validateSidecar(next);
        const content = JSON.stringify(next, null, 2);
        if (raw === null) {
          if (await adapter.exists(sidecar)) continue;
          if (!valid()) return null;
          await adapter.write(sidecar, content);
        } else {
          const backup = this.toBackupPath(sidecar);
          await adapter.write(backup, raw);
          if (await adapter.read(backup) !== raw) throw new Error("备份校验失败");
          try {
            await adapter.process(sidecar, latest => {
              if (!valid() || latest !== raw) throw changed;
              if (deleting) submitted = { before: raw, after: content };
              return content;
            });
          } catch (error) {
            if (error === changed && !submitted) continue;
            throw error;
          }
        }
        this.verifyPersistedDocument(next, await this.readExistingJson<FileAnnotationDocument>(sidecar), sidecar);
        submitted = undefined;
        await this.publishDocument(file, disk, next, sidecar);
        return next;
      }
      if (!valid()) return null;
      throw changed;
    } catch (error) {
      this.forget(key);
      if (submitted) {
        const pending = { source: path, before: await this.hashString(submitted.before), after: await this.hashString(submitted.after) };
        this.unverified.set(sidecar, pending);
        new Notice("删除结果待核对，请勿重复删除。请保留 .bak，检查同步后刷新批注。", 8000);
        this.persistPendingDeletes();
        throw new AnnotationStoreWriteError(sidecar, error);
      }
      if (error instanceof AnnotationStoreReadError) throw error;
      if (error instanceof AnnotationConflict || error === changed) {
        new Notice("批注存在并发更改，已停止写入。请保留本地内容，重新打开并核对后重试。");
        throw error;
      }
      new Notice(deleting ? "删除未写入，请检查备份及写入权限。" : `无法确认批注已保存，请检查写入权限或同步状态：${sidecar}`);
      throw new AnnotationStoreWriteError(sidecar, error);
    }
  }

  // A failed process/readback can still mean the replacement reached disk.
  // Persist only fingerprints, not excerpts. Never replay an uncertain delete.
  private persistPendingDeletes(): void {
    try {
      if (!this.local) throw new Error("本机存储不可用");
      if (this.unverified.size) this.local.setItem(this.recoveryKey, JSON.stringify(Array.from(this.unverified)));
      else this.local.removeItem(this.recoveryKey);
    } catch {
      new Notice("本机无法记录核对状态，请保留批注和备份，在退出前完成核对。");
    }
  }

  private async checkDelete(sidecar: string): Promise<void> {
    const pending = this.unverified.get(sidecar);
    if (!pending) return;
    try {
      const adapter = this.app.vault.adapter;
      const raw = await adapter.read(sidecar);
      const backup = await adapter.read(this.toBackupPath(sidecar));
      const file = this.app.vault.getAbstractFileByPath(pending.source);
      if (!(file instanceof TFile) || this.toSidecarPath(file.path) !== sidecar ||
          await this.hashString(backup) !== pending.before) throw new Error("来源或备份变化");
      const before = JSON.parse(backup) as FileAnnotationDocument;
      this.assertOwner(before, file.path);
      if (raw !== backup) {
        if (await this.hashString(raw) !== pending.after) throw new Error("删除结果不匹配");
        const after = JSON.parse(raw) as FileAnnotationDocument;
        this.assertOwner(after, file.path);
        await this.publishDocument(file, before, after, sidecar);
      }
      this.unverified.delete(sidecar);
      this.persistPendingDeletes();
      new Notice(raw === backup ? "已核对：删除未写入，请刷新后重试。" : "已核对：删除已写入，无需重复删除。");
    } catch (error) {
      new Notice("删除结果仍待核对，已暂停该文件的写入。请保留批注文件与 .bak 并检查同步状态。");
      throw new AnnotationStoreWriteError(sidecar, error);
    }
  }

  private async publishDocument(file: TFile, disk: FileAnnotationDocument, next: FileAnnotationDocument, sidecar: string): Promise<void> {
    this.remember(this.toCacheKey(next.filePath), next, await this.stamp(next.filePath));
    this.changeVersion++;
    await this.indexCommittedDocument(next, sidecar);
    for (const listener of this.listeners) {
      try { listener(file); } catch (error) { console.warn("yh-inklight: library refresh failed", error); }
    }
    if (this.annotationChangeListener && readingAnnotationsChanged(disk, next)) {
      try {
        this.annotationChangeListener(file);
      } catch (error) {
        console.error("yh-inklight: failed to schedule reading note sync", error);
        new Notice("批注已保存，但阅读笔记同步调度失败。");
      }
    }
  }

  private async indexCommittedDocument(document: FileAnnotationDocument, sidecar: string): Promise<void> {
    try {
      await this.updateIndex(await this.summaryEntry(document, sidecar));
    } catch (error) {
      console.error("yh-inklight: index update failed after sidecar commit", error);
      new Notice("批注已保存，但索引更新失败。请检查同步状态和写入权限。");
    }
  }

  async addHighlight(file: TFile, highlight: HighlightAnnotation): Promise<FileAnnotationDocument> {
    return this.mutateDocument(file, (document) => ({
      ...document,
      highlights: [...document.highlights, highlight].sort((a, b) => a.anchor.startOffset - b.anchor.startOffset),
      lastModified: new Date().toISOString(),
    }));
  }

  async addComment(file: TFile, comment: CommentAnnotation): Promise<FileAnnotationDocument> {
    return this.mutateDocument(file, (document) => ({
      ...document,
      comments: [...document.comments, comment].sort((a, b) => a.anchor.startOffset - b.anchor.startOffset),
      lastModified: new Date().toISOString(),
    }));
  }

  async addPdfHighlight(file: TFile, highlight: PdfHighlightAnnotation, valid?: () => boolean): Promise<FileAnnotationDocument> {
    return this.mutateDocument(file, (document) => ({
      ...document,
      pdfHighlights: [...document.pdfHighlights, highlight].sort((a, b) => a.anchor.pageNumber - b.anchor.pageNumber),
      lastModified: new Date().toISOString(),
    }), valid);
  }

  async addPdfComment(file: TFile, comment: PdfCommentAnnotation, valid?: () => boolean): Promise<FileAnnotationDocument> {
    return this.mutateDocument(file, (document) => ({
      ...document,
      pdfComments: [...document.pdfComments, comment].sort((a, b) => a.anchor.pageNumber - b.anchor.pageNumber),
      lastModified: new Date().toISOString(),
    }), valid);
  }

  async updatePdfComment(file: TFile, comment: PdfCommentAnnotation, before?: PdfCommentAnnotation): Promise<FileAnnotationDocument> {
    return this.mutateDocument(file, (document) => ({
      ...document,
      pdfComments: before ? mergeEdit(before, comment, document.pdfComments) : document.pdfComments.map((item) => (item.id === comment.id ? comment : item)),
      lastModified: new Date().toISOString(),
    }));
  }

  async updateComment(file: TFile, comment: CommentAnnotation, before?: CommentAnnotation): Promise<FileAnnotationDocument> {
    return this.mutateDocument(file, (document) => ({
      ...document,
      comments: before ? mergeEdit(before, comment, document.comments) : document.comments.map((item) => (item.id === comment.id ? comment : item)),
      lastModified: new Date().toISOString(),
    }));
  }

  async updateCommentContent(
    file: TFile,
    commentId: string,
    content: string,
    title?: string,
  ): Promise<FileAnnotationDocument> {
    const now = new Date().toISOString();
    return this.mutateDocument(file, (document) => ({
      ...document,
      comments: document.comments.map((item) => {
        if (item.id !== commentId) {
          return item;
        }

        return {
          ...item,
          title,
          content,
          updatedAt: now,
        };
      }),
      lastModified: now,
    }));
  }

  async updatePdfCommentContent(
    file: TFile,
    commentId: string,
    content: string,
    title?: string,
  ): Promise<FileAnnotationDocument> {
    const now = new Date().toISOString();
    return this.mutateDocument(file, (document) => ({
      ...document,
      pdfComments: document.pdfComments.map((item) => {
        if (item.id !== commentId) {
          return item;
        }

        return {
          ...item,
          title,
          content,
          updatedAt: now,
        };
      }),
      lastModified: now,
    }));
  }

  async removeAnnotation(file: TFile, annotationId: string): Promise<FileAnnotationDocument> {
    const path = file.path;
    const snapshot = this.getCachedDocument(path) ?? await this.getDocument(file);
    if (snapshot.filePath !== path) throw new AnnotationConflict(path);
    return this.deleteSelection(file, singleDeletion(snapshot, annotationId));
  }

  async deleteSelection(file: TFile, intent: DeletionIntent): Promise<FileAnnotationDocument> {
    const { path } = intent;
    const requested = { ...intent };
    const valid = () => file.path === path && this.app.vault.getAbstractFileByPath(path) === file;
    return this.enqueueDocument(path, async () => {
      if (this.unverified.has(this.toSidecarPath(path))) {
        new Notice("上一次删除结果待核对，请先刷新批注。");
        throw new AnnotationConflict(path);
      }
      const result = await this.commitChanges(file, disk => applyDeletion(disk, requested), valid, true);
      if (!result) throw new AnnotationConflict(path);
      return result;
    }, path, true);
  }

  async migrateFilePath(
    oldPath: string, file: TFile,
    updateNote?: (document: FileAnnotationDocument) => Promise<void>,
  ): Promise<void> {
    const from = this.normalizeVaultPath(oldPath);
    const to = this.normalizeVaultPath(file.path);
    if (from === to) return;
    await this.enqueueDocument(from, async () => {
      const adapter = this.app.vault.adapter;
      const source = this.toSidecarPath(from);
      const target = this.toSidecarPath(to);
      const same = source === target;
      if (!await adapter.exists(source)) return;
      const raw = await adapter.read(source);
      const old = JSON.parse(raw) as FileAnnotationDocument;
      // Retry after an in-place write only when the previous owner is proven by its backup.
      const backup = this.toBackupPath(source);
      const prior = same && old?.filePath === to && await adapter.exists(backup)
        ? JSON.parse(await adapter.read(backup)) as FileAnnotationDocument : null;
      const resumed = prior?.filePath === from &&
        JSON.stringify(this.normalizeDocument(prior, to), null, 2) === raw;
      if (!resumed) this.assertOwner(old, from);
      validateSidecar(old);
      const previous = this.app.vault.getAbstractFileByPath(from);
      if (previous && previous !== file) throw new Error("原路径仍有其他文件，已停止迁移");
      const next = this.normalizeDocument(old, to);
      const content = JSON.stringify(next, null, 2);
      const occupied = !same && await adapter.exists(target);
      // Never merge an unrelated destination, even if its metadata has the right path.
      if (occupied && (!await adapter.exists(backup) || await adapter.read(backup) !== raw
        || await adapter.read(target) !== content)) throw new Error("目标批注已存在，已保留两个文件");
      if (!same && !occupied && await adapter.exists(this.toBackupPath(target))) {
        const archived = JSON.parse(await adapter.read(this.toBackupPath(target))) as FileAnnotationDocument;
        this.assertOwner(archived, to);
      }
      if (!resumed && !occupied) {
        await this.backupExistingJson(source, from);
        if (await adapter.read(source) !== raw || (!same && await adapter.exists(target))) {
          throw new Error("迁移期间批注已变化");
        }
        await adapter.write(target, content);
      }
      this.verifyPersistedDocument(next, await this.readExistingJson<FileAnnotationDocument>(target), target);
      await this.updateIndex(await this.summaryEntry(next, target), from);
      this.forget(this.toCacheKey(from));
      this.remember(this.toCacheKey(to), next, await this.stamp(to));
      this.changeVersion++;
      await updateNote?.(next);
      await this.migrateExcerptFile(from, to, next.readingNoteBinding?.notePath);
      if (!same) {
        if (await adapter.read(target) !== content || await adapter.read(source) !== raw) {
          throw new Error("迁移期间批注已变化，已保留原文件");
        }
        await adapter.remove(source);
      }
    }, to);
  }

  /**
   * 重命名/移动源文件后，把对应的摘录导出文件一并迁移：
   * 1. 文件名从旧 basename 派生改为新 basename 派生（兼容 {-notes.md} 与 《名》摘录.md 两种历史格式）；
   * 2. 文件内容里所有指向旧路径的 source 引用（标题、[[wikilink]]、data-yh-source-path）替换为新路径。
   * 摘录文件不存在时静默跳过。
   */
  private async migrateExcerptFile(oldPath: string, newPath: string, readingNotePath?: string): Promise<void> {
    if (oldPath === newPath) {
      return;
    }
    const oldBase = oldPath.replace(/\.[^.]+$/, "");
    const newBase = newPath.replace(/\.[^.]+$/, "");
    const oldParent = oldPath.split(/[\\/]/).slice(0, -1).join("/") || "/";
    const newParent = newPath.split(/[\\/]/).slice(0, -1).join("/") || "/";
    // 候选文件名：v0.16.3 起统一 {basename}-notes.md；早期为 《basename》摘录.md
    const candidates = [
      `${oldBase.split(/[\\/]/).pop()}-notes.md`,
      `《${oldBase.split(/[\\/]/).pop()}》摘录.md`,
    ];
    for (const candidate of candidates) {
      const candidatePath = normalizePath(`${oldParent}/${candidate}`);
      if (candidatePath === readingNotePath) continue;
      const excerptFile = this.app.vault.getAbstractFileByPath(candidatePath);
      if (!(excerptFile instanceof TFile)) {
        continue;
      }
      try {
        const content = await this.app.vault.read(excerptFile);
        const marker = EXPORT_MARKER.exec(content);
        const body = marker ? content.slice(marker[0].length) : content;
        if (marker) {
          if (marker[3] || marker[1] !== await this.exportKey(oldPath, "summary")
            || marker[2] !== await this.hashExportBody(body)) continue;
        } else if (!isLegacyExport(content, oldPath, candidate === candidates[0])) {
          continue;
        }
        // 替换内容中所有旧路径引用（标题、wikilink、hidden anchor）
        const updatedBody = body
          .split(oldPath).join(newPath)
          .split(encodeURIComponent(oldPath)).join(encodeURIComponent(newPath));
        const updated = marker ? await this.markExport(await this.exportKey(newPath, "summary"), updatedBody) : updatedBody;
        const newName = candidate.replace(oldBase.split(/[\\/]/).pop()!, newBase.split(/[\\/]/).pop()!);
        const targetPath = normalizePath(`${newParent}/${newName}`);
        await this.app.vault.process(excerptFile, (latest) => {
          if (latest !== content) throw new Error("Export changed during source migration");
          return updated;
        });
        if (targetPath !== candidatePath && !this.app.vault.getAbstractFileByPath(targetPath)) {
          await this.app.vault.rename(excerptFile, targetPath);
        }
      } catch (error) {
        console.warn("yh-inklight: migrate excerpt file failed", candidatePath, error);
        throw error;
      }
    }
  }

  // ===== EPUB 标注 CRUD =====

  async addEpubHighlight(file: TFile, highlight: EpubHighlightAnnotation): Promise<FileAnnotationDocument> {
    return this.mutateDocument(file, (document) => ({
      ...document,
      epubHighlights: [...document.epubHighlights, highlight],
      lastModified: new Date().toISOString(),
    }));
  }

  async addEpubComment(file: TFile, comment: EpubCommentAnnotation): Promise<FileAnnotationDocument> {
    return this.mutateDocument(file, (document) => ({
      ...document,
      epubComments: [...document.epubComments, comment],
      lastModified: new Date().toISOString(),
    }));
  }

  async updateEpubComment(file: TFile, comment: EpubCommentAnnotation, before?: EpubCommentAnnotation): Promise<FileAnnotationDocument> {
    return this.mutateDocument(file, (document) => ({
      ...document,
      epubComments: before ? mergeEdit(before, comment, document.epubComments) : document.epubComments.map((item) => (item.id === comment.id ? comment : item)),
      lastModified: new Date().toISOString(),
    }));
  }

  // ===== EPUB 进度 =====

  async getEpubProgress(file: TFile): Promise<EpubReadingProgress | null> {
    const document = await this.getDocument(file);
    return document.epubProgress ?? null;
  }

  async saveEpubProgress(file: TFile, progress: EpubReadingProgress): Promise<void> {
    await this.saveProgress(file, { epubProgress: progress });
  }
  // ===== PDF 进度 =====

  async getPdfProgress(file: TFile): Promise<PdfReadingProgress | null> {
    const document = await this.getDocument(file);
    return document.pdfProgress ?? null;
  }

  async savePdfProgress(file: TFile, progress: PdfReadingProgress): Promise<void> {
    await this.saveProgress(file, { pdfProgress: progress });
  }

  private async saveProgress(file: TFile, patch: { pdfProgress: PdfReadingProgress } | { epubProgress: EpubReadingProgress }): Promise<void> {
    const path = file.path;
    await this.enqueueDocument(path, async () => {
      const valid = () => file.path === path && this.app.vault.getAbstractFileByPath(path) === file;
      const result = await this.commitChanges(file, disk => {
        const next = { ...disk, lastModified: new Date().toISOString() };
        if ("pdfProgress" in patch) next.pdfProgress = latestProgress(patch.pdfProgress, disk.pdfProgress);
        else next.epubProgress = latestProgress(patch.epubProgress, disk.epubProgress);
        if (disk.lastModified > next.lastModified) next.lastModified = disk.lastModified;
        return next;
      }, valid);
      if (!result) throw new Error("来源已改名，请重试");
    });
  }

  // ===== 旧版书签兼容字段（EPUB/PDF 通用）=====

  async exportNotes(file: TFile, format: AnnotationExportFormat = "summary", folder = ""): Promise<TFile> {
    const document = await this.getDocument(file);
    const baseName = file.basename || file.name.replace(/\.md$/i, "");
    const suffix = format === "summary" ? "" : `-${format}`;
    const lines = buildExportLines(`Notes for ${file.path}`, [{ filePath: file.path, document }], format, this.getAnnotationTags());
    return this.writeExport(folder, file.parent?.path ?? "", `${baseName}-notes${suffix}`, file.path, format, lines.join("\n"));
  }

  async exportAllNotes(format: AnnotationExportFormat = "summary", folder = ""): Promise<TFile> {
    const documents = await this.getIndexedDocuments();
    const suffix = format === "summary" ? "" : `-${format}`;
    const sources = documents.map((document) => ({ filePath: document.filePath, document }));
    const lines = buildExportLines("墨光批注全库汇总", sources, format, this.getAnnotationTags());

    return this.writeExport(folder, "", `inklight-all-notes${suffix}`, null, format, lines.join("\n"));
  }

  prepareFilteredExport(documents: FileAnnotationDocument[], cards: {
    sourcePath: string; mode: string; highlight: { id: string } | null; note: { id: string } | null; content: string;
  }[], format: AnnotationExportFormat) {
    const version = this.version;
    const ids = new Set<string>();
    let cardCount = 0;
    for (const card of cards) {
      if (format === "notes-only" && (!card.note || !card.content.trim())) continue;
      cardCount++;
      const key = (kind: string, id: string) => JSON.stringify([card.sourcePath, card.mode, kind, id]);
      if (card.highlight && format !== "notes-only") ids.add(key("highlight", card.highlight.id));
      if (card.note) ids.add(key("note", card.note.id));
    }
    const tags = this.getAnnotationTags();
    const entries: ExportEntry[] = [];
    for (const document of documents) {
      if (conflictingIds(document).size) throw new Error("批注 ID 冲突，已停止导出");
      for (const entry of collectExportEntries({ filePath: document.filePath, document }, tags)) {
        if (ids.delete(JSON.stringify([entry.sourcePath, entry.mode, entry.kind, entry.id]))) entries.push(entry);
      }
    }
    if (ids.size) throw new Error("筛选结果已变化，请刷新后重试");
    return {
      cardCount, count: entries.length,
      write: async (file: TFile | null, folder: string, valid: () => boolean) => {
        if (!entries.length) throw new Error("筛选结果为空");
        const guard = () => {
          if (this.version !== version || !valid()) throw new Error("批注或筛选条件已变化，请重新确认");
        };
        guard();
        const name = (file?.basename || "inklight-all") + "-notes-filtered";
        const body = renderExportEntries("墨光批注 · 筛选结果", entries, format).join("\n");
        return this.writeExport(folder, file?.parent?.path ?? "", name, file?.path ?? null, format, body, guard);
      },
    };
  }

  private async exportKey(source: string | null, format: AnnotationExportFormat): Promise<string> {
    return this.hashString(JSON.stringify([source, format]));
  }

  private async hashExportBody(body: string): Promise<string> {
    return this.hashString(body.replace(/\r\n/g, "\n"));
  }

  private async markExport(key: string, body: string, custom = false): Promise<string> {
    return `<!-- yh-inklight:export:v1 ${key} ${await this.hashExportBody(body)}${custom ? " custom" : ""} -->\n${body}`;
  }

  private async writeExport(folder: string, fallback: string, name: string, source: string | null,
    format: AnnotationExportFormat, body: string, snapshotGuard?: () => void): Promise<TFile> {
    const custom = normalizeExportFolder(folder);
    if (custom === null) throw new Error("批注导出文件夹无效");
    const destination = custom || fallback;
    if (custom && custom !== "/") await this.ensureExportFolder(custom);
    const key = snapshotGuard ? await this.hashString(JSON.stringify(["filtered", source, format, body])) : await this.exportKey(source, format);
    const content = await this.markExport(key, body, Boolean(custom));
    for (let number = 1; number <= 1000; number++) {
      const filename = `${name}${number === 1 ? "" : ` (${number})`}.md`;
      const path = destination && destination !== "/" ? normalizePath(`${destination}/${filename}`) : filename;
      const existing = this.app.vault.getAbstractFileByPath(path);
      if (!existing) {
        if (await this.app.vault.adapter.exists(path)) continue;
        try {
          snapshotGuard?.();
          return await this.app.vault.create(path, content);
        } catch (error) {
          if (this.app.vault.getAbstractFileByPath(path) || await this.app.vault.adapter.exists(path)) continue;
          throw error;
        }
      }
      if (snapshotGuard || !(existing instanceof TFile)) continue;
      const previous = await this.app.vault.read(existing);
      const marker = EXPORT_MARKER.exec(previous);
      if (!marker || marker[1] !== key || marker[2] !== await this.hashExportBody(previous.slice(marker[0].length))) continue;

      // Recheck inside Vault.process so an edit made after read is never lost.
      let replaced = false;
      await this.app.vault.process(existing, (latest) => {
        replaced = latest === previous;
        return replaced ? content : latest;
      });
      if (replaced) return existing;
    }
    throw new Error("同名导出文件过多，请更换批注导出文件夹");
  }

  private async ensureExportFolder(path: string): Promise<void> {
    let current = "";
    for (const part of path.split("/")) {
      current = current ? `${current}/${part}` : part;
      const existing = this.app.vault.getAbstractFileByPath(current);
      if (existing instanceof TFolder) continue;
      if (existing || await this.app.vault.adapter.exists(current)) throw new Error(`批注导出目录不可用：${current}`);
      try {
        await this.app.vault.createFolder(current);
      } catch (error) {
        if (!(this.app.vault.getAbstractFileByPath(current) instanceof TFolder)) throw error;
      }
    }
  }

  async testWriteAccess(): Promise<string> {
    await this.ensureStoreDir();
    const testPath = normalizePath(`${STORE_DIR}/.write-test.json`);
    const payload = JSON.stringify({ ok: true, timestamp: new Date().toISOString() }, null, 2);

    try {
      await this.app.vault.adapter.write(testPath, payload);
      const persisted = await this.app.vault.adapter.read(testPath);
      if (persisted !== payload) {
        throw new Error("Write test content mismatch");
      }
      await this.deleteIfExists(testPath);
      return testPath;
    } catch (error) {
      new Notice(`墨光批注存储测试失败：${testPath}`);
      throw new AnnotationStoreWriteError(testPath, error);
    }
  }


  async hashFile(file: TFile): Promise<string> {
    if (file.extension === "md") {
      return this.hashString(await this.app.vault.cachedRead(file));
    }

    const bytes = await this.app.vault.readBinary(file);
    return this.hashBytes(bytes);
  }

  toSidecarPath(filePath: string): string {
    const legacyPath = this.toLegacySidecarPath(filePath);
    const legacyName = legacyPath.split("/").pop() ?? "";
    if (legacyName.length <= MAX_LEGACY_SIDECAR_NAME_LENGTH) {
      return legacyPath;
    }

    return this.toCompactSidecarPath(filePath);
  }

  private toLegacySidecarPath(filePath: string): string {
    const safeName = this.normalizeVaultPath(filePath)
      .toLowerCase()
      .split(/[\\/]/)
      .map((part) => encodeURIComponent(part))
      .join("__");
    return normalizePath(`${STORE_DIR}/${safeName}.json`);
  }

  private toCompactSidecarPath(filePath: string): string {
    const normalizedPath = this.normalizeVaultPath(filePath).toLowerCase();
    const fileName = normalizedPath.split(/[\\/]/).pop() ?? "annotation";
    const encodedName = encodeURIComponent(fileName).replace(/%/g, "_").replace(/[^a-z0-9._-]/g, "_");
    const prefix = encodedName.slice(0, MAX_COMPACT_SIDECAR_PREFIX_LENGTH).replace(/[._-]+$/g, "") || "annotation";
    return normalizePath(`${STORE_DIR}/${prefix}--${hashPath(normalizedPath)}.json`);
  }

  private createEmptyDocument(file: TFile): FileAnnotationDocument {
    return {
      filePath: this.normalizeVaultPath(file.path),
      fileHash: "",
      lastModified: new Date().toISOString(),
      highlights: [],
      comments: [],
      pdfHighlights: [],
      pdfComments: [],
      epubHighlights: [],
      epubComments: [],
      bookmarks: [],
      canvasNodes: [],
    };
  }

  private normalizeDocument(document: FileAnnotationDocument, filePath: string): FileAnnotationDocument {
    return {
      ...document,
      filePath,
      fileHash: document.fileHash ?? "",
      lastModified: document.lastModified ?? new Date().toISOString(),
      highlights: document.highlights ?? [],
      comments: document.comments ?? [],
      pdfHighlights: document.pdfHighlights ?? [],
      pdfComments: document.pdfComments ?? [],
      epubHighlights: document.epubHighlights ?? [],
      epubComments: document.epubComments ?? [],
      epubProgress: document.epubProgress,
      pdfProgress: document.pdfProgress,
      readingNoteBinding: document.readingNoteBinding,
      bookmarks: document.bookmarks ?? [],
      canvasBinding: document.canvasBinding,
      canvasNodes: document.canvasNodes ?? [],
    };
  }

  private toIndexEntry(document: FileAnnotationDocument, sidecarPath: string): AnnotationIndexEntry {
    return {
      filePath: document.filePath,
      sidecarPath,
      fileHash: document.fileHash,
      highlightCount: document.highlights.length + document.pdfHighlights.length,
      commentCount: document.comments.length + document.pdfComments.length,
      epubHighlightCount: document.epubHighlights.length,
      epubCommentCount: document.epubComments.length,
      bookmarkCount: document.bookmarks.length,
      updatedAt: document.lastModified,
    };
  }

  private async ensureStoreDir(): Promise<void> {
    await this.ensureDir(STORE_DIR);
  }

  private async ensureDir(path: string): Promise<void> {
    const normalizedPath = normalizePath(path);
    if (!(await this.app.vault.adapter.exists(normalizedPath))) {
      await this.app.vault.adapter.mkdir(normalizedPath);
    }
  }


  private verifyPersistedDocument(expected: FileAnnotationDocument, persisted: FileAnnotationDocument, sidecarPath: string): void {
    this.assertOwner(persisted, expected.filePath);
    validateSidecar(persisted);
    const normalizedPersisted = this.normalizeDocument(persisted, expected.filePath);
    if (JSON.stringify(normalizedPersisted) !== JSON.stringify(expected)) {
      throw new Error(`Persisted sidecar verification failed: ${sidecarPath}`);
    }
  }


  private async readDocumentFromDisk(file: TFile): Promise<FileAnnotationDocument> {
    return (await this.readSnapshot(file)).disk;
  }

  private async readSnapshot(file: TFile) {
    const source = file.path;
    const sidecarPath = this.toSidecarPath(source);
    const adapter = this.app.vault.adapter;
    if (!(await adapter.exists(sidecarPath))) {
      return { raw: null, disk: this.createEmptyDocument(file) };
    }
    try {
      const raw = await adapter.read(sidecarPath);
      const document = JSON.parse(raw) as FileAnnotationDocument;
      this.assertOwner(document, source);
      validateSidecar(document);
      return { raw, disk: this.normalizeDocument(document, source) };
    } catch (error) {
      if (error instanceof AnnotationStoreReadError) throw error;
      new Notice(`墨光批注无法读取 ${sidecarPath}，已停止写入以保护批注数据。`);
      throw new AnnotationStoreReadError(sidecarPath, error);
    }
  }

  private toBackupPath(path: string): string {
    return normalizePath(`${path}.bak`);
  }

  private assertOwner(document: FileAnnotationDocument, source: string): void {
    if (document?.filePath === source) return;
    this.forget(this.toCacheKey(source));
    new Notice("批注文件来源冲突，已停止读写。请备份 .obsidian-annotations 并核对来源路径。", 8000);
    throw new AnnotationStoreReadError(this.toSidecarPath(source), new Error("批注来源不匹配"));
  }

  private async backupExistingJson(path: string, source: string): Promise<void> {
    const adapter = this.app.vault.adapter;
    const raw = await adapter.read(path);
    this.assertOwner(JSON.parse(raw), source);
    const backup = this.toBackupPath(path);
    await adapter.write(backup, raw);
    if (await adapter.read(backup) !== raw || await adapter.read(path) !== raw) {
      throw new Error("备份失败或批注已变化");
    }
  }

  private async indexRaw(): Promise<string | null> {
    const adapter = this.app.vault.adapter;
    return await adapter.exists(INDEX_PATH) ? adapter.read(INDEX_PATH) : null;
  }

  private parseIndex(raw: string | null): AnnotationIndex | null {
    if (raw === null) return EMPTY_INDEX;
    try {
      const value: unknown = JSON.parse(raw);
      return isAnnotationIndex(value) && !Array.isArray(value.files) && Object.entries(value.files).every(([path, entry]) =>
        entry?.filePath === path && entry.sidecarPath === this.toSidecarPath(path) &&
        [entry.highlightCount, entry.commentCount, entry.epubHighlightCount, entry.epubCommentCount, entry.bookmarkCount]
          .every(count => Number.isSafeInteger(count) && count >= 0)) ? value : null;
    } catch { return null; }
  }

  private async reconcileIndex(): Promise<void> {
    const adapter = this.app.vault.adapter;
    for (let attempt = 0; attempt < 3; attempt++) {
      const raw = await this.indexRaw();
      const known = this.parseIndex(raw);
      const paths = (await adapter.list(STORE_DIR)).files.map(path => normalizePath(path)).filter(path =>
        path.endsWith(".json") && path !== INDEX_PATH && !/(?:\.bak|\.tmp|\.conflict|\.sync-conflict[^/]*)\.json$/i.test(path));
      if (!known && raw !== null) {
        if (!(await adapter.exists(INDEX_BACKUP_PATH))) {
          await adapter.write(INDEX_BACKUP_PATH, raw);
          if (await adapter.read(INDEX_BACKUP_PATH) !== raw) throw new Error("索引备份失败");
        } else if (await adapter.read(INDEX_BACKUP_PATH) !== raw) {
          const copy = INDEX_BACKUP_PATH + "." + Date.now();
          await adapter.write(copy, raw);
          if (await adapter.read(copy) !== raw) throw new Error("索引备份失败");
        }
      }
      const byPath = new Map(Object.values(known?.files ?? {}).map(entry => [entry.sidecarPath, entry]));
      const files: AnnotationIndex["files"] = Object.create(null) as AnnotationIndex["files"];
      this.invalidPaths.clear();
      for (let i = 0; i < paths.length; i++) {
        if (i && i % 32 === 0) await new Promise(resolve => setTimeout(resolve, 0));
        const path = paths[i];
        const existing = byPath.get(path);
        if (existing?.summary) {
          files[existing.filePath] = existing;
          continue;
        }
        const content = await adapter.read(path);
        try {
          const doc = JSON.parse(content) as FileAnnotationDocument;
          validateSidecar(doc);
          if (this.toSidecarPath(doc.filePath) !== path) throw new Error("来源不匹配");
          files[doc.filePath] = await this.summaryEntry(this.normalizeDocument(doc, doc.filePath), path);
        } catch {
          this.invalidPaths.add(path);
        }
      }
      const next = { ...(known ?? EMPTY_INDEX), files };
      if (known && Object.keys(files).length === byPath.size && Object.values(files).every(e => byPath.get(e.sidecarPath) === e)) {
        this.index = next;
        return;
      }
      if (!Object.keys(files).length && this.invalidPaths.size) throw new Error("没有可核实的批注文件");
      if (await this.replaceIndex(raw, next)) {
        if (!known) new Notice("墨光批注索引已备份并重建。");
        return;
      }
    }
    throw new Error("索引持续变化");
  }

  private async replaceIndex(raw: string | null, next: AnnotationIndex): Promise<boolean> {
    if (this.indexLocked) throw new Error("索引已暂停写入");
    const content = JSON.stringify(next, null, 2);
    const adapter = this.app.vault.adapter;
    if (raw === null) {
      if (await adapter.exists(INDEX_PATH)) return false;
      await adapter.write(INDEX_PATH, content);
    } else {
      const stale = new Error("索引已变化");
      try {
        await adapter.process(INDEX_PATH, latest => {
          if (latest !== raw) throw stale;
          return content;
        });
      } catch (error) {
        if (error === stale) return false;
        throw error;
      }
    }
    if (await this.indexRaw() !== content) return false;
    this.index = next;
    return true;
  }

  private async updateIndex(entry: AnnotationIndexEntry, remove?: string): Promise<void> {
    await this.enqueueIndexWrite(async () => {
      for (let i = 0; i < 3; i++) {
        const raw = await this.indexRaw();
        const current = this.parseIndex(raw);
        if (!current) throw new Error("索引损坏，请重启后核对");
        const files = { ...(raw === null ? this.index.files : current.files), [entry.filePath]: entry };
        if (remove && remove !== entry.filePath) delete files[remove];
        if (await this.replaceIndex(raw, { ...current, files })) return;
      }
      throw new Error("索引持续变化");
    });
  }

  private async readExistingJson<T>(path: string): Promise<T> {
    const normalizedPath = normalizePath(path);
    if (!(await this.app.vault.adapter.exists(normalizedPath))) {
      throw new Error(`Expected JSON file does not exist: ${normalizedPath}`);
    }

    return JSON.parse(await this.app.vault.adapter.read(normalizedPath)) as T;
  }

  private async deleteIfExists(path: string): Promise<void> {
    const normalizedPath = normalizePath(path);
    if (await this.app.vault.adapter.exists(normalizedPath)) {
      await this.app.vault.adapter.remove(normalizedPath);
    }
  }

  private enqueueDocument<T>(filePath: string, task: () => Promise<T>, destination = filePath, handlesPending = false): Promise<T> {
    // Reserve both physical paths synchronously. Distinct sources can share one legacy name.
    const keys = new Set([this.toSidecarPath(filePath), this.toSidecarPath(destination)]);
    const previous = Array.from(keys, key => this.documentWrites.get(key));
    const next = Promise.all(previous).then(async () => {
      if (!handlesPending) {
        for (const key of keys) if (this.unverified.has(key)) await this.checkDelete(key);
      }
      return task();
    });
    const tail = next.then(() => undefined, () => undefined);
    for (const key of keys) this.documentWrites.set(key, tail);
    void tail.then(() => {
      for (const key of keys) if (this.documentWrites.get(key) === tail) this.documentWrites.delete(key);
    });
    return next;
  }

  private enqueueIndexWrite<T>(task: () => Promise<T>): Promise<T> {
    const next = this.indexWriteTail.catch(() => undefined).then(task);
    this.indexWriteTail = next.then(() => undefined, () => undefined);
    return next;
  }

  private findTargetInDocument(
    filePath: string,
    document: FileAnnotationDocument,
    annotationId: string,
  ): StoredAnnotationTarget | null {
    if (conflictingIds(document).has(annotationId)) throw new Error("批注 ID 冲突");
    const markdown = document.highlights.find((item) => item.id === annotationId) ?? document.comments.find((item) => item.id === annotationId);
    if (markdown) {
      return { filePath, id: annotationId, mode: "md", anchor: markdown.anchor };
    }
    const pdf = document.pdfHighlights.find((item) => item.id === annotationId) ?? document.pdfComments.find((item) => item.id === annotationId);
    if (pdf) {
      return { filePath, id: annotationId, mode: "pdf", anchor: pdf.anchor };
    }
    const epub = document.epubHighlights.find((item) => item.id === annotationId) ?? document.epubComments.find((item) => item.id === annotationId);
    return epub ? { filePath, id: annotationId, mode: "epub", anchor: epub.anchor } : null;
  }

  private normalizeVaultPath(filePath: string): string {
    return normalizePath(filePath);
  }

  private toCacheKey(filePath: string): string {
    return this.normalizeVaultPath(filePath);
  }

  private async hashString(content: string): Promise<string> {
    return this.hashBytes(new TextEncoder().encode(content));
  }

  private async hashBytes(bytes: BufferSource): Promise<string> {
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }
}

function readingAnnotationsChanged(before: FileAnnotationDocument, after: FileAnnotationDocument): boolean {
  const fields = ["pdfHighlights", "pdfComments", "epubHighlights", "epubComments"] as const;
  return fields.some((field) => before[field] !== after[field] && JSON.stringify(before[field]) !== JSON.stringify(after[field]));
}

function hashPath(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function isAnnotationIndex(value: unknown): value is AnnotationIndex {
  if (!value || typeof value !== "object") {
    return false;
  }
  const candidate = value as Partial<AnnotationIndex>;
  return candidate.version === EMPTY_INDEX.version && !!candidate.files && typeof candidate.files === "object" && !Array.isArray(candidate.files);
}

function cloneDocument(document: FileAnnotationDocument): FileAnnotationDocument {
  return JSON.parse(JSON.stringify(document)) as FileAnnotationDocument;
}

function isLegacyExport(content: string, source: string, summary: boolean): boolean {
  const lines = content.split(/\r?\n/);
  if (summary) {
    return lines[0] === `# Notes for ${source}` && lines[1] === ""
      && /^Exported: \d{4}-\d{2}-\d{2}T/.test(lines[2] ?? "");
  }
  return lines[0] === "---" && lines[1] === `source: ${source}`
    && /^exportedAt: \d{4}-\d{2}-\d{2}T/.test(lines[2] ?? "");
}

function buildExportLines(
  title: string,
  sources: ExportDocumentSource[],
  format: AnnotationExportFormat,
  tags: AnnotationTagDefinition[],
): string[] {
  const entries = sources.flatMap((source) => collectExportEntries(source, tags));
  return renderExportEntries(title, entries, format);
}

function renderExportEntries(title: string, entries: ExportEntry[], format: AnnotationExportFormat): string[] {
  const lines = [`# ${title}`, "", `Exported: ${new Date().toISOString()}`, ""];

  if (!entries.length) {
    return [...lines, "No annotations found.", ""];
  }

  if (format === "by-color") {
    return [...lines, ...renderByColor(entries)];
  }

  if (format === "notes-only") {
    return [...lines, ...renderNotesOnly(entries)];
  }

  return [...lines, ...renderSummary(entries)];
}

function collectExportEntries(source: ExportDocumentSource, tags: AnnotationTagDefinition[]): ExportEntry[] {
  return [
    ...source.document.highlights.map((highlight): ExportEntry => ({
      id: highlight.id,
      kind: "highlight",
      mode: "md",
      sourcePath: source.filePath,
      color: highlight.color,
      text: highlight.anchor.selectedText,
      content: "",
      createdAt: highlight.createdAt,
      pageNumber: null,
      startOffset: highlight.anchor.startOffset,
    })),
    ...source.document.comments.map((comment): ExportEntry => ({
      id: comment.id,
      kind: "note",
      mode: "md",
      sourcePath: source.filePath,
      color: comment.color,
      text: comment.anchor.selectedText,
      content: comment.content,
      createdAt: comment.updatedAt || comment.createdAt,
      pageNumber: null,
      startOffset: comment.anchor.startOffset,
      tagName: resolveAnnotationTag(tags, comment)?.name,
    })),
    ...source.document.pdfHighlights.map((highlight): ExportEntry => ({
      id: highlight.id,
      kind: "highlight",
      mode: "pdf",
      sourcePath: source.filePath,
      color: highlight.color,
      text: highlight.anchor.selectedText,
      content: "",
      createdAt: highlight.createdAt,
      pageNumber: highlight.anchor.pageNumber,
      startOffset: Number.MAX_SAFE_INTEGER,
      pdfRects: JSON.stringify(highlight.anchor.rects),
    })),
    ...source.document.pdfComments.map((comment): ExportEntry => ({
      id: comment.id,
      kind: "note",
      mode: "pdf",
      sourcePath: source.filePath,
      color: comment.color,
      text: comment.anchor.selectedText,
      content: comment.content,
      createdAt: comment.updatedAt || comment.createdAt,
      pageNumber: comment.anchor.pageNumber,
      startOffset: Number.MAX_SAFE_INTEGER,
      pdfRects: JSON.stringify(comment.anchor.rects),
      tagName: resolveAnnotationTag(tags, comment)?.name,
    })),
    ...source.document.epubHighlights.map((highlight): ExportEntry => ({
      id: highlight.id,
      kind: "highlight",
      mode: "epub",
      sourcePath: source.filePath,
      color: highlight.color,
      text: highlight.anchor.selectedText,
      content: "",
      createdAt: highlight.createdAt,
      pageNumber: null,
      chapter: highlight.anchor.chapter,
      cfiRange: highlight.anchor.cfiRange,
      startOffset: Number.MAX_SAFE_INTEGER,
    })),
    ...source.document.epubComments.map((comment): ExportEntry => ({
      id: comment.id,
      kind: "note",
      mode: "epub",
      sourcePath: source.filePath,
      color: comment.color,
      text: comment.anchor.selectedText,
      content: comment.note,
      createdAt: comment.createdAt,
      pageNumber: null,
      chapter: comment.anchor.chapter,
      cfiRange: comment.anchor.cfiRange,
      startOffset: Number.MAX_SAFE_INTEGER,
      tagName: resolveAnnotationTag(tags, comment)?.name,
    })),
  ].sort((left, right) => {
    return left.sourcePath.localeCompare(right.sourcePath) || left.startOffset - right.startOffset;
  });
}

function renderSummary(entries: ExportEntry[]): string[] {
  const highlights = entries.filter((entry) => entry.kind === "highlight");
  const notes = entries.filter((entry) => entry.kind === "note");
  return [
    "## Highlights",
    "",
    ...highlights.flatMap((entry) => renderAnnotationBlock(entry)),
    "",
    "## Notes",
    "",
    ...notes.flatMap((entry) => renderAnnotationBlock(entry)),
  ];
}

function renderByColor(entries: ExportEntry[]): string[] {
  const colors: AnnotationColor[] = ["yellow", "green", "blue", "pink", "orange", "purple"];
  return colors.flatMap((color) => {
    const colorEntries = entries.filter((entry) => entry.color === color);
    if (!colorEntries.length) {
      return [];
    }
    return [
      `## ${color}`,
      "",
      ...colorEntries.flatMap((entry) => {
        return renderAnnotationBlock(entry);
      }),
    ];
  });
}

function renderNotesOnly(entries: ExportEntry[]): string[] {
  const notes = entries.filter((entry) => entry.kind === "note" && entry.content.trim());
  if (!notes.length) {
    return ["No notes found.", ""];
  }
  return ["## Notes", "", ...notes.flatMap((entry) => renderAnnotationBlock(entry))];
}

function renderAnnotationBlock(entry: ExportEntry): string[] {
  const blockId = `${entry.mode}-${entry.id}`;
  const calloutType = entry.mode === "epub" ? "inklight-epub" : entry.mode === "pdf" ? "inklight-pdf" : "inklight-md";
  const header = `> [!${calloutType}|${entry.color}] ${entrySource(entry)} - ${entry.createdAt} ^${blockId}`;
  const lines = [header];

  for (const line of entry.text.split(/\r?\n/)) {
    lines.push(`> ${line}`);
  }

  if (entry.tagName) {
    lines.push(">");
    lines.push(`> 标签：${entry.tagName}`);
  }

  if (entry.content.trim()) {
    lines.push(">");
    for (const line of entry.content.split(/\r?\n/)) {
      lines.push(`> Note: ${line}`);
    }
  }

  lines.push(">");
  lines.push(`> [返回原文](${createAnnotationUri(entry.sourcePath, entry.id)})`);
  const anchor = hiddenAnchor(entry);
  if (anchor) {
    lines.push(anchor);
  }

  lines.push("");
  return lines;
}

function hiddenAnchor(entry: ExportEntry): string {
  if (entry.mode === "epub" && entry.cfiRange) {
    return `> <span style="display:none" data-yh-id="${escapeHtmlAttribute(entry.id)}" data-yh-mode="epub" data-yh-cfi="${escapeHtmlAttribute(entry.cfiRange)}" data-yh-source-path="${escapeHtmlAttribute(entry.sourcePath)}"></span>`;
  }
  if (entry.mode === "pdf" && entry.pageNumber) {
    const rects = entry.pdfRects ? ` data-yh-pdf-rects="${escapeHtmlAttribute(entry.pdfRects)}"` : "";
    return `> <span style="display:none" data-yh-id="${escapeHtmlAttribute(entry.id)}" data-yh-mode="pdf" data-yh-pdf-page="${entry.pageNumber}" data-yh-source-path="${escapeHtmlAttribute(entry.sourcePath)}" data-yh-pdf-id="${escapeHtmlAttribute(entry.id)}"${rects}></span>`;
  }
  return `> <span style="display:none" data-yh-id="${escapeHtmlAttribute(entry.id)}" data-yh-mode="md" data-yh-source-path="${escapeHtmlAttribute(entry.sourcePath)}"></span>`;
}

function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function entrySource(entry: ExportEntry): string {
  if (entry.pageNumber) {
    return `${entry.sourcePath} p.${entry.pageNumber}`;
  }
  if (entry.mode === "epub" && entry.chapter?.trim()) {
    return `${entry.sourcePath} · ${entry.chapter.trim()}`;
  }
  return entry.sourcePath;
}
