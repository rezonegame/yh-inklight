/**
 * [INPUT]: 依赖 DOM selection、Obsidian setIcon 与命令回调，接收高亮颜色与便签动作
 * [OUTPUT]: 对外提供 SelectionToolbar，按可见视口避让选区，显示非侵入式阅读工具条
 * [POS]: editor 模块的交互入口，保留 PDF 操作来源，避免按钮抢走选区
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import { setIcon } from "obsidian";
import { ANNOTATION_COLORS, AnnotationColor, COLOR_LABELS } from "../storage/types";

interface SelectionToolbarOptions {
  repair?: { available(): boolean; confirmSelection(): Promise<void> };
  onHighlight: (color: AnnotationColor, pdf: boolean) => void;
  onComment: (pdf: boolean) => void;
  onCopy: () => void;
  onOpenSidebar: () => void;
}

export function dockSelection(menu: HTMLElement, bounds: () => {top: number; bottom: number}): () => void {
  const win = menu.ownerDocument.defaultView;
  if (!win?.matchMedia?.("(pointer: coarse)").matches) return () => {};
  const viewport = win.visualViewport;
  const place = () => {
    const top = viewport?.offsetTop ?? 0;
    const bottom = top + (viewport?.height ?? win.innerHeight);
    const rect = bounds();
    const above = rect.top - top;
    const below = bottom - rect.bottom;
    menu.style.setProperty("--yh-vtop", top + "px");
    menu.style.setProperty("--yh-vbottom", Math.max(0, win.innerHeight - bottom) + "px");
    menu.style.setProperty("--yh-vheight", (bottom - top) * 0.48 + "px");
    menu.classList.toggle("yh-dock-top", below < menu.offsetHeight + 36 && above > below);
  };
  place();
  viewport?.addEventListener("resize", place);
  viewport?.addEventListener("scroll", place);
  win.addEventListener("resize", place);
  return () => {
    viewport?.removeEventListener("resize", place);
    viewport?.removeEventListener("scroll", place);
    win.removeEventListener("resize", place);
  };
}

export class SelectionToolbar {
  private undock?: () => void;
  private readonly element: HTMLElement;
  private visible = false;
  private repairButton?: HTMLButtonElement;
  private pdf = false;
  private readonly update = (): void => this.showForSelection();
  private readonly onPress = (event: MouseEvent): void => {
    if (this.element.contains(event.target as Node | null)) {
      if (this.pdf) event.preventDefault();
    } else {
      this.hide();
    }
  };

  constructor(private readonly options: SelectionToolbarOptions) {
    this.element = document.body.createDiv({ cls: "yh-toolbar yh-selection-toolbar" });
    this.render();
    this.hide();
    this.element.ownerDocument.addEventListener("selectionchange", this.update);
    this.element.ownerDocument.addEventListener("mouseup", this.update);
    this.element.ownerDocument.addEventListener("mousedown", this.onPress);
  }

  destroy(): void {
    this.undock?.();
    this.element.ownerDocument.removeEventListener("selectionchange", this.update);
    this.element.ownerDocument.removeEventListener("mouseup", this.update);
    this.element.ownerDocument.removeEventListener("mousedown", this.onPress);
    this.element.remove();
  }

  showForSelection(): void {
    const selection = this.element.ownerDocument.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
      this.hide();
      return;
    }

    const text = selection.toString().trim();
    const range = selection.getRangeAt(0);
    if (!text || !isSelectionInsideAnnotatableContent(range)) {
      this.hide();
      return;
    }

    this.pdf = !!range.startContainer.parentElement?.closest(".pdf-container, .pdf-embed, .pdf-viewer, .workspace-leaf-content[data-type='pdf']");
    this.repairButton?.toggleClass("yh-repair-hidden", !this.options.repair?.available());
    const rect = range.getBoundingClientRect();
    const half = this.element.offsetWidth / 2 + 8;
    this.element.style.left = `${Math.max(half, Math.min(window.innerWidth - half, rect.left + rect.width / 2))}px`;
    this.element.style.top = `${Math.max(8, rect.top - 46)}px`;
    this.element.toggleClass("is-visible", true);
    this.undock?.();
    this.undock = dockSelection(this.element, () => range.getBoundingClientRect());
    this.visible = true;
  }

  hide(): void {
    this.element.toggleClass("is-visible", false);
    this.undock?.();
    this.undock = undefined;
    this.visible = false;
  }

  isVisible(): boolean {
    return this.visible;
  }

  private render(): void {
    for (const color of ANNOTATION_COLORS) {
      const button = this.element.createEl("button", {
        cls: `yh-toolbar-color yh-toolbar-color--${color}`,
        attr: {
          type: "button",
          "aria-label": `高亮 ${COLOR_LABELS[color]}`,
          title: `高亮 ${COLOR_LABELS[color]}`,
          "data-yh-color": color,
        },
      });
      button.addEventListener("click", () => { if (this.visible) this.options.onHighlight(color, this.pdf); });
    }

    this.element.createDiv({ cls: "yh-toolbar-sep" });

    if (this.options.repair) {
      const button = this.repairButton = this.iconButton("用选区重新定位失联批注", "locate");
      button.addEventListener("mousedown", event => event.preventDefault());
      button.onclick = () => { void this.options.repair?.confirmSelection(); this.hide(); };
    }
    const commentButton = this.iconButton("添加批注", "message-square");
    commentButton.addEventListener("click", () => { if (this.visible) this.options.onComment(this.pdf); });

    const copyButton = this.iconButton("复制", "copy");
    copyButton.addEventListener("click", () => this.options.onCopy());

    const sidebarButton = this.iconButton("打开总览", "list");
    sidebarButton.addEventListener("click", () => this.options.onOpenSidebar());
  }

  private iconButton(label: string, icon: string): HTMLButtonElement {
    const button = this.element.createEl("button", {
      cls: "yh-toolbar-action",
      attr: {
        type: "button",
        "aria-label": label,
        title: label,
      },
    });
    setIcon(button, icon);
    return button;
  }
}

function isSelectionInsideAnnotatableContent(range: Range): boolean {
  const container =
    range.commonAncestorContainer.nodeType === 1
      ? range.commonAncestorContainer as Element
      : range.commonAncestorContainer.parentElement;

  if (!container) {
    return false;
  }

  if (container.closest(".view-header, .workspace-tab-header, .sidebar, .modal-container, input, textarea")) {
    return false;
  }

  return Boolean(
    container.closest(
      ".cm-content, .markdown-preview-view, .pdf-container, .pdf-viewer, .pdf-embed, .workspace-leaf-content[data-type='pdf']",
    ),
  );
}
