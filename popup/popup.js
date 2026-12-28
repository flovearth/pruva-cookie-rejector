const enabledToggle = document.getElementById("enabledToggle");
const modeSelect = document.getElementById("modeSelect");
const totalActions = document.getElementById("totalActions");
const lastAction = document.getElementById("lastAction");
const statusEl = document.getElementById("status");

initialize().catch(() => {
  statusEl.textContent = "Failed to load extension state.";
});

async function initialize() {
  const syncState = await chrome.storage.sync.get(["enabled", "mode"]);
  enabledToggle.checked = syncState.enabled !== false;
  modeSelect.value = syncState.mode === "necessary" ? "necessary" : "reject";

  const stats = await chrome.runtime.sendMessage({ type: "PRUVA_GET_STATS" });
  totalActions.textContent = String(stats?.totalActions || 0);
  lastAction.textContent = stats?.lastActionAt ? new Date(stats.lastActionAt).toLocaleString() : "Never";

  refreshStatus();

  enabledToggle.addEventListener("change", saveSettings);
  modeSelect.addEventListener("change", saveSettings);
}

async function saveSettings() {
  const next = {
    enabled: enabledToggle.checked,
    mode: modeSelect.value === "necessary" ? "necessary" : "reject"
  };

  await chrome.storage.sync.set(next);
  refreshStatus();
}

function refreshStatus() {
  if (!enabledToggle.checked) {
    statusEl.textContent = "Extension is disabled.";
    return;
  }

  statusEl.textContent = modeSelect.value === "necessary"
    ? "Active. Necessary-only preference prioritized."
    : "Active. Reject-all preference prioritized.";
}
