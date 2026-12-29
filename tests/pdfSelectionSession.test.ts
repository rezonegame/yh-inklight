import test from "node:test";
import assert from "node:assert/strict";
import { loadedPdfPage } from "../src/pdf/pdfViewerAdapter";

test("an initializing or detached PDF child cannot supply a selection page", () => {
  const page = {} as HTMLElement;
  const child = { getPage() { throw new Error("viewer is not mounted"); } };
  assert.equal(loadedPdfPage(child, 1), undefined);
  assert.equal(loadedPdfPage({ ...child, pdfViewer: {} }, 1), undefined);
  assert.equal(loadedPdfPage({ ...child, pdfViewer: { pdfViewer: { _pages: [{ div: page }] } } }, 1), page);
  assert.equal(loadedPdfPage({ getPage: () => ({ div: page }), pdfViewer: { pdfViewer: {} } }, 1), page);
});
