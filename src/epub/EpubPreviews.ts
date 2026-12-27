/** Loaded-document previews. Never inject book markup or fetch another resource. */
import { App, Modal, Notice, setIcon } from "obsidian";

function semantic(el: Element, name: string) {
	const type = el.getAttributeNS("http://www.idpf.org/2007/ops", "type") ?? el.getAttribute("epub:type");
	return type?.split(/\s+/).includes(name) || el.getAttribute("role") === "doc-" + name;
}

export function footnote(link: HTMLAnchorElement): string {
	const href = link.getAttribute("href");
	if (!href?.startsWith("#")) return "";
	let id: string;
	try { id = decodeURIComponent(href.slice(1)); } catch { return ""; }
	const target = link.ownerDocument.getElementById(id);
	if (!target || target.matches("script,style,template,[hidden],[aria-hidden=true]") || (!semantic(link, "noteref") && !semantic(target, "footnote"))) return "";
	const copy = target.cloneNode(true) as Element;
	copy.querySelectorAll("script,style,noscript,template,[hidden],[aria-hidden=true],a").forEach(el => {
		if (el.matches("[hidden],[aria-hidden=true]") || el.localName !== "a" || semantic(el, "backlink") || (link.id && el.getAttribute("href") === "#" + link.id)) el.remove();
	});
	return copy.textContent?.trim() ?? "";
}

class Preview extends Modal {
	constructor(app: App, private readonly source: HTMLElement, private readonly done: () => void) {
		super(app);
	}
	onClose() {
		this.contentEl.empty();
		this.done();
		if (this.source.isConnected) {
			const temporary = this.source.tabIndex < 0 && !this.source.hasAttribute("tabindex");
			if (temporary) this.source.tabIndex = -1;
			this.source.focus({ preventScroll: true });
			if (temporary) this.source.removeAttribute("tabindex");
		}
	}

	showImage(image: HTMLImageElement) {
		this.setTitle(image.alt || "插图");
		this.modalEl.addClass("yh-image-preview");
		const tools = this.contentEl.createDiv({ cls: "yh-preview-tools" });
		const frame = this.contentEl.createDiv({ cls: "yh-preview-frame" });
		const img = frame.createEl("img", { attr: { alt: image.alt, draggable: "false" } });
		img.onerror = () => { this.close(); new Notice("无法显示插图"); };
		img.src = image.currentSrc || image.src;
		let zoom = 0;
		const resize = (scale: number) => {
			zoom = scale;
			img.style.width = scale ? image.naturalWidth * scale + "px" : "100%";
			img.style.height = scale ? "auto" : "100%";
			frame.scrollTo(0, 0);
		};
		for (const [label, icon, scale] of [["适应窗口", "maximize", 0], ["100%", "", 1], ["200%", "", 2]] as const) {
			const button = tools.createEl("button", { attr: { title: label, "aria-label": label } });
			if (icon) setIcon(button, icon);
			else button.setText(label);
			button.onclick = () => resize(scale);
		}
		resize(0);
		img.ondblclick = () => resize(zoom === 2 ? 0 : 2);
		frame.onclick = e => { if (e.target === frame) this.close(); };
		img.onpointerdown = e => {
			if (!zoom || e.pointerType !== "mouse") return;
			img.setPointerCapture(e.pointerId);
			const x = e.clientX + frame.scrollLeft, y = e.clientY + frame.scrollTop;
			img.onpointermove = move => frame.scrollTo(x - move.clientX, y - move.clientY);
			img.onlostpointercapture = () => img.onpointermove = null;
		};
	}
}

export class EpubPreviews {
	private modal?: Preview;
	private bindings = new Map<Document, () => void>();

	attach(app: App, doc: Document, eink: boolean) {
		if (this.bindings.has(doc)) return;
		let bypass = false;
		let start: [number, number] | undefined;
		const down = (e: PointerEvent) => { start = [e.clientX, e.clientY]; };
		const click = (e: MouseEvent) => {
			if (bypass || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey ||
				doc.getSelection()?.isCollapsed === false || (e.detail && start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 6)) return;
			const target = e.target as HTMLElement;
			if (!target?.closest || target.closest("button,input,textarea,select,[contenteditable=true]")) return;
			const link = target.closest<HTMLAnchorElement>("a");
			const note = link ? footnote(link) : "";
			const image = !link && target.localName === "img" ? target as HTMLImageElement : null;
			if (!note && !(image?.complete && image.naturalWidth &&
				/^(blob:|data:image\/(png|jpeg|gif|webp|avif);)/i.test(image.currentSrc || image.src))) return;
			const modal = new Preview(app, link ?? target, () => { this.modal = undefined; });
			try {
				this.modal?.close();
				this.modal = modal;
				modal.modalEl.addClass("yh-book-preview");
				modal.modalEl.toggleClass("yh-epub-eink", eink);
				if (link) {
					modal.setTitle("脚注");
					modal.contentEl.createEl("p", { text: note });
					modal.contentEl.createEl("button", { text: "前往原文" }).onclick = () => {
						modal.close();
						bypass = true;
						try { link.click(); } finally { bypass = false; }
					};
				} else if (image) modal.showImage(image);
				modal.open();
				if (link && doc.defaultView && modal.modalEl.ownerDocument.body.clientWidth > 720) {
					const frame = doc.defaultView.frameElement?.getBoundingClientRect();
					const box = modal.modalEl;
					if (frame) {
						box.addClass("yh-footnote-positioned");
						box.style.left = Math.max(8, Math.min(frame.left + e.clientX, box.ownerDocument.body.clientWidth - box.offsetWidth - 8)) + "px";
						box.style.top = Math.max(8, Math.min(frame.top + e.clientY + 12, box.ownerDocument.documentElement.clientHeight - box.offsetHeight - 8)) + "px";
					}
				}
				e.preventDefault();
				e.stopPropagation();
			} catch { modal.close(); }
		};
		const detach = () => {
			doc.removeEventListener("pointerdown", down, true);
			doc.removeEventListener("click", click, true);
			doc.defaultView?.removeEventListener("pagehide", detach);
			this.bindings.delete(doc);
		};
		doc.addEventListener("pointerdown", down, true);
		doc.addEventListener("click", click, true);
		doc.defaultView?.addEventListener("pagehide", detach);
		this.bindings.set(doc, detach);
	}

	dispose() {
		this.modal?.close();
		for (const detach of this.bindings.values()) detach();
	}
}
