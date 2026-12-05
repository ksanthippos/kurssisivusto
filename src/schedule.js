// Lukujärjestys, ryhmien aikataulut sekä sijaisen ohjeistus ja tuntigeneraattori
import { state } from "./state.js";
import {
  escapeHtml,
  showToast,
  formatDate,
  getWeekNumber,
  formatDisplayDate,
  formatShortDate,
  formatEmailDate,
  formatDateRange,
  getTimetableReferenceDate,
  getDateForWeekday,
  minutesFromStart,
  minutesBetween,
  getDatesBetween
} from "./utils.js";

export function getLessonDate(lessonNumber, schedule) {
  if (!schedule || !schedule.startDate || !schedule.endDate || !Array.isArray(schedule.weekdays)) return null;
  const startDate = new Date(`${schedule.startDate}T12:00:00`);
  const endDate = new Date(`${schedule.endDate}T12:00:00`);
  let current = new Date(startDate);
  let lessonsFound = 0;

  while (current <= endDate) {
    const isoDate = formatDate(current);
    if (schedule.weekdays.includes(current.getDay())) {
      const isException = (schedule.exceptions || []).some((item) => item.date === isoDate);
      const isContinuation = (schedule.continuations || schedule.jatkotunnit || []).some((item) => item.date === isoDate);
      if (!isException && !isContinuation) {
        lessonsFound++;
        if (lessonsFound === lessonNumber) {
          return isoDate;
        }
      }
    }
    current.setDate(current.getDate() + 1);
  }
  return null;
}

export function getLessonNumberForDate(schedule, targetDate = new Date()) {
  if (!schedule || !schedule.startDate || !schedule.endDate || !Array.isArray(schedule.weekdays)) {
    return { lesson: 1, exact: false, date: null, isContinuation: false };
  }
  const startDate = new Date(`${schedule.startDate}T12:00:00`);
  const endDate = new Date(`${schedule.endDate}T12:00:00`);
  let current = new Date(startDate);
  let lessonsFound = 0;
  const lessons = [];

  while (current <= endDate) {
    const isoDate = formatDate(current);
    if (schedule.weekdays.includes(current.getDay())) {
      const isException = (schedule.exceptions || []).some((item) => item.date === isoDate);
      const isContinuation = (schedule.continuations || schedule.jatkotunnit || []).some((item) => item.date === isoDate);
      if (!isException && !isContinuation) {
        lessonsFound++;
        lessons.push({ lesson: lessonsFound, date: isoDate, isContinuation: false });
      } else if (isContinuation) {
        lessons.push({ lesson: Math.max(1, lessonsFound), date: isoDate, isContinuation: true });
      }
    }
    current.setDate(current.getDate() + 1);
  }

  const targetIso = formatDate(targetDate);
  const exact = lessons.find((l) => l.date === targetIso);
  if (exact) {
    return { lesson: exact.lesson, exact: true, date: exact.date, isContinuation: exact.isContinuation };
  }

  const upcoming = lessons.find((l) => l.date > targetIso);
  if (upcoming) {
    return { lesson: upcoming.lesson, exact: false, date: upcoming.date, isContinuation: upcoming.isContinuation };
  }

  if (lessons.length > 0) {
    const last = lessons[lessons.length - 1];
    return { lesson: last.lesson, exact: false, date: last.date, isContinuation: last.isContinuation };
  }

  return { lesson: 1, exact: false, date: null, isContinuation: false };
}

export function getAutoLessonForCourse(courseCode) {
  if (!courseCode || !state.schedules) return null;
  const upper = courseCode.toUpperCase();
  const courseSched = state.schedules[upper];
  if (!courseSched || !courseSched.groups) return null;

  const groupKeys = Object.keys(courseSched.groups);
  if (groupKeys.length === 0) return null;

  let targetGroup = groupKeys.find((gk) => state.favorites.includes(gk));
  if (!targetGroup && groupKeys.length === 1) {
    targetGroup = groupKeys[0];
  }
  if (!targetGroup) {
    targetGroup = groupKeys[0];
  }

  const groupSched = courseSched.groups[targetGroup];
  if (!groupSched) return null;

  const dateResult = getLessonNumberForDate(groupSched, new Date());
  return {
    groupCode: targetGroup,
    lesson: dateResult.lesson,
    date: dateResult.date,
    exact: dateResult.exact,
    isContinuation: dateResult.isContinuation
  };
}

// Kurssidatan lataus välimuistilla
export async function getCourseData(courseCode) {
  const code = courseCode.toUpperCase();
  if (state._courseDataMap[code]) {
    return state._courseDataMap[code];
  }
  const res = await fetch(`src/data/courses/${code.toLowerCase()}.json`);
  if (!res.ok) {
    throw new Error(`Kurssin ${code} lataaminen epäonnistui.`);
  }
  const data = await res.json();
  state._courseDataMap[code] = data;
  return data;
}

// --------------------------------------------------------------------------
// 1. LUKUJÄRJESTYS
// --------------------------------------------------------------------------

export function renderTimetableGrid(container) {
  if (!container || !state.timetable) {
    if (container) container.innerHTML = '<div class="empty">Lukujärjestystä ei löytynyt.</div>';
    return;
  }

  const dayNames = {
    maanantai: "Maanantai",
    tiistai: "Tiistai",
    keskiviikko: "Keskiviikko",
    torstai: "Torstai",
    perjantai: "Perjantai"
  };

  const days = Object.entries(state.timetable.paivat || {});
  const referenceMonday = getTimetableReferenceDate();

  container.innerHTML = `
    <p class="schedule-period">
      ${escapeHtml(state.timetable.jakso)}. jakso ·
      vko ${getWeekNumber(referenceMonday)} ·
      ${formatShortDate(referenceMonday)}–${formatShortDate(
        getDateForWeekday(referenceMonday, "perjantai")
      )}
    </p>

    <div class="schedule-grid">
      ${days.map(([key, day]) => {
        const date = getDateForWeekday(referenceMonday, key);
        const isToday = formatDate(date) === formatDate(new Date());

        return `
          <article class="schedule-day ${isToday ? "is-today" : ""}">
            <header class="schedule-day-header">
              <h3>${dayNames[key] || escapeHtml(key)} ${formatShortDate(date)}${isToday ? " · Tänään" : ""}</h3>
            </header>

            <div class="schedule-events">
              <div class="schedule-timeline">
                ${(day.tapahtumat || []).map(renderScheduleEvent).join("")}
              </div>
            </div>
          </article>
        `;
      }).join("")}
    </div>
  `;
}

export function renderTimetable() {
  const scheduleContent = document.querySelector("#schedule-content");
  renderTimetableGrid(scheduleContent);
}

export function getGradeClassFromGroup(code) {
  if (!code) return "";
  const match = code.match(/[A-Za-z]+_(\d)/) || code.match(/(\d)/);
  if (!match) return "";
  const d = match[1];
  if (d === "7") return "grade-7";
  if (d === "8") return "grade-8";
  if (d === "9") return "grade-9";
  return "grade-other";
}

export function renderScheduleEvent(event) {
  const top = minutesFromStart(event.alku);
  const height = minutesBetween(event.alku, event.loppu);

  if (event.tyyppi === "valvonta") {
    const location = event.paikka || "Valvonta";
    return `
      <div class="schedule-event supervision" style="--event-top: ${top}px; --event-height: ${height}px;" title="Valvonta (${event.alku}–${event.loppu}): ${escapeHtml(location)}">
        <div class="schedule-event-content">
          <strong>${escapeHtml(location)}</strong>
        </div>
      </div>
    `;
  }

  if (event.tyyppi === "kotiryhma") {
    return `
      <div class="schedule-event homeroom" style="--event-top: ${top}px; --event-height: ${height}px;" title="Kotiryhmä (${event.alku}–${event.loppu})">
        <div class="schedule-time">${event.alku}–${event.loppu}</div>
        <div class="schedule-event-content">
          <strong>${escapeHtml(event.ryhma || "Kotiryhmätunti")}</strong>
          <span>Kotiryhmä</span>
        </div>
      </div>
    `;
  }

  const groupCode = event.ryhma || "";
  const gradeClass = getGradeClassFromGroup(groupCode);
  return `
    <a href="#/aikataulu/${encodeURIComponent(groupCode)}" class="schedule-event ${gradeClass}" style="--event-top: ${top}px; --event-height: ${height}px;" title="Avaa ryhmän ${escapeHtml(groupCode)} aikataulu">
      <div class="schedule-time">${event.alku}–${event.loppu}</div>
      <div class="schedule-event-content">
        <strong>${escapeHtml(groupCode)}</strong>
        <span>${escapeHtml(event.tila || "")}</span>
      </div>
    </a>
  `;
}

// --------------------------------------------------------------------------
// 2. RYHMIEN AIKATAULUT (AIKATAULU-NÄKYMÄ)
// --------------------------------------------------------------------------

export function getAllScheduleGroups() {
  if (!state.schedules) return [];
  const groups = [];
  Object.entries(state.schedules).forEach(([courseCode, courseSched]) => {
    Object.keys(courseSched.groups || {}).forEach((groupCode) => {
      groups.push({
        courseCode,
        groupCode,
        schedule: courseSched.groups[groupCode]
      });
    });
  });
  groups.sort((a, b) => a.groupCode.localeCompare(b.groupCode));
  return groups;
}

export function renderAikatauluGroupPills(groups) {
  const aikatauluGroupPills = document.querySelector("#aikataulu-group-pills");
  const sidebarAikatauluGroupPills = document.querySelector("#sidebar-aikataulu-group-pills");

  const pillHtml = groups
    .map((g) => {
      const isActive = g.groupCode === state.activeScheduleGroup;
      return `
        <button type="button" class="aikataulu-group-btn ${isActive ? "active" : ""}" data-group="${escapeHtml(g.groupCode)}">
          ${escapeHtml(g.groupCode)}
        </button>
      `;
    })
    .join("");

  if (aikatauluGroupPills) {
    aikatauluGroupPills.innerHTML = pillHtml;
    aikatauluGroupPills.querySelectorAll(".aikataulu-group-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectScheduleGroup(btn.dataset.group);
      });
    });
  }

  if (sidebarAikatauluGroupPills) {
    sidebarAikatauluGroupPills.innerHTML = pillHtml;
    sidebarAikatauluGroupPills.querySelectorAll(".aikataulu-group-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectScheduleGroup(btn.dataset.group);
      });
    });
  }
}

export function updateCurrentGroupFavoriteButton() {
  const btn = document.querySelector("#fav-btn-current-group");
  const starLabel = document.querySelector("#fav-group-star-label");
  if (!btn) return;
  const currentGroup = state.activeScheduleGroup;
  if (!currentGroup) {
    btn.hidden = true;
    return;
  }
  btn.hidden = false;
  const isFav = state.favorites.includes(currentGroup);
  btn.classList.toggle("is-favorite", isFav);
  btn.setAttribute("aria-pressed", isFav ? "true" : "false");
  const starIcon = btn.querySelector(".star-icon");
  if (starIcon) starIcon.textContent = isFav ? "★" : "☆";
  if (starLabel) {
    starLabel.textContent = isFav ? "Suosikeissa" : "Lisää suosikkeihin";
  }
  btn.title = isFav ? "Poista suosikeista" : "Lisää suosikkeihin";
}

export async function selectScheduleGroup(groupCode) {
  state.activeScheduleGroup = groupCode;
  window.location.hash = `#/aikataulu/${groupCode}`;
  await renderAikataulu();
}

export function calculateGroupScheduleEvents(courseData, schedule) {
  if (!schedule || !schedule.startDate || !schedule.endDate || !Array.isArray(schedule.weekdays)) {
    return [];
  }
  const lessons = courseData?.lessons || [];
  const exceptions = schedule.exceptions || [];
  const continuations = schedule.continuations || schedule.jatkotunnit || [];
  const removals = schedule.removals || [];

  const startDate = new Date(`${schedule.startDate}T12:00:00`);
  const endDate = new Date(`${schedule.endDate}T12:00:00`);
  let current = new Date(startDate);

  let normalLessonCount = 0;
  let lastNormalLesson = null;
  let continuationCountForLastLesson = 0;

  const events = [];

  while (current <= endDate) {
    const isoDate = formatDate(current);
    if (schedule.weekdays.includes(current.getDay())) {
      const exception = exceptions.find((ex) => ex.date === isoDate);
      const continuation = continuations.find((c) => c.date === isoDate);

      if (exception) {
        events.push({
          type: "exception",
          date: isoDate,
          exception,
          lesson: null,
          continuation: null
        });
      } else if (continuation) {
        continuationCountForLastLesson++;
        const index = continuationCountForLastLesson;
        const baseTitle = lastNormalLesson
          ? (lastNormalLesson.topic || lastNormalLesson.title || `Oppitunti #${lastNormalLesson.lesson}`)
          : "Oppitunti";
        const titleSuffix = index > 1 ? ` – jatkotunti ${index}` : ` – jatkotunti`;
        const title = continuation.title || `${baseTitle}${titleSuffix}`;
        const label = index > 1 ? `Jatkotunti ${index}` : `Jatkotunti`;

        events.push({
          type: "continuation",
          date: isoDate,
          continuation: {
            ...continuation,
            title,
            label,
            index
          },
          continuedLesson: lastNormalLesson,
          lesson: null,
          exception: null
        });
      } else {
        normalLessonCount++;
        let removal = removals.find((r) => Number(r.lesson) === normalLessonCount);
        while (removal) {
          const skippedLesson = lessons.find((l) => l.lesson === normalLessonCount) || null;
          events.push({
            type: "removal",
            date: isoDate,
            removal,
            lesson: skippedLesson,
            exception: null,
            continuation: null
          });
          normalLessonCount++;
          removal = removals.find((r) => Number(r.lesson) === normalLessonCount);
        }
        const lesson = lessons.find((l) => l.lesson === normalLessonCount) || null;
        if (lesson) {
          lastNormalLesson = lesson;
          continuationCountForLastLesson = 0;
          events.push({
            type: "lesson",
            date: isoDate,
            lesson,
            exception: null,
            continuation: null
          });
        }
      }
    }
    current.setDate(current.getDate() + 1);
  }

  exceptions.forEach((ex) => {
    if (!events.some((ev) => ev.date === ex.date && ev.type === "exception")) {
      events.push({
        type: "exception",
        date: ex.date,
        exception: ex,
        lesson: null,
        continuation: null
      });
    }
  });

  continuations.forEach((c) => {
    if (!events.some((ev) => ev.date === c.date && ev.type === "continuation")) {
      const priorLessons = events.filter((ev) => ev.type === "lesson" && ev.date < c.date);
      const continuedLesson = priorLessons.length ? priorLessons[priorLessons.length - 1].lesson : null;
      const sameConts = events.filter(
        (ev) => ev.type === "continuation" && ev.continuedLesson === continuedLesson && ev.date < c.date
      );
      const index = sameConts.length + 1;
      const baseTitle = continuedLesson ? (continuedLesson.topic || continuedLesson.title) : "Oppitunti";
      const titleSuffix = index > 1 ? ` – jatkotunti ${index}` : ` – jatkotunti`;
      const title = c.title || `${baseTitle}${titleSuffix}`;
      const label = index > 1 ? `Jatkotunti ${index}` : `Jatkotunti`;

      events.push({
        type: "continuation",
        date: c.date,
        continuation: { ...c, title, label, index },
        continuedLesson,
        lesson: null,
        exception: null
      });
    }
  });

  events.sort((a, b) => {
    const dateCmp = a.date.localeCompare(b.date);
    if (dateCmp !== 0) return dateCmp;
    if (a.type === "removal" && b.type !== "removal") return -1;
    if (a.type !== "removal" && b.type === "removal") return 1;
    return 0;
  });
  return events;
}

export async function renderAikataulu() {
  const aikatauluLessonsList = document.querySelector("#aikataulu-lessons-list");
  const groups = getAllScheduleGroups();
  if (!groups.length) {
    if (aikatauluLessonsList) {
      aikatauluLessonsList.innerHTML = '<div class="empty">Ei aktiivisia opetusryhmiä tässä jaksossa.</div>';
    }
    return;
  }

  const favGroups = groups.filter((g) => state.favorites.includes(g.groupCode));

  if (!state.activeScheduleGroup) {
    if (favGroups.length > 0) {
      const pref = favGroups.find((g) => g.groupCode === state.defaultScheduleGroup);
      state.activeScheduleGroup = pref ? pref.groupCode : favGroups[0].groupCode;
    }
  } else if (!groups.some((g) => g.groupCode === state.activeScheduleGroup)) {
    if (favGroups.length > 0) {
      const pref = favGroups.find((g) => g.groupCode === state.defaultScheduleGroup);
      state.activeScheduleGroup = pref ? pref.groupCode : favGroups[0].groupCode;
    } else {
      state.activeScheduleGroup = null;
    }
  }

  renderAikatauluGroupPills(groups);
  updateCurrentGroupFavoriteButton();

  if (!state.activeScheduleGroup) {
    if (aikatauluLessonsList) {
      aikatauluLessonsList.innerHTML = `
        <div class="aikataulu-unselected-box">
          <div style="font-size: 2.5rem; margin-bottom: 12px;" aria-hidden="true">👥</div>
          <h3 style="font-size: 1.25rem; font-weight: 800; margin: 0 0 8px 0; color: var(--color-heading);">Valitse opetusryhmä</h3>
          <p style="font-size: 0.92rem; color: var(--color-text-muted); max-width: 440px; margin: 0 auto 16px auto; line-height: 1.5;">
            Valitse ryhmä yläpuolelta nähdäksesi sen tuntiaikataulun, päivämäärät ja tehtävät.
          </p>
          <p style="font-size: 0.82rem; color: var(--color-text-muted); margin: 0;">
            💡 <em>Vinkki: Voit lisätä oman ryhmäsi suosikkeihin tähdellä (☆), jolloin ryhmänäkymä avaa ja keskittää sen automaattisesti!</em>
          </p>
        </div>
      `;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  const currentGroupObj = groups.find((g) => g.groupCode === state.activeScheduleGroup);
  if (!currentGroupObj) return;

  const { courseCode, schedule } = currentGroupObj;

  if (aikatauluLessonsList) {
    aikatauluLessonsList.innerHTML = '<div class="empty">Ladataan ryhmän tuntiaikataulua…</div>';
  }

  try {
    const courseData = await getCourseData(courseCode);
    const events = calculateGroupScheduleEvents(courseData, schedule);

    if (!events.length) {
      if (aikatauluLessonsList) {
        aikatauluLessonsList.innerHTML = '<div class="empty">Tälle ryhmälle ei löytynyt aikataulutettuja oppitunteja.</div>';
      }
      return;
    }

    aikatauluLessonsList.innerHTML = events
      .map((event) => {
        if (event.type === "removal") {
          const skippedNum = event.removal?.lesson ?? event.lesson?.lesson ?? "";
          const skippedTitle = event.lesson ? (event.lesson.topic || event.lesson.title || "") : (event.removal?.title || "");
          const reason = event.removal?.description || "Aihe jätetään väliin aikataulusyistä.";
          return `
            <article class="lesson-card removal-card">
              <div class="lesson-header">
                <div>
                  <p class="lesson-number removal-number">⚠️ HUOM! · Aihe ohitettu</p>
                  <h3 class="lesson-card-title">${skippedNum ? `Oppitunti #${escapeHtml(String(skippedNum))}` : "Oppitunti"}${skippedTitle ? `: ${escapeHtml(skippedTitle)}` : ""}</h3>
                  <p class="lesson-card-body-text">${escapeHtml(reason)}</p>
                </div>
              </div>
            </article>
          `;
        }

        if (event.type === "exception") {
          return `
            <article class="lesson-card exception-card" data-date="${event.date}">
              <div class="lesson-header">
                <div>
                  <p class="lesson-number">Poikkeusohjelmaa</p>
                  <p class="lesson-date">${formatDisplayDate(event.date)}</p>
                  <div class="exception-box">
                    <strong>${escapeHtml(event.exception.type)}</strong>
                  </div>
                  <p class="lesson-card-body-text">${escapeHtml(event.exception.description)}</p>
                </div>
              </div>
            </article>
          `;
        }

        if (event.type === "continuation") {
          const cont = event.continuation;
          let continuationTasksHtml = "";
          if (cont.tasks) {
            let content = "";
            if (Array.isArray(cont.tasks)) {
              content = `<ul class="continuation-tasks-list">${cont.tasks.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>`;
            } else if (typeof cont.tasks === "string" && cont.tasks.trim()) {
              content = `<p class="continuation-tasks-text">${escapeHtml(cont.tasks)}</p>`;
            }
            if (content) {
              continuationTasksHtml = `
                <div class="continuation-tasks-box">
                  <div class="continuation-tasks-header">
                    <span class="continuation-tasks-icon" aria-hidden="true">📋</span>
                    <h4 class="continuation-tasks-title">Tehtävät</h4>
                  </div>
                  ${content}
                </div>
              `;
            }
          }

          return `
            <article class="lesson-card continuation-card" data-date="${event.date}">
              <div class="lesson-header">
                <div class="lesson-card-header-row">
                  <div>
                    <p class="lesson-number continuation-number">🔁 ${escapeHtml(cont.label || "Jatkotunti")}</p>
                    <p class="lesson-date">${formatDisplayDate(event.date)}</p>
                  </div>
                  ${
                    event.continuedLesson
                      ? `
                        <a href="#/${courseCode}/${event.continuedLesson.lesson}" class="lesson-open-link-btn" title="Siirry oppitunnin #${event.continuedLesson.lesson} materiaaleihin">
                          <span>Oppitunnille #${event.continuedLesson.lesson}</span>
                          <span>→</span>
                        </a>
                      `
                      : ""
                  }
                </div>
                <h3 class="lesson-card-title">${escapeHtml(cont.title)}</h3>
              </div>

              ${
                event.continuedLesson
                  ? `
                    <div class="continuation-parent-note">
                      <span class="continuation-parent-icon" aria-hidden="true">ℹ️</span>
                      <span>Jatkoa oppitunnille #${event.continuedLesson.lesson}: <strong>${escapeHtml(event.continuedLesson.topic || event.continuedLesson.title)}</strong></span>
                    </div>
                  `
                  : ""
              }

              ${
                cont.description
                  ? `<div class="lesson-card-body-text continuation-description">${escapeHtml(cont.description)}</div>`
                  : ""
              }

              ${continuationTasksHtml}
            </article>
          `;
        }

        const lesson = event.lesson;
        const lessonNum = lesson.lesson;

        let tasksHtml = "";
        const taskDefs = [
          { key: "research", label: "Tutkimus", className: "research" },
          { key: "theory", label: "Työkirja", className: "theory" },
          { key: "warmup", label: "Yhteiset", className: "warmup" },
          { key: "blue", label: "Siniset", className: "blue" },
          { key: "red", label: "Punaiset", className: "red" }
        ];

        let rows = "";
        if (lesson.tasks && typeof lesson.tasks === "object") {
          rows = taskDefs
            .filter((def) => lesson.tasks[def.key] && lesson.tasks[def.key].trim() !== "")
            .map((def) => `
              <div class="task-card-row">
                <span class="task-badge ${def.className}">${def.label}</span>
                <span class="task-desc">${escapeHtml(lesson.tasks[def.key])}</span>
              </div>
            `)
            .join("");
        }

        let sheetsHtml = "";
        const sheets = Array.isArray(lesson.taskSheets) ? lesson.taskSheets : (lesson.taskSheets ? [lesson.taskSheets] : []);
        if (sheets.length > 0) {
          sheetsHtml = `
            <div class="lesson-task-sheets-container" style="margin-top: 8px;">
              ${sheets
                .map(
                  (sheet) => `
                    <div class="task-sheet-box">
                      <div class="task-sheet-info">
                        <div class="task-sheet-badge-group">
                          <span class="task-badge task-sheet-badge">${escapeHtml(sheet.badge || "Tehtävät")}</span>
                          <h4 class="task-sheet-title">${escapeHtml(sheet.title)}</h4>
                        </div>
                        ${sheet.description ? `<p class="task-sheet-desc">${escapeHtml(sheet.description)}</p>` : ""}
                      </div>
                      <div class="task-sheet-btns">
                        <a href="#/${courseCode}/${lessonNum}" class="rev-btn rev-btn-tasks aikataulu-task-lesson-link" title="Siirry oppitunnille #${lessonNum} avaamaan tehtävämoniste">
                          Avaa oppitunnilla 📄 →
                        </a>
                      </div>
                    </div>
                  `
                )
                .join("")}
              <p class="task-sheet-hint">💡 Tehtävämonisteen PDF-esikatselu avataan oppitunnin sivulta.</p>
            </div>
          `;
        }

        if (rows || sheetsHtml) {
          tasksHtml = `
            <div class="tasks" style="margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--color-border);">
              <h4 style="margin: 0 0 8px; font-size: 0.82rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--color-text-muted);">Oppitunnin tehtävät</h4>
              <div class="task-cards-grid">${rows}</div>
              ${sheetsHtml}
            </div>
          `;
        }

        return `
          <article class="lesson-card" data-date="${event.date}">
            <div class="lesson-header">
              <div class="lesson-card-header-row">
                <div>
                  <p class="lesson-number">Oppitunti #${lessonNum}</p>
                  <p class="lesson-date">${formatDisplayDate(event.date)}</p>
                </div>
                <a href="#/${courseCode}/${lessonNum}" class="lesson-open-link-btn" title="Siirry oppitunnin sivulle">
                  <span>Oppitunnille</span>
                  <span>→</span>
                </a>
              </div>
              <h3 class="lesson-card-title">${escapeHtml(lesson.topic || lesson.title)}</h3>
            </div>

            ${lesson.content ? `<div class="lesson-card-body-text">${lesson.content}</div>` : ""}

            ${tasksHtml}

            ${
              lesson.substituteNote
                ? `
                  <div class="substitute-box">
                    <strong>Sijaiselle</strong>
                    <p>${escapeHtml(lesson.substituteNote)}</p>
                  </div>
                `
                : ""
            }
          </article>
        `;
      })
      .join("");

    highlightCurrentLesson(true);
  } catch (err) {
    console.error("Aikataulun latausvirhe:", err);
    if (aikatauluLessonsList) {
      aikatauluLessonsList.innerHTML = `<div class="empty">Virhe ryhmän aikataulun lataamisessa: ${escapeHtml(err.message)}</div>`;
    }
  }
}

export function highlightCurrentLesson(scrollIntoView = true) {
  const today = formatDate(new Date());
  const cards = Array.from(document.querySelectorAll("#aikataulu-lessons-list .lesson-card"));
  if (!cards.length) return;

  cards.forEach((card) => card.classList.remove("current-lesson"));

  let currentCard = cards.find((card) => card.dataset.date >= today);
  if (!currentCard && cards.length > 0) {
    currentCard = cards[cards.length - 1];
  }

  if (currentCard) {
    currentCard.classList.add("current-lesson");
    if (scrollIntoView) {
      setTimeout(() => {
        currentCard.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 150);
    }
  }
}

// --------------------------------------------------------------------------
// 3. SIJAISEN MUISTILISTA
// --------------------------------------------------------------------------

export function renderSubstituteGuide() {
  const substituteContent = document.querySelector("#substitute-content");
  if (!substituteContent) return;

  substituteContent.innerHTML = `
    <div class="guide-content">
      <h3>Oppimateriaalit</h3>
      <p>Löydät esimerkiksi opettajan oppaat ja muun tarpeellisen seuraavasti:</p>
      <ul>
        <li><strong>Talon sisäiset sijaiset:</strong> Opehuone-Drive → Sijaiset JAETTU → Yläkoulu → RAUH</li>
        <li><strong>Talon ulkopuoliset sijaiset:</strong> Kirjaudu sijaisläppärillä → selaimella Google Drive → Minulle jaetut → Sijaiset JAETTU → Yläkoulu → RAUH</li>
      </ul>
      <p>Tuntien aiheet ilmoitetaan seuraavista lähteistä:</p>
      <ul>
        <li>Kurssisivusto (KS)</li>
        <li>Avoin matematiikka (AM), pdf-muodossa</li>
        <li>Oppikirja (esim. Kuutio X)</li>
        <li>Työkirja (vain fysiikassa, FYKE-kirjasarja)</li>
      </ul>
      <p>Kurssisivusto toimii ilman kirjautumista kaikilla laitteilla. Osoitteen löydät oppimateriaalikansiosta ja se on jaettu myös oppilaille.</p>

      <h3>Oppilaiden tuntitehtävät</h3>
      <p>Oppilaiden tuntitehtävissä on eri tyyppejä ja vaikeustasoja.</p>

      <h4>MATEMATIIKKA</h4>
      <ul class="task-levels">
        <li><span class="level-dot black"></span><strong>Yhteiset:</strong> Kaikille pakolliset aloitustehtävät</li>
        <li><span class="level-dot blue"></span><strong>Siniset:</strong> Arvosanan 8 tasoon tähtäävät tehtävät</li>
        <li><span class="level-dot red"></span><strong>Punaiset:</strong> Arvosanojen 9 ja 10 tasoon tähtäävät tehtävät</li>
      </ul>

      <h4>FYSIIKKA</h4>
      <ul class="task-levels">
        <li><span class="level-dot green"></span><strong>Tutkimus:</strong> Labratyöt (työkirjasta, jos sivunumero), simulaatiot ja demot</li>
        <li><span class="level-dot black"></span><strong>Työkirja:</strong> Harjoitustehtävät työkirjasta, loppupään tehtävät haastavampia</li>
      </ul>

      <h3>Tuntimerkinnät</h3>
      <p>Oppilaiden tuntimerkinnät kirjataan <strong>paperisiin oppilaslistoihin</strong>.</p>
      <p>Merkitse:</p>
      <ul>
        <li>ketkä ovat pois tunnilta</li>
        <li>ketkä ovat myöhässä</li>
        <li>muut olennaiset tuntimerkinnät</li>
      </ul>
      <p>Merkitse lisäksi kouluarvosana-asteikolla <strong>4–10</strong>, millaista tuntityöskentelyä kullakin oppilaalla on ollut. Huomioon otetaan esimerkiksi läksyt, harjoittelumäärä ja erityisesti laatu, kaverien auttaminen ja aktiivisuus.</p>
      <div class="guide-important">
        <strong>⚠️ Ilman tätä tietoa oppilaiden jatkuva arviointi ei ole mahdollista, ethän unohda tehdä sitä!</strong>
      </div>

      <h3>Koetilanne</h3>
      <p>Sallitut välineet kokeissa:</p>
      <ul>
        <li>Kynä ja pyyhekumi</li>
        <li>Opettajan antamaa tyhjää paperia (oppilaan omia ei saa käyttää)</li>
        <li>Laskin (ilmoitetaan kokeen tiedoissa erikseen)</li>
        <li>Tietokone (ilmoitetaan kokeen tiedoissa erikseen)</li>
      </ul>
      <p>Kielletyt välineet kokeissa:</p>
      <ul>
        <li>Oppilaan omat lunttilaput yms.</li>
        <li>Puhelimet, älykellot, kuulokkeet ja älylasit</li>
      </ul>
      <p>Ennen koetta valvova opettaja tarkistaa, että kiellettyjä välineitä ei ole (esim. ranteet ja korvat tulee näyttää). Oppilaiden reput viedään opettajan osoittamaan paikkaan, kuten luokan etu- tai takaosaan.</p>
      <p>Varmista, että oppilaat istuvat sellaisessa paikassa, johon on hyvä näkyvyys. Jos kokeen aikana oppilas tarvitsee apua, opettaja ei mene oppilaan luo, vaan oppilas tulee opettajan luo.</p>
      <p>Jos koe on kirjallinen, valvotaan luokan etuosasta. Jos koe on sähköinen, luokan takaosasta näkee parhaiten oppilaiden näytöt. Muista oikeasti VALVOA oppilaita, älä puuhastele omiasi!</p>
      <p>Lunttaustilanteessa oppilaan koe keskeytetään ja koevälineet kerätään pois. Kaikista poikkeustilanteista tulee tehdä muistiinpanot.</p>
      <p>Kun koe on palautettu, oppilaat voivat lukea luokassa olevia lehtiä tai kirjoja. Omia tietokoneita ja puhelimia ei saa käyttää. Koe päättyy aina viimeistään silloin, kun oppitunti päättyy.</p>
    </div>
  `;
}

// --------------------------------------------------------------------------
// 4. LUO SIJAISOHJEET
// --------------------------------------------------------------------------

export function initInstructionsForm() {
  const instructionsStart = document.querySelector("#instructions-start");
  const instructionsEnd = document.querySelector("#instructions-end");
  if (!instructionsStart || !instructionsEnd) return;
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (!instructionsStart.value) instructionsStart.value = formatDate(today);
  if (!instructionsEnd.value) instructionsEnd.value = formatDate(tomorrow);
}

export function getTimetableEventsForDate(isoDate) {
  if (!state.timetable || !state.timetable.paivat) return [];
  const date = new Date(`${isoDate}T12:00:00`);
  const dayKeys = ["sunnuntai", "maanantai", "tiistai", "keskiviikko", "torstai", "perjantai", "lauantai"];
  const dayKey = dayKeys[date.getDay()];
  const dayData = state.timetable.paivat[dayKey];
  if (!dayData || !Array.isArray(dayData.tapahtumat)) return [];

  return dayData.tapahtumat.map((event) => ({
    ...event,
    date: isoDate
  }));
}

export function getCourseForGroup(groupCode) {
  if (!groupCode) return null;
  const courseCodeValue = groupCode.split(".").slice(0, -1).join(".");
  return (state.courses || []).find((course) => course.code === courseCodeValue) || null;
}

export function getScheduleForGroup(groupCode) {
  if (!state.schedules || !groupCode) return null;
  const courseCodeValue = groupCode.split(".").slice(0, -1).join(".");
  const courseSchedule = state.schedules[courseCodeValue];
  return courseSchedule?.groups?.[groupCode] || null;
}

export async function getLessonForDate(course, schedule, isoDate) {
  if (!course || !schedule) return null;

  const courseData = await getCourseData(course.code);
  const events = calculateGroupScheduleEvents(courseData, schedule);
  const match = events.find((ev) => ev.date === isoDate && ev.type !== "removal");
  if (!match) return null;

  if (match.type === "exception") {
    return { exception: match.exception };
  }
  if (match.type === "continuation") {
    return {
      continuation: match.continuation,
      continuedLesson: match.continuedLesson
    };
  }
  if (match.type === "lesson") {
    return { lesson: match.lesson };
  }
  return null;
}

export async function handleInstructionsSubmit(e) {
  e.preventDefault();
  const instructionsStart = document.querySelector("#instructions-start");
  const instructionsEnd = document.querySelector("#instructions-end");
  if (!instructionsStart || !instructionsEnd) return;

  const start = instructionsStart.value;
  const end = instructionsEnd.value;

  if (!start || !end) {
    showToast("Valitse sekä alku- että loppupäivä.");
    return;
  }

  if (start > end) {
    showToast("Alkupäivä ei voi olla loppupäivän jälkeen.");
    return;
  }

  const dates = getDatesBetween(start, end);
  const events = [];

  for (const date of dates) {
    const dayEvents = getTimetableEventsForDate(date);
    for (const event of dayEvents) {
      if (event.tyyppi === "oppitunti" && event.ryhma) {
        const course = getCourseForGroup(event.ryhma);
        const schedule = getScheduleForGroup(event.ryhma);
        if (course && schedule) {
          const lessonInfo = await getLessonForDate(course, schedule, date);
          if (lessonInfo) {
            events.push({
              ...event,
              ...lessonInfo
            });
            continue;
          }
        }
      }
      events.push(event);
    }
  }

  const instructionsData = buildSubstituteInstructions(events, start, end);
  const lessonEventsCount = events.filter((ev) => ev.tyyppi === "oppitunti").length;
  renderGeneratedInstructions(instructionsData, start, end, lessonEventsCount);
}

export function buildSubstituteInstructions(events, start, end) {
  const plainLines = [];
  const htmlParts = [];
  const grouped = new Map();

  events.forEach((event) => {
    const date = event.date;
    if (!grouped.has(date)) grouped.set(date, []);
    grouped.get(date).push(event);
  });

  const siteUrl = window.location.href.split("#")[0];
  const range = formatDateRange(start, end);

  plainLines.push("Hei!");
  plainLines.push("");
  plainLines.push(`Olen poissa ${range}. Tässä poissaoloni aikana pidettävät oppitunnit ja niiden ohjeet:`);
  plainLines.push("");

  htmlParts.push('<p style="margin: 0 0 10px 0; font-size: 14px; line-height: 1.5;">Hei!</p>');
  htmlParts.push(`<p style="margin: 0 0 18px 0; font-size: 14px; line-height: 1.5;">Olen poissa ${escapeHtml(range)}. Tässä poissaoloni aikana pidettävät oppitunnit ja niiden ohjeet:</p>`);

  [...grouped.entries()].forEach(([date, dayEvents]) => {
    const dayStr = formatEmailDate(date);

    plainLines.push(dayStr);
    plainLines.push("─".repeat(Math.max(22, dayStr.length)));
    plainLines.push("");

    htmlParts.push(`
      <div style="margin: 22px 0 8px 0; padding-bottom: 2px;">
        <u style="text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 4px;"><strong style="font-size: 15px;">${escapeHtml(dayStr)}</strong></u>
      </div>
    `);

    dayEvents.forEach((event, eventIndex) => {
      if (event.tyyppi === "valvonta") {
        const valvontaLine = `${event.alku}–${event.loppu}  VALVONTA  (${event.paikka || ""})`;
        plainLines.push(`  ${valvontaLine}`);

        htmlParts.push(`
          <div style="margin: 6px 0 6px 14px; color: #dc2626; font-weight: bold; font-size: 14px; line-height: 1.5;">
            ${escapeHtml(event.alku)}–${escapeHtml(event.loppu)}&nbsp;&nbsp;VALVONTA&nbsp;&nbsp;(${escapeHtml(event.paikka || "")})
          </div>
        `);
      } else {
        const lessonHeader = `${event.alku}–${event.loppu}  ${event.ryhma}  (${event.tila || ""})`;
        plainLines.push(`  ${lessonHeader}`);

        htmlParts.push(`
          <div style="margin: 8px 0 3px 14px; font-weight: bold; font-size: 14px; line-height: 1.5;">
            <strong>${escapeHtml(event.alku)}–${escapeHtml(event.loppu)}&nbsp;&nbsp;${escapeHtml(event.ryhma)}&nbsp;&nbsp;(${escapeHtml(event.tila || "")})</strong>
          </div>
        `);

        const detailsPlain = [];
        const detailsHtml = [];

        if (event.exception) {
          detailsPlain.push(`    ${event.exception.type}`);
          detailsPlain.push(`    ${event.exception.description}`);

          detailsHtml.push(`<div><strong>${escapeHtml(event.exception.type)}</strong></div>`);
          if (event.exception.description) {
            detailsHtml.push(`<div>${escapeHtml(event.exception.description)}</div>`);
          }
        } else if (event.continuation) {
          const c = event.continuation;
          detailsPlain.push(`    Aihe: ${c.title || "Jatkotunti"}`);
          detailsHtml.push(`<div><strong>Aihe:</strong> ${escapeHtml(c.title || "Jatkotunti")}</div>`);

          if (c.description) {
            detailsPlain.push(`    Kuvaus: ${c.description}`);
            detailsHtml.push(`<div><strong>Kuvaus:</strong> ${escapeHtml(c.description)}</div>`);
          }
          if (c.tasks) {
            const taskStr = Array.isArray(c.tasks) ? c.tasks.join(", ") : c.tasks;
            detailsPlain.push(`    Tehtävät: ${taskStr}`);
            detailsHtml.push(`<div><strong>Tehtävät:</strong> ${escapeHtml(taskStr)}</div>`);
          }
          if (event.continuedLesson) {
            const cl = event.continuedLesson;
            detailsPlain.push(`    (Jatkoa oppitunnille #${cl.lesson}: ${cl.topic || cl.title})`);
            detailsHtml.push(`<div><em>(Jatkoa oppitunnille #${cl.lesson}: ${escapeHtml(cl.topic || cl.title)})</em></div>`);
          }
        } else if (event.lesson) {
          const topic = event.lesson.topic || event.lesson.title || "";
          detailsPlain.push(`    Aihe: ${topic}`);
          detailsHtml.push(`<div><strong>Aihe:</strong> ${escapeHtml(topic)}</div>`);

          if (event.lesson.tasks) {
            const labels = {
              research: "Tutkimus",
              theory: "Työkirja",
              warmup: "Yhteiset",
              blue: "Siniset",
              red: "Punaiset"
            };
            const taskLines = Object.entries(event.lesson.tasks)
              .filter(([, value]) => value !== undefined && value !== null && value !== "")
              .map(([key, value]) => `${labels[key] || key}: ${value}`);

            if (taskLines.length) {
              detailsPlain.push(`    Tehtävät: ${taskLines.join(" | ")}`);
              detailsHtml.push(`<div><strong>Tehtävät:</strong> ${escapeHtml(taskLines.join(" | "))}</div>`);
            }
          }

          if (Array.isArray(event.lesson.taskSheets) && event.lesson.taskSheets.length) {
            const sheetTitles = event.lesson.taskSheets.map((s) => s.title).join(", ");
            detailsPlain.push(`    Tehtävämoniste (PDF): ${sheetTitles}`);
            detailsHtml.push(`<div><strong>Tehtävämoniste (PDF):</strong> ${escapeHtml(sheetTitles)}</div>`);
          }

          if (event.lesson.substituteNote) {
            detailsPlain.push(`    Sijaiselle: ${event.lesson.substituteNote}`);
            detailsHtml.push(`<div><strong>Sijaiselle:</strong> ${escapeHtml(event.lesson.substituteNote)}</div>`);
          }
        }

        if (detailsPlain.length) {
          plainLines.push(detailsPlain.join("\n"));
        }
        if (detailsHtml.length) {
          htmlParts.push(`
            <div style="margin: 2px 0 6px 30px; font-size: 13.5px; line-height: 1.5; color: #334155;">
              ${detailsHtml.join("")}
            </div>
          `);
        }
      }

      if (eventIndex < dayEvents.length - 1) {
        plainLines.push("");
      }
    });

    plainLines.push("");
  });

  plainLines.push("Luethan myös muut sijaisuuksiin liittyvät ohjeet kurssisivustolta:");
  plainLines.push(siteUrl);
  plainLines.push("");
  plainLines.push("Ystävällisin terveisin,");
  plainLines.push("Mikael");

  htmlParts.push(`
    <p style="margin: 24px 0 6px 0; font-size: 14px; line-height: 1.5;">Luethan myös muut sijaisuuksiin liittyvät ohjeet kurssisivustolta:<br>
    <a href="${siteUrl}" style="color: #2563eb; text-decoration: underline;">${siteUrl}</a></p>
    <p style="margin: 16px 0 0 0; font-size: 14px; line-height: 1.5;">Ystävällisin terveisin,<br>Mikael</p>
  `);

  const fullHtml = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; line-height: 1.5; color: #1e293b;">
      ${htmlParts.join("\n")}
    </div>
  `.trim();

  const fullText = plainLines.join("\n").replace(/\n{3,}/g, "\n\n");

  return {
    text: fullText,
    html: fullHtml
  };
}

export function renderGeneratedInstructions(instructionsData, start, end, eventCount) {
  const generatedInstructions = document.querySelector("#generated-instructions");
  if (!generatedInstructions) return;
  generatedInstructions.hidden = false;

  generatedInstructions.innerHTML = `
    <div class="generated-header">
      <h3>Valmis sijaisohje</h3>
      <p>${eventCount} oppituntia löytyi aikaväliltä ${formatDateRange(start, end)}.</p>
    </div>

    <div id="instructions-preview-formatted" class="instructions-preview-formatted">
      ${instructionsData.html}
    </div>

    <div class="instruction-actions">
      <button id="btn-copy-instructions" class="rev-btn rev-btn-tasks" type="button" style="padding: 11px 22px; font-size: 0.95rem; display: inline-flex; align-items: center; gap: 8px;">
        📋 Kopioi leikepöydälle (sähköpostiin)
      </button>
    </div>
  `;

  const copyBtn = document.querySelector("#btn-copy-instructions");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      try {
        if (navigator.clipboard && window.ClipboardItem) {
          const htmlBlob = new Blob([instructionsData.html], { type: "text/html" });
          const textBlob = new Blob([instructionsData.text], { type: "text/plain" });
          await navigator.clipboard.write([
            new ClipboardItem({
              "text/html": htmlBlob,
              "text/plain": textBlob
            })
          ]);
          showToast("📋 Sijaisohjeet kopioitu leikepöydälle (valmiina liitettäväksi sähköpostiin)!");
          return;
        }
      } catch (err) {
        console.warn("ClipboardItem write failed, trying fallback:", err);
      }

      try {
        const copyListener = (e) => {
          e.preventDefault();
          if (e.clipboardData) {
            e.clipboardData.setData("text/html", instructionsData.html);
            e.clipboardData.setData("text/plain", instructionsData.text);
          }
        };
        document.addEventListener("copy", copyListener);
        const ok = document.execCommand("copy");
        document.removeEventListener("copy", copyListener);
        if (ok) {
          showToast("📋 Sijaisohjeet kopioitu leikepöydälle (muotoiluineen)!");
          return;
        }
      } catch (e) {
        console.warn("execCommand fallback failed:", e);
      }

      try {
        await navigator.clipboard.writeText(instructionsData.text);
        showToast("📋 Sijaisohjeet kopioitu leikepöydälle tekstinä!");
      } catch (err) {
        showToast("Kopiointi epäonnistui. Voit kopioida tekstin maalaamalla sen ruudulta.");
      }
    });
  }
}
