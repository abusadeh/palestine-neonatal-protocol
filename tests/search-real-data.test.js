"use strict";

/** Search over the real protocol: the page a result opens must be the page that holds the information. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { createSearchEngine } = require("../search.js");
const { BOOK_CONTENTS_PAGES, normalize, pageFlat, pageLines, pagesText, sections, topics } = require("./helpers.js");

const engine = createSearchEngine(sections, pagesText);

test("common clinical searches open the protocol's own page first", () => {
  // query -> PDF page whose heading is that protocol (read from the PDF, not from its contents list)
  const expected = {
    hypoglycemia: 85,
    jaundice: 74,
    sepsis: 60,
    RDS: 148,
    surfactant: 168,
    pneumothorax: 176,
    PDA: 212,
    shock: 222,
    TPN: 233,
    NEC: 244,
    HIE: 288,
    seizures: 298
  };

  const wrong = Object.entries(expected)
    .map(([query, page]) => ({ query, page, opened: engine.search(query)[0]?.pdfPage }))
    .filter(({ page, opened }) => opened !== page)
    .map(({ query, page, opened }) => `  "${query}" opens p.${opened}, the protocol is on p.${page}`);

  assert.deepEqual(wrong, [], "First result opens the wrong page");
});

test("searching every topic title opens the page showing its heading", () => {
  const wrong = topics
    .map(topic => ({ topic, opened: engine.search(topic.title)[0]?.pdfPage }))
    .filter(({ topic, opened }) =>
      opened === undefined || !topic.heading || !pageLines(opened).includes(normalize(topic.heading)))
    .map(({ topic, opened }) => `  "${topic.title}" opens p.${opened}, heading "${topic.heading}" is on p.${topic.page}`);

  assert.deepEqual(wrong, [], `${wrong.length} topic searches open the wrong page`);
});

test("no search ever opens the book's own contents pages", () => {
  const queries = topics
    .flatMap(topic => [...(topic.keywords || []), topic.heading || topic.title])
    .concat(["part", "section", "protocol", "care"]);

  const wrong = [...new Set(queries)].filter(query =>
    engine.search(query, 500).some(result => BOOK_CONTENTS_PAGES.includes(result.pdfPage)));

  assert.deepEqual(wrong, [], `${wrong.length} searches return a contents page`);
});

test("every text result opens a page containing the searched words", () => {
  const queries = ["glucose infusion rate", "exchange transfusion", "phenobarbitone", "kangaroo", "umbilical"];

  const wrong = queries.flatMap(query =>
    engine.search(query, 500)
      .filter(result => !pageFlat(result.pdfPage).includes(normalize(query)))
      .filter(result => !topics.some(topic => topic.page === result.pdfPage && topic.title === result.title))
      .map(result => `  "${query}" -> p.${result.pdfPage}`));

  assert.deepEqual(wrong, [], "Results opening a page without the searched words");
});

test("words wrapped across lines in the PDF are still found", () => {
  // p.90 prints "Calculation of glucose infusion rate (GIR): Glucose Infusion Rate in mg/kg/min ..."
  const pages = engine.search("glucose infusion rate", 500).map(result => result.pdfPage);

  assert.ok(pages.includes(90), `pages were ${pages}`);
});
