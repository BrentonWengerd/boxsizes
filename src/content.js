import {
  CATALOG_STORAGE_KEY,
  acceptCatalog,
  ariaShortcut,
  boxByName,
  boxByShortcut,
  formatSize,
  groupCatalog,
  setCatalog,
  visibleCatalog,
} from "./boxes.js";
import { CATALOG_ATTR, CATALOG_EVENT, CATALOG_SOURCE_ATTR, SOURCE_SCAN } from "./catalog.js";
import { hostAllowed } from "./sites.js";
import { CMD_ATTR, RES_ATTR, applyBox, inspectForm } from "./fill.js";
import { describeFill, withService } from "./report.js";
import { WIDGET_CSS } from "./styles.js";
import {
  APPLY_MESSAGE,
  CONFIG_MESSAGE,
  RELOAD_MESSAGE,
  WINDOW_CHOICES,
  WINDOW_MESSAGE,
  WINDOW_MODE_POPUP,
  choiceWindowAction,
  loadWindowAction,
  normalizeWindowMode,
} from "./window-mode.js";

let resultObserver = null;
let statusTimer = 0;
let keyListener = null;
let resizeListener = null;
let outsideListener = null;
let shadowListener = null;
let runtimeListener = null;
let storageListener = null;

if (hostAllowed(location.hostname)) {
  mount();
  window.setInterval(() => {
    if (!document.getElementById("boxsizes-root")) mount();
  }, 2000);
}

function listenRuntime(handler) {
  const onMessage = chrome.runtime && chrome.runtime.onMessage;
  if (runtimeListener && onMessage) onMessage.removeListener(runtimeListener);
  runtimeListener = handler;
  if (onMessage) onMessage.addListener(runtimeListener);
}

function listenStorage(handler) {
  const onChanged = chrome.storage && chrome.storage.onChanged;
  if (storageListener && onChanged) onChanged.removeListener(storageListener);
  storageListener = handler;
  if (onChanged) onChanged.addListener(storageListener);
}

function mount() {
  if (resultObserver) resultObserver.disconnect();
  window.clearInterval(statusTimer);
  if (keyListener) document.removeEventListener("keydown", keyListener, true);
  if (resizeListener) window.removeEventListener("resize", resizeListener);
  if (outsideListener) document.removeEventListener("pointerdown", outsideListener, true);
  outsideListener = null;
  shadowListener = null;
  document.getElementById("boxsizes-root")?.remove();

  const host = document.createElement("div");
  host.id = "boxsizes-root";
  pin(host, "position", "fixed");
  pin(host, "z-index", "2147483646");
  pin(host, "inset", "0");
  pin(host, "margin", "0");
  pin(host, "padding", "0");
  pin(host, "border", "0");
  pin(host, "background", "transparent");
  pin(host, "width", "auto");
  pin(host, "height", "auto");
  pin(host, "max-width", "none");
  pin(host, "color", "#241c14");
  pin(host, "font-family", '"Avenir Next", "Segoe UI", sans-serif');
  pin(host, "font-size", "14px");
  pin(host, "line-height", "1.35");
  pin(host, "display", "block");
  pin(host, "pointer-events", "none");
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = WIDGET_CSS;
  const wrap = el("div", "bs-wrap");
  const launcher = el("button", "bs-launcher", "");
  launcher.type = "button";
  launcher.append(el("span", "bs-mark"), document.createTextNode("Boxes"), el("span", "bs-dot"));
  const dot = launcher.querySelector(".bs-dot");

  const panel = el("section", "bs-panel");
  panel.hidden = true;
  panel.setAttribute("aria-label", "Box sizes");
  const header = el("div", "bs-header");
  const title = el("div", "bs-title", "Box sizes");
  const autoButton = el("button", "bs-auto", "Auto");
  autoButton.type = "button";
  autoButton.title = "When you pick a package in ShipStation's Package list, fill its inches.";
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
  const status = el("p", "bs-status", "Looking for the package fields…");
  const list = el("div", "bs-list");
  const foot = el("p", "bs-foot", "Drag the header to move. Drag the right edge for width and the bottom edge for height.");
  const resizeWidth = el("div", "bs-resize bs-resize-x");
  resizeWidth.setAttribute("role", "separator");
  resizeWidth.setAttribute("aria-orientation", "vertical");
  resizeWidth.setAttribute("aria-label", "Drag to change the width");
  const resizeHeight = el("div", "bs-resize bs-resize-y");
  resizeHeight.setAttribute("role", "separator");
  resizeHeight.setAttribute("aria-orientation", "horizontal");
  resizeHeight.setAttribute("aria-label", "Drag to change the height");
  panel.append(header, search, status, list, foot, resizeWidth, resizeHeight);
  const toast = el("div", "bs-toast");
  toast.hidden = true;
  toast.setAttribute("role", "status");
  wrap.append(launcher, panel, toast);
  shadow.append(style, wrap);
  document.documentElement.appendChild(host);

  let open = true;
  let autoFill = true;
  let left = 12;
  let top = 68;
  let width = 520;
  let height = 640;
  let fittedWidth = 0;
  let fittedToColumn = false;
  let fitTries = 0;
  let userPlaced = false;
  let windowMode = "page";
  let menuOpen = false;
  let modeTouched = false;
  let storageReady = false;
  let seenPath = location.pathname;
  let activeName = "";
  let applying = false;
  let toastTimer = 0;
  let seq = 0;
  let catalog = [];
  let catalogJson = "";
  let persistedJson = "";
  let catalogReady = false;
  let storageLoaded = false;
  let sawNetwork = false;
  const pending = new Map();

  function commitCatalog(next, persist) {
    const json = JSON.stringify(next);
    if (json !== catalogJson) {
      catalogJson = json;
      catalog = next;
      setCatalog(catalog);
      render(search.value);
    }
    if (persist && catalog.length && json !== persistedJson) {
      persistedJson = json;
      storageSet({ [CATALOG_STORAGE_KEY]: catalog });
    }
  }

  function useCatalog(next, { persist = false, source = "network" } = {}) {
    if (source === "storage") {
      catalogReady = true;
      storageLoaded = true;
      if (sawNetwork) return;
      const saved = visibleCatalog(next, null);
      if (catalog.length > saved.length) {
        commitCatalog(catalog, true);
        return;
      }
      if (catalog.length && catalog.length === saved.length) {
        if (JSON.stringify(catalog) !== JSON.stringify(saved)) commitCatalog(catalog, true);
        else persistedJson = JSON.stringify(saved);
        return;
      }
      persistedJson = JSON.stringify(saved);
      if (!saved.length) {
        render(search.value);
        return;
      }
      commitCatalog(saved, false);
      return;
    }
    if (source !== SOURCE_SCAN) sawNetwork = true;
    catalogReady = true;
    const accepted = acceptCatalog(catalog, next, source === SOURCE_SCAN ? SOURCE_SCAN : "network");
    const mayPersist = persist && (source !== SOURCE_SCAN || storageLoaded);
    commitCatalog(accepted, mayPersist);
  }

  function catalogSource() {
    return document.documentElement.getAttribute(CATALOG_SOURCE_ATTR) === SOURCE_SCAN ? SOURCE_SCAN : "network";
  }

  function readCatalogAttr() {
    const raw = document.documentElement.getAttribute(CATALOG_ATTR);
    if (!raw) return;
    try {
      useCatalog(JSON.parse(raw), { persist: true, source: catalogSource() });
    } catch (error) {
      // Ignore a partial attribute write.
    }
  }

  function place(nextLeft, nextTop, nextWidth, nextHeight) {
    if (nextWidth) width = clampWidth(nextWidth);
    const pos = clampPos(nextLeft, nextTop, width);
    left = pos.left;
    top = pos.top;
    height = clampHeight(nextHeight || height, top);
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
    panel.style.width = `${width}px`;
    panel.style.height = `${height}px`;
    panel.style.maxHeight = `${height}px`;
  }

  function dock() {
    if (!storageReady || !open || userPlaced) return;
    const edgeLeft = 12;
    const columnLeft = findShipmentColumnLeft();
    if (columnLeft && columnLeft - edgeLeft > 320) {
      fittedWidth = Math.round(columnLeft - edgeLeft - 8);
      fittedToColumn = true;
    } else if (!fittedWidth) {
      const sidebar = findTextRect(/^show sidebar$/i, true);
      fittedWidth = sidebar && sidebar.left > 480 ? Math.round(sidebar.left - edgeLeft - 8) : 560;
    }
    place(edgeLeft, 68, fittedWidth);
  }

  function rememberPlace() {
    userPlaced = true;
    fittedToColumn = true;
    storageSet({ placed: true, left, top, width, height });
  }

  function ownWindow() {
    return windowMode === WINDOW_MODE_POPUP;
  }

  function concealForOwnWindow() {
    panel.hidden = true;
    launcher.setAttribute("aria-pressed", "true");
  }

  function revealPagePanel() {
    open = true;
    panel.hidden = false;
    launcher.setAttribute("aria-pressed", "true");
    if (userPlaced) place(left, top, width);
    else dock();
  }

  function setOpen(next) {
    if (ownWindow()) {
      concealForOwnWindow();
      return;
    }
    open = next;
    if (!next) setMenuOpen(false);
    panel.hidden = !open;
    launcher.setAttribute("aria-pressed", next ? "true" : "false");
    if (userPlaced) place(left, top, width);
    else dock();
    storageSet({ open });
  }

  function setAuto(next) {
    autoFill = next;
    autoButton.setAttribute("aria-pressed", next ? "true" : "false");
    autoButton.title = next
      ? "Auto-fill is on. Picking a package in ShipStation's Package list fills its inches. Opening an order never changes it."
      : "Auto-fill is off. Click a card or use its preset hotkey.";
    send({ type: "config", autoFill });
    storageSet({ autoFill });
  }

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
    const current = choices.get(windowMode) || choices.get("page");
    if (current) current.focus({ preventScroll: true });
  }

  function chooseWindowMode(mode) {
    modeTouched = true;
    windowMode = normalizeWindowMode(mode);
    markWindowMode();
    setMenuOpen(false);
    gearButton.focus({ preventScroll: true });
    if (ownWindow()) concealForOwnWindow();
    else revealPagePanel();
    storageSet({ windowMode }, () => {
      requestWindow(choiceWindowAction(windowMode));
    });
  }

  function requestWindow(action) {
    try {
      chrome.runtime.sendMessage({ type: WINDOW_MESSAGE, action }, () => {
        void chrome.runtime.lastError;
      });
    } catch (error) {
      // The panel still works if the background worker is unavailable.
    }
  }

  function showToast(message) {
    toast.textContent = message;
    toast.hidden = false;
    const warn = message.startsWith("⚠");
    toast.classList.toggle("bs-toast-warn", warn);
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.hidden = true;
    }, warn ? 9000 : 2800);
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

  function updateStatus() {
    const pageReady = document.documentElement.hasAttribute("data-boxsizes-page");
    const form = inspectForm(document);
    dot.classList.toggle("ready", form.ready);
    if (!applying) {
      const current = form.packageName ? boxByName(form.packageName, catalog) : null;
      const name = current ? current.name : "";
      if (name !== activeName) markActive(name);
    }
    let text = "Waiting for the shipment form.";
    if (!pageReady) {
      text = "Refresh this page so box sizes can fill the form.";
    } else if (form.ready && form.packageName) {
      text = `Package “${form.packageName}” · ${form.length} × ${form.width} × ${form.height}`;
    } else if (form.ready) {
      text = `Size fields ${form.length} × ${form.width} × ${form.height}`;
    } else if (form.packageFound) {
      text = form.packageName
        ? `Package “${form.packageName}” · size fields not found`
        : "Package field found · size fields not found";
    }
    status.textContent = text;
    launcher.title = text;
  }

  function send(payload) {
    document.documentElement.setAttribute(CMD_ATTR, JSON.stringify({ ...payload, t: Date.now() }));
  }

  function requestApply(box) {
    const id = ++seq;
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => {
        pending.delete(id);
        resolve(null);
      }, 12000);
      pending.set(id, (result) => {
        window.clearTimeout(timer);
        resolve(result);
      });
      send({
        type: "apply",
        id,
        box: {
          name: box.name,
          l: box.l,
          w: box.w,
          h: box.h,
          shortcut: box.shortcut || "",
        },
      });
    });
  }

  async function onApply(box) {
    if (applying || !box) return null;
    applying = true;
    markActive(box.name);
    try {
      let result = await requestApply(box);
      if (!result) result = await applyBox(document, box, { focus: true });
      showToast(describeFill(box, result));
      return result;
    } finally {
      applying = false;
      updateStatus();
    }
  }

  resultObserver = new MutationObserver(() => {
    readCatalogAttr();
    const raw = document.documentElement.getAttribute(RES_ATTR);
    if (!raw) return;
    document.documentElement.removeAttribute(RES_ATTR);
    let data;
    try {
      data = JSON.parse(raw);
    } catch (error) {
      return;
    }
    if (data.type === "result" && pending.has(data.id)) {
      const finish = pending.get(data.id);
      pending.delete(data.id);
      finish(data.result);
      return;
    }
    if (data.type === "auto") {
      showToast(withService(`Filled ${data.size}`, data.service));
      updateStatus();
    }
  });
  resultObserver.observe(document.documentElement, { attributes: true, attributeFilter: [RES_ATTR, CATALOG_ATTR] });
  document.addEventListener(CATALOG_EVENT, (event) => {
    const detail = event.detail;
    if (Array.isArray(detail)) useCatalog(detail, { persist: true, source: "network" });
    else if (detail && Array.isArray(detail.catalog)) {
      useCatalog(detail.catalog, {
        persist: true,
        source: detail.source === SOURCE_SCAN ? SOURCE_SCAN : "network",
      });
    }
  });
  readCatalogAttr();

  search.addEventListener("input", () => render(search.value));
  hideButton.addEventListener("click", () => setOpen(false));
  reloadButton.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
  });
  reloadButton.addEventListener("click", () => {
    send({ type: "reload" });
  });
  autoButton.addEventListener("click", () => setAuto(!autoFill));
  launcher.addEventListener("click", () => {
    if (ownWindow()) {
      requestWindow("popup");
      return;
    }
    setOpen(!open);
  });
  gearButton.addEventListener("click", () => setMenuOpen(!menuOpen));
  for (const [mode, button] of choices) {
    button.addEventListener("click", () => chooseWindowMode(mode));
  }
  shadowListener = (event) => {
    if (!menuOpen) return;
    if (settings.contains(event.target)) return;
    setMenuOpen(false);
  };
  outsideListener = (event) => {
    if (!menuOpen) return;
    const path = typeof event.composedPath === "function" ? event.composedPath() : [];
    if (path.includes(host) || path.includes(settings)) return;
    setMenuOpen(false);
  };
  shadow.addEventListener("pointerdown", shadowListener);
  document.addEventListener("pointerdown", outsideListener, true);
  markWindowMode();
  bindMove(header);
  bindResize(resizeWidth);
  bindResizeHeight(resizeHeight);
  keyListener = onKey;
  resizeListener = () => {
    if (userPlaced) place(left, top, width);
    else dock();
  };
  document.addEventListener("keydown", keyListener, true);
  window.addEventListener("resize", resizeListener);

  render("");
  dock();
  window.requestAnimationFrame(() => {
    if (host.isConnected) dock();
  });
  updateStatus();
  statusTimer = window.setInterval(() => {
    updateStatus();
    if (location.pathname !== seenPath) {
      seenPath = location.pathname;
      if (!userPlaced) {
        fittedToColumn = false;
        fitTries = 0;
      }
      if (onOrdersPage() && !ownWindow()) setOpen(true);
    }
    if (open && !userPlaced && !fittedToColumn && fitTries < 40 && !ownWindow()) {
      fitTries += 1;
      dock();
    }
  }, 400);

  storageGet({
    autoFill: true,
    placed: false,
    left: 12,
    top: 68,
    width: 520,
    height: 640,
    windowMode: "page",
    [CATALOG_STORAGE_KEY]: [],
  }).then((data) => {
    if (!host.isConnected) return;
    storageReady = true;
    if (Array.isArray(data[CATALOG_STORAGE_KEY])) {
      useCatalog(data[CATALOG_STORAGE_KEY], { persist: false, source: "storage" });
    } else {
      catalogReady = true;
      render(search.value);
    }
    setAuto(data.autoFill !== false);
    if (!modeTouched) {
      windowMode = normalizeWindowMode(data.windowMode);
      markWindowMode();
      const action = loadWindowAction(windowMode);
      if (action) {
        concealForOwnWindow();
        requestWindow(action);
      }
    }
    if (data.placed && !userPlaced) {
      userPlaced = true;
      fittedToColumn = true;
      place(Number(data.left) || 12, Number(data.top) || 68, Number(data.width) || 520, Number(data.height) || 640);
    }
    if (ownWindow()) concealForOwnWindow();
    else if (onOrdersPage()) setOpen(true);
    else {
      open = true;
      panel.hidden = false;
      launcher.setAttribute("aria-pressed", "true");
    }
    if (!userPlaced) dock();
    updateStatus();
  });

  listenRuntime((message, sender, sendResponse) => {
    if (!message || typeof message !== "object" || !host.isConnected) return;
    if (message.type === APPLY_MESSAGE) {
      onApply(message.box).then(
        (result) => sendResponse({ ok: true, result }),
        () => sendResponse({ ok: false, reason: "failed" }),
      );
      return true;
    }
    if (message.type === CONFIG_MESSAGE) {
      setAuto(message.autoFill !== false);
      sendResponse({ ok: true });
      return true;
    }
    if (message.type === RELOAD_MESSAGE) {
      send({ type: "reload" });
      sendResponse({ ok: true });
      return true;
    }
  });

  listenStorage((changes, area) => {
    if (area !== "local" || !host.isConnected || !changes) return;
    if (changes.windowMode) {
      const next = normalizeWindowMode(changes.windowMode.newValue);
      if (next !== windowMode) {
        windowMode = next;
        modeTouched = true;
        markWindowMode();
        if (ownWindow()) concealForOwnWindow();
        else revealPagePanel();
      }
    }
    if (changes.autoFill && (changes.autoFill.newValue !== false) !== autoFill) {
      setAuto(changes.autoFill.newValue !== false);
    }
    if (changes[CATALOG_STORAGE_KEY] && Array.isArray(changes[CATALOG_STORAGE_KEY].newValue)) {
      useCatalog(changes[CATALOG_STORAGE_KEY].newValue, { persist: false, source: "storage" });
    }
  });

  function onKey(event) {
    if (event.key === "Escape" && menuOpen) {
      event.preventDefault();
      event.stopPropagation();
      setMenuOpen(false);
      gearButton.focus({ preventScroll: true });
      return;
    }
    if (event.key === "Escape" && open && pathHas(event, "bs-panel")) {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (pathHas(event, "bs-search")) return;
    const box = boxByShortcut(event, catalog);
    if (!box) return;
    event.preventDefault();
    event.stopPropagation();
    onApply(box);
  }

  function bindMove(handle) {
    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      if (event.target.closest("button, input, a, .bs-resize, .bs-menu, .bs-settings")) return;
      event.preventDefault();
      handle.setPointerCapture(event.pointerId);
      const startX = event.clientX;
      const startY = event.clientY;
      const originLeft = left;
      const originTop = top;
      let moved = false;
      function move(ev) {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!moved && Math.hypot(dx, dy) < 4) return;
        moved = true;
        userPlaced = true;
        place(originLeft + dx, originTop + dy, width, height);
      }
      function up() {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", up);
        if (moved) rememberPlace();
      }
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", up);
    });
  }

  function bindResize(handle) {
    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      handle.setPointerCapture(event.pointerId);
      const startX = event.clientX;
      const origin = width;
      function move(ev) {
        userPlaced = true;
        place(left, top, origin + (ev.clientX - startX), height);
      }
      function up() {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", up);
        rememberPlace();
      }
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", up);
    });
  }

  function bindResizeHeight(handle) {
    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      handle.setPointerCapture(event.pointerId);
      const startY = event.clientY;
      const origin = height;
      function move(ev) {
        userPlaced = true;
        place(left, top, width, origin + (ev.clientY - startY));
      }
      function up() {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", up);
        rememberPlace();
      }
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", up);
    });
  }

}

function pathHas(event, className) {
  return event.composedPath().some((node) => node?.classList?.contains(className));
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

function pin(node, prop, value) {
  node.style.setProperty(prop, value, "important");
}

function onOrdersPage() {
  return /\/orders(\/|$)/.test(location.pathname);
}

function ownText(node) {
  let text = "";
  for (const child of node.childNodes) {
    if (child.nodeType === 3) text += child.nodeValue;
  }
  return text.replace(/\s+/g, " ").trim();
}

function findShipmentColumnLeft() {
  const labels = [];
  collectShipmentLabels(document.body, labels);
  if (!labels.length) return null;
  labels.sort((a, b) => b.rect.left - a.rect.left || a.rect.top - b.rect.top);
  return columnEdge(labels[0].node, labels[0].rect);
}

function collectShipmentLabels(root, labels) {
  if (!root || !root.querySelectorAll) return;
  const nodes = root.querySelectorAll("h1, h2, h3, h4, h5, label, span, div, p, button, a");
  for (const node of nodes) {
    if (node.id === "boxsizes-root") continue;
    const text = compactLabel(node);
    if (!/^configure\s+shipment$/i.test(text)) continue;
    const rect = node.getBoundingClientRect();
    if (rect.width < 40 || rect.width > 460 || rect.height < 8 || rect.height > 72) continue;
    if (rect.bottom < 0 || rect.top > window.innerHeight * 0.6) continue;
    if (rect.left < window.innerWidth * 0.34) continue;
    labels.push({ node, rect });
  }
  const hosts = root.querySelectorAll ? root.querySelectorAll("*") : [];
  for (const node of hosts) {
    if (node.id === "boxsizes-root") continue;
    if (node.shadowRoot) collectShipmentLabels(node.shadowRoot, labels);
  }
}

function compactLabel(node) {
  const own = ownText(node);
  if (/^configure\s+shipment$/i.test(own)) return own;
  if (node.childElementCount > 8) return "";
  const text = (node.textContent || "").replace(/\s+/g, " ").trim();
  if (text.length > 32) return "";
  return text;
}

function columnEdge(node, labelRect) {
  let edge = labelRect.left;
  let current = node;
  for (let i = 0; i < 10; i += 1) {
    const parent = parentOf(current);
    if (!parent || parent === document.body || parent === document.documentElement) break;
    const rect = parent.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) break;
    if (rect.left < window.innerWidth * 0.28) break;
    if (rect.left < edge - 72) break;
    if (rect.width > window.innerWidth * 0.62) break;
    if (rect.left > labelRect.left + 8) break;
    edge = Math.min(edge, rect.left);
    current = parent;
  }
  return edge;
}

function parentOf(node) {
  if (node.parentElement) return node.parentElement;
  const root = node.getRootNode ? node.getRootNode() : null;
  return root && root.host ? root.host : null;
}

function findTextRect(pattern, preferRight) {
  if (!document.body) return null;
  const nodes = document.body.querySelectorAll("h1, h2, h3, h4, label, span, div, p, button, a");
  let best = null;
  for (const node of nodes) {
    const own = ownText(node);
    const text = own || (node.childElementCount <= 2 ? (node.textContent || "").replace(/\s+/g, " ").trim() : "");
    if (!pattern.test(text)) continue;
    const rect = node.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8 || rect.bottom < 0 || rect.top > window.innerHeight) continue;
    if (!best || (preferRight ? rect.left > best.left : rect.left < best.left)) best = rect;
  }
  return best;
}

function clampWidth(next) {
  const max = Math.max(280, window.innerWidth - 16);
  return Math.min(max, Math.max(280, Math.round(next)));
}

function clampHeight(next, atTop) {
  const max = Math.max(240, window.innerHeight - atTop - 8);
  return Math.min(max, Math.max(240, Math.round(next)));
}

function clampPos(x, y, panelWidth) {
  const maxLeft = Math.max(8, window.innerWidth - Math.min(panelWidth, window.innerWidth - 16) - 8);
  const maxTop = Math.max(8, window.innerHeight - 80);
  return {
    left: Math.min(maxLeft, Math.max(8, x)),
    top: Math.min(maxTop, Math.max(8, y)),
  };
}

function storageGet(defaults) {
  return new Promise((resolve) => {
    try {
      chrome.storage.local.get(defaults, (data) => {
        if (chrome.runtime.lastError) resolve(defaults);
        else resolve({ ...defaults, ...data });
      });
    } catch (error) {
      resolve(defaults);
    }
  });
}

function storageSet(data, done) {
  try {
    chrome.storage.local.set(data, () => {
      void chrome.runtime.lastError;
      if (typeof done === "function") done();
    });
  } catch (error) {
    if (typeof done === "function") done();
  }
}
