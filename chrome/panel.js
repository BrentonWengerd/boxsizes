/* Built from src/panel.js. Run npm run build after editing src. */
(() => {
  // src/boxes.js
  var CATALOG_STORAGE_KEY = "boxCatalog";
  var SIZED_GROUP = "With a size";
  var UNSIZED_GROUP = "No size yet";
  var liveCatalog = [];
  function normalizeName(value) {
    return String(value || "").toLowerCase().replace(/×/g, "x").replace(/\s+/g, "").trim();
  }
  function namesMatch(a, b) {
    const left = String(a || "").trim().toLowerCase();
    const right = String(b || "").trim().toLowerCase();
    if (!left || !right) return false;
    if (left === right) return true;
    return normalizeName(left) === normalizeName(right);
  }
  function formatSize(box) {
    return `${box.l} \xD7 ${box.w} \xD7 ${box.h}`;
  }
  function cleanBox(box) {
    if (!box || typeof box !== "object") return null;
    const name = String(box.name || "").replace(/\s+/g, " ").trim();
    const l = Number(box.l);
    const w = Number(box.w);
    const h = Number(box.h);
    if (!name || !Number.isFinite(l) || !Number.isFinite(w) || !Number.isFinite(h)) return null;
    return {
      name,
      l,
      w,
      h,
      shortcut: String(box.shortcut || "").replace(/\s+/g, " ").trim()
    };
  }
  function sanitizeCatalog(catalog) {
    if (!Array.isArray(catalog)) return [];
    return catalog.map(cleanBox).filter(Boolean);
  }
  function hasSize(box) {
    return Number(box && box.l) !== 0 || Number(box && box.w) !== 0 || Number(box && box.h) !== 0;
  }
  function groupCatalog(catalog, query = "") {
    const q = String(query || "").trim().toLowerCase();
    const sized = [];
    const unsized = [];
    for (const box of sanitizeCatalog(catalog)) {
      if (q) {
        const blob = `${box.name} ${box.l} ${box.w} ${box.h} ${box.shortcut || ""}`.toLowerCase();
        if (!blob.includes(q)) continue;
      }
      if (hasSize(box)) sized.push(box);
      else unsized.push(box);
    }
    const groups = [];
    if (sized.length) groups.push({ title: SIZED_GROUP, boxes: sized });
    if (unsized.length) groups.push({ title: UNSIZED_GROUP, boxes: unsized });
    return groups;
  }
  var MODIFIERS = {
    cmd: "meta",
    command: "meta",
    meta: "meta",
    ctrl: "ctrl",
    control: "ctrl",
    alt: "alt",
    option: "alt",
    opt: "alt",
    shift: "shift"
  };
  function parseHotkey(text) {
    const raw = String(text || "").trim();
    if (!raw) return null;
    const parts = raw.split(/\s*\+\s*/).map((part) => part.trim()).filter(Boolean);
    if (parts.length < 2) return null;
    const parsed = { meta: false, ctrl: false, alt: false, shift: false, key: "" };
    const keyPart = parts[parts.length - 1];
    if (!keyPart || MODIFIERS[keyPart.toLowerCase()]) return null;
    for (const part of parts.slice(0, -1)) {
      const mod = MODIFIERS[part.toLowerCase()];
      if (!mod) return null;
      parsed[mod] = true;
    }
    if (!parsed.meta && !parsed.ctrl && !parsed.alt && !parsed.shift) return null;
    parsed.key = keyPart.length === 1 ? keyPart.toUpperCase() : keyPart;
    return parsed;
  }
  function hotkeyMatchesEvent(hotkey, event) {
    if (!event || event.repeat) return false;
    const parsed = typeof hotkey === "string" || hotkey == null ? parseHotkey(hotkey) : hotkey;
    if (!parsed || !parsed.key) return false;
    if (Boolean(event.metaKey) !== Boolean(parsed.meta)) return false;
    if (Boolean(event.ctrlKey) !== Boolean(parsed.ctrl)) return false;
    if (Boolean(event.altKey) !== Boolean(parsed.alt)) return false;
    if (Boolean(event.shiftKey) !== Boolean(parsed.shift)) return false;
    const key = String(event.key || "");
    if (!key || key === "Control" || key === "Meta" || key === "Alt" || key === "Shift") return false;
    return key.toLowerCase() === String(parsed.key).toLowerCase();
  }
  function boxByShortcut(event, catalog = liveCatalog) {
    const list = Array.isArray(catalog) ? catalog : liveCatalog;
    if (!event || typeof event !== "object") return null;
    return list.find((item) => item && item.shortcut && hotkeyMatchesEvent(item.shortcut, event)) || null;
  }
  function ariaShortcut(text) {
    const parsed = parseHotkey(text);
    if (!parsed) return "";
    const mods = [];
    if (parsed.ctrl) mods.push("Control");
    if (parsed.meta) mods.push("Meta");
    if (parsed.alt) mods.push("Alt");
    if (parsed.shift) mods.push("Shift");
    mods.push(parsed.key.length === 1 ? parsed.key.toUpperCase() : parsed.key);
    return mods.join("+");
  }

  // src/ship-rules.js
  var SERVICE = {
    ground: "UPS\xAE Ground",
    saver: "UPS Ground Saver\xAE 1 lb or Greater"
  };
  function shortService(name) {
    if (namesMatch(name, SERVICE.ground)) return "UPS Ground";
    if (namesMatch(name, SERVICE.saver)) return "SurePost";
    return name;
  }

  // src/report.js
  function withService(base, svc) {
    if (!svc || base.startsWith("\u26A0")) return base;
    if (svc.needsWeight) return `\u26A0 ${base}. Enter the weight, then pick the box again.`;
    if (!svc.wanted) return base;
    if (!svc.set) return `\u26A0 ${base}, but couldn't set ${shortService(svc.wanted)}. Pick it in Service.`;
    return `${base} \xB7 ${shortService(svc.wanted)}`;
  }
  function describeFill(box, result) {
    const size = formatSize(box);
    if (!result || !result.dimsSet && !result.packageSet) {
      return "Couldn't find the package size fields. Open an order, then try again.";
    }
    if (result.verified === false && !result.stale) {
      const got = result.got || {};
      const shown = [got.L, got.W, got.H].map((v) => v === null || v === void 0 ? "?" : v).join(" \xD7 ");
      const pkg = result.packageName || "not set";
      return `\u26A0 Check this order: package is \u201C${pkg}\u201D, size is ${shown}. Expected ${box.name} at ${size}.`;
    }
    let base = `Set package to ${box.name}`;
    if (result.dimsSet && result.packageSet) base = `Applied ${box.name}`;
    else if (result.dimsSet) base = `Filled size ${size}`;
    return withService(base, result.service);
  }

  // src/styles.js
  var WIDGET_CSS = `
  :host {
    font-family: "Avenir Next", "Segoe UI", sans-serif;
    color: #241c14;
    font-size: 14px;
    line-height: 1.35;
  }
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  button, input { font: inherit; color: inherit; }
  .bs-wrap { display: contents; }
  .bs-launcher {
    position: fixed;
    top: 8px;
    right: 14px;
    z-index: 2;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    border: 0;
    background: #6200EE;
    color: #fff;
    border-radius: 999px;
    padding: 10px 16px 10px 12px;
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0.01em;
    cursor: pointer;
    pointer-events: auto;
    box-shadow: 0 8px 22px rgba(36, 28, 20, 0.28);
  }
  .bs-launcher:hover,
  .bs-launcher:active {
    background: #3700B3;
  }
  .bs-launcher:focus-visible,
  .bs-hide:focus-visible,
  .bs-auto:focus-visible,
  .bs-reload:focus-visible,
  .bs-gear:focus-visible,
  .bs-choice:focus-visible,
  .bs-card:focus-visible,
  .bs-search:focus-visible {
    outline: 2px solid #6200EE;
    outline-offset: 2px;
  }
  .bs-mark {
    width: 18px;
    height: 18px;
    border-radius: 4px;
    background: #fbf7f1;
    box-shadow: inset 0 0 0 2px #6200EE, inset 0 -6px 0 #E4D4FB;
  }
  .bs-dot {
    width: 9px;
    height: 9px;
    border-radius: 99px;
    background: #f0c36a;
  }
  .bs-dot.ready { background: #ffffff; }
  .bs-panel {
    position: fixed;
    left: 12px;
    top: 68px;
    z-index: 1;
    width: 520px;
    height: 640px;
    pointer-events: auto;
    background: #fbf7f1;
    border: 1px solid #e4d8c6;
    border-radius: 16px;
    box-shadow: 0 18px 44px rgba(36, 28, 20, 0.18);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .bs-header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 16px 8px;
    cursor: grab;
    user-select: none;
    touch-action: none;
    position: relative;
    z-index: 2;
  }
  .bs-header:active { cursor: grabbing; }
  .bs-header button:active { cursor: pointer; }
  .bs-header button,
  .bs-header input { cursor: pointer; touch-action: auto; }
  .bs-title {
    font-weight: 700;
    font-size: 18px;
    margin-right: auto;
  }
  .bs-auto, .bs-hide {
    border: 1px solid #d9cfc0;
    background: #fffdf9;
    color: #5c5146;
    border-radius: 999px;
    padding: 4px 10px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }
  .bs-reload {
    width: 28px;
    height: 28px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid #d9cfc0;
    background: #fffdf9;
    color: #5c5146;
    border-radius: 999px;
    flex: none;
  }
  .bs-reload svg {
    display: block;
    width: 16px;
    height: 16px;
  }
  .bs-reload:hover {
    border-color: #6200EE;
    color: #6200EE;
  }
  .bs-auto[aria-pressed="true"] {
    background: #6200EE;
    border-color: #6200EE;
    color: #fff;
  }
  .bs-auto[aria-pressed="true"]:hover,
  .bs-auto[aria-pressed="true"]:active {
    background: #3700B3;
    border-color: #3700B3;
  }
  .bs-settings {
    position: relative;
    flex: none;
  }
  .bs-gear {
    width: 28px;
    height: 28px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid #d9cfc0;
    background: #fffdf9;
    color: #5c5146;
    border-radius: 999px;
  }
  .bs-gear svg {
    display: block;
    width: 16px;
    height: 16px;
  }
  .bs-gear:hover {
    border-color: #6200EE;
    color: #6200EE;
  }
  .bs-gear[aria-expanded="true"] {
    background: #6200EE;
    border-color: #6200EE;
    color: #fff;
  }
  .bs-gear[aria-expanded="true"]:hover,
  .bs-gear[aria-expanded="true"]:active {
    background: #3700B3;
    border-color: #3700B3;
  }
  .bs-menu {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    z-index: 5;
    min-width: 172px;
    padding: 6px;
    background: #fffdf9;
    border: 1px solid #e4d8c6;
    border-radius: 12px;
    box-shadow: 0 12px 28px rgba(36, 28, 20, 0.16);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .bs-choice {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    border: 0;
    background: transparent;
    text-align: left;
    border-radius: 8px;
    padding: 8px 10px;
    font-size: 13px;
    font-weight: 600;
    color: #241c14;
    white-space: nowrap;
  }
  .bs-choice:hover { background: #f3eee6; }
  .bs-choice[aria-checked="true"] {
    background: #EDE7F6;
    color: #6200EE;
  }
  .bs-choice[aria-checked="true"]::after {
    content: "\u2713";
    font-weight: 700;
  }
  .bs-search {
    margin: 0 12px 8px;
    border: 1px solid #e0d5c4;
    background: #fff;
    border-radius: 10px;
    padding: 8px 10px;
  }
  .bs-status, .bs-foot {
    margin: 0;
    padding: 0 12px 8px;
    color: #6e6256;
    font-size: 12px;
  }
  .bs-list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
    grid-auto-rows: max-content;
    align-content: start;
    flex: 1;
    min-height: 0;
    gap: 8px;
    overflow: auto;
    padding: 0 12px 12px;
    overscroll-behavior: contain;
  }
  .bs-group {
    grid-column: 1 / -1;
    margin: 4px 0 0;
    font-size: 12px;
    font-weight: 700;
    color: #5c5146;
  }
  .bs-group:first-child { margin-top: 0; }
  .bs-card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
    text-align: left;
    min-height: 64px;
    padding: 8px;
    border-radius: 12px;
    border: 1px solid #e6dccb;
    background: #fffdf9;
    cursor: pointer;
  }
  .bs-card:hover { border-color: #6200EE; }
  .bs-card.bs-on {
    border-color: #6200EE;
    box-shadow: inset 0 0 0 1px #6200EE;
    background: #f6f0fc;
  }
  .bs-card.bs-warn { background: #fbf1dc; border-color: #e4c48a; }
  .bs-card.bs-on.bs-warn {
    border-color: #6200EE;
    box-shadow: inset 0 0 0 1px #6200EE;
    background: #fbf1dc;
  }
  .bs-card-top, .bs-name, .bs-dims, .bs-flag {
    display: flex;
    width: 100%;
  }
  .bs-card-top { align-items: flex-start; justify-content: space-between; gap: 6px; }
  .bs-name {
    font-weight: 700;
    font-size: 13px;
    word-break: break-word;
  }
  .bs-dims {
    font-family: ui-monospace, "SF Mono", Menlo, monospace;
    font-size: 12px;
    color: #3d463c;
  }
  .bs-flag {
    color: #8d5b12;
    font-size: 11px;
    font-weight: 600;
  }
  kbd {
    flex: none;
    font-family: ui-monospace, "SF Mono", Menlo, monospace;
    font-size: 10px;
    border: 1px solid #e0d5c4;
    background: #f6f1e8;
    border-radius: 5px;
    padding: 2px 4px;
    color: #5c5146;
  }
  .bs-empty {
    grid-column: 1 / -1;
    margin: 8px 0 16px;
    color: #6e6256;
  }
  .bs-toast {
    position: fixed;
    left: 12px;
    bottom: 16px;
    z-index: 2;
    pointer-events: auto;
    max-width: 420px;
    background: #241c14;
    color: #fbf7f1;
    border-radius: 10px;
    padding: 8px 10px;
    font-size: 13px;
    box-shadow: 0 8px 20px rgba(36, 28, 20, 0.2);
  }
  .bs-toast.bs-toast-warn {
    background: #8a2a12;
    font-weight: 600;
  }
  .bs-foot { padding-bottom: 12px; }
  .bs-resize {
    position: absolute;
    touch-action: none;
    z-index: 3;
  }
  .bs-resize-x {
    top: 0;
    right: 0;
    width: 14px;
    height: 100%;
    cursor: ew-resize;
  }
  .bs-resize-x::after {
    content: "";
    position: absolute;
    top: 50%;
    right: 4px;
    width: 4px;
    height: 36px;
    margin-top: -18px;
    border-radius: 3px;
    background: #c9bba8;
  }
  .bs-resize-y {
    left: 0;
    bottom: 0;
    width: calc(100% - 14px);
    height: 14px;
    cursor: ns-resize;
  }
  .bs-resize-y::after {
    content: "";
    position: absolute;
    left: 50%;
    bottom: 4px;
    width: 36px;
    height: 4px;
    margin-left: -18px;
    border-radius: 3px;
    background: #c9bba8;
  }
  @media (prefers-reduced-motion: reduce) {
    .bs-panel { animation: none; }
  }
`;

  // src/window-mode.js
  var WINDOW_MODE_PAGE = "page";
  var WINDOW_MODE_POPUP = "popup";
  var WINDOW_MESSAGE = "boxsizes:window";
  var APPLY_MESSAGE = "boxsizes:apply";
  var CONFIG_MESSAGE = "boxsizes:config";
  var RELOAD_MESSAGE = "boxsizes:reload";
  var WINDOW_CHOICES = [
    { mode: WINDOW_MODE_PAGE, label: "On this page" },
    { mode: WINDOW_MODE_POPUP, label: "Own window" }
  ];
  function normalizeWindowMode(value) {
    return value === WINDOW_MODE_POPUP ? WINDOW_MODE_POPUP : WINDOW_MODE_PAGE;
  }
  function choiceWindowAction(mode) {
    return normalizeWindowMode(mode) === WINDOW_MODE_POPUP ? "popup" : "page";
  }

  // src/panel.js
  var ext = globalThis.chrome ?? globalThis.browser;
  var NO_ORDER = "Open a ShipStation order, then try again.";
  mount();
  function mount() {
    document.title = "Berlin Seed Software (box-size.ext)";
    document.documentElement.style.height = "100%";
    document.body.style.margin = "0";
    document.body.style.height = "100%";
    document.body.style.background = "#fbf7f1";
    const host = document.createElement("div");
    host.id = "boxsizes-root";
    host.style.cssText = 'position:fixed;inset:0;margin:0;color:#241c14;font-family:"Avenir Next","Segoe UI",sans-serif;font-size:14px;';
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = WIDGET_CSS;
    const panel = el("section", "bs-panel");
    panel.setAttribute("aria-label", "Box sizes");
    panel.style.position = "absolute";
    panel.style.left = "0";
    panel.style.top = "0";
    panel.style.width = "100%";
    panel.style.height = "100%";
    panel.style.maxHeight = "none";
    panel.style.border = "0";
    panel.style.borderRadius = "0";
    panel.style.boxShadow = "none";
    const header = el("div", "bs-header");
    header.style.cursor = "default";
    const title = el("div", "bs-title", "Box sizes");
    const autoButton = el("button", "bs-auto", "Auto");
    autoButton.type = "button";
    const reloadButton = el("button", "bs-reload");
    reloadButton.type = "button";
    reloadButton.setAttribute("aria-label", "Reload boxes");
    reloadButton.title = "Reload boxes";
    reloadButton.append(reloadIcon());
    const hideButton = el("button", "bs-hide", "Hide");
    hideButton.type = "button";
    const settings = el("div", "bs-settings");
    const gearButton = el("button", "bs-gear");
    gearButton.type = "button";
    gearButton.setAttribute("aria-label", "Settings");
    gearButton.title = "Settings";
    gearButton.setAttribute("aria-haspopup", "menu");
    gearButton.setAttribute("aria-expanded", "false");
    gearButton.setAttribute("aria-controls", "bs-window-menu");
    gearButton.append(gearIcon());
    const menu = el("div", "bs-menu");
    menu.id = "bs-window-menu";
    menu.hidden = true;
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", "Settings");
    const choices = /* @__PURE__ */ new Map();
    for (const choice of WINDOW_CHOICES) {
      const button = el("button", "bs-choice", choice.label);
      button.type = "button";
      button.setAttribute("role", "menuitemradio");
      button.dataset.mode = choice.mode;
      choices.set(choice.mode, button);
      menu.append(button);
    }
    settings.append(gearButton, menu);
    header.append(title, autoButton, reloadButton, hideButton, settings);
    const search = el("input", "bs-search");
    search.type = "search";
    search.placeholder = "Search boxes";
    search.setAttribute("aria-label", "Search boxes");
    const status = el("p", "bs-status", "Pick a box to fill the open order.");
    const list = el("div", "bs-list");
    const toast = el("div", "bs-toast");
    toast.hidden = true;
    toast.setAttribute("role", "status");
    panel.append(header, search, status, list, toast);
    shadow.append(style, panel);
    document.body.append(host);
    let autoFill = true;
    let windowMode = "popup";
    let menuOpen = false;
    let activeName = "";
    let applying = false;
    let toastTimer = 0;
    let catalog = [];
    let catalogReady = false;
    function markWindowMode() {
      for (const [mode, button] of choices) {
        const on = mode === windowMode;
        button.setAttribute("aria-checked", on ? "true" : "false");
        button.classList.toggle("bs-on", on);
      }
    }
    function setMenuOpen(next) {
      menuOpen = next;
      menu.hidden = !next;
      gearButton.setAttribute("aria-expanded", next ? "true" : "false");
      if (!next) return;
      const current = choices.get(windowMode) || choices.get("popup");
      if (current) current.focus({ preventScroll: true });
    }
    function chooseWindowMode(mode) {
      windowMode = normalizeWindowMode(mode);
      markWindowMode();
      setMenuOpen(false);
      gearButton.focus({ preventScroll: true });
      storageSet({ windowMode }, () => {
        send({ type: WINDOW_MESSAGE, action: choiceWindowAction(windowMode) });
      });
    }
    function setAuto(next, { notify = true } = {}) {
      autoFill = next !== false;
      autoButton.setAttribute("aria-pressed", autoFill ? "true" : "false");
      autoButton.title = autoFill ? "Auto-fill is on. Picking a package in ShipStation's Package list fills its inches. Opening an order never changes it." : "Auto-fill is off. Click a card or use its preset hotkey.";
      if (!notify) return;
      storageSet({ autoFill });
      send({ type: CONFIG_MESSAGE, autoFill });
    }
    function showToast(message) {
      status.textContent = message;
      toast.textContent = message;
      toast.hidden = false;
      const warn = message.startsWith("\u26A0") || message === NO_ORDER;
      toast.classList.toggle("bs-toast-warn", warn);
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => {
        toast.hidden = true;
      }, warn ? 9e3 : 2800);
    }
    function useCatalog(next) {
      catalog = sanitizeCatalog(next);
      render(search.value);
    }
    function render(query) {
      list.replaceChildren();
      if (!catalog.length) {
        if (catalogReady) list.append(el("p", "bs-empty", "Waiting for the shipment form."));
        return;
      }
      const groups = groupCatalog(catalog, query);
      if (!groups.length) {
        list.append(el("p", "bs-empty", "No box matches that search."));
        return;
      }
      for (const group of groups) {
        list.append(el("h3", "bs-group", group.title));
        for (const box of group.boxes) list.append(card(box));
      }
    }
    function card(box) {
      const button = el("button", "bs-card");
      button.type = "button";
      button.dataset.name = box.name;
      if (box.name === activeName) button.classList.add("bs-on");
      const shortcut = String(box.shortcut || "").trim();
      const aria = ariaShortcut(shortcut);
      if (aria) button.setAttribute("aria-keyshortcuts", aria);
      const topRow = el("span", "bs-card-top");
      topRow.append(el("span", "bs-name", box.name));
      if (shortcut) topRow.append(kbd(shortcut));
      button.append(topRow, el("span", "bs-dims", formatSize(box)));
      button.title = shortcut ? `${box.name}, ${formatSize(box)} inches, ${shortcut}` : `${box.name}, ${formatSize(box)} inches`;
      button.addEventListener("click", () => onApply(box));
      return button;
    }
    function markActive(name) {
      activeName = name;
      for (const button of list.querySelectorAll(".bs-card")) {
        button.classList.toggle("bs-on", button.dataset.name === name);
      }
    }
    async function onApply(box) {
      if (applying) return;
      applying = true;
      markActive(box.name);
      try {
        const response = await send({
          type: APPLY_MESSAGE,
          box: {
            name: box.name,
            l: box.l,
            w: box.w,
            h: box.h,
            shortcut: box.shortcut || ""
          }
        });
        if (!response || response.ok === false) {
          showToast(NO_ORDER);
          return;
        }
        showToast(describeFill(box, response.result));
      } finally {
        applying = false;
      }
    }
    search.addEventListener("input", () => render(search.value));
    reloadButton.addEventListener("pointerdown", (event) => {
      event.stopPropagation();
    });
    reloadButton.addEventListener("click", () => {
      send({ type: RELOAD_MESSAGE }).then((response) => {
        if (!response || response.ok === false) showToast(NO_ORDER);
      });
    });
    hideButton.addEventListener("click", () => {
      send({ type: WINDOW_MESSAGE, action: "close" }).then(() => window.close());
    });
    autoButton.addEventListener("click", () => setAuto(!autoFill));
    gearButton.addEventListener("click", () => setMenuOpen(!menuOpen));
    for (const [mode, button] of choices) {
      button.addEventListener("click", () => chooseWindowMode(mode));
    }
    shadow.addEventListener("pointerdown", (event) => {
      if (!menuOpen || settings.contains(event.target)) return;
      setMenuOpen(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && menuOpen) {
        event.preventDefault();
        setMenuOpen(false);
        gearButton.focus({ preventScroll: true });
        return;
      }
      if (event.target === search || event.composedPath && event.composedPath().includes(search)) return;
      const box = boxByShortcut(event, catalog);
      if (!box) return;
      event.preventDefault();
      event.stopPropagation();
      onApply(box);
    }, true);
    markWindowMode();
    setAuto(true, { notify: false });
    render("");
    storageGet({ autoFill: true, windowMode: "popup", [CATALOG_STORAGE_KEY]: [] }).then((data) => {
      if (!host.isConnected) return;
      windowMode = normalizeWindowMode(data.windowMode);
      markWindowMode();
      setAuto(data.autoFill !== false, { notify: false });
      catalogReady = true;
      if (Array.isArray(data[CATALOG_STORAGE_KEY])) useCatalog(data[CATALOG_STORAGE_KEY]);
      else render(search.value);
    });
    if (ext.storage && ext.storage.onChanged) {
      ext.storage.onChanged.addListener((changes, area) => {
        if (area !== "local" || !host.isConnected) return;
        if (changes.autoFill && changes.autoFill.newValue !== false !== autoFill) {
          setAuto(changes.autoFill.newValue !== false, { notify: false });
        }
        if (changes.windowMode) {
          const next = normalizeWindowMode(changes.windowMode.newValue);
          if (next !== windowMode) {
            windowMode = next;
            markWindowMode();
          }
        }
        if (changes[CATALOG_STORAGE_KEY] && Array.isArray(changes[CATALOG_STORAGE_KEY].newValue)) {
          catalogReady = true;
          useCatalog(changes[CATALOG_STORAGE_KEY].newValue);
        }
      });
    }
  }
  function send(message) {
    return new Promise((resolve) => {
      try {
        ext.runtime.sendMessage(message, (response) => {
          const err = ext.runtime.lastError;
          if (err) resolve({ ok: false, reason: "no-shipstation" });
          else resolve(response || { ok: false, reason: "no-shipstation" });
        });
      } catch (error) {
        resolve({ ok: false, reason: "no-shipstation" });
      }
    });
  }
  function storageGet(defaults) {
    return new Promise((resolve) => {
      try {
        ext.storage.local.get(defaults, (data) => {
          if (ext.runtime.lastError) resolve(defaults);
          else resolve({ ...defaults, ...data });
        });
      } catch (error) {
        resolve(defaults);
      }
    });
  }
  function storageSet(data, done) {
    try {
      ext.storage.local.set(data, () => {
        void ext.runtime.lastError;
        if (typeof done === "function") done();
      });
    } catch (error) {
      if (typeof done === "function") done();
    }
  }
  function kbd(text) {
    const node = document.createElement("kbd");
    node.textContent = text;
    return node;
  }
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function reloadIcon() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    path.setAttribute("d", "M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5");
    svg.append(path);
    return svg;
  }
  function gearIcon() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("fill", "currentColor");
    path.setAttribute("fill-rule", "evenodd");
    path.setAttribute(
      "d",
      "M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.5.5 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.5.5 0 0 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.31-.08.63-.08.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.03-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z"
    );
    svg.append(path);
    return svg;
  }
})();
