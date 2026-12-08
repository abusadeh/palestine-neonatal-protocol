// The book is drawn on phones that have neither Times New Roman nor Arial, and by Android's
// PdfRenderer, which skips annotations. So the PDF must carry its fonts, and its highlights,
// underlines and notes must be part of the pages themselves (tools/prepare_book.py does both).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const root = path.join(__dirname, '..');
const MARKS = new Set(['Highlight', 'Underline', 'Squiggly', 'StrikeOut', 'FreeText', 'Text', 'Ink', 'Stamp']);

async function readBook() {
  const pdfjs = await import(pathToFileURL(path.join(root, 'lib', 'pdf.min.mjs')).href);
  pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(path.join(root, 'lib', 'pdf.worker.min.mjs')).href;
  const data = new Uint8Array(fs.readFileSync(path.join(root, 'protocol.pdf')));
  const task = pdfjs.getDocument({ data, useSystemFonts: false, verbosity: 0, fontExtraProperties: true });
  const doc = await task.promise;
  const missingFonts = new Map(); // font name -> first page that uses it
  const loose = []; // pages that still carry marks as annotations
  const seen = new Set();
  for (let number = 1; number <= doc.numPages; number++) {
    const page = await doc.getPage(number);
    const marks = (await page.getAnnotations()).filter((a) => MARKS.has(a.subtype));
    if (marks.length) loose.push(number);
    const ops = await page.getOperatorList({ annotationMode: pdfjs.AnnotationMode.DISABLE });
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
  return { pages, fonts: seen.size, missingFonts, loose };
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

test('highlights, underlines and notes are drawn as part of the pages', async () => {
  const { loose } = await book;
  assert.deepStrictEqual(loose.slice(0, 10), [], `${loose.length} pages still carry loose marks`);
});
