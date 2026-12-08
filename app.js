let protocolsData = [];
let searchEngine = null;
let currentPage = 1;
const totalPages = 420;
let currentCategory = "All";

// Every page is drawn from the book's PDF with PDF.js.
const BOOK_PDF = "protocol.pdf?book=29471ee7";
const NIGHT_KEY = "neonatal_night";
const SWIPE_DISTANCE = 72; // CSS pixels a finger must travel sideways to turn the page
const MAX_CANVAS_PIXELS = 2600; // widest bitmap we draw, to keep memory in check
let drawnPage = 0; // the page the canvas really shows
let nightMode = false;
let pdfCanvas = null;

document.addEventListener("DOMContentLoaded", async () => {
  pdfCanvas = document.getElementById("pdf-page-canvas");
  setupTabs();
  setupViewer();
  renderEmergencyCards();
  updatePageControls();
  loadBook().catch(() => {}); // start reading the book now so the first page opens quickly
  await loadData();
  renderCategoryChips();
  renderProtocols(document.getElementById("protocol-search-input").value.trim());
});

function setupTabs() {
  const tabs = [
    { btn: "tab-btn-protocols", screen: "screen-protocols" },
    { btn: "tab-btn-emergency", screen: "screen-emergency" },
    { btn: "tab-btn-pdf", screen: "screen-pdf" }
  ];

  tabs.forEach(t => {
    document.getElementById(t.btn).addEventListener("click", () => {
      tabs.forEach(x => {
        document.getElementById(x.btn).classList.remove("active");
        document.getElementById(x.screen).classList.remove("active");
      });
      document.getElementById(t.btn).classList.add("active");
      document.getElementById(t.screen).classList.add("active");
      if (t.btn === "tab-btn-pdf" && drawnPage !== currentPage) drawPage(currentPage);
    });
  });

  // Search input event
  const searchInput = document.getElementById("protocol-search-input");
  const clearBtn = document.getElementById("clear-search-btn");

  searchInput.addEventListener("input", (e) => {
    const val = e.target.value.trim();
    clearBtn.style.display = val ? "block" : "none";
    renderProtocols(val);
  });

  clearBtn.addEventListener("click", () => {
    searchInput.value = "";
    clearBtn.style.display = "none";
    renderProtocols("");
  });

  // PDF controls
  document.getElementById("pdf-prev-btn").addEventListener("click", () => {
    if (currentPage > 1) {
      openPdfPage(currentPage - 1);
    }
  });

  document.getElementById("pdf-next-btn").addEventListener("click", () => {
    if (currentPage < totalPages) {
      openPdfPage(currentPage + 1);
    }
  });

  document.getElementById("pdf-jump-btn").addEventListener("click", () => {
    const target = prompt(`Enter PDF Page Number (1 to ${totalPages}):`, currentPage);
    if (target) {
      const p = parseInt(target, 10);
      if (!isNaN(p) && p >= 1 && p <= totalPages) {
        openPdfPage(p);
      }
    }
  });
}

async function fetchJson(file, fallback) {
  try {
    const res = await fetch(file);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    console.error(`Failed to load ${file}`, e);
    return fallback;
  }
}

async function loadData() {
  const [sections, pagesText] = await Promise.all([
    fetchJson("protocols.json", []),
    fetchJson("pages_text.json", {})
  ]);
  protocolsData = sections;
  searchEngine = ProtocolSearch.createSearchEngine(sections, pagesText);
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderCategoryChips() {
  const categories = ["All", "Labor Ward", "Normal Nursery", "NICU", "Respiratory", "Cardiovascular", "GI & Nutrition", "Neurology", "Nursing"];
  const container = document.getElementById("category-chips");
  container.innerHTML = "";

  categories.forEach(cat => {
    const btn = document.createElement("button");
    btn.className = `chip-btn ${cat === currentCategory ? 'active' : ''}`;
    btn.innerText = cat;
    btn.addEventListener("click", () => {
      currentCategory = cat;
      renderCategoryChips();
      renderProtocols(document.getElementById("protocol-search-input").value.trim());
    });
    container.appendChild(btn);
  });
}

function renderProtocols(searchQuery = "") {
  const container = document.getElementById("protocols-content-list");
  container.innerHTML = "";

  if (searchQuery) {
    renderSearchResults(container, searchQuery);
    return;
  }

  // Filter sections by category
  let list = protocolsData;
  if (currentCategory !== "All") {
    list = protocolsData.filter(s => s.category.toLowerCase().includes(currentCategory.toLowerCase()) || s.title.toLowerCase().includes(currentCategory.toLowerCase()));
  }

  list.forEach(sec => {
    const card = document.createElement("div");
    card.className = "section-card";

    let topicsHtml = "";
    sec.topics.forEach(t => {
      topicsHtml += `
        <div class="topic-item" data-page="${t.page}">
          <span class="topic-title">• ${t.title}</span>
          <span class="topic-page-link">PDF p.${t.page}</span>
        </div>
      `;
    });

    card.innerHTML = `
      <div class="sec-header">
        <div>
          <div class="sec-meta" style="color:#059669; font-weight:700;">${sec.category.toUpperCase()}</div>
          <div class="sec-title">${sec.title}</div>
          <div class="sec-meta">PDF Pages ${sec.pageStart} – ${sec.pageEnd} • ${sec.topics.length} Topics</div>
        </div>
        <button class="page-badge btn-read-sec">Read Section</button>
      </div>
      <div class="topic-list">
        ${topicsHtml}
      </div>
    `;

    card.querySelector(".btn-read-sec").addEventListener("click", () => openPdfPage(sec.pageStart));
    card.querySelectorAll(".topic-item").forEach(item => {
      item.addEventListener("click", () => {
        const p = parseInt(item.getAttribute("data-page"), 10);
        openPdfPage(p);
      });
    });

    container.appendChild(card);
  });
}

// Each result opens the page the engine returned: the page where that text is printed.
function renderSearchResults(container, searchQuery) {
  if (!searchEngine) {
    container.appendChild(element("div", "search-note", "Loading the protocol text..."));
    return;
  }

  const matches = searchEngine.search(searchQuery);

  if (matches.length === 0) {
    container.appendChild(element("div", "search-note", `No protocol matches found for "${searchQuery}". Try searching for RDS, Sepsis, Cooling...`));
    return;
  }

  container.appendChild(element("div", "search-count", `Search Results (${matches.length} matches)`));

  matches.forEach(m => {
    const info = element("div", "search-result-info");
    info.appendChild(element("div", "sec-title", m.title));
    info.appendChild(element("div", "sec-meta", `${m.sectionName} • ${m.snippet}`));

    const header = element("div", "sec-header");
    header.appendChild(info);
    header.appendChild(element("button", "page-badge", `PDF p.${m.pdfPage}`));

    const card = element("div", "section-card search-result");
    card.appendChild(header);
    card.addEventListener("click", () => openPdfPage(m.pdfPage));
    container.appendChild(card);
  });
}

function openPdfPage(pageNum) {
  currentPage = Math.max(1, Math.min(totalPages, pageNum));
  updatePageControls();

  // Switch to PDF tab
  document.querySelectorAll(".nav-pill").forEach(b => b.classList.remove("active"));
  document.querySelectorAll(".screen-view").forEach(s => s.classList.remove("active"));
  document.getElementById("tab-btn-pdf").classList.add("active");
  document.getElementById("screen-pdf").classList.add("active");

  drawPage(currentPage);
}

function updatePageControls() {
  document.getElementById("pdf-page-indicator").innerText = `PDF Page ${currentPage} of ${totalPages}`;
  document.getElementById("pdf-prev-btn").disabled = currentPage <= 1;
  document.getElementById("pdf-next-btn").disabled = currentPage >= totalPages;
}

// --- The book: PDF.js is loaded on demand and the whole PDF is read once ---

let bookPromise = null;
function loadBook() {
  if (!bookPromise) {
    bookPromise = (async () => {
      const pdfjs = await import("./lib/pdf.min.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("./lib/pdf.worker.min.mjs", document.baseURI).href;
      const response = await fetch(BOOK_PDF);
      if (!response.ok) throw new Error(`the book could not be downloaded (${response.status})`);
      const data = new Uint8Array(await response.arrayBuffer());
      const book = await pdfjs.getDocument({ data, isEvalSupported: false }).promise;
      if (book.numPages !== totalPages) throw new Error(`the book has ${book.numPages} pages, expected ${totalPages}`);
      return book;
    })();
    bookPromise.catch(() => { bookPromise = null; }); // so the retry button starts again
  }
  return bookPromise;
}

// --- Drawing a page ---

let renderToken = 0; // only the newest request may change the screen
let renderTask = null;

function showPageError(message) {
  document.getElementById("pdf-error-text").textContent = message;
  document.getElementById("pdf-error").classList.add("show");
  document.getElementById("pdf-spinner").style.display = "none";
}

async function drawPage(pageNum) {
  const token = ++renderToken;
  if (renderTask) renderTask.cancel();
  const container = document.getElementById("pdf-image-container");
  const spinner = document.getElementById("pdf-spinner");
  document.getElementById("pdf-error").classList.remove("show");
  spinner.style.display = "block";
  try {
    const book = await loadBook();
    if (token !== renderToken) return;
    const page = await book.getPage(pageNum);
    if (token !== renderToken) return;

    // The page is shown whole, so size the bitmap for the box it fits in; twice the screen's
    // resolution keeps pinch-zoom sharp.
    const base = page.getViewport({ scale: 1 });
    const boxWidth = container.clientWidth || window.innerWidth;
    const boxHeight = container.clientHeight || window.innerHeight;
    const shownWidth = Math.min(boxWidth, boxHeight * base.width / base.height);
    const pixelWidth = Math.min(Math.round(shownWidth * (window.devicePixelRatio || 1) * 2), MAX_CANVAS_PIXELS);
    const viewport = page.getViewport({ scale: pixelWidth / base.width });

    // Draw off-screen and swap when finished, so the screen never shows a half-drawn or blank page.
    const next = document.createElement("canvas");
    next.id = pdfCanvas.id;
    next.className = pdfCanvas.className;
    next.setAttribute("role", "img");
    next.setAttribute("aria-label", `Protocol page ${pageNum}`);
    next.width = Math.floor(viewport.width);
    next.height = Math.floor(viewport.height);
    renderTask = page.render({ canvasContext: next.getContext("2d"), viewport });
    await renderTask.promise;
    page.cleanup();
    if (token !== renderToken) return;

    pdfCanvas.replaceWith(next);
    pdfCanvas = next;
    drawnPage = pageNum;
    container.scrollTop = 0;
    spinner.style.display = "none";
  } catch (err) {
    if ((err && err.name === "RenderingCancelledException") || token !== renderToken) return;
    console.error("Could not draw page", pageNum, err);
    showPageError(navigator.onLine === false
      ? "The page could not be loaded. Check your connection and try again."
      : "The page could not be drawn. Try again.");
  }
}

// --- Swipe, night mode, keys ---

function setupViewer() {
  const container = document.getElementById("pdf-image-container");

  document.getElementById("pdf-retry-btn").addEventListener("click", () => drawPage(currentPage));

  // Swipe sideways to turn the page. Pinch-zoom keeps working: while the page is zoomed in,
  // a sideways drag moves around the page instead of turning it.
  let touchStart = null;
  const zoomedIn = () => Boolean(window.visualViewport) && window.visualViewport.scale > 1.01;
  container.addEventListener("touchstart", event => {
    touchStart = event.touches.length === 1
      ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
      : null; // a second finger means pinching
  }, { passive: true });
  // A sideways drag is ours: taking it from the browser also stops it from being read as the "go back" gesture.
  container.addEventListener("touchmove", event => {
    if (!touchStart || event.touches.length !== 1 || zoomedIn() || !event.cancelable) return;
    const dx = event.touches[0].clientX - touchStart.x;
    const dy = event.touches[0].clientY - touchStart.y;
    if (Math.abs(dx) > 10 && Math.abs(dx) >= 2 * Math.abs(dy)) event.preventDefault();
  }, { passive: false });
  container.addEventListener("touchcancel", () => { touchStart = null; }, { passive: true });
  container.addEventListener("touchend", event => {
    const start = touchStart;
    touchStart = null;
    if (!start || event.touches.length > 0 || zoomedIn()) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.x;
    const dy = end.clientY - start.y;
    if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < 2 * Math.abs(dy)) return; // too short, or mostly vertical
    const target = currentPage + (dx < 0 ? 1 : -1);
    if (target >= 1 && target <= totalPages) openPdfPage(target);
  }, { passive: true });

  document.addEventListener("keydown", event => {
    if (!document.getElementById("screen-pdf").classList.contains("active")) return;
    if (event.target instanceof HTMLInputElement) return;
    const target = currentPage + (event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0);
    if (target !== currentPage && target >= 1 && target <= totalPages) openPdfPage(target);
  });

  // Night mode
  const nightBtn = document.getElementById("night-btn");
  try { nightMode = localStorage.getItem(NIGHT_KEY) === "1"; } catch (e) { nightMode = false; }
  const applyNight = () => {
    document.body.classList.toggle("night-view", nightMode);
    nightBtn.setAttribute("aria-pressed", String(nightMode));
    nightBtn.title = nightMode ? "Turn night mode off" : "Night mode";
  };
  applyNight();
  nightBtn.addEventListener("click", () => {
    nightMode = !nightMode;
    try { localStorage.setItem(NIGHT_KEY, nightMode ? "1" : "0"); } catch (e) { /* private mode: keep it for this visit only */ }
    applyNight();
  });
}

function renderEmergencyCards() {
  const container = document.getElementById("emergency-cards-list");
  container.innerHTML = "";

  EMERGENCY_CARDS.forEach(e => {
    const jumpBtn = element("button", "btn-pdf-jump", `PDF p.${e.page}`);
    jumpBtn.addEventListener("click", () => openPdfPage(e.page));

    const title = element("div", "emergency-title");
    title.appendChild(element("span", "", e.title));
    title.appendChild(jumpBtn);

    const card = element("div", `emergency-card ${e.border}`);
    card.appendChild(title);
    card.appendChild(element("div", "emergency-text", e.text));
    container.appendChild(card);
  });
}
