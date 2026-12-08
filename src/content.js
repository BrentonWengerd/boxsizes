import { BOXES, boxByShortcut, formatSize, shortcutFromEvent } from "./boxes.js";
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
  pin(host, "margin", "0");
  pin(host, "padding", "0");
  pin(host, "border", "0");
  pin(host, "background", "transparent");
  pin(host, "width", "max-content");
  pin(host, "height", "max-content");
  pin(host, "max-width", "380px");
  pin(host, "color", "#241c14");
  pin(host, "font-family", '"Avenir Next", "Segoe UI", sans-serif');
  pin(host, "font-size", "14px");
  pin(host, "line-height", "1.35");
  pin(host, "display", "block");
  pin(host, "pointer-events", "auto");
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
  autoButton.title = "When the package name matches a saved box, fill its saved size.";
  const hideButton = el("button", "bs-hide", "Hide");
  hideButton.type = "button";
  header.append(title, autoButton, hideButton);
  const search = el("input", "bs-search");
  search.type = "search";
  search.placeholder = "Search boxes";
  search.setAttribute("aria-label", "Search boxes");
  const status = el("p", "bs-status", "Looking for the package fields…");
  const list = el("div", "bs-list");
  const foot = el("p", "bs-foot", "Drag the header to move. Shortcuts use the Control key.");
  panel.append(header, search, status, list, foot);
  const toast = el("div", "bs-toast");
  toast.hidden = true;
  toast.setAttribute("role", "status");
  launcher.hidden = true;
  wrap.append(launcher, panel, toast);
  shadow.append(style, wrap);
  document.documentElement.appendChild(host);

  let open = true;
  let autoFill = true;
  let left = 16;
  let top = 64;
  let activeName = "";
  let applying = false;
  let toastTimer = 0;
  let seq = 0;
  const pending = new Map();

  function place(nextLeft, nextTop) {
    const pos = clampPos(nextLeft, nextTop);
    left = pos.left;
    top = pos.top;
    pin(host, "left", `${left}px`);
    pin(host, "top", `${top}px`);
    panel.style.maxHeight = `${Math.max(220, window.innerHeight - top - 12)}px`;
  }

  function setOpen(next) {
    open = next;
    panel.hidden = !open;
    launcher.hidden = open;
    storageSet({ open });
  }

  function setAuto(next) {
    autoFill = next;
    autoButton.setAttribute("aria-pressed", next ? "true" : "false");
    autoButton.title = next
      ? "Auto-fill is on. A matching package name fills its saved size."
      : "Auto-fill is off. Click a card or use a Control shortcut.";
    send({ type: "config", autoFill });
    storageSet({ autoFill });
  }

  function showToast(message) {
    toast.textContent = message;
    toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.hidden = true;
    }, 2800);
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
      }, 2200);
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
  bindDrag(launcher, { onClick: () => setOpen(true) });
  bindDrag(header, {
    ignore: (event) => Boolean(event.target.closest("button, input, a")),
  });
  keyListener = onKey;
  resizeListener = () => place(left, top);
  document.addEventListener("keydown", keyListener, true);
  window.addEventListener("resize", resizeListener);

  render("");
  place(left, top);
  updateStatus();
  statusTimer = window.setInterval(updateStatus, 800);

  storageGet({ open: true, autoFill: true, left: 16, top: 64 }).then((data) => {
    if (!host.isConnected) return;
    place(Number(data.left) || 16, Number(data.top) || 64);
    setOpen(data.open !== false);
    setAuto(data.autoFill !== false);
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

  function bindDrag(handle, { onClick, ignore } = {}) {
    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      if (ignore && ignore(event)) return;
      event.preventDefault();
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
        place(originLeft + dx, originTop + dy);
      }
      function up() {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", up);
        if (moved) storageSet({ left, top });
        else if (onClick) onClick();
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

function clampPos(x, y) {
  const maxLeft = Math.max(8, window.innerWidth - 72);
  const maxTop = Math.max(8, window.innerHeight - 72);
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
