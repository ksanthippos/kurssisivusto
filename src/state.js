// Sovelluksen yhteinen tila ja suosikkien metatiedot

export const state = {
  courses: [],
  books: [],
  revisions: [],
  info: null,
  timetable: null,
  schedules: null,
  extraSessions: null,
  activeScheduleGroup: null,
  _courseDataMap: {},
  favorites: [], // Esim. ["MA_81", "kertaus", "kirjat"]
  defaultView: "home", // "home" | "kirjat" | "kertaus" | "arviointi" | kurssikoodi esim. "MA_81"
  defaultScheduleGroup: null, // Käyttäjän valitsema ensisijainen opetusryhmä ryhmänäkymässä
  favoritesCollapsed: false,
  activeView: "home", // "home" | "lesson" | "kirjat" | "kertaus" | "arviointi"
  activeGrade: "7",
  activeCourse: null,
  activeCourseData: null,
  activeLessonNumber: 1,
  activeBooksFilter: "all",
  activeRevisionFilter: "all",
  theme: "system", // "system" | "light" | "dark"
  autoDateLesson: false, // boolean
  keepAwakeMode: "active", // "active" | "always" | "off" (TV ja työkone)
  lessonScope: "extended", // "compact" | "extended"
  isPresentationMode: false, // Älytaulun esitystila
  presentationFontSize: 125, // 100 | 125 | 150 (%)
  homeConfig: {
    blocks: [
      { id: "welcome", title: "Tervetuloteksti", enabled: true },
      { id: "weekInfo", title: "Viikon infokortti", enabled: true }
    ]
  },
  homeWeekOffset: 0,
  scienceFacts: null,
  mobileNavOrder: ["lukujarjestys", "ryhmat", "favorites", "settings"],
  settingsAccordionMode: "closed", // "closed" | "last" | "all"
  settingsLastOpenCards: []
};

export function isGroupKey(key) {
  if (!key || typeof key !== "string") return false;
  return key.includes(".") && /^[A-Z0-9_]+\.[0-9]+$/i.test(key);
}

export function getFavoriteMeta(key) {
  if (!key) return null;
  const lower = String(key).toLowerCase();

  if (lower === "home" || lower === "koti") {
    return {
      key: "home",
      type: "section",
      title: "Kotinäkymä",
      label: "🏠 Kotinäkymä (oletus)",
      hash: "#/koti",
      icon: "🏠"
    };
  }
  if (lower === "kirjat" || lower === "avoin-matematiikka") {
    return {
      key: "kirjat",
      type: "section",
      title: "Avoin matematiikka -kirjat",
      label: "📚 Avoin matematiikka -kirjat",
      hash: "#/kirjat",
      icon: "📚"
    };
  }
  if (lower === "kertaus" || lower === "kertaustehtavat") {
    return {
      key: "kertaus",
      type: "section",
      title: "Kertaustehtävät & mallit",
      label: "📝 Kertaustehtävät & mallit",
      hash: "#/kertaus",
      icon: "📝"
    };
  }
  if (lower === "arviointi" || lower === "info") {
    return {
      key: "arviointi",
      type: "section",
      title: "Info & Hyvä tietää",
      label: "ℹ️ Info (Hyvä tietää)",
      hash: "#/info",
      icon: "ℹ️"
    };
  }
  if (lower === "lukujarjestys") {
    return {
      key: "lukujarjestys",
      type: "section",
      title: "Lukujärjestys (RAUH)",
      label: "📅 Lukujärjestys (RAUH)",
      hash: "#/lukujarjestys",
      icon: "📅"
    };
  }
  if (lower === "aikataulu" || lower === "ryhmat") {
    return {
      key: "aikataulu",
      type: "section",
      title: "Ryhmät",
      label: "👥 Ryhmät",
      hash: "#/aikataulu",
      icon: "👥"
    };
  }

  // Ryhmäkohde (esim. "FY_71.3", "MA_72.1")
  if (isGroupKey(key)) {
    const [cCode] = String(key).split(".");
    const course = (state.courses || []).find((c) => c.code.toUpperCase() === cCode.toUpperCase());
    const courseTitle = course ? course.title : cCode;
    return {
      key: String(key).toUpperCase(),
      type: "group",
      title: `Ryhmä ${key} (${courseTitle})`,
      label: `👥 Ryhmä ${key}: ${courseTitle}`,
      hash: `#/aikataulu/${encodeURIComponent(key)}`,
      icon: "👥",
      courseCode: cCode.toUpperCase()
    };
  }

  // Kurssikohde
  const course = (state.courses || []).find((c) => c.code.toUpperCase() === String(key).toUpperCase());
  const code = course ? course.code : String(key).toUpperCase();
  const title = course ? course.title : code;
  const isPhysics = course?.subject === "fysiikka";
  const icon = isPhysics ? "⚡" : "📐";

  return {
    key: code,
    type: "course",
    title: title,
    label: `${icon} ${code}: ${title}`,
    hash: `#/${code}`,
    icon: icon
  };
}
