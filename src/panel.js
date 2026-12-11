import { CATALOG_STORAGE_KEY, ariaShortcut, boxByShortcut, formatSize, groupCatalog, sanitizeCatalog } from "./boxes.js";
import { describeFill } from "./report.js";
import { WIDGET_CSS } from "./styles.js";
import {
  APPLY_MESSAGE,
  CONFIG_MESSAGE,
  RELOAD_MESSAGE,
  WINDOW_CHOICES,
  WINDOW_MESSAGE,
  choiceWindowAction,
  normalizeWindowMode,
} from "./window-mode.js";

const ext = globalThis.chrome ?? globalThis.browser;
const NO_ORDER = "Open a ShipStation order, then try again.";

mount();

function mount() {
  document.title = "Berlin Seed Software (box-size.ext)";
  document.documentElement.style.height = "100%";
  document.body.style.margin = "0";
  document.body.style.height = "100%";
  document.body.style.background = "#fbf7f1";

  const host = document.createElement("div");
  host.id = "boxsizes-root";
  host.style.cssText = "position:fixed;inset:0;margin:0;color:#241c14;font-family:\"Avenir Next\",\"Segoe UI\",sans-serif;font-size:14px;";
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
  const choices = new Map();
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
    autoButton.title = autoFill
      ? "Auto-fill is on. Picking a package in ShipStation's Package list fills its inches. Opening an order never changes it."
      : "Auto-fill is off. Click a card or use its preset hotkey.";
    if (!notify) return;
    storageSet({ autoFill });
    send({ type: CONFIG_MESSAGE, autoFill });
  }

  function showToast(message) {
    status.textContent = message;
    toast.textContent = message;
    toast.hidden = false;
    const warn = message.startsWith("⚠") || message === NO_ORDER;
    toast.classList.toggle("bs-toast-warn", warn);
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.hidden = true;
    }, warn ? 9000 : 2800);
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
      const message = String(query || "").trim()
        ? "No box matches that search."
        : "No boxes with a size yet.";
      list.append(el("p", "bs-empty", message));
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
    button.title = shortcut
      ? `${box.name}, ${formatSize(box)} inches, ${shortcut}`
      : `${box.name}, ${formatSize(box)} inches`;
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
          shortcut: box.shortcut || "",
        },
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
    if (event.target === search || (event.composedPath && event.composedPath().includes(search))) return;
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
      if (changes.autoFill && (changes.autoFill.newValue !== false) !== autoFill) {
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
    "M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.5.5 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.5.5 0 0 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.31-.08.63-.08.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.03-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z",
  );
  svg.append(path);
  return svg;
}
