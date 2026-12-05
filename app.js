let protocolsData = [];
let searchEngine = null;
let currentPage = 1;
const totalPages = 420;
let currentCategory = "All";

document.addEventListener("DOMContentLoaded", async () => {
  setupTabs();
  renderEmergencyCards();
  updatePdfView();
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
  updatePdfView();

  // Switch to PDF tab
  document.querySelectorAll(".nav-pill").forEach(b => b.classList.remove("active"));
  document.querySelectorAll(".screen-view").forEach(s => s.classList.remove("active"));
  document.getElementById("tab-btn-pdf").classList.add("active");
  document.getElementById("screen-pdf").classList.add("active");
}

function updatePdfView() {
  document.getElementById("pdf-page-indicator").innerText = `PDF Page ${currentPage} of ${totalPages}`;
  document.getElementById("pdf-page-img").src = `pages/page_${currentPage - 1}.webp`;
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
