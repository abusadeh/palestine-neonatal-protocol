"use strict";

/**
 * Reads the files the site serves, so tests can check every page number against
 * the text that is really printed on that page.
 */
const fs = require("node:fs");
const path = require("node:path");

const siteDir = path.join(__dirname, "..");

const exists = name => fs.existsSync(path.join(siteDir, name));
const readText = name => fs.readFileSync(path.join(siteDir, name), "utf8");
const readJson = name => JSON.parse(readText(name));

/** The book's own "Table of Contents" pages. Their printed page numbers are not reliable. */
const BOOK_CONTENTS_PAGES = [3, 4, 5, 6, 7];

const sections = readJson("protocols.json");
const topics = sections.flatMap(section => section.topics);

/** PDF page number ("1".."420", the number the viewer shows) to the text of that page. */
const pagesText = readJson("pages_text.json");

const normalize = text => text.trim().replace(/\s+/g, " ").toLowerCase();

/** The lines printed on a page, normalized, blank lines dropped. */
const pageLines = page => pagesText[page].split(/\r\n|\r|\n/).map(normalize).filter(Boolean);

/** The whole page as one normalized line, so a phrase is found even where the PDF wraps it. */
const pageFlat = page => normalize(pagesText[page]);

module.exports = {
  BOOK_CONTENTS_PAGES,
  exists,
  normalize,
  pageFlat,
  pageLines,
  pagesText,
  readText,
  sections,
  topics
};
