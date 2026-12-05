"use strict";

/** Search rules, checked on small hand-made pages so each rule is visible on its own. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { createSearchEngine } = require("../search.js");

const topic = (title, page, keywords = [], heading = title) => ({ id: title, title, heading, page, keywords });

const section = (...topics) => ({
  id: "section",
  code: "SECTION",
  title: "Section",
  category: "Section",
  pageStart: Math.min(...topics.map(t => t.page)),
  pageEnd: Math.max(...topics.map(t => t.page)),
  topics
});

const engine = (pages, ...topics) => createSearchEngine(topics.length ? [section(...topics)] : [], pages);

const pagesOf = results => results.map(result => result.pdfPage);

const contentsPage = [
  "2",
  "Table of Contents",
  "Hypoglycemia ............................................................ 79",
  "Newborn falls ........................................................... 88",
  "Shock  .................................................................. 197",
  "Neonatal Seizures ....................................................... 260"
].join("\n");

test("a blank query returns nothing", () => {
  const search = engine({ 1: "warm the baby" });

  assert.deepEqual(search.search("   "), []);
});

test("a result opens the page where the text is", () => {
  const search = engine({ 1: "warm the baby", 2: "check blood glucose" });

  assert.deepEqual(pagesOf(search.search("glucose")), [2]);
});

test("search ignores case and surrounding spaces", () => {
  const search = engine({ 1: "warm the baby", 2: "check blood glucose" });

  assert.deepEqual(pagesOf(search.search("  GLUCOSE ")), [2]);
});

test("a phrase wrapped over two lines is found", () => {
  const search = engine({ 9: "consider exchange\ntransfusion if the level stays high" });

  assert.deepEqual(pagesOf(search.search("exchange transfusion")), [9]);
});

test("the snippet shows the text around the match", () => {
  const search = engine({ 9: "consider exchange\ntransfusion if the level stays high" });

  const [result] = search.search("exchange transfusion");

  assert.match(result.snippet, /consider exchange transfusion if the level/);
});

test("the page discussing the term most comes first", () => {
  const search = engine({
    2: "risk factors include sepsis",
    40: "sepsis: signs of sepsis, work-up for sepsis, treatment of sepsis"
  });

  assert.deepEqual(pagesOf(search.search("sepsis")), [40, 2]);
});

test("equally relevant pages keep document order", () => {
  const search = engine({ 3: "apnea definition", 5: "apnea, and apnea again", 7: "apnea monitoring" });

  assert.deepEqual(pagesOf(search.search("apnea")), [5, 3, 7]);
});

test("the limit keeps the most relevant pages, not the earliest ones", () => {
  const pages = {};
  for (let page = 1; page <= 60; page++) pages[page] = "see also jaundice";
  pages[61] = "jaundice: assessment of jaundice, treatment of jaundice";

  const results = engine(pages).search("jaundice", 50);

  assert.equal(results.length, 50);
  assert.equal(results[0].pdfPage, 61);
});

test("the book's contents pages are never returned", () => {
  const search = engine({
    3: contentsPage,
    85: "84\nHypoglycemia\nIntroduction:\nLow blood glucose is common in the newborn"
  });

  assert.deepEqual(pagesOf(search.search("hypoglycemia")), [85]);
});

test("a page that only quotes a few dotted numbers is still searchable", () => {
  const form = "Name ........ 1\nfluid plan for hypoglycemia\nSigned ........ 2";

  assert.deepEqual(pagesOf(engine({ 90: form }).search("hypoglycemia")), [90]);
});

test("a matching topic comes first, at its own page", () => {
  const search = engine(
    {
      34: "hypoglycemia, hypoglycemia and again hypoglycemia",
      85: "84\nHypoglycemia\nIntroduction:"
    },
    topic("Hypoglycemia Protocol", 85, ["Hypoglycemia"])
  );

  const results = search.search("hypoglycemia");

  assert.deepEqual(pagesOf(results), [85, 34]);
  assert.equal(results[0].title, "Hypoglycemia Protocol");
});

test("a topic is found by keyword even when the page does not spell it", () => {
  const search = engine(
    { 22: "21\nEarly Essential Newborn Care:\nThis is an evidence-based WHO policy" },
    topic("Early Essential Newborn Care (EENC)", 22, ["EENC"])
  );

  assert.deepEqual(pagesOf(search.search("eenc")), [22]);
});

test("a topic is found by the heading printed in the book", () => {
  const search = engine(
    {
      228: "227\nNeonatal Hypertension\n- Hypertension is defined as greater than the 95th percentile",
      300: "neonatal hypertension, neonatal hypertension, neonatal hypertension"
    },
    topic("Hypertension in Neonatal Population", 228, [], "Neonatal Hypertension")
  );

  const results = search.search("neonatal hypertension");

  assert.deepEqual(pagesOf(results), [228, 300]);
  assert.equal(results[0].title, "Hypertension in Neonatal Population");
});

test("every page is listed only once", () => {
  const search = engine(
    { 74: "73\nNeonatal Jaundice\njaundice in the first day", 80: "prolonged jaundice" },
    topic("Neonatal Jaundice", 74, ["Jaundice"]),
    topic("Phototherapy", 74, ["Jaundice treatment"])
  );

  const pages = pagesOf(search.search("jaundice"));

  assert.deepEqual(pages, [...new Set(pages)]);
  assert.deepEqual([...pages].sort((a, b) => a - b), [74, 80]);
});
