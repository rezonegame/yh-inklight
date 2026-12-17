// Session-only navigation. Never convert a fragment into a guessed page number.
export type TocNode = { label?: string; href?: string; subitems?: unknown[] };
export type Chapter = { label: string; href: string; spineIndex: number; parent: number; depth: number };

export function chapters(nodes: TocNode[], sections: { id?: unknown }[]): Chapter[] {
	const ids = new Map(sections.map((s, i) => [String(s.id), i]));
	const rows: Chapter[] = [];
	function walk(items: unknown[], parent = -1, depth = 0) {
		for (const raw of items) {
			if (!raw || typeof raw !== "object") continue;
			const node = raw as TocNode;
			const href = typeof node.href === "string" && !/^(?:[a-z][\w+.-]*:|\/\/)/i.test(node.href.trim()) ? node.href : "";
			const index = rows.length;
			const spineIndex = ids.get(href.split("#")[0]) ?? -1;
			rows.push({ label: node.label?.trim() || "章节 " + (index + 1), href, spineIndex, parent, depth });
			if (Array.isArray(node.subitems)) walk(node.subitems, index, depth + 1);
		}
	}
	walk(nodes);
	return rows;
}

export function matchingChapters(rows: Chapter[], input: string) {
	const query = input.trim().toLowerCase();
	const visible = new Set<number>();
	rows.forEach(({ label }, index) => {
		if (!label.toLowerCase().includes(query)) return;
		for (let i = index; i >= 0 && !visible.has(i); i = rows[i].parent) visible.add(i);
	});
	return visible;
}

export function currentChapterIndex(rows: Chapter[], href: string, section: number) {
	if (href) return rows.findIndex(r => r.href === href);
	const index = rows.findIndex(r => r.spineIndex === section);
	return index >= 0 && !rows.some((r, i) => i !== index && r.spineIndex === section) ? index : -1;
}

export function rememberJump(stack: string[], cfi: string) {
	if (!cfi) return;
	const previous = stack.indexOf(cfi);
	if (previous >= 0) stack.splice(previous, 1);
	stack.push(cfi);
	if (stack.length > 20) stack.shift();
}

type ChapterTarget = { index: number; anchor?: (doc: Document) => Range };
export type ReviewSection = { key: string; label: string };

// Never load another spine item for review. Fragment boundaries need a live range.
export function reviewSection(rows: Chapter[], target: ChapterTarget, doc: Document | undefined,
  hrefAt: (point: Range) => string | undefined): ReviewSection | null {
  if (!Number.isInteger(target.index) || target.index < 0) return null;
  const candidates = rows.filter(row => row.spineIndex === target.index && row.href);
  if (!candidates.length) return null;
  let row = candidates[0];
  if (candidates.length > 1 || row.href.includes("#")) {
    if (!doc || !target.anchor) return null;
    const range = target.anchor(doc);
    const start = range.cloneRange(), end = range.cloneRange();
    start.collapse(true);
    end.collapse(false);
    const href = hrefAt(start);
    if (!href || href !== hrefAt(end)) return null;
    const matches = candidates.filter(r => r.href === href);
    if (matches.length !== 1) return null;
    row = matches[0];
  }
  const index = rows.indexOf(row);
  return { key: row.href, label: (index + 1) + ". " + row.label };
}
