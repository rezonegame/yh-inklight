/** Switch between existing Obsidian leaves without replacing either view. */
export function renderReadingPanelSwitch(
  parent: HTMLElement,
  current: "annotations" | "library",
  openOther: () => void,
): void {
  const group = parent.createDiv({ cls: "yh-reading-switch", attr: { role: "group", "aria-label": "阅读面板" } });
  for (const [key, label] of [["annotations", "批注"], ["library", "资料库"]] as const) {
    const selected = current === key;
    const button = group.createEl("button", {
      text: label,
      attr: { type: "button", "aria-pressed": String(selected), title: selected ? label : "打开" + label },
    });
    if (!selected) button.addEventListener("click", openOther);
  }
}
