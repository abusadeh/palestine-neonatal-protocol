// The book is drawn on phones that have neither Times New Roman nor Arial, so the PDF must carry its
// fonts. The official book has no highlights, underlines or notes, so neither does this file
// (tools/prepare_book.py in the Android project makes it from the original).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const root = path.join(__dirname, '..');
const MARKS = new Set(['Highlight', 'Underline', 'Squiggly', 'StrikeOut', 'FreeText', 'Text', 'Ink', 'Stamp']);
// The only pages that draw an embedded form (a diagram) in the original book. A mark drawn into a page
// shows up as one more.
const DIAGRAM_PAGES = [102, 103, 104, 144, 173, 217, 219, 220, 250, 251, 280, 321, 322, 395, 398];

async function readBook() {
  const pdfjs = await import(pathToFileURL(path.join(root, 'lib', 'pdf.min.mjs')).href);
  pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(path.join(root, 'lib', 'pdf.worker.min.mjs')).href;
  const data = new Uint8Array(fs.readFileSync(path.join(root, 'protocol.pdf')));
  const task = pdfjs.getDocument({ data, useSystemFonts: false, verbosity: 0, fontExtraProperties: true });
  const doc = await task.promise;
  const missingFonts = new Map(); // font name -> first page that uses it
  const loose = []; // pages that carry marks as annotations
  const drawnForms = []; // pages that draw an embedded form
  const seen = new Set();
  for (let number = 1; number <= doc.numPages; number++) {
    const page = await doc.getPage(number);
    const marks = (await page.getAnnotations()).filter((a) => MARKS.has(a.subtype));
    if (marks.length) loose.push(number);
    const ops = await page.getOperatorList({ annotationMode: pdfjs.AnnotationMode.DISABLE });
    if (ops.fnArray.includes(pdfjs.OPS.paintFormXObjectBegin)) drawnForms.push(number);
    for (let i = 0; i < ops.fnArray.length; i++) {
      if (ops.fnArray[i] !== pdfjs.OPS.setFont) continue;
      const id = ops.argsArray[i][0];
      if (seen.has(id)) continue;
      seen.add(id);
      const font = await new Promise((resolve) => page.commonObjs.get(id, resolve));
      if (font.missingFile && !missingFonts.has(font.name)) missingFonts.set(font.name, number);
    }
    page.cleanup();
  }
  const pages = doc.numPages;
  await task.destroy();
  return { pages, fonts: seen.size, missingFonts, loose, drawnForms };
}

const book = readBook();

test('the book has its 420 pages and its fonts can be inspected', async () => {
  const { pages, fonts } = await book;
  assert.strictEqual(pages, 420);
  assert.ok(fonts > 8, `only ${fonts} fonts seen`);
});

test('every font the pages use is inside the book', async () => {
  const { missingFonts } = await book;
  assert.deepStrictEqual([...missingFonts.keys()].sort(), []);
});

test('the book carries no highlights, underlines or notes', async () => {
  const { loose } = await book;
  assert.deepStrictEqual(loose.slice(0, 10), [], `${loose.length} pages still carry marks`);
});

test('no highlight, underline or note is drawn into a page either', async () => {
  const { drawnForms } = await book;
  assert.deepStrictEqual(drawnForms, DIAGRAM_PAGES);
});
