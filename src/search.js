// Pikahaku (Spotlight / Ctrl+K): oppitunnit, ydinkäsitteet, teoria, kaavat, kirjat ja kertaus
import { state } from "./state.js";
import { escapeHtml } from "./utils.js";
import { getCourseData } from "./schedule.js";

let searchIndex = [];
let indexBuilt = false;
let indexBuildingPromise = null;
let activeFilter = "all"; // "all" | "matematiikka" | "fysiikka" | "materiaali"
let selectedIndex = 0;
let currentResults = [];
let callbacks = {};

/**
 * Muuntaa HTML/LaTeX-tekstin siistiksi hakutekstiksi
 */
function stripHtmlAndFormatMath(raw) {
  if (!raw) return "";
  return String(raw)
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\\text\{([^}]*)\}/g, "$1")
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "($1)/($2)")
    .replace(/\\cdot/g, "·")
    .replace(/\\times/g, "×")
    .replace(/\\approx/g, "≈")
    .replace(/\\Omega/g, "Ω")
    .replace(/\\pi/g, "π")
    .replace(/\\alpha/g, "α")
    .replace(/\\beta/g, "β")
    .replace(/\\gamma/g, "γ")
    .replace(/\\lambda/g, "λ")
    .replace(/\\Delta/g, "Δ")
    .replace(/\$\$/g, " ")
    .replace(/\$/g, "")
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Rakentaa hakuindeksin kaikista kursseista, kirjoista ja kertaustehtävistä
 */
async function ensureSearchIndex() {
  if (indexBuilt) return searchIndex;
  if (indexBuildingPromise) return indexBuildingPromise;

  indexBuildingPromise = (async () => {
    const items = [];
    const courses = state.courses || [];

    // Ladataan kaikki puuttuvat kurssit rinnakkain
    const courseDatas = await Promise.all(
      courses.map(async (c) => {
        try {
          const data = await getCourseData(c.code);
          return { meta: c, data };
        } catch (err) {
          console.warn(`Hakuindeksointi ohitti kurssin ${c.code}:`, err);
          return null;
        }
      })
    );

    courseDatas.forEach((entry) => {
      if (!entry || !entry.data) return;
      const { meta, data } = entry;
      const subject = meta.subject || (meta.code.startsWith("FY") ? "fysiikka" : "matematiikka");
      const grade = meta.grade || "7";
      const courseIcon = subject === "fysiikka" ? "⚡" : "📐";

      (data.lessons || []).forEach((lesson) => {
        const title = lesson.title || lesson.topic || `Oppitunti #${lesson.lesson}`;
        const summary = stripHtmlAndFormatMath(lesson.summary || lesson.content || "");
        const keyConcepts = Array.isArray(lesson.keyConcepts)
          ? lesson.keyConcepts.join(" · ")
          : stripHtmlAndFormatMath(lesson.keyConcepts || "");
        const theoryText = stripHtmlAndFormatMath(
          [
            lesson.theory,
            lesson.extendedTheory,
            lesson.deepDive?.title,
            lesson.deepDive?.content
          ]
            .filter(Boolean)
            .join(" ")
        );

        items.push({
          kind: "lesson",
          category: subject,
          courseCode: meta.code,
          courseTitle: meta.title,
          grade,
          icon: courseIcon,
          lessonNumber: lesson.lesson,
          title,
          subtitle: `${meta.code}: ${meta.title} · Oppitunti #${lesson.lesson}`,
          titleLower: `${meta.code} ${meta.title} ${title}`.toLowerCase(),
          conceptsLower: `${summary} ${keyConcepts}`.toLowerCase(),
          bodyLower: theoryText.toLowerCase(),
          snippetSource: [summary, keyConcepts, theoryText].filter(Boolean).join(" — "),
          hash: `#/${meta.code}/${lesson.lesson}`
        });
      });
    });

    // Lisätään oppikirjat
    (state.books || []).forEach((b) => {
      items.push({
        kind: "book",
        category: "materiaali",
        courseCode: `${b.grade}. lk`,
        grade: b.grade,
        icon: "📚",
        bookObj: b,
        title: `${b.part}: ${b.title}`,
        subtitle: `Oppikirja · ${b.grade}. luokka`,
        titleLower: `${b.part} ${b.title} kirja oppikirja`.toLowerCase(),
        conceptsLower: `${(b.courses || []).join(" ")}`.toLowerCase(),
        bodyLower: `${b.description || ""}`.toLowerCase(),
        snippetSource: b.description || "",
        hash: "#/kirjat"
      });
    });

    // Lisätään kertaustehtävät
    (state.revisions || []).forEach((r) => {
      const remText = (r.reminders || []).join(" ");
      items.push({
        kind: "revision",
        category: "materiaali",
        courseCode: r.code,
        grade: r.grade,
        icon: "📝",
        revCode: r.code,
        title: `Kertaus: ${r.code} ${r.title}`,
        subtitle: `Kertaustehtävät & malliratkaisut · ${r.grade}. lk`,
        titleLower: `kertaus ${r.code} ${r.title}`.toLowerCase(),
        conceptsLower: remText.toLowerCase(),
        bodyLower: "",
        snippetSource: remText,
        hash: `#/kertaus/${r.code}`
      });
    });

    searchIndex = items;
    indexBuilt = true;
    return searchIndex;
  })();

  return indexBuildingPromise;
}

function buildSnippet(source, terms) {
  if (!source) return "";
  if (!terms.length) return escapeHtml(source.slice(0, 140)) + (source.length > 140 ? "…" : "");

  const lower = source.toLowerCase();
  let firstHit = -1;
  for (const t of terms) {
    const idx = lower.indexOf(t);
    if (idx !== -1 && (firstHit === -1 || idx < firstHit)) {
      firstHit = idx;
    }
  }

  let start = Math.max(0, firstHit - 45);
  let end = Math.min(source.length, start + 145);
  if (firstHit === -1) {
    start = 0;
    end = Math.min(source.length, 130);
  }

  let slice = (start > 0 ? "…" : "") + source.slice(start, end) + (end < source.length ? "…" : "");
  return highlightTerms(slice, terms);
}

function highlightTerms(text, terms) {
  let safe = escapeHtml(text);
  const validTerms = terms.filter((t) => t.length >= 2).sort((a, b) => b.length - a.length);
  if (!validTerms.length) return safe;

  const escapedPattern = validTerms.map((t) => escapeHtml(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const regex = new RegExp(`(${escapedPattern})`, "gi");
  return safe.replace(regex, "<mark>$1</mark>");
}

function scoreItem(item, terms, rawQueryLower) {
  // Jokaisen hakusanan on löydyttävä jostakin kohtaa tietuetta
  for (const term of terms) {
    const inTitle = item.titleLower.includes(term);
    const inConcepts = item.conceptsLower.includes(term);
    const inBody = item.bodyLower.includes(term);
    if (!inTitle && !inConcepts && !inBody) return -1;
  }

  let score = 0;
  if (item.titleLower.includes(rawQueryLower)) score += 140;
  terms.forEach((term) => {
    if (item.titleLower.includes(term)) score += 60;
    if (item.conceptsLower.includes(term)) score += 30;
    if (item.bodyLower.includes(term)) score += 12;
  });
  if (item.kind === "lesson") score += 5;
  return score;
}

function runSearch() {
  const input = document.querySelector("#spotlight-input");
  const resultsEl = document.querySelector("#spotlight-results");
  const countEl = document.querySelector("#spotlight-count");
  if (!input || !resultsEl) return;

  const rawQuery = input.value.trim();
  const queryLower = rawQuery.toLowerCase();
  const terms = queryLower.split(/\s+/).filter(Boolean);

  const pool = activeFilter === "all"
    ? searchIndex
    : searchIndex.filter((item) => item.category === activeFilter);

  if (!terms.length) {
    // Näytetään pikavinkkejä ja aktiivisen/suosikkikurssin tunteja kun kenttä on tyhjä
    currentResults = pool.slice(0, 12);
    selectedIndex = 0;
    if (countEl) {
      countEl.textContent = `${pool.length} kohdetta indeksoitu · kirjoita hakusana`;
    }
    renderResults(resultsEl, []);
    return;
  }

  const scored = [];
  for (const item of pool) {
    const s = scoreItem(item, terms, queryLower);
    if (s > 0) scored.push({ item, score: s });
  }
  scored.sort((a, b) => b.score - a.score);

  currentResults = scored.slice(0, 24).map((x) => x.item);
  selectedIndex = 0;

  if (countEl) {
    countEl.textContent = `${scored.length} ${scored.length === 1 ? "osuma" : "osumaa"}`;
  }
  renderResults(resultsEl, terms);
}

function renderResults(container, terms) {
  if (!currentResults.length) {
    container.innerHTML = `
      <div class="spotlight-empty">
        <div class="spotlight-empty-icon">🔍</div>
        <p>Ei osumia haulla. Kokeile toista käsitettä, kaavaa tai kurssikoodia (esim. <code>Ohmin laki</code>, <code>pyramidi</code>, <code>MA_81</code>).</p>
      </div>
    `;
    return;
  }

  container.innerHTML = currentResults
    .map((item, idx) => {
      const isSelected = idx === selectedIndex;
      const gradeClass = item.grade ? `grade-${item.grade}` : "grade-other";
      const snippetHtml = buildSnippet(item.snippetSource, terms);

      return `
        <button type="button" class="spotlight-result-item ${isSelected ? "is-selected" : ""}" data-result-idx="${idx}" role="option" aria-selected="${isSelected ? "true" : "false"}">
          <div class="spotlight-result-top">
            <span class="spotlight-result-badge ${gradeClass}">${item.icon} ${escapeHtml(item.courseCode)}</span>
            <span class="spotlight-result-meta">${escapeHtml(item.subtitle)}</span>
          </div>
          <div class="spotlight-result-title">${highlightTerms(item.title, terms)}</div>
          ${snippetHtml ? `<div class="spotlight-result-snippet">${snippetHtml}</div>` : ""}
        </button>
      `;
    })
    .join("");

  container.querySelectorAll(".spotlight-result-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.resultIdx, 10);
      activateResult(idx);
    });
    btn.addEventListener("mousemove", () => {
      const idx = parseInt(btn.dataset.resultIdx, 10);
      if (idx !== selectedIndex) {
        selectedIndex = idx;
        updateSelectedHighlight();
      }
    });
  });
}

function updateSelectedHighlight() {
  const resultsEl = document.querySelector("#spotlight-results");
  if (!resultsEl) return;
  resultsEl.querySelectorAll(".spotlight-result-item").forEach((el, idx) => {
    const active = idx === selectedIndex;
    el.classList.toggle("is-selected", active);
    el.setAttribute("aria-selected", active ? "true" : "false");
    if (active) {
      el.scrollIntoView({ block: "nearest" });
    }
  });
}

function activateResult(idx) {
  const item = currentResults[idx];
  if (!item) return;

  closeSpotlightSearch();

  if (item.kind === "lesson" && callbacks.navigateTo) {
    callbacks.navigateTo(item.courseCode, item.lessonNumber);
  } else if (item.kind === "book" && callbacks.openBook) {
    callbacks.openBook(item.bookObj);
  } else if (item.kind === "revision") {
    window.location.hash = item.hash;
  } else {
    window.location.hash = item.hash;
  }
}

export async function openSpotlightSearch() {
  const modal = document.querySelector("#spotlight-modal");
  const input = document.querySelector("#spotlight-input");
  const resultsEl = document.querySelector("#spotlight-results");
  if (!modal || !input) return;

  modal.hidden = false;
  document.body.classList.add("spotlight-open");
  setTimeout(() => {
    input.focus();
    input.select();
  }, 20);

  if (!indexBuilt && resultsEl) {
    resultsEl.innerHTML = '<div class="spotlight-loading">⏳ Ladataan ja indeksoidaan kaikkien kurssien oppitunteja ja kaavoja…</div>';
  }

  await ensureSearchIndex();
  runSearch();
}

export function closeSpotlightSearch() {
  const modal = document.querySelector("#spotlight-modal");
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  document.body.classList.remove("spotlight-open");

  const input = document.querySelector("#spotlight-input");
  const clearBtn = document.querySelector("#spotlight-clear-btn");
  const resultsEl = document.querySelector("#spotlight-results");
  const countEl = document.querySelector("#spotlight-count");
  if (input) input.value = "";
  if (clearBtn) clearBtn.hidden = true;
  activeFilter = "all";
  selectedIndex = 0;
  currentResults = [];
  document.querySelectorAll(".spotlight-filter-pill").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.searchFilter === "all");
  });
  if (resultsEl) resultsEl.innerHTML = "";
  if (countEl) countEl.textContent = "";
}

export function isSpotlightOpen() {
  const modal = document.querySelector("#spotlight-modal");
  return Boolean(modal && !modal.hidden);
}

export function initSpotlightSearch(cb = {}) {
  callbacks = cb;

  const headerBtn = document.querySelector("#header-search-btn");
  const modal = document.querySelector("#spotlight-modal");
  const backdrop = document.querySelector("#spotlight-backdrop");
  const closeBtn = document.querySelector("#spotlight-close-btn");
  const input = document.querySelector("#spotlight-input");
  const clearBtn = document.querySelector("#spotlight-clear-btn");
  const filterBtns = document.querySelectorAll(".spotlight-filter-pill");

  if (headerBtn) {
    headerBtn.addEventListener("click", openSpotlightSearch);
  }
  if (backdrop) {
    backdrop.addEventListener("click", closeSpotlightSearch);
  }
  if (closeBtn) {
    closeBtn.addEventListener("click", closeSpotlightSearch);
  }

  if (clearBtn && input) {
    clearBtn.addEventListener("click", () => {
      input.value = "";
      input.focus();
      runSearch();
    });
  }

  if (input) {
    input.addEventListener("input", () => {
      if (clearBtn) clearBtn.hidden = input.value.length === 0;
      runSearch();
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (currentResults.length > 0) {
          selectedIndex = (selectedIndex + 1) % currentResults.length;
          updateSelectedHighlight();
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (currentResults.length > 0) {
          selectedIndex = (selectedIndex - 1 + currentResults.length) % currentResults.length;
          updateSelectedHighlight();
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        activateResult(selectedIndex);
      } else if (e.key === "Escape") {
        e.preventDefault();
        closeSpotlightSearch();
      }
    });
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFilter = btn.dataset.searchFilter || "all";
      filterBtns.forEach((b) => b.classList.toggle("active", b === btn));
      runSearch();
      if (input) input.focus();
    });
  });

  // Globaali pikanäppäin: Ctrl+K tai Cmd+K
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (isSpotlightOpen()) {
        closeSpotlightSearch();
      } else {
        openSpotlightSearch();
      }
    } else if (e.key === "Escape" && isSpotlightOpen()) {
      e.preventDefault();
      closeSpotlightSearch();
    }
  });

  if (modal && modal.hasAttribute("hidden") === false) {
    modal.hidden = true;
  }
}
