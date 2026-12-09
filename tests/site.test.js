"use strict";

/** What the site offers: a list of topics that opens the book's pages in a viewer, and the files it needs. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { exists, readText } = require("./helpers.js");

const indexHtml = readText("index.html");
const appJs = readText("app.js");
const serviceWorker = readText("sw.js");

const captures = (text, pattern) => [...text.matchAll(pattern)].map(match => match[1]);

test("the site is a list of topics and a page viewer: no tab bar, no emergency cards, no calculator", () => {
  const screens = captures(indexHtml, /<main id="(screen-[a-z]+)"/g);

  assert.deepEqual(screens, ["screen-protocols", "screen-pdf"]);
  assert.doesNotMatch(indexHtml, /nav-pill|tab-btn|top-nav-tabs/);
  assert.doesNotMatch(indexHtml + appJs + serviceWorker + readText("style.css"), /emergency/i);
  assert.ok(!exists("emergency-data.js"), "emergency-data.js must not ship any more");
  assert.doesNotMatch(indexHtml, /calculat/i);
  assert.doesNotMatch(appJs, /calculat/i);
});

test("a page opened from the list has a way back to the list", () => {
  assert.match(indexHtml, /<button id="back-btn"[^>]*aria-label="Back to the list"/);
  assert.match(appJs, /getElementById\("back-btn"\)\.addEventListener\("click"/);
  assert.match(appJs, /addEventListener\("popstate"/, "the phone's own Back must return to the list too");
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
