// Yleiset apufunktiot (päivämäärät, HTML-suojaus, KaTeX, ilmoitukset, sää)

export const weekdayNames = [
  "Sunnuntai",
  "Maanantai",
  "Tiistai",
  "Keskiviikko",
  "Torstai",
  "Perjantai",
  "Lauantai"
];

export function getSchoolYear(date = new Date()) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1; // 1–12
  return month >= 8 ? `${year}–${year + 1}` : `${year - 1}–${year}`;
}

export function formatSimulationUrl(rawUrl) {
  if (!rawUrl) return "";
  let url = String(rawUrl).trim();

  // PhET: varmistetaan suora HTML5-upotusosoite
  if (url.includes("phet.colorado.edu")) {
    if (url.includes("/sims/html/") || url.includes("/sims/cheerpj/")) {
      return url;
    }
    const cleanUrl = url.split("?")[0].split("#")[0].replace(/\/+$/, "");
    const parts = cleanUrl.split("/");
    let slug = parts[parts.length - 1];

    if (slug === "expression-evaluator") {
      slug = "expression-exchange";
    } else if (slug === "nuclear-fission") {
      return "https://phet.colorado.edu/sims/cheerpj/nuclear-physics/latest/nuclear-physics.html?simulation=nuclear-fission";
    }

    return `https://phet.colorado.edu/sims/html/${slug}/latest/${slug}_all.html?locale=fi`;
  }

  return url;
}

export function renderKaTeX(container) {
  if (typeof renderMathInElement === "function" && container) {
    renderMathInElement(container, {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "$", right: "$", display: false },
        { left: "\\(", right: "\\)", display: false },
        { left: "\\[", right: "\\]", display: true }
      ],
      throwOnError: false
    });
  }
}

export function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

let toastTimeout = null;
export function showToast(message) {
  const toastEl = document.querySelector("#toast");
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.hidden = false;
  toastEl.classList.add("is-visible");

  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastEl.classList.remove("is-visible");
    setTimeout(() => {
      toastEl.hidden = true;
    }, 250);
  }, 2600);
}

export function highlightCard(element) {
  if (!element) return;
  element.classList.remove("card-highlight");
  void element.offsetWidth;
  element.classList.add("card-highlight");
  setTimeout(() => {
    element.classList.remove("card-highlight");
  }, 2200);
}

export function formatDate(date) {
  const d = date instanceof Date ? date : new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getWeekNumber(date) {
  const target = new Date(date.valueOf());
  const dayNumber = (date.getDay() + 6) % 7;
  target.setDate(target.getDate() - dayNumber + 3);
  const firstThursday = target.valueOf();
  target.setMonth(0, 1);
  if (target.getDay() !== 4) {
    target.setMonth(0, 1 + ((4 - target.getDay()) + 7) % 7);
  }
  return 1 + Math.ceil((firstThursday - target) / 604800000);
}

export function formatDisplayDate(isoDate) {
  const date = new Date(`${isoDate}T12:00:00`);
  return `${weekdayNames[date.getDay()]} ${date.getDate()}.${date.getMonth() + 1}.`;
}

export function formatShortDate(value) {
  const date = value instanceof Date ? value : new Date(`${value}T12:00:00`);
  return `${date.getDate()}.${date.getMonth() + 1}.`;
}

export function formatEmailDate(isoDate) {
  const date = new Date(`${isoDate}T12:00:00`);
  return `${weekdayNames[date.getDay()]} ${date.getDate()}.${date.getMonth() + 1}.${date.getFullYear()}`;
}

export function formatDateRange(start, end) {
  const startDate = new Date(`${start}T12:00:00`);
  const endDate = new Date(`${end}T12:00:00`);
  return `${startDate.getDate()}.${startDate.getMonth() + 1}.–${endDate.getDate()}.${endDate.getMonth() + 1}.${endDate.getFullYear()}`;
}

export function getMonday(date) {
  const monday = new Date(date);
  monday.setHours(12, 0, 0, 0);
  const day = monday.getDay();
  const difference = day === 0 ? -6 : 1 - day;
  monday.setDate(monday.getDate() + difference);
  return monday;
}

export function getTimetableReferenceDate() {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  return getMonday(today);
}

export function getDateForWeekday(referenceMonday, weekdayKey) {
  const weekdayNumbers = {
    maanantai: 1,
    tiistai: 2,
    keskiviikko: 3,
    torstai: 4,
    perjantai: 5
  };
  const date = new Date(referenceMonday);
  date.setHours(12, 0, 0, 0);
  const weekdayNumber = weekdayNumbers[weekdayKey];
  if (!weekdayNumber) return date;
  date.setDate(date.getDate() + (weekdayNumber - 1));
  return date;
}

export function minutesFromStart(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes - (8 * 60 + 30);
}

export function minutesBetween(start, end) {
  const toMinutes = (time) => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  };
  return toMinutes(end) - toMinutes(start);
}

export function getDatesBetween(start, end) {
  const dates = [];
  const current = new Date(`${start}T12:00:00`);
  const stop = new Date(`${end}T12:00:00`);
  while (current <= stop) {
    dates.push(formatDate(current));
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

export function getWeatherDescription(code) {
  if (code === 0) return "Selkeää";
  if (code === 1) return "Enimmäkseen selkeää";
  if (code === 2) return "Puolipilvistä";
  if (code === 3) return "Pilvistä";
  if (code === 45 || code === 48) return "Sumua";
  if (code >= 51 && code <= 55) return "Tihkusadetta";
  if (code >= 56 && code <= 57) return "Jäätävää tihkusadetta";
  if (code >= 61 && code <= 65) return "Vesisadetta";
  if (code >= 66 && code <= 67) return "Jäätävää sadetta";
  if (code >= 71 && code <= 77) return "Lumisadetta";
  if (code >= 80 && code <= 82) return "Sadekuuroja";
  if (code >= 85 && code <= 86) return "Lumikuuroja";
  if (code >= 95) return "Ukkoskuuroja";
  return "Vaihtelevaa";
}

export function getWeatherIcon(code) {
  if (code === 0) return "☀️";
  if (code === 1) return "🌤️";
  if (code === 2) return "⛅";
  if (code === 3) return "☁️";
  if (code === 45 || code === 48) return "🌫️";
  if (code >= 51 && code <= 57) return "🌦️";
  if (code >= 61 && code <= 67) return "🌧️";
  if (code >= 71 && code <= 77) return "🌨️";
  if (code >= 80 && code <= 82) return "🌦️";
  if (code >= 85 && code <= 86) return "🌨️";
  if (code >= 95) return "⛈️";
  return "🌡️";
}

export async function fetchPasilaWeather() {
  try {
    const cached = sessionStorage.getItem("rauh_pasila_weather");
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Date.now() - parsed.timestamp < 15 * 60 * 1000) {
        return parsed.data;
      }
    }
  } catch (e) {}

  try {
    const res = await fetch("https://api.open-meteo.com/v1/forecast?latitude=60.199&longitude=24.934&current_weather=true", {
      headers: { Accept: "application/json" }
    });
    if (!res.ok) return null;
    const json = await res.json();
    const cur = json.current_weather;
    if (!cur) return null;

    const data = {
      temp: Math.round(cur.temperature),
      code: cur.weathercode,
      desc: getWeatherDescription(cur.weathercode),
      icon: getWeatherIcon(cur.weathercode)
    };

    try {
      sessionStorage.setItem("rauh_pasila_weather", JSON.stringify({ timestamp: Date.now(), data }));
    } catch (e) {}

    return data;
  } catch (err) {
    console.warn("Säätilan lataus epäonnistui:", err);
    return null;
  }
}

export async function loadAndRenderPasilaWeather() {
  const weatherEl = document.querySelector("#home-week-weather");
  if (!weatherEl) return;

  const weather = await fetchPasilaWeather();
  if (!weather) {
    weatherEl.innerHTML = "";
    return;
  }

  weatherEl.innerHTML = `
    <div class="home-weather-pill" title="Pasilan peruskoulu, Helsinki · Tämän päivän sää">
      <span class="weather-icon" aria-hidden="true">${weather.icon}</span>
      <span class="weather-temp">${weather.temp > 0 ? "+" : ""}${weather.temp}&nbsp;°C</span>
      <span class="weather-desc">${escapeHtml(weather.desc)}</span>
    </div>
  `;
}
