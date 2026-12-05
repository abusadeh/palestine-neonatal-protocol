"use strict";

/**
 * Finds the pages of the protocol that cover a query.
 *
 * Every page number returned comes from the PDF text itself: a text result is the page the
 * words are printed on, and a topic result is the page showing that topic's heading. The page
 * numbers printed in the book's own table of contents are out of date, so those contents pages
 * are never offered as results.
 */
(function (root) {
  const DEFAULT_LIMIT = 50;
  const SNIPPET_BEFORE = 40;
  const SNIPPET_AFTER = 60;
  const MIN_CONTENTS_ENTRIES = 3;
  const WHITESPACE = /\s+/g;

  /** A contents entry: a title, a dot leader, then the page number the book claims. */
  const CONTENTS_ENTRY = /[.…]{3,}\s*\d{1,3}\s*$/;

  /** True for a page of the book's table of contents: a list of titles with dot leaders and page numbers. */
  function isContentsPage(pageText) {
    return pageText.split(/\r\n|\r|\n/).filter(line => CONTENTS_ENTRY.test(line)).length >= MIN_CONTENTS_ENTRIES;
  }

  function countOccurrences(text, q) {
    let count = 0;
    let index = text.indexOf(q);
    while (index >= 0) {
      count++;
      index = text.indexOf(q, index + q.length);
    }
    return count;
  }

  function snippet(page, q) {
    const index = Math.max(page.lowerText.indexOf(q), 0);
    const start = Math.max(index - SNIPPET_BEFORE, 0);
    const end = Math.min(index + q.length + SNIPPET_AFTER, page.text.length);
    return `...${page.text.substring(start, end)}...`;
  }

  function names(topic, q) {
    return topic.title.toLowerCase().includes(q) ||
      (topic.heading || "").toLowerCase().includes(q) ||
      (topic.keywords || []).some(keyword => keyword.toLowerCase().includes(q));
  }

  /**
   * @param sections the protocol index (protocols.json).
   * @param pagesText PDF page number (1-based, as shown in the viewer) to the text of that page (pages_text.json).
   */
  function createSearchEngine(sections, pagesText) {
    // Searchable pages in document order, each as one line so a phrase the PDF wraps is still found.
    const pages = Object.entries(pagesText)
      .filter(([, text]) => !isContentsPage(text))
      .map(([number, text]) => {
        const line = text.replace(WHITESPACE, " ").trim();
        return { number: Number(number), text: line, lowerText: line.toLowerCase() };
      })
      .sort((a, b) => a.number - b.number);

    function search(query, limit = DEFAULT_LIMIT) {
      const q = query.trim().replace(WHITESPACE, " ").toLowerCase();
      if (!q) return [];

      const topicPages = new Set();
      const topicMatches = [];
      sections.forEach(section => {
        section.topics.filter(topic => names(topic, q)).forEach(topic => {
          if (topicPages.has(topic.page)) return;
          topicPages.add(topic.page);
          topicMatches.push({
            title: topic.title,
            sectionName: section.title,
            pdfPage: topic.page,
            snippet: `Topic Protocol • Page ${topic.page}`
          });
        });
      });

      // The page that discusses the query most comes first; ties stay in document order.
      const textMatches = pages
        .filter(page => !topicPages.has(page.number))
        .map(page => ({ page, occurrences: countOccurrences(page.lowerText, q) }))
        .filter(({ occurrences }) => occurrences > 0)
        .sort((a, b) => b.occurrences - a.occurrences || a.page.number - b.page.number)
        .map(({ page }) => ({
          title: `Protocol Content Page ${page.number}`,
          sectionName: "Full Text Result",
          pdfPage: page.number,
          snippet: snippet(page, q)
        }));

      return topicMatches.concat(textMatches).slice(0, limit);
    }

    return { search };
  }

  const api = { createSearchEngine, isContentsPage, DEFAULT_LIMIT };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ProtocolSearch = api;
})(typeof self !== "undefined" ? self : this);
