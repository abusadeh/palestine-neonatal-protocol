"use strict";

/**
 * The page numbers in protocols.json must come from where the text really is in the PDF,
 * not from the numbers printed in the book's table of contents (those are out of date).
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { BOOK_CONTENTS_PAGES, normalize, pageLines, sections, topics } = require("./helpers.js");

const pairs = list => list.slice(1).map((item, index) => [list[index], item]);

test("the index holds all topics", () => {
  assert.equal(topics.length, 108);
});

test("every topic page shows that topic's heading", () => {
  const wrong = topics
    .filter(topic => !topic.heading || !pageLines(topic.page).includes(normalize(topic.heading)))
    .map(topic => `  p.${topic.page}  ${topic.title}  (heading "${topic.heading}")`);

  assert.deepEqual(wrong, [], `${wrong.length} of ${topics.length} topics open a page that does not show their heading`);
});

test("topic pages follow the document order", () => {
  const wrong = pairs(topics)
    .filter(([a, b]) => a.page > b.page)
    .map(([a, b]) => `  ${a.title} p.${a.page} then ${b.title} p.${b.page}`);

  assert.deepEqual(wrong, [], "Topics listed in document order whose pages go backwards");
});

test("no topic opens the book's own contents pages", () => {
  const wrong = topics.filter(topic => BOOK_CONTENTS_PAGES.includes(topic.page)).map(topic => topic.title);

  assert.deepEqual(wrong, [], "Topics opening a contents page");
});

test("every section range covers its topics", () => {
  const wrong = sections
    .filter(s => s.pageStart > s.pageEnd || s.topics.some(t => t.page < s.pageStart || t.page > s.pageEnd))
    .map(s => `  ${s.title}: ${s.pageStart}-${s.pageEnd}, topics on ${s.topics.map(t => t.page)}`);

  assert.deepEqual(wrong, [], "Sections whose page range does not cover their topics");
});

test("section ranges follow the document without overlap", () => {
  const wrong = pairs(sections)
    .filter(([a, b]) => a.pageEnd >= b.pageStart)
    .map(([a, b]) => `  ${a.title} (${a.pageStart}-${a.pageEnd}) then ${b.title} (${b.pageStart}-${b.pageEnd})`);

  assert.deepEqual(wrong, [], "Sections that overlap or are out of order");
});
