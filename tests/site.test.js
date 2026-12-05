"use strict";

/** What the site offers: its tabs, the pages its Emergency cards open, and the files it needs. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { EMERGENCY_CARDS } = require("../emergency-data.js");
const { BOOK_CONTENTS_PAGES, exists, normalize, pageFlat, readText } = require("./helpers.js");

const indexHtml = readText("index.html");
const appJs = readText("app.js");
const serviceWorker = readText("sw.js");

const captures = (text, pattern) => [...text.matchAll(pattern)].map(match => match[1]);

test("every emergency card opens the page holding its anchor text", () => {
  const wrong = EMERGENCY_CARDS
    .filter(card => !card.anchor || !pageFlat(card.page).includes(normalize(card.anchor)))
    .map(card => `  p.${card.page}  ${card.title}  (anchor "${card.anchor}")`);

  assert.deepEqual(wrong, [], `${wrong.length} of ${EMERGENCY_CARDS.length} cards open a page without their anchor text`);
});

test("no emergency card opens the book's own contents pages", () => {
  const wrong = EMERGENCY_CARDS.filter(card => BOOK_CONTENTS_PAGES.includes(card.page)).map(card => card.title);

  assert.deepEqual(wrong, [], "Cards opening a contents page");
});

test("the site offers the handbook, the emergency cards and the PDF viewer, and no calculator", () => {
  const tabs = captures(indexHtml, /<button id="(tab-btn-[a-z]+)" class="nav-pill/g);
  const screens = captures(indexHtml, /<main id="(screen-[a-z]+)"/g);

  assert.deepEqual(tabs, ["tab-btn-protocols", "tab-btn-emergency", "tab-btn-pdf"]);
  assert.deepEqual(screens, ["screen-protocols", "screen-emergency", "screen-pdf"]);
  assert.doesNotMatch(indexHtml, /calculat/i);
  assert.doesNotMatch(appJs, /calculat/i);
});

test("every file the page, the script and the offline cache refer to exists", () => {
  const local = reference => !/^(https?:|data:|#)/.test(reference);
  const toFile = reference => reference.replace(/[?#].*$/, "").replace(/^\.\//, "") || "index.html";

  const references = [
    ...captures(indexHtml, /(?:src|href)="([^"]+)"/g),
    ...captures(appJs, /"([^"]+\.json)"/g),
    ...captures(serviceWorker, /'(\.\/[^']*)'/g)
  ].filter(local).map(toFile);

  const missing = [...new Set(references)].filter(file => !exists(file));

  assert.deepEqual(missing, [], "Files referred to but not in the site");
});
