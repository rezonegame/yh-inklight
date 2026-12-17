/** On-demand, read-only diagnosis. No note sync, navigation or index rebuilding. */
import { App, Modal, Notice, setIcon } from "obsidian";
import { AnnotationStore } from "../storage/annotationStore";

export class AnnotationHealth extends Modal {
  private readonly controller = new AbortController();
  constructor(app: App, private readonly store: AnnotationStore) { super(app); }

  onOpen() {
    this.setTitle("批注健康检查");
    const bar = this.contentEl.createDiv({ cls: "yh-health-bar" });
    const status = bar.createSpan({ text: "正在检查索引…", attr: { role: "status" } });
    const stop = bar.createEl("button", { text: "停止" });
    const list = this.contentEl.createDiv({ cls: "yh-health-results" });
    stop.onclick = () => { this.controller.abort(); stop.disabled = true; status.setText("检查已停止"); };
    const loaded = new Set<string>();
    this.app.workspace.iterateAllLeaves(leaf => {
      const state = leaf.getViewState().state;
      if (!leaf.isDeferred && typeof state?.file === "string") loaded.add(state.file);
    });
    void this.scan(loaded, status, list).catch(() => {
      if (!this.controller.signal.aborted) status.setText("无法读取批注索引，已停止检查");
    }).finally(() => stop.remove());
  }

  private async scan(loaded: Set<string>, status: HTMLElement, list: HTMLElement) {
    const signal = this.controller.signal;
    const rows: { reason: string; path: string; excerpt: string; id?: string }[] = [];
    let count = 0;
    for await (const batch of this.store.inspectAnnotations(signal, loaded)) {
      count = batch.completed;
      status.setText("已检查 " + count + " / " + batch.total);
      for (const issue of batch.issues) rows.push({ ...issue, path: batch.path });
    }
    if (signal.aborted) return;
    const pending = (reason: string) => reason === "来源暂未加载" || reason === "锚点尚未验证";
    rows.sort((a,b) => Number(pending(a.reason)) - Number(pending(b.reason)));
    status.setText("已检查 " + count + " 个来源 · " + rows.filter(r => !pending(r.reason)).length + " 项需核对");
    const more = this.contentEl.createEl("button", { text: "显示更多" });
    let offset = 0;
    const append = () => {
      for (const row of rows.slice(offset, offset + 40)) {
        const item = list.createDiv({ cls: "yh-health-row" });
        const copy = item.createEl("button", { cls: "yh-icon-btn", attr: { "aria-label": "复制检查结果", title: "复制检查结果" } });
        setIcon(copy, "copy");
        copy.onclick = () => void navigator.clipboard.writeText([row.path, row.reason, row.id, row.excerpt].filter(Boolean).join("\n"))
          .then(() => new Notice("已复制检查结果"), () => new Notice("复制失败"));
        item.createEl("strong", { text: row.reason });
        item.createDiv({ text: row.path });
        item.createEl("small", { text: row.excerpt });
      }
      offset += 40;
      if (offset >= rows.length) more.remove();
    };
    more.onclick = append;
    append();
  }

  onClose() { this.controller.abort(); this.contentEl.empty(); }
}
