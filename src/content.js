import { BOXES, boxByName, boxByShortcut, formatSize, shortcutFromEvent } from "./boxes.js";
import { hostAllowed } from "./sites.js";
import { CMD_ATTR, RES_ATTR, applyBox, inspectForm } from "./fill.js";
import { WIDGET_CSS } from "./styles.js";

let resultObserver = null;
let statusTimer = 0;
let keyListener = null;
let resizeListener = null;

if (hostAllowed(location.hostname)) {
  mount();
  window.setInterval(() => {
    if (!document.getElementById("boxsizes-root")) mount();
  }, 2000);
}

function mount() {
  if (resultObserver) resultObserver.disconnect();
  window.clearInterval(statusTimer);
  if (keyListener) document.removeEventListener("keydown", keyListener, true);
  if (resizeListener) window.removeEventListener("resize", resizeListener);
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
  panel.hidden = false;
  panel.setAttribute("aria-label", "Box sizes");
  const header = el("div", "bs-header");
  const title = el("div", "bs-title", "Box sizes");
  const autoButton = el("button", "bs-auto", "Auto");
  autoButton.type = "button";
  autoButton.title = "When you pick a saved box in ShipStation's Package list, fill its saved size.";
  const hideButton = el("button", "bs-hide", "Hide");
  hideButton.type = "button";
  header.append(title, autoButton, hideButton);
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
  let storageReady = false;
  let seenPath = location.pathname;
  let activeName = "";
  let applying = false;
  let toastTimer = 0;
  let seq = 0;
  const pending = new Map();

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

  function setOpen(next) {
    open = next;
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
      ? "Auto-fill is on. Picking a saved box in ShipStation's Package list fills its saved size. Opening an order never changes it."
      : "Auto-fill is off. Click a card or use a Control shortcut.";
    send({ type: "config", autoFill });
    storageSet({ autoFill });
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
    const q = query.trim().toLowerCase();
    const shown = BOXES.filter((box) => {
      if (!q) return true;
      return `${box.name} ${box.l} ${box.w} ${box.h} ${box.shortcut}`.toLowerCase().includes(q);
    });
    list.replaceChildren();
    if (!shown.length) {
      list.append(el("p", "bs-empty", "No box matches that search."));
      return;
    }
    for (const box of shown) list.append(card(box));
  }

  function card(box) {
    const button = el("button", "bs-card");
    button.type = "button";
    button.dataset.name = box.name;
    if (box.mismatch) button.classList.add("bs-warn");
    if (box.name === activeName) button.classList.add("bs-on");
    button.setAttribute("aria-keyshortcuts", box.shortcut.replace("Ctrl+", "Control+"));
    const topRow = el("span", "bs-card-top");
    topRow.append(el("span", "bs-name", box.name), kbd(box.shortcut));
    button.append(topRow, el("span", "bs-dims", formatSize(box)));
    if (box.mismatch) {
      button.title = `${box.name} is saved as ${formatSize(box)} inches.`;
      button.append(el("span", "bs-flag", "Name differs"));
    } else {
      button.title = `${box.name}, ${formatSize(box)} inches, ${box.shortcut}`;
    }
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
      const current = form.packageName ? boxByName(form.packageName) : null;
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
      }, 5000);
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
          mismatch: box.mismatch,
          shortcut: box.shortcut,
        },
      });
    });
  }

  async function onApply(box) {
    if (applying) return;
    applying = true;
    markActive(box.name);
    try {
      let result = await requestApply(box);
      if (!result) result = await applyBox(document, box, { focus: true });
      showToast(describe(box, result));
    } finally {
      applying = false;
      updateStatus();
    }
  }

  resultObserver = new MutationObserver(() => {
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
      showToast(data.mismatch ? `Filled saved size ${data.size}` : `Filled ${data.size}`);
      updateStatus();
    }
  });
  resultObserver.observe(document.documentElement, { attributes: true, attributeFilter: [RES_ATTR] });

  search.addEventListener("input", () => render(search.value));
  hideButton.addEventListener("click", () => setOpen(false));
  autoButton.addEventListener("click", () => setAuto(!autoFill));
  launcher.addEventListener("click", () => setOpen(!open));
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
  if (onOrdersPage()) setOpen(true);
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
      if (onOrdersPage()) setOpen(true);
    }
    if (open && !userPlaced && !fittedToColumn && fitTries < 40) {
      fitTries += 1;
      dock();
    }
  }, 400);

  storageGet({ autoFill: true, placed: false, left: 12, top: 68, width: 520, height: 640 }).then((data) => {
    if (!host.isConnected) return;
    storageReady = true;
    setAuto(data.autoFill !== false);
    if (data.placed && !userPlaced) {
      userPlaced = true;
      fittedToColumn = true;
      place(Number(data.left) || 12, Number(data.top) || 68, Number(data.width) || 520, Number(data.height) || 640);
    }
    if (onOrdersPage()) setOpen(true);
    if (!userPlaced) dock();
    updateStatus();
  });

  function onKey(event) {
    if (event.key === "Escape" && open && pathHas(event, "bs-panel")) {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (pathHas(event, "bs-search")) return;
    const shortcut = shortcutFromEvent(event);
    const box = shortcut ? boxByShortcut(shortcut) : null;
    if (!box) return;
    event.preventDefault();
    event.stopPropagation();
    onApply(box);
  }

  function bindMove(handle) {
    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      if (event.target.closest("button, input, a, .bs-resize")) return;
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

function describe(box, result) {
  const size = formatSize(box);
  if (!result || (!result.dimsSet && !result.packageSet)) {
    return "Couldn't find the package size fields. Open an order, then try again.";
  }
  if (result.verified === false && !result.stale) {
    const got = result.got || {};
    const shown = [got.L, got.W, got.H].map((v) => (v === null || v === undefined ? "?" : v)).join(" × ");
    const pkg = result.packageName || "not set";
    return `⚠ Check this order: package is “${pkg}”, size is ${shown}. Expected ${box.name} at ${size}.`;
  }
  if (result.dimsSet && box.mismatch) return `Applied saved size ${size}`;
  if (result.dimsSet && result.packageSet) return `Applied ${box.name}`;
  if (result.dimsSet) return `Filled size ${size}`;
  return `Set package to ${box.name}`;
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

function storageSet(data) {
  try {
    chrome.storage.local.set(data);
  } catch (error) {
    // The widget still works if storage is unavailable.
  }
}
