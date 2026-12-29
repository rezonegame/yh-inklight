import { Component, TFile } from "obsidian";
import { PdfAnnotationLayer } from "../../src/pdf/pdfAnnotationLayer";
import { PdfViewerAdapter } from "../../src/pdf/pdfViewerAdapter";

export async function pdfSelections() {
  const makeFile = (path: string) => Object.assign(new TFile(), { path, extension: "pdf", stat: { mtime: 1, size: 50 } });
  const files = [makeFile("A.pdf"), makeFile("B.pdf")];
  const frame = document.body.appendChild(document.createElement("iframe"));
  const other = frame.contentDocument!;
  const leaf = (file: TFile, doc: Document) => {
    const root = doc.createElement("div");
    Object.assign(root.style, { position: "fixed", left: "0", top: "0", background: "white", zIndex: 10 });
    Object.defineProperty(root, "doc", { value: doc });
    root.className = "workspace-leaf-content"; root.dataset.type = "pdf";
    root.innerHTML = '<div class="pdf-container"><div class="pdfViewer">' +
      ["first", "second"].map((s,i) => '<div class="page" data-page-number="' + (i+1) + '"><div class="textLayer"><span>' + s + '</span></div></div>').join("") + '</div></div>';
    doc.body.appendChild(root);
    const viewerEl = root.querySelector(".pdfViewer");
    const pages = () => [...root.querySelectorAll(".page")].map(div => ({ div }));
    const child = { file, pdfViewer: { dom: { viewerEl }, pdfViewer: { get _pages() { return pages(); } } }, getPage: (n: number) => pages()[n-1] };
    return { view: { file, containerEl: root, viewer: { child }, getViewType: () => "pdf" } };
  };
  const [a,b,c,d] = [leaf(files[0],document),leaf(files[1],document),leaf(files[0],other),leaf(files[1],other)];
  const events = new EventTarget();
  const on = (name: string, fn: Function) => {
    const handler = (e: Event) => fn((e as CustomEvent).detail);
    events.addEventListener(name,handler);
    return () => events.removeEventListener(name,handler);
  };
  const ws = { activeLeaf: a, getActiveFile: () => ws.activeLeaf.view.file, on };
  const app: any = { workspace: ws, vault: { getAbstractFileByPath: (path: string) => files.find(f=>f.path === path), on } };
  const change = (l: typeof a) => {
    ws.activeLeaf=l;
    l.view.containerEl.ownerDocument.body.appendChild(l.view.containerEl);
    events.dispatchEvent(new CustomEvent("active-leaf-change",{ detail:l }));
  };
  const select = (l: typeof a, first=0, last=first) => {
    const doc=l.view.containerEl.ownerDocument;
    const nodes=l.view.containerEl.querySelectorAll("span");
    const range=doc.createRange();
    range.setStart(nodes[first].firstChild!,0);
    range.setEnd(nodes[last].firstChild!,nodes[last].textContent!.length);
    const sel=doc.getSelection()!;
    sel.removeAllRanges(); sel.addRange(range);
    doc.dispatchEvent(new (doc.defaultView!.Event)("selectionchange"));
  };
  const writes: any[]=[];
  const add=async(file: TFile, item: any) => { writes.push({file,item}); };
  let component: Component;
  function mount() {
    component=new Component();
    const layer=new PdfAnnotationLayer({ app, component, viewerAdapter:new PdfViewerAdapter(app,component),
      addHighlight:add,addComment:add,getProgress:async()=>null, getDocument:async()=>({ pdfHighlights:[], pdfComments:[] }),
      getSettings:()=>({pdfProgressTracking:false}) } as any);
    layer.register();
    return layer;
  }
  let layer=mount();
  const check=(ok:unknown,what:string)=>{if(!ok)throw Error(what)};
  const mark=()=>layer.createHighlight("green");
  try {
    for(let i=0;i<100;i++){
      change(a); select(a); change(b); document.getSelection()!.removeAllRanges();
      await mark();
      check(!writes.length,"A selection was used after switching to B");
      change(a); select(a); change(b); change(a); await mark();
      check(!writes.length,"A-B-A revived the old selection");
      for(const l of [b,c,d]){
        select(a);
        const token=layer.beginSelection()!;
        check(token,"missing comment intent");
        change(l); select(l);
        await layer.createComment(token,"blue","draft","tester");
        check(!writes.length,"modal switched target");
        change(a);
      }
      select(a); document.getSelection()!.removeAllRanges(); await mark();
      select(b); await mark();
      const holder = a.view.containerEl.querySelector(".pdf-container")!;
      holder.classList.add("pdf-embed");
      select(a); await mark();
      holder.classList.remove("pdf-embed");
      const first = a.view.containerEl.querySelector("span")!;
      const foreign = b.view.containerEl.querySelector("span")!;
      document.getSelection()!.setBaseAndExtent(first.firstChild!,0,foreign.firstChild!,2);
      await mark();
      check(!writes.length,"blank or foreign selection");
      const root=a.view.containerEl;
      for(const invalidate of [
        ()=>{files[0].stat.mtime++},
        ()=>{const old=files[0].path; files[0].path="renamed.pdf"; return ()=>{files[0].path=old}},
        ()=>{const node=root.querySelector(".textLayer")!;node.replaceWith(node.cloneNode(true))},
        ()=>{change(b);change(a)},
        ()=>{const old=files[0];files[0]=makeFile(old.path);return ()=>{files[0]=old}},
        ()=>{const page=root.querySelector(".page")!;page.replaceWith(page.cloneNode(true))},
        ()=>{select(a,1)},
        ()=>{events.dispatchEvent(new CustomEvent("rename",{detail:files[0]}))},
        ()=>component.unload(),
      ]){
        select(a);
        const token=layer.beginSelection()!;
        check(token,"missing intent before invalidation");
        const restore=invalidate();
        await layer.createComment(token,"green","draft","tester");
        restore?.();
        check(!writes.length,"expired intent committed");
      }
      document.dispatchEvent(new MouseEvent("mouseup"));
      layer=mount();
      select(a,0,1);
      await Promise.all([mark(),mark()]);
      check(writes.length===1 && writes[0].file===files[0] && writes[0].item.color==="green" &&
        new Set(writes[0].item.anchor.rects.map((r:any)=>r.pageNumber)).size===2,"multi-page/double click");
      writes.length=0;
      change(d);select(d);
      const intent=layer.beginSelection()!;
      other.getSelection()!.removeAllRanges();
      await layer.createComment(intent,"green","draft","tester");
      await layer.createComment(intent,"green","draft","tester");
      check(writes.length===1 && writes[0].file===files[1] && writes[0].item.content==="draft","lost focus or repeated comment");
      writes.length=0;
    }
  } finally {
    component!.unload();
    for(const l of [a,b,c,d])l.view.containerEl.remove();
    frame.remove();
  }
}
