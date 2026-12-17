/** Explicit two-step repair: arm one record, then preview a fresh editor selection. */
import { App, MarkdownView, Modal, Notice, TFile } from "obsidian";
import { createTextAnchor } from "../anchor/textAnchor";
import { planRepair } from "../storage/anchorRepair";
import type { AnnotationStore } from "../storage/annotationStore";

export class AnchorRepairView {
  private pending?: { file: TFile; path: string; id: string; notice: Notice };
  private preview?: Modal;
  private undo?: Notice;
  private closed = false;

  constructor(private readonly app: App, private readonly store: AnnotationStore,
    private readonly refresh: (file: TFile) => Promise<void>) {}

  dispose() {
    this.closed = true;
    this.cancel();
    this.undo?.hide();
  }

  private cancel() {
    this.pending?.notice.hide();
    this.pending = undefined;
    this.preview?.close();
    this.preview = undefined;
  }

  start(file: TFile, id: string) {
    this.cancel();
    const message = createFragment();
    message.createSpan({ text: "在「" + file.basename + "」编辑模式中选择新的正文位置 " });
    message.createEl("button", { text: "取消" }).onclick = () => this.cancel();
    this.pending = { file, path: file.path, id, notice: new Notice(message, 0) };
    const leaf = this.app.workspace.getLeavesOfType("markdown").find(l => l.view instanceof MarkdownView && l.view.file === file);
    if (leaf) this.app.workspace.setActiveLeaf(leaf, { focus: true });
    else void this.app.workspace.getLeaf("tab").openFile(file);
  }

  available() {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    return !!this.pending && view?.file === this.pending.file && view.getMode() === "source" && !!view.editor.getSelection().trim();
  }

  async confirmSelection() {
    const pending = this.pending;
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!pending || !view || !this.available()) return;
    const { editor } = view;
    const { file, path, id } = pending;
    const source = editor.getValue().replace(/\r\n?/g, "\n");
    const next = createTextAnchor(source, editor.posToOffset(editor.getCursor("from")), editor.posToOffset(editor.getCursor("to")));
    const valid = () => !this.closed && file.path === path && view.file === file &&
      view.editor.getValue().replace(/\r\n?/g, "\n") === source;
    try {
      if (next.selectedText !== editor.getSelection() || editor.listSelections().length !== 1) throw new Error("请选择一段连续正文");
      const change = planRepair(await this.store.getFreshDocument(file), id, next);
      if (pending !== this.pending || !valid()) return;
      this.preview?.close();
      const modal = this.preview = new Modal(this.app);
      modal.setTitle("确认重新定位");
      const content = modal.contentEl;
      content.addClass("yh-repair-preview");
      content.createEl("small", { text: path + " · " + change.before.map(m => m.id).join(" / ") });
      content.createEl("h4", { text: "原摘录" });
      content.createEl("blockquote", { text: change.before[0].anchor.selectedText });
      content.createEl("h4", { text: "新位置" });
      const quote = content.createEl("blockquote");
      quote.createSpan({ text: next.prefix });
      quote.createEl("mark", { text: next.selectedText });
      quote.createSpan({ text: next.suffix });
      const buttons = content.createDiv({ cls: "yh-health-bar" });
      buttons.createEl("button", { text: "取消" }).onclick = () => modal.close();
      const save = buttons.createEl("button", { text: "确认重新定位", cls: "mod-cta" });
      save.onclick = async () => {
        save.disabled = true;
        try {
          await this.store.repairAnchors(file, change, source, () => valid() && pending === this.pending && modal.modalEl.isConnected);
          this.cancel();
          this.undo?.hide();
          const message = createFragment();
          message.createSpan({ text: "已重新定位 · " });
          const undo = message.createEl("button", { text: "撤销" });
          const notice = this.undo = new Notice(message, 15000);
          undo.onclick = async () => {
            undo.disabled = true;
            try {
              await this.store.repairAnchors(file, { ...change, before: change.after, after: change.before }, source, valid);
              notice.hide();
              await this.refresh(file);
              new Notice("已撤销重新定位");
            } catch (e) { new Notice(String(e)); }
          };
          await this.refresh(file);
        } catch (e) { modal.close(); new Notice(String(e)); }
      };
      modal.open();
    } catch (e) { new Notice(String(e)); }
  }
}
