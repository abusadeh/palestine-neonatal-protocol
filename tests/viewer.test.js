"use strict";

/**
 * The page viewer: every page is drawn from the book's PDF with PDF.js (no page images),
 * a sideways swipe turns the page, night mode, and an offline cache that keeps the book.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");
const path = require("node:path");
const { exists, readText } = require("./helpers.js");

const indexHtml = readText("index.html");
const appJs = readText("app.js");
const styleCss = readText("style.css");
const serviceWorker = readText("sw.js");
const siteDir = path.join(__dirname, "..");

test("the folder ships the book and PDF.js, and no page images", () => {
  const needed = ["protocol.pdf", "lib/pdf.min.mjs", "lib/pdf.worker.min.mjs", "lib/LICENSE"];
  assert.deepEqual(needed.filter(name => !exists(name)), []);
  assert.ok(!exists("pages"), "the pages/ folder must not ship any more");
  assert.ok(fs.statSync(path.join(siteDir, "protocol.pdf")).size > 1000000, "the book PDF is missing or truncated");
});

test("the web copy ships the same book as the Android app", () => {
  const android = path.join(siteDir, "..", "PalestineNeonatalProtocol", "app", "src", "main", "assets", "protocol.pdf");
  if (!fs.existsSync(android)) return; // only when the Android project is checked out next to this one
  assert.ok(fs.readFileSync(android).equals(fs.readFileSync(path.join(siteDir, "protocol.pdf"))));
});

test("pages are drawn on a canvas with PDF.js, not shown as images", () => {
  assert.match(indexHtml, /<canvas id="pdf-page-canvas"/);
  assert.doesNotMatch(indexHtml, /id="pdf-page-img"/);
  assert.match(appJs, /lib\/pdf\.min\.mjs/);
  assert.doesNotMatch(appJs, /pages\/page_/);
  assert.match(styleCss, /\.pdf-page-canvas/);
});

test("one version number everywhere, so no file is served stale next to a new one", () => {
  const found = {
    "index.html style.css": indexHtml.match(/style\.css\?v=([\d.]+)/)?.[1],
    "index.html search.js": indexHtml.match(/search\.js\?v=([\d.]+)/)?.[1],
    "index.html emergency-data.js": indexHtml.match(/emergency-data\.js\?v=([\d.]+)/)?.[1],
    "index.html app.js": indexHtml.match(/app\.js\?v=([\d.]+)/)?.[1],
    "sw.js CACHE_NAME": serviceWorker.match(/CACHE_NAME = 'neonatal-protocol-v([\d.]+)'/)?.[1],
    "sw.js style.css": serviceWorker.match(/style\.css\?v=([\d.]+)/)?.[1],
    "sw.js app.js": serviceWorker.match(/app\.js\?v=([\d.]+)/)?.[1],
    "sw.js search.js": serviceWorker.match(/search\.js\?v=([\d.]+)/)?.[1],
    "sw.js emergency-data.js": serviceWorker.match(/emergency-data\.js\?v=([\d.]+)/)?.[1],
  };
  for (const [where, version] of Object.entries(found)) assert.ok(version, `no version found in ${where}`);
  assert.equal(new Set(Object.values(found)).size, 1, JSON.stringify(found, null, 2));
});

test("the service worker keeps the whole app, the book and PDF.js for offline use", () => {
  for (const asset of ["./index.html", "./protocols.json", "./pages_text.json", "./lib/pdf.min.mjs", "./lib/pdf.worker.min.mjs"]) {
    assert.ok(serviceWorker.includes(`'${asset}'`), `${asset} is not pre-cached`);
  }
  assert.match(serviceWorker, /BOOK_CACHE/, "the book needs a cache that survives a release");
  assert.match(serviceWorker, /key !== BOOK_CACHE/, "a new release must keep the book cache");
  assert.match(serviceWorker, /\.pdf/, "the PDF needs its own caching rule");
});

test("the book's address carries its fingerprint, so a changed book is never answered from an old cache", () => {
  const fingerprint = crypto.createHash("sha256").update(fs.readFileSync(path.join(siteDir, "protocol.pdf"))).digest("hex").slice(0, 8);
  const address = `protocol.pdf?book=${fingerprint}`;
  assert.equal(appJs.match(/const BOOK_PDF = "([^"]+)"/)?.[1], address);
  assert.ok(serviceWorker.includes(`'./${address}'`), "the service worker must pre-cache the address the app asks for");
  assert.ok(serviceWorker.includes(`BOOK_CACHE = 'neonatal-book-${fingerprint}'`), "the old book must be thrown away with its cache");
});

test("every id that app.js looks up exists in index.html", () => {
  const ids = new Set([...indexHtml.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
  const wanted = [...appJs.matchAll(/getElementById\("([^"]+)"\)/g)].map(match => match[1]);
  assert.ok(wanted.length > 8, "expected app.js to look up the screen elements");
  assert.deepEqual(wanted.filter(id => !ids.has(id)), []);
});

test("a sideways swipe turns the page and is not read as the browser's back gesture", () => {
  assert.match(appJs, /addEventListener\("touchstart"/);
  assert.match(appJs, /addEventListener\("touchend"/);
  assert.match(appJs, /addEventListener\("touchmove"[\s\S]*?event\.preventDefault\(\)[\s\S]*?\{ passive: false \}/);
  assert.match(styleCss, /overscroll-behavior-x:\s*none/);
});

test("night mode inverts the page, is remembered and has a button", () => {
  assert.match(indexHtml, /id="night-btn"/);
  assert.match(styleCss, /night-view[^{]*\.pdf-page-canvas\s*\{[^}]*invert\(/);
  assert.match(appJs, /localStorage/);
  assert.match(appJs, /neonatal_night/);
});

test("the page registers its service worker, so the app and the book work offline", () => {
  assert.match(indexHtml, /serviceWorker\.register\('sw\.js'\)/);
});
