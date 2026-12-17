/**
 * EPUB 书内搜索的纯逻辑与侧栏控制器。
 * [PROTOCOL]: 搜索结果只作为导航投影，不写入 sidecar。
 */

import { setIcon } from "obsidian";
import { FoliateViewHandle } from "./EpubFoliateLoader";

export interface EpubSearchResult {
	cfi: string;
	excerpt: string;
	label?: string;
}

export interface EpubSearchContent {
	doc?: Document | null;
}

export interface EpubSearchControllerHost {
	getFoliateView: () => FoliateViewHandle | null;
	getSearchContents: () => EpubSearchContent[];
	onNavigate: (cfi: string) => void;
}

export function normalizeEpubSearchResult(raw: unknown, label = ""): EpubSearchResult | null {
	if (!raw || typeof raw !== "object") {
		return null;
	}

	const item = raw as Record<string, unknown>;
	const cfi = typeof item.cfi === "string"
		? item.cfi
		: typeof item.value === "string" ? item.value : "";
	const excerptValue = item.excerpt;
	let excerpt = "";
	if (typeof excerptValue === "string") {
		excerpt = excerptValue;
	} else if (excerptValue && typeof excerptValue === "object") {
		const parts = excerptValue as Record<string, unknown>;
		excerpt = [parts.pre, parts.match, parts.post]
			.filter((part): part is string => typeof part === "string")
			.join("");
	} else if (typeof item.text === "string") {
		excerpt = item.text;
	}

	if (!cfi && !excerpt) {
		return null;
	}

	return {
		cfi,
		excerpt,
		label: label || (typeof item.label === "string" ? item.label : undefined),
	};
}

export function normalizeEpubSearchResults(raw: unknown, label = ""): EpubSearchResult[] {
	if (Array.isArray(raw)) {
		return raw.flatMap((item) => normalizeEpubSearchResults(item, label));
	}

	if (!raw || typeof raw !== "object") {
		return [];
	}

	const item = raw as Record<string, unknown>;
	const itemLabel = typeof item.label === "string" ? item.label : label;
	if (Array.isArray(item.subitems)) {
		return item.subitems.flatMap((subitem) => normalizeEpubSearchResults(subitem, itemLabel));
	}
	if (Array.isArray(item.results)) {
		return item.results.flatMap((result) => normalizeEpubSearchResults(result, itemLabel));
	}

	const result = normalizeEpubSearchResult(raw, itemLabel);
	return result ? [result] : [];
}

export function isEpubSearchTokenCurrent(token: number, currentToken: number): boolean {
	return token === currentToken;
}

// foliate owns one temporary overlay per view. Drain cancelled work before starting its successor.
const pending = new WeakMap<FoliateViewHandle, Promise<void>>();

export function snippet(text: string, query: string) {
	const pos = Math.max(0, text.toLowerCase().indexOf(query.toLowerCase()));
	const start = Math.max(0, Math.min(pos - 48, text.length - 120));
	return (start ? "…" : "") + text.slice(start, start + 120) + (start + 120 < text.length ? "…" : "");
}

export class EpubSearchController {
	private input!: HTMLInputElement;
	private status!: HTMLElement;
	private results!: HTMLElement;
	private action!: HTMLButtonElement;
	private timer?: number;
	private token = 0;
	private marked?: FoliateViewHandle;
	private active?: FoliateViewHandle;
	private composing = false;

	constructor(private readonly containerEl: HTMLElement, private readonly host: EpubSearchControllerHost) {}

	render(initialQuery = ""): void {
		const box = this.containerEl.createDiv({ cls: "yh-epub-search-box" });
		const bar = box.createDiv({ cls: "yh-reader-search-bar" });
		const input = this.input = bar.createEl("input", { cls: "yh-epub-search-input",
			attr: { type: "text", placeholder: "搜索全文", "aria-label": "搜索全文" } });
		this.action = bar.createEl("button");
		this.status = box.createDiv({ cls: "yh-reader-status", attr: { role: "status" } });
		this.results = box.createDiv({ cls: "yh-epub-search-results" });
		this.action.addEventListener("click", () => {
			if (!this.active && this.timer === undefined) input.value = "";
			this.cancel();
			input.focus();
		});
		input.addEventListener("compositionstart", () => { this.composing = true; this.cancel(); });
		input.addEventListener("compositionend", () => { this.composing = false; this.schedule(); });
		input.addEventListener("input", () => this.schedule());
		input.addEventListener("keydown", event => {
			event.stopPropagation();
			if (!event.isComposing && event.key === "Enter") this.schedule(0);
		});
		input.value = initialQuery;
		this.schedule();
	}

	focus(): void { this.input.focus(); }
	dispose(): void { this.cancel(); }

	private busy(running: boolean) {
		const label = running ? "停止搜索" : "清空搜索";
		this.action.setAttribute("aria-label", label);
		this.action.title = label;
		setIcon(this.action, running ? "square" : "x");
	}

	private cancel() {
		this.token++;
		window.clearTimeout(this.timer);
		this.timer = undefined;
		this.marked?.clearSearch?.();
		this.marked = undefined;
		this.active = undefined;
		this.results.empty();
		this.status.setText("");
		this.busy(false);
	}

	private schedule(delay = 300) {
		this.cancel();
		const query = this.input.value.trim();
		const view = this.host.getFoliateView();
		if (!view || !query || this.composing) return;
		const token = this.token;
		this.busy(true);
		this.status.setText("搜索中…");
		this.timer = window.setTimeout(() => {
			this.timer = undefined;
			this.active = view;
			const prior = pending.get(view) ?? Promise.resolve();
			pending.set(view, prior.then(async () => {
				if (token !== this.token) return;
				try {
					this.marked = view;
					await this.search(view, query, token);
				} catch {
					if (token === this.token) {
						this.results.empty();
						this.status.setText("搜索失败，请重试");
					}
					view.clearSearch?.();
				} finally {
					if (token !== this.token) view.clearSearch?.();
					else {
						this.active = undefined;
						this.busy(false);
					}
				}
			}));
		}, delay);
	}

	private async search(view: FoliateViewHandle, query: string, token: number) {
		if (!view.search) {
			let found = false;
			for (const { doc } of this.host.getSearchContents()) {
				const text = doc?.body?.innerText ?? "";
				if (text.toLowerCase().includes(query.toLowerCase())) {
					this.results.createDiv({ text: snippet(text, query) });
					found = true;
				}
			}
			this.status.setText(found ? "仅当前加载内容" : "当前加载内容无匹配");
			return;
		}
		let count = 0;
		let label = "";
		for await (const batch of view.search({ query })) {
			if (token !== this.token) return;
			const group = batch as { subitems?: unknown[]; label?: string };
			for (const raw of group?.subitems ?? [batch]) {
				const hit = normalizeEpubSearchResult(raw, group?.label);
				if (!hit) continue;
				if (++count > 100) {
					this.status.setText("仅显示前 100 条");
					return;
				}
				if (hit.label && hit.label !== label) {
					label = hit.label;
					this.results.createDiv({ cls: "yh-reader-status", text: label });
				}
				const btn = this.results.createEl("button", { cls: "yh-epub-search-result", text: snippet(hit.excerpt || query, query) });
				btn.disabled = !hit.cfi;
				btn.addEventListener("click", () => this.host.onNavigate(hit.cfi));
			}
			this.status.setText("搜索中 · " + count);
		}
		this.status.setText(count ? count + " 条结果" : "未找到匹配内容");
	}
}
