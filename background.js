const DEFAULT_SETTINGS = {
  enabled: true,
  mode: "reject"
};

chrome.runtime.onInstalled.addListener(async () => {
  const current = await chrome.storage.sync.get(["enabled", "mode"]);
  const next = {
    enabled: typeof current.enabled === "boolean" ? current.enabled : DEFAULT_SETTINGS.enabled,
    mode: current.mode === "necessary" ? "necessary" : DEFAULT_SETTINGS.mode
  };
  await chrome.storage.sync.set(next);

  const local = await chrome.storage.local.get(["totalActions"]);
  if (typeof local.totalActions !== "number") {
    await chrome.storage.local.set({ totalActions: 0 });
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "PRUVA_ACTION_PERFORMED") {
    handleActionPerformed(message, sender);
    sendResponse({ ok: true });
    return true;
  }

  if (message?.type === "PRUVA_GET_STATS") {
    getStats().then(sendResponse);
    return true;
  }

  return false;
});

async function handleActionPerformed(message, sender) {
  const local = await chrome.storage.local.get(["totalActions"]);
  const totalActions = (local.totalActions || 0) + 1;
  await chrome.storage.local.set({ totalActions, lastActionAt: Date.now() });

  const tabId = sender?.tab?.id;
  if (typeof tabId === "number") {
    await chrome.action.setBadgeText({ tabId, text: "OK" });
    await chrome.action.setBadgeBackgroundColor({ tabId, color: "#1f7a1f" });
    setTimeout(() => {
      chrome.action.setBadgeText({ tabId, text: "" }).catch(() => {});
    }, 1200);
  }
}

async function getStats() {
  const [syncSettings, localStats] = await Promise.all([
    chrome.storage.sync.get(["enabled", "mode"]),
    chrome.storage.local.get(["totalActions", "lastActionAt"])
  ]);

  return {
    enabled: syncSettings.enabled !== false,
    mode: syncSettings.mode === "necessary" ? "necessary" : "reject",
    totalActions: localStats.totalActions || 0,
    lastActionAt: localStats.lastActionAt || null
  };
}
