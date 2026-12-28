(() => {
  const SELECTORS = window.PRUVA_SELECTORS;
  const DEFAULT_STATE = {
    enabled: true,
    mode: "reject"
  };

  const state = {
    ...DEFAULT_STATE,
    attempts: 0,
    maxAttempts: 60,
    isTurkishPage: false,
    processedButtons: new WeakSet(),
    observer: null,
    started: false
  };

  const DANGEROUS_TEXT_PATTERNS = [
    /^sign\s?in$/i,
    /^log\s?in$/i,
    /^register$/i,
    /^checkout$/i,
    /^buy\s?now$/i,
    /^pay\s?now$/i,
    /^subscribe$/i
  ];

  const CMP_IFRAME_HINT = /privacy-mgmt|sourcepoint|onetrust|cookiebot|didomi|quantcast|trustarc|usercentrics|consensu|funding/i;

  init().catch(() => {});

  async function init() {
    await syncState();
    state.isTurkishPage = detectTurkishPage();
    subscribeToMessages();
    subscribeToStorageChanges();

    if (!state.enabled) {
      return;
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", start, { once: true });
    } else {
      start();
    }
  }

  async function syncState() {
    try {
      const stored = await chrome.storage.sync.get(["enabled", "mode"]);
      state.enabled = stored.enabled !== false;
      state.mode = stored.mode === "necessary" ? "necessary" : "reject";
    } catch {
      state.enabled = true;
      state.mode = "reject";
    }
  }

  function subscribeToMessages() {
    if (!chrome?.runtime?.onMessage) {
      return;
    }

    chrome.runtime.onMessage.addListener((message) => {
      if (message?.type === "PRUVA_SETTINGS_UPDATED") {
        state.enabled = message.enabled !== false;
        state.mode = message.mode === "necessary" ? "necessary" : "reject";
        state.attempts = 0;
        if (state.enabled) {
          scheduleSweep();
        }
      }
    });
  }

  function subscribeToStorageChanges() {
    if (!chrome?.storage?.onChanged) {
      return;
    }

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "sync") {
        return;
      }

      if (Object.prototype.hasOwnProperty.call(changes, "enabled")) {
        state.enabled = changes.enabled.newValue !== false;
      }

      if (Object.prototype.hasOwnProperty.call(changes, "mode")) {
        state.mode = changes.mode.newValue === "necessary" ? "necessary" : "reject";
      }

      state.attempts = 0;
      if (state.enabled) {
        scheduleSweep();
      }
    });
  }

  function start() {
    if (state.started) {
      return;
    }
    state.started = true;

    scheduleSweep(80);
    scheduleSweep(300);
    scheduleSweep(800);
    scheduleSweep(1500);
    scheduleSweep(3000);

    state.observer = new MutationObserver(() => {
      if (!state.enabled) {
        return;
      }
      if (hasGlobalCookieSignal()) {
        state.attempts = 0;
      }
      scheduleSweep(120);
    });

    if (document.body) {
      state.observer.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["class", "style", "id", "aria-hidden"]
      });
    }
  }

  function scheduleSweep(delay = 0) {
    window.setTimeout(() => {
      runSweep().catch(() => {});
    }, delay);
  }

  async function runSweep() {
    if (!state.enabled) {
      return;
    }

    if (state.attempts >= state.maxAttempts) {
      return;
    }

    const targetScope = resolveScope();
    if (!targetScope) {
      return;
    }

    state.attempts += 1;

    const optionalDisabled = disableOptionalSwitches(targetScope);
    if (optionalDisabled) {
      scheduleSweep(220);
    }

    const modeSelectors = state.mode === "necessary"
      ? [...SELECTORS.necessaryButtons, ...SELECTORS.rejectButtons]
      : [...SELECTORS.rejectButtons, ...SELECTORS.necessaryButtons];

    const rejectTerms = state.isTurkishPage
      ? [...SELECTORS.rejectText, ...(SELECTORS.rejectTextTr || [])]
      : SELECTORS.rejectText;

    const manageTerms = state.isTurkishPage
      ? [...(SELECTORS.manageText || []), ...(SELECTORS.manageTextTr || [])]
      : (SELECTORS.manageText || []);

    let button = findCandidateBySelectors(modeSelectors, targetScope);
    if (!button) {
      button = findCandidateByText(rejectTerms, targetScope);
    }

    if (button && safeToClick(button)) {
      click(button);
      await notifyAction(button);
      return;
    }

    const manageButton = findCandidateBySelectors(SELECTORS.manageButtons, targetScope);
    if (manageButton && safeToClick(manageButton)) {
      click(manageButton);
      scheduleSweep(500);
      return;
    }

    const manageByText = findCandidateByText(manageTerms, targetScope);
    if (manageByText && safeToClick(manageByText)) {
      click(manageByText);
      scheduleSweep(500);
      return;
    }
  }

  function detectTurkishPage() {
    const lang = (document.documentElement?.lang || "").toLowerCase();
    if (lang.startsWith("tr")) {
      return true;
    }

    const pathname = `${location.hostname}${location.pathname}`.toLowerCase();
    if (location.hostname.toLowerCase().endsWith(".tr") || pathname.includes("/tr/") || pathname.includes("lang=tr")) {
      return true;
    }

    const bodyText = normalizeText((document.body?.innerText || "").slice(0, 2000));
    const turkishMarkers = ["çerez", "cerez", "gizlilik", "onay", "tercih", "zorunlu"];
    return turkishMarkers.some((term) => bodyText.includes(term));
  }

  function resolveScope() {
    const inIframe = window.self !== window.top;
    const cmpIframe = inIframe && (CMP_IFRAME_HINT.test(location.href) || CMP_IFRAME_HINT.test(document.referrer || ""));

    const container = findContainer(document);
    if (container) {
      return container;
    }

    const dialogScope = findCookieDialogScope();
    if (dialogScope) {
      return dialogScope;
    }

    const shadowContainer = findContainerInShadows();
    if (shadowContainer) {
      return shadowContainer;
    }

    if (cmpIframe) {
      return document;
    }

    if (hasGlobalCookieSignal()) {
      return document;
    }

    return null;
  }

  function hasGlobalCookieSignal() {
    const consentNodes = safeQueryAll(document, "[role='region'], [role='dialog'], [role='alertdialog'], [id*='cookie' i], [class*='cookie' i], [aria-label*='cookie' i], [aria-label*='privacy' i], [id*='cerez' i], [class*='cerez' i], [aria-label*='cerez' i], [aria-label*='çerez' i], [aria-label*='gizlilik' i]");
    for (const node of consentNodes) {
      if (!isVisible(node)) {
        continue;
      }
      const text = normalizeText((node.textContent || "").slice(0, 500));
      if (text.includes("cookie") || text.includes("consent") || text.includes("privacy") || text.includes("çerez") || text.includes("cerez") || text.includes("gizlilik") || text.includes("onay") || text.includes("tercih")) {
        return true;
      }
    }
    return false;
  }

  function findCookieDialogScope() {
    const dialogSelectors = ["dialog", "[role='dialog']", "[role='alertdialog']"];
    const hintTerms = ["cookie", "consent", "preferences", "marketing", "analytics", "privacy", "çerez", "cerez", "gizlilik", "tercih", "onay"];

    for (const selector of dialogSelectors) {
      const dialogs = safeQueryAll(document, selector);
      for (const dialog of dialogs) {
        if (!isVisible(dialog)) {
          continue;
        }
        const text = normalizeText(dialog.textContent || "");
        if (hintTerms.some((term) => text.includes(term))) {
          return dialog;
        }
      }
    }
    return null;
  }

  function findContainer(root) {
    for (const selector of SELECTORS.bannerContainers) {
      let nodes = [];
      try {
        nodes = root.querySelectorAll(selector);
      } catch {
        continue;
      }
      for (const node of nodes) {
        if (isVisible(node)) {
          return node;
        }
      }
    }
    return null;
  }

  function findContainerInShadows() {
    for (const hostSelector of SELECTORS.shadowDomHosts) {
      const hosts = safeQueryAll(document, hostSelector);
      for (const host of hosts) {
        if (!host.shadowRoot) {
          continue;
        }
        const container = findContainer(host.shadowRoot);
        if (container) {
          return host.shadowRoot;
        }
      }
    }
    return null;
  }

  function findCandidateBySelectors(selectors, root) {
    for (const selector of selectors) {
      const nodes = safeQueryAll(root, selector);
      for (const node of nodes) {
        if (!isVisible(node)) {
          continue;
        }
        if (state.processedButtons.has(node)) {
          continue;
        }
        if (!isCookieContext(node)) {
          continue;
        }
        return node;
      }
    }
    return null;
  }

  function findCandidateByText(textTerms, root) {
    const clickables = safeQueryAll(root, "button, a, [role='button'], input[type='button'], input[type='submit'], div, span");
    for (const node of clickables) {
      if (!isLikelyInteractive(node)) {
        continue;
      }
      if (!isVisible(node)) {
        continue;
      }
      if (state.processedButtons.has(node)) {
        continue;
      }
      if (!isCookieContext(node)) {
        continue;
      }

      const text = normalizeText(node.textContent || node.getAttribute("aria-label") || "");
      if (!text) {
        continue;
      }

      for (const term of textTerms) {
        if (text.includes(normalizeText(term))) {
          return node;
        }
      }
    }
    return null;
  }

  function isLikelyInteractive(node) {
    const tag = (node.tagName || "").toLowerCase();
    if (tag === "button" || tag === "a" || tag === "input") {
      return true;
    }

    const role = (node.getAttribute?.("role") || "").toLowerCase();
    if (role === "button" || role === "switch") {
      return true;
    }

    const tabindex = node.getAttribute?.("tabindex");
    if (tabindex && tabindex !== "-1") {
      return true;
    }

    if (node.hasAttribute?.("onclick")) {
      return true;
    }

    try {
      const style = window.getComputedStyle(node);
      if (style.cursor === "pointer") {
        return true;
      }
    } catch {
      return false;
    }

    return false;
  }

  function safeQueryAll(root, selector) {
    try {
      return root.querySelectorAll(selector);
    } catch {
      return [];
    }
  }

  function disableOptionalSwitches(root) {
    const switches = [
      ...safeQueryAll(root, "[role='switch'][aria-checked='true']"),
      ...safeQueryAll(root, "[role='switch'][checked]"),
      ...safeQueryAll(root, "input[type='checkbox']:checked")
    ];

    const optionalTerms = ["analytics", "marketing", "functional", "advert", "personal", "performance", "analitik", "pazarlama", "reklam", "performans", "kişiselleştirme", "kisisellestirme"];
    const essentialTerms = ["strictly necessary", "necessary", "essential", "zorunlu", "gerekli", "temel"];

    let changed = false;

    for (const toggle of switches) {
      if (state.processedButtons.has(toggle)) {
        continue;
      }

      const contextText = normalizeText((toggle.closest("section, article, div, li")?.textContent || toggle.textContent || "").slice(0, 300));

      const isOptional = optionalTerms.some((term) => contextText.includes(term));
      const isEssentialOnly = essentialTerms.some((term) => contextText.includes(term)) && !isOptional;

      if (!isOptional || isEssentialOnly) {
        continue;
      }

      if (safeToClick(toggle)) {
        click(toggle);
        changed = true;
      }
    }

    return changed;
  }

  function isCookieContext(node) {
    const hints = ["cookie", "consent", "gdpr", "privacy", "didomi", "onetrust", "cmp", "tracking", "çerez", "cerez", "gizlilik", "onay", "tercih"];
    let current = node;
    for (let i = 0; i < 8 && current; i += 1) {
      const id = (current.id || "").toLowerCase();
      const className = (typeof current.className === "string" ? current.className : "").toLowerCase();
      const ariaLabel = (current.getAttribute?.("aria-label") || "").toLowerCase();
      const role = (current.getAttribute?.("role") || "").toLowerCase();
      const localText = normalizeText((current.textContent || "").slice(0, 300));

      if (role === "dialog" || role === "alertdialog") {
        return true;
      }

      if (role === "region" && hints.some((hint) => localText.includes(hint))) {
        return true;
      }

      if (hints.some((hint) => id.includes(hint) || className.includes(hint) || ariaLabel.includes(hint) || localText.includes(hint))) {
        return true;
      }

      current = current.parentElement;
    }

    const nearby = node.closest("section, article, div, aside, form");
    if (nearby) {
      const nearbyText = normalizeText((nearby.textContent || "").slice(0, 500));
      if (hints.some((hint) => nearbyText.includes(hint))) {
        return true;
      }
    }

    return false;
  }

  function safeToClick(node) {
    const text = normalizeText(node.textContent || node.getAttribute("aria-label") || "");
    if (!text) {
      return false;
    }

    if (DANGEROUS_TEXT_PATTERNS.some((pattern) => pattern.test(text))) {
      return false;
    }

    const href = (node.getAttribute("href") || "").toLowerCase();
    if (href.startsWith("http") && !href.includes(location.hostname)) {
      return false;
    }

    return true;
  }

  function click(node) {
    state.processedButtons.add(node);
    try {
      const href = (node.getAttribute?.("href") || "").trim().toLowerCase();
      const isJavascriptUrl = href.startsWith("javascript:");

      // Avoid executing javascript: URLs directly; CSP often blocks them.
      if (!isJavascriptUrl) {
        node.click();
      }
      node.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
      node.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true }));
      node.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    } catch {
      // Ignore element click failures.
    }
  }

  async function notifyAction(node) {
    const payload = {
      type: "PRUVA_ACTION_PERFORMED",
      mode: state.mode,
      url: location.href,
      label: (node.textContent || node.getAttribute("aria-label") || "").trim().slice(0, 100)
    };

    try {
      await chrome.runtime.sendMessage(payload);
    } catch {
      // Ignore messaging failures.
    }
  }

  function isVisible(el) {
    if (!el) {
      return false;
    }
    if (el.nodeType !== Node.ELEMENT_NODE) {
      return false;
    }

    try {
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
        return false;
      }

      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    } catch {
      return false;
    }
  }

  function normalizeText(value) {
    return value.replace(/\s+/g, " ").trim().toLowerCase();
  }
})();
