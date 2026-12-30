import { renderReadingNoteProjection } from "../src/readingNotes/readingNoteProjection";
import { associate, conflictingIds } from "../src/storage/annotationRelations";
import assert from "node:assert/strict";
import test from "node:test";
import { TFile } from "obsidian";
import { AnnotationSidebarView } from "../src/views/sidebarView";
import { isPdfOverlayMutation } from "../src/pdf/pdfAnnotationLayer";

function setup() {
  const file = Object.assign(new TFile(), { path: "book.md", extension: "md" });
  let active: TFile | null = file;
  let exists = true, reads = 0;
  const document = { filePath: file.path, highlights: [], comments: [], pdfHighlights: [], pdfComments: [], epubHighlights: [], epubComments: [] };
  const store = { version: 1, async getDocument() { reads++; return document; }, async getIndexedDocuments() { reads++; return [document]; } };
  const view = new AnnotationSidebarView({ containerEl: {}, app: { workspace: { getActiveFile: () => active }, vault: { getAbstractFileByPath: () => exists ? file : null } } } as any, { store } as any) as any;
  return { view, store, file, reads: () => reads, blur: () => { active = null; }, remove: () => { exists = false; } };
}

test("the sidebar retains its reading source when the drawer takes focus, but not after deletion", () => {
  const fixture = setup();
  assert.equal(fixture.view.sourceFile(), fixture.file);
  fixture.blur();
  assert.equal(fixture.view.sourceFile(), fixture.file);
  fixture.remove();
  assert.equal(fixture.view.sourceFile(), null);
  const fresh = setup();
  fresh.blur();
  fresh.view.setSourceFile(fresh.file);
  assert.equal(fresh.view.sourceFile(), fresh.file, "first open keeps the source captured before revealing the drawer");
});

test("sidebar card cache is reused until data version or scope changes", async () => {
  const fixture = setup();
  const initial = await fixture.view.loadCards(fixture.file);
  assert.equal(await fixture.view.loadCards(fixture.file), initial);
  assert.equal(fixture.reads(), 1);
  fixture.store.version++;
  await fixture.view.loadCards(fixture.file);
  assert.equal(fixture.reads(), 2);
  fixture.view.annotationScope = "all";
  await fixture.view.loadCards(fixture.file);
  assert.equal(fixture.reads(), 3);
  await fixture.view.onClose();
  assert.equal(fixture.view.cardCache, null);
});

test("PDF mutation filtering excludes own overlays but not page/text/style updates", () => {
  const own = { nodeType: 1, closest: () => ({}) } as any;
  const page = { nodeType: 1, closest: () => null } as any;
  const mutation = (target: any, addedNodes: any[] = [], removedNodes: any[] = []) => ({ target, addedNodes, removedNodes }) as unknown as MutationRecord;
  assert.equal(isPdfOverlayMutation(mutation(own)), true);
  assert.equal(isPdfOverlayMutation(mutation(page, [own])), true);
  assert.equal(isPdfOverlayMutation(mutation(page, [], [own])), true);
  assert.equal(isPdfOverlayMutation(mutation(page, [page])), false);
  assert.equal(isPdfOverlayMutation(mutation(page, [own, page])), false);
  assert.equal(isPdfOverlayMutation(mutation(page)), false);
});

test("P4: mixed and reversed pairs retain every comment without quadratic scans", () => {
  const {view} = setup();
  for (const count of [100,1000,5000]) for (const percent of [0,50,100]) {
    const pdfHighlights = Array.from({length:count},(_,i)=>({
      id:"h"+i, createdAt:"2026", color:"yellow", anchor:{pageNumber:1,selectedText:"same",rects:[],
        textRange:{beginIndex:i,beginOffset:0,endIndex:i,endOffset:4}}
    }));
    const pdfComments = pdfHighlights.map((h,i)=>({...h,id:"c"+i,content:"note "+i,
      highlightId:i%100 < percent ? h.id : undefined})).reverse();
    const doc:any = {filePath:"test.pdf", highlights:[],comments:[],pdfHighlights,pdfComments,epubHighlights:[],epubComments:[]};
    const memory = process.memoryUsage().heapUsed;
    const start = performance.now();
    const map = associate(pdfHighlights,pdfComments,conflictingIds(doc));
    const table = performance.now()-start;
    const samples = Array.from({length:9},()=>{
      const before = performance.now();
      const cards = view.buildCards(doc);
      const ms = performance.now()-before;
      assert.equal(cards.length,count);
      for (const card of cards) assert.equal(card.note,map.primary.get(card.id));
      return ms;
    }).sort((a,b)=>a-b);
    const t = performance.now();
    const output = renderReadingNoteProjection(doc,[]);
    const projection = performance.now()-t;
    assert.equal(output,renderReadingNoteProjection({...doc,pdfComments:[...pdfComments].reverse()},[]));
    assert.equal(output.match(/批注：note /g)?.length,count);
    console.log("bench P4",count,percent,table,samples[4],projection,process.memoryUsage().heapUsed-memory);
    if (count===5000 && percent===100 && process.env.INKLIGHT_BENCH) assert.ok(samples[4] <= 25);
  }
  let visits = 0;
  const repeated = Array.from({length:5000},(_,i)=>({id:String(i),createdAt:"",get anchor(){
    visits++;
    return {cfiRange:"epubcfi(/6/2)",selectedText:"duplicate"};
  }}));
  assert.equal(associate(repeated,repeated.map(x=>({...x,id:"c"+x.id})),new Set()).primary.size,0);
  assert.ok(visits<=15000);
});
