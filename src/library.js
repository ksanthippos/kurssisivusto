// Oppikirja-, kertaustehtävä- ja infonäkymät sekä PDF-esikatselut
import { state } from "./state.js";
import { escapeHtml, highlightCard } from "./utils.js";

// --------------------------------------------------------------------------
// 1. AVOIN MATEMATIIKKA -KIRJANÄKYMÄ
// --------------------------------------------------------------------------

export function renderSingleBookCard(b) {
  return `
    <div class="book-card grade-${b.grade}" id="book-card-${b.id}">
      <div class="book-card-header">
        <span class="book-grade-badge grade-${b.grade}">${b.grade}. luokka</span>
        <span class="book-pages">${b.pages ? `~${b.pages} sivua` : "PDF"}</span>
      </div>
      <div class="book-part">${escapeHtml(b.part)}</div>
      <h3 class="book-title">${escapeHtml(b.title)}</h3>
      <p class="book-description">${escapeHtml(b.description)}</p>

      <div class="book-tags">
        ${(b.courses || []).map((c) => `<span class="book-course-tag">Kurssi ${c}</span>`).join("")}
        <span class="book-course-tag">CC BY 3.0</span>
      </div>

      <div class="book-actions">
        <button type="button" class="book-read-btn" data-book-id="${b.id}">
          Lue selaimessa 📖
        </button>
        <a href="${encodeURI(b.file)}" target="_blank" rel="noopener noreferrer" class="book-download-link" title="Avaa PDF">
          Lataa ↗
        </a>
      </div>
    </div>
  `;
}

export function renderBooks() {
  const booksGrid = document.querySelector("#books-grid");
  const booksQuickNav = document.querySelector("#books-quick-nav");
  const booksFilterPills = document.querySelectorAll("#books-filter-pills .filter-pill");
  if (!booksGrid) return;

  const filter = state.activeBooksFilter;
  const filtered = filter === "all" ? state.books : state.books.filter((b) => b.grade === filter);

  if (booksFilterPills) {
    booksFilterPills.forEach((p) => p.classList.toggle("active", p.dataset.filter === filter));
  }

  document.querySelectorAll("#mobile-books-filters .filter-pill").forEach((p) => {
    p.classList.toggle("active", p.dataset.filter === filter);
  });

  if (booksQuickNav) {
    booksQuickNav.innerHTML = state.books
      .map(
        (b) => `
        <button type="button" class="lesson-nav-btn ${b.grade === filter ? "active" : ""}" data-book-id="${b.id}">
          <span class="num grade-${b.grade}">${b.grade}. lk</span>
          <span class="title">${escapeHtml(b.title)}</span>
        </button>
      `
      )
      .join("");

    booksQuickNav.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const book = state.books.find((b) => b.id === btn.dataset.bookId);
        if (book) openBookViewer(book);
      });
    });
  }

  if (filter === "all") {
    const grades = [
      { key: "7", label: "🟢 7. luokan kirjat" },
      { key: "8", label: "🔵 8. luokan kirjat" },
      { key: "9", label: "🟣 9. luokan kirjat" }
    ];
    booksGrid.innerHTML = grades
      .map((g) => {
        const gradeBooks = state.books.filter((b) => b.grade === g.key);
        return `
          <div class="books-grade-section" id="books-grade-section-${g.key}">
            <div class="books-grade-section-title" data-toggle-grade-section="${g.key}" role="button" tabindex="0" title="Klikkaa avataksesi tai sulkeaksesi ${g.key}. luokan kirjat">
              <span>${g.label} (${gradeBooks.length})</span>
              <span class="section-chevron" aria-hidden="true">▾</span>
            </div>
            <div class="books-grade-cards-grid">
              ${gradeBooks.map((b) => renderSingleBookCard(b)).join("")}
            </div>
          </div>
        `;
      })
      .join("");

    booksGrid.querySelectorAll("[data-toggle-grade-section]").forEach((hdr) => {
      hdr.addEventListener("click", () => {
        const section = hdr.closest(".books-grade-section");
        if (section) section.classList.toggle("is-collapsed");
      });
      hdr.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          const section = hdr.closest(".books-grade-section");
          if (section) section.classList.toggle("is-collapsed");
        }
      });
    });
  } else {
    booksGrid.innerHTML = filtered.map((b) => renderSingleBookCard(b)).join("");
  }

  booksGrid.querySelectorAll(".book-read-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const book = state.books.find((b) => b.id === btn.dataset.bookId);
      if (book) openBookViewer(book);
    });
  });
}

export function openBookViewer(book) {
  const booksPdfViewer = document.querySelector("#books-pdf-viewer");
  const booksViewerTitle = document.querySelector("#books-viewer-title");
  const booksViewerExternalLink = document.querySelector("#books-viewer-external-link");
  const booksPdfFrame = document.querySelector("#books-pdf-frame");
  if (!booksPdfViewer || !booksPdfFrame) return;

  if (booksViewerTitle) booksViewerTitle.textContent = `${book.grade}. lk ${book.part}: ${book.title}`;
  if (booksViewerExternalLink) booksViewerExternalLink.href = encodeURI(book.file);
  booksPdfFrame.src = encodeURI(book.file);
  booksPdfViewer.hidden = false;

  booksPdfViewer.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function closeBookViewer() {
  const booksPdfViewer = document.querySelector("#books-pdf-viewer");
  const booksPdfFrame = document.querySelector("#books-pdf-frame");
  if (!booksPdfViewer || !booksPdfFrame) return;
  booksPdfViewer.hidden = true;
  booksPdfFrame.src = "";
}

// --------------------------------------------------------------------------
// 2. KERTAUSTEHTÄVÄNÄKYMÄ
// --------------------------------------------------------------------------

export function renderRevisions() {
  const revisionCardsList = document.querySelector("#revision-cards-list");
  const revisionQuickNav = document.querySelector("#revision-quick-nav");
  const revisionFilterPills = document.querySelectorAll("#revision-filter-pills .filter-pill");
  if (!revisionCardsList) return;

  const filter = state.activeRevisionFilter;
  const filtered = filter === "all" ? state.revisions : state.revisions.filter((r) => r.grade === filter);

  if (revisionFilterPills) {
    revisionFilterPills.forEach((p) => p.classList.toggle("active", p.dataset.filter === filter));
  }

  document.querySelectorAll("#mobile-revision-filters .filter-pill").forEach((p) => {
    p.classList.toggle("active", p.dataset.filter === filter);
  });

  if (revisionQuickNav) {
    revisionQuickNav.innerHTML = state.revisions
      .map(
        (r) => `
        <button type="button" class="lesson-nav-btn ${r.grade === filter ? "active" : ""}" data-course="${r.code}">
          <span class="num grade-${r.grade}">${r.code}</span>
          <span class="title">${escapeHtml(r.title)}</span>
        </button>
      `
      )
      .join("");

    revisionQuickNav.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        let card = document.querySelector(`#rev-card-${btn.dataset.course}`);
        if (!card) {
          const rev = state.revisions.find((r) => r.code === btn.dataset.course);
          if (rev) {
            state.activeRevisionFilter = rev.grade || "all";
            renderRevisions();
            card = document.querySelector(`#rev-card-${btn.dataset.course}`);
          }
        }
        if (card) {
          card.scrollIntoView({ behavior: "smooth", block: "start" });
          highlightCard(card);
        }
      });
    });
  }

  revisionCardsList.innerHTML = filtered
    .map((r) => {
      const remindersHtml =
        r.reminders && r.reminders.length
          ? `
          <div class="reminder-box">
            <h4>💡 Muistilista kokeeseen:</h4>
            <ul>
              ${r.reminders.map((rem) => `<li>${escapeHtml(rem)}</li>`).join("")}
            </ul>
          </div>
        `
          : "";

      const setsHtml =
        r.sets && r.sets.length
          ? `
          <div class="revision-sets-grid">
            ${r.sets
              .map(
                (s) => `
                <div class="revision-set-box">
                  <h4 class="revision-set-title">${escapeHtml(s.title)}</h4>
                  <p class="revision-set-desc">${escapeHtml(s.description || "")}</p>
                  <div class="revision-set-btns">
                    <button type="button" class="rev-btn rev-btn-tasks" data-title="${r.code}: ${escapeHtml(s.title)}" data-pdf="${encodeURI(s.taskPdf)}">
                      📝 Tehtävät (PDF)
                    </button>
                    ${
                      s.solutionPdf
                        ? `
                      <button type="button" class="rev-btn rev-btn-solutions" data-title="${r.code}: Malliratkaisut" data-pdf="${encodeURI(s.solutionPdf)}">
                        ✅ Ratkaisut (PDF)
                      </button>
                    `
                        : ""
                    }
                  </div>
                </div>
              `
              )
              .join("")}
          </div>
        `
          : `
          <p class="revision-empty-note">
            Kertaustehtävien ja malliratkaisujen PDF-tiedostoja valmistellaan kurssille ${r.code}. Kertaa yllä olevat muistisäännöt!
          </p>
        `;

      return `
        <div class="revision-card grade-${r.grade}" id="rev-card-${r.code}">
          <div class="revision-card-header">
            <div>
              <span class="revision-course-badge grade-${r.grade}">${r.grade}. luokka · ${r.subject}</span>
              <h3 class="revision-course-title">${r.code}: ${escapeHtml(r.title)}</h3>
            </div>
            <a href="#/${r.code}/1" class="context-pill-link">
              Siirry kurssin oppitunteihin →
            </a>
          </div>

          ${remindersHtml}
          ${setsHtml}
        </div>
      `;
    })
    .join("");

  revisionCardsList.querySelectorAll(".rev-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      openRevisionViewer(btn.dataset.title, btn.dataset.pdf);
    });
  });
}

export function openRevisionViewer(title, pdfUrl) {
  const revisionPdfViewer = document.querySelector("#revision-pdf-viewer");
  const revisionViewerTitle = document.querySelector("#revision-viewer-title");
  const revisionViewerExternalLink = document.querySelector("#revision-viewer-external-link");
  const revisionPdfFrame = document.querySelector("#revision-pdf-frame");
  if (!revisionPdfViewer || !revisionPdfFrame) return;

  if (revisionViewerTitle) revisionViewerTitle.textContent = title;
  if (revisionViewerExternalLink) revisionViewerExternalLink.href = pdfUrl;
  revisionPdfFrame.src = pdfUrl;
  revisionPdfViewer.hidden = false;

  revisionPdfViewer.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function closeRevisionViewer() {
  const revisionPdfViewer = document.querySelector("#revision-pdf-viewer");
  const revisionPdfFrame = document.querySelector("#revision-pdf-frame");
  if (!revisionPdfViewer || !revisionPdfFrame) return;
  revisionPdfViewer.hidden = true;
  revisionPdfFrame.src = "";
}

// --------------------------------------------------------------------------
// 3. ARVIOINTI- JA INFONÄKYMÄ (HYVÄ TIETÄÄ)
// --------------------------------------------------------------------------

export function openInfoPdfViewer(title, pdfUrl, tag = "Dokumentti") {
  const infoPdfViewer = document.querySelector("#info-pdf-viewer");
  const infoViewerTitle = document.querySelector("#info-viewer-title");
  const infoViewerTag = document.querySelector("#info-viewer-tag");
  const infoViewerExternalLink = document.querySelector("#info-viewer-external-link");
  const infoPdfFrame = document.querySelector("#info-pdf-frame");
  if (!infoPdfViewer || !infoPdfFrame) return;

  if (infoViewerTitle) infoViewerTitle.textContent = title;
  if (infoViewerTag) infoViewerTag.textContent = tag;
  if (infoViewerExternalLink) infoViewerExternalLink.href = pdfUrl;
  infoPdfFrame.src = pdfUrl;
  infoPdfViewer.hidden = false;
  infoPdfViewer.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function closeInfoPdfViewer() {
  const infoPdfViewer = document.querySelector("#info-pdf-viewer");
  const infoPdfFrame = document.querySelector("#info-pdf-frame");
  if (!infoPdfViewer) return;
  infoPdfViewer.hidden = true;
  if (infoPdfFrame) infoPdfFrame.src = "";
}

export function renderInfo() {
  const infoSectionsContainer = document.querySelector("#info-sections-container");
  const infoMainTitle = document.querySelector("#info-main-title");
  const infoSubtitle = document.querySelector("#info-subtitle");
  if (!infoSectionsContainer || !state.info) return;

  if (infoMainTitle && state.info.title) {
    infoMainTitle.textContent = state.info.title;
  }
  if (infoSubtitle && state.info.subtitle) {
    infoSubtitle.textContent = `${state.info.subtitle} · ${state.info.period || ""}`;
  }

  let docsHtml = "";
  if (Array.isArray(state.info.documents) && state.info.documents.length > 0) {
    docsHtml = `
      <div class="info-card" id="info-dokumentit">
        <div class="info-card-header">
          <h3 class="info-card-heading">📄 Dokumentit ja oppaat</h3>
          <span class="info-badge">PDF-materiaalit</span>
        </div>
        <p class="info-intro-text">
          Tästä löydät koulun viralliset arviointitiedotteet ja opinto-oppaat. Voit avata dokumentit suoraan selaimeen esikatseluun tai avata ne omalle välilehdelle.
        </p>
        <div class="lesson-task-sheets-container" style="margin-top: 14px;">
          ${state.info.documents
            .map(
              (doc) => `
                <div class="task-sheet-box">
                  <div class="task-sheet-info">
                    <div class="task-sheet-badge-group">
                      <span class="task-badge task-sheet-badge">${escapeHtml(doc.badge || "PDF")}</span>
                      <h4 class="task-sheet-title">${escapeHtml(doc.title)}</h4>
                    </div>
                    ${doc.description ? `<p class="task-sheet-desc">${escapeHtml(doc.description)}</p>` : ""}
                  </div>
                  <div class="task-sheet-btns">
                    <button type="button" class="rev-btn rev-btn-tasks info-doc-open-btn" data-url="${escapeHtml(doc.pdf)}" data-title="${escapeHtml(doc.title)}" data-badge="${escapeHtml(doc.badge || 'Dokumentti')}">
                      Avaa esikatselu (PDF) 📄
                    </button>
                    <a href="${escapeHtml(doc.pdf)}" target="_blank" rel="noopener noreferrer" class="rev-btn rev-btn-preview" style="text-decoration: none;">
                      Avaa erilliseen välilehteen ↗
                    </a>
                  </div>
                </div>
              `
            )
            .join("")}
        </div>
      </div>
    `;
  }

  const sectionsHtml = (state.info.sections || [])
    .map((sec) => {
      if (sec.categories) {
        return `
          <div class="info-card info-valinnaiset-card" id="info-${sec.id}">
            <div class="info-card-header">
              <h3 class="info-card-heading">${escapeHtml(sec.heading)}</h3>
              ${sec.badge ? `<span class="info-badge">${escapeHtml(sec.badge)}</span>` : ""}
            </div>
            ${sec.intro ? `<p class="info-intro-text">${escapeHtml(sec.intro)}</p>` : ""}
            ${sec.note ? `
              <div class="info-callout-box">
                <span class="info-callout-icon" aria-hidden="true">💡</span>
                <p class="info-callout-text">${escapeHtml(sec.note)}</p>
              </div>
            ` : ""}

            <div class="valinnaiset-categories-list">
              ${sec.categories
                .map(
                  (cat) => `
                    <div class="valinnaiset-category-group">
                      <h4 class="valinnaiset-category-title">
                        <span class="valinnaiset-cat-icon">${cat.icon || "📌"}</span> ${escapeHtml(cat.name)}
                      </h4>
                      <div class="valinnaiset-courses-grid">
                        ${(cat.courses || [])
                          .map(
                            (c) => `
                              <div class="valinnais-course-item">
                                <div class="valinnais-course-top">
                                  <span class="valinnais-course-code">${escapeHtml(c.code)}</span>
                                  <strong class="valinnais-course-name">${escapeHtml(c.title)}</strong>
                                </div>
                                <p class="valinnais-course-desc">${escapeHtml(c.desc)}</p>
                              </div>
                            `
                          )
                          .join("")}
                      </div>
                    </div>
                  `
                )
                .join("")}
            </div>
          </div>
        `;
      }

      return `
        <div class="info-card" id="info-${sec.id}">
          <div class="info-card-header">
            <h3 class="info-card-heading">${escapeHtml(sec.heading)}</h3>
            ${sec.badge ? `<span class="info-badge">${escapeHtml(sec.badge)}</span>` : ""}
          </div>
          <ul class="info-list">
            ${(sec.points || []).map((pt) => `<li>${escapeHtml(pt)}</li>`).join("")}
          </ul>
        </div>
      `;
    })
    .join("");

  infoSectionsContainer.innerHTML = docsHtml + sectionsHtml;

  infoSectionsContainer.querySelectorAll(".info-doc-open-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      openInfoPdfViewer(btn.dataset.title, btn.dataset.url, btn.dataset.badge || "Dokumentti");
    });
  });
}
