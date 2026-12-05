// Näytön hereilläpito (Screen Wake Lock & TV HDMI keep-alive)
import { state } from "./state.js";
import { showToast } from "./utils.js";

let wakeLockSentinel = null;
let keepAliveTimer = null;

export function shouldKeepAwake() {
  const mode = state.keepAwakeMode || "active";
  if (mode === "off") return false;
  if (mode === "always") return true;
  if (mode === "active") {
    const isPres = Boolean(state.isPresentationMode);
    const isWb = Boolean(window.isWhiteboardOpen ? window.isWhiteboardOpen() : false);
    return isPres || isWb;
  }
  return false;
}

async function requestWakeLock() {
  if ("wakeLock" in navigator && document.visibilityState === "visible") {
    try {
      if (!wakeLockSentinel) {
        wakeLockSentinel = await navigator.wakeLock.request("screen");
        wakeLockSentinel.addEventListener("release", () => {
          wakeLockSentinel = null;
          if (shouldKeepAwake() && document.visibilityState === "visible") {
            setTimeout(requestWakeLock, 1500);
          }
        });
      }
    } catch (err) {}
  }
}

function releaseWakeLock() {
  if (wakeLockSentinel) {
    wakeLockSentinel.release().catch(() => {});
    wakeLockSentinel = null;
  }
}

function startKeepAliveHeartbeat() {
  if (keepAliveTimer) return;
  keepAliveTimer = setInterval(() => {
    if (!shouldKeepAwake()) {
      stopKeepAliveHeartbeat();
      return;
    }
    if (!wakeLockSentinel && "wakeLock" in navigator && document.visibilityState === "visible") {
      requestWakeLock();
    }
    try {
      const pulse = document.querySelector("#screen-keepawake-pulse");
      if (pulse) {
        pulse.style.opacity = pulse.style.opacity === "0.001" ? "0.002" : "0.001";
      }
    } catch (e) {}
  }, 150000); // 2.5 min
}

function stopKeepAliveHeartbeat() {
  if (keepAliveTimer) {
    clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
}

export function updateKeepAwakeState() {
  const keep = shouldKeepAwake();
  if (keep) {
    requestWakeLock();
    startKeepAliveHeartbeat();
  } else {
    releaseWakeLock();
    stopKeepAliveHeartbeat();
  }

  const awakeInd = document.querySelector("#pres-awake-indicator");
  if (awakeInd) {
    awakeInd.hidden = !keep;
  }
}

export function setKeepAwakeMode(mode) {
  if (!["active", "always", "off"].includes(mode)) mode = "active";
  state.keepAwakeMode = mode;
  try {
    localStorage.setItem("rauh_keep_awake", mode);
  } catch (err) {}
  updateKeepAwakeUI();
  updateKeepAwakeState();

  const labels = {
    active: "Päällä kun valkotaulu tai esitystila on auki",
    always: "Aina päällä kun kurssisivusto on avoinna",
    off: "Pois päältä"
  };
  showToast(`🖥️ Näytön hereilläpito: ${labels[mode] || mode}`);
}

export function updateKeepAwakeUI() {
  const group = document.querySelector("#keepawake-selector-group");
  if (group) {
    group.querySelectorAll(".theme-opt-btn").forEach((btn) => {
      const match = btn.dataset.keepawake === (state.keepAwakeMode || "active");
      btn.classList.toggle("active", match);
    });
  }

  const badge = document.querySelector("#summary-badge-keepawake");
  if (badge) {
    const labels = {
      active: "Valkotaulu & esitystila",
      always: "Aina päällä",
      off: "Pois päältä"
    };
    badge.textContent = labels[state.keepAwakeMode || "active"] || "Valkotaulu & esitystila";
  }
}
