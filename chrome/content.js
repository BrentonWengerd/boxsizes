/* Built from src/content.js. Run npm run build after editing src. */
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
  function visibleCatalog(saved, live) {
    if (live === void 0 || live === null) return sanitizeCatalog(saved);
    return acceptCatalog(saved, live, "network");
  }
  function acceptCatalog(current, incoming, source) {
    const now = sanitizeCatalog(current);
    const next = sanitizeCatalog(incoming);
    if (!next.length) return now;
    if (source === "scan" && next.length < now.length) return now;
    return next;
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
  function setCatalog(catalog) {
    liveCatalog = sanitizeCatalog(catalog);
    return liveCatalog;
  }
  function boxByName(name, catalog = liveCatalog) {
    const list = Array.isArray(catalog) ? catalog : liveCatalog;
    return list.find((item) => namesMatch(item.name, name)) || null;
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

  // src/catalog.js
  var CATALOG_ATTR = "data-boxsizes-catalog";
  var CATALOG_EVENT = "boxsizes-catalog";
  var CATALOG_SOURCE_ATTR = "data-boxsizes-catalog-source";
  var SOURCE_SCAN = "scan";
  var PACKAGE_MENU = [
    '[role="listbox"]',
    '[role="menu"]',
    "#dropdown-wrapper-container",
    ".dropdown-menu-top-level-wrapper",
    '[aria-label="package" i]'
  ].join(", ");

  // src/sites.js
  var SITES = [
    "ship4.shipstation.com"
  ];
  function hostMatches(hostname, rules) {
    const host = String(hostname || "").toLowerCase().replace(/\.$/, "");
    return rules.some((entry) => {
      const rule = String(entry || "").toLowerCase().trim();
      if (!rule) return false;
      if (rule.startsWith("*.")) {
        const base = rule.slice(2);
        return host === base || host.endsWith(`.${base}`);
      }
      return host === rule;
    });
  }
  function hostAllowed(hostname) {
    return hostMatches(hostname, SITES);
  }

  // src/ship-rules.js
  var UPS_ACCOUNT = "UPS . 01";
  var SERVICE = {
    ground: "UPS\xAE Ground",
    saver: "UPS Ground Saver\xAE 1 lb or Greater"
  };
  var KEEP_SERVICE = ["#0 Mailer", "#2 Mailer", "#5 Mailer"];
  var WEIGHT_SPLIT = {
    "15x15x15": 14,
    "24x12x6": 9
  };
  var SUREPOST_MAX_LB = 9;
  var GROUND_MIN_LB = 16;
  function sides(box) {
    return [Number(box.l), Number(box.w), Number(box.h)].sort((a, b) => b - a);
  }
  function fitsInCube(box, edge = 12) {
    return sides(box).every((side) => Number.isFinite(side) && side <= edge + 1e-9);
  }
  var CHANGE_REQUESTED = ["Best Way", "US Mail"];
  function requestedAllowed(requested) {
    const text = String(requested || "").trim();
    return CHANGE_REQUESTED.some((name) => namesMatch(name, text));
  }
  function round(n) {
    return Math.round(n * 100) / 100;
  }
  function serviceForBox(box, { weightLb = null, requested = "" } = {}) {
    if (!box) return { service: "", reason: "no box" };
    if (!requestedAllowed(requested)) {
      const text = String(requested || "").trim();
      return {
        service: "",
        reason: text ? `requested \u201C${text}\u201D keeps its service` : "requested ship via not found"
      };
    }
    if (KEEP_SERVICE.some((name) => namesMatch(name, box.name))) {
      return { service: "", reason: "mailer stays USPS" };
    }
    const weight = typeof weightLb === "number" && Number.isFinite(weightLb) ? weightLb : null;
    if (weight === null || weight <= 0) {
      return { service: "", needsWeight: true, reason: "enter the weight, then pick the box again" };
    }
    if (weight < 1) {
      return { service: "", reason: "under 1 lb stays USPS" };
    }
    if (weight >= GROUND_MIN_LB) {
      return { service: SERVICE.ground, reason: `${round(weight)} lb goes UPS Ground` };
    }
    const split = Object.entries(WEIGHT_SPLIT).find(([name]) => namesMatch(name, box.name));
    if (split) {
      const limit = split[1];
      return weight <= limit ? { service: SERVICE.saver, reason: `${box.name} at ${round(weight)} lb (SurePost up to ${limit} lb)` } : { service: SERVICE.ground, reason: `${box.name} at ${round(weight)} lb (over ${limit} lb)` };
    }
    if (fitsInCube(box)) {
      return weight <= SUREPOST_MAX_LB ? { service: SERVICE.saver, reason: "fits in 12 \xD7 12 \xD7 12, 1\u20139 lb" } : { service: SERVICE.ground, reason: "fits in 12 \xD7 12 \xD7 12, over 9 lb" };
    }
    return { service: SERVICE.ground, reason: "larger than 12 \xD7 12 \xD7 12" };
  }
  function shortService(name) {
    if (namesMatch(name, SERVICE.ground)) return "UPS Ground";
    if (namesMatch(name, SERVICE.saver)) return "SurePost";
    return name;
  }

  // src/fill.js
  var CMD_ATTR = "data-boxsizes-cmd";
  var RES_ATTR = "data-boxsizes-res";
  var MENU_SELECTOR = '[role="listbox"], [role="menu"], #dropdown-wrapper-container, .dropdown-menu-top-level-wrapper';
  var SIZE_RE = /^(size(\s*\((in|inches|cm|centimeters)\))?|dimensions)$/i;
  var LETTER = {
    L: /^(l|length)\.?$/i,
    W: /^(w|width)\.?$/i,
    H: /^(h|height)\.?$/i
  };
  var SKIP_TAGS = /* @__PURE__ */ new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "OPTION"]);
  var BLOCKED_INPUT_TYPES = /* @__PURE__ */ new Set([
    "hidden",
    "checkbox",
    "radio",
    "button",
    "submit",
    "file",
    "image",
    "reset"
  ]);
  var LENGTH_SELECTORS = [
    'input[name="length" i]',
    'input[aria-label="length" i]',
    'input[aria-label*="length" i]',
    'input[data-testid*="length" i]',
    'input[id*="length" i]'
  ];
  var WIDTH_SELECTORS = [
    'input[name="width" i]',
    'input[aria-label="width" i]',
    'input[aria-label*="width" i]',
    'input[data-testid*="width" i]',
    'input[id*="width" i]'
  ];
  var HEIGHT_SELECTORS = [
    'input[name="height" i]',
    'input[aria-label="height" i]',
    'input[aria-label*="height" i]',
    'input[data-testid*="height" i]',
    'input[id*="height" i]'
  ];
  function dimText(value) {
    const n = Number(value);
    return Number.isFinite(n) ? String(n) : "";
  }
  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  function viewOf(el2) {
    return el2.ownerDocument.defaultView;
  }
  function isJsdom(el2) {
    const ua = viewOf(el2)?.navigator?.userAgent || "";
    return ua.includes("jsdom");
  }
  function hasLayout(el2) {
    const rect = el2.getBoundingClientRect();
    return rect.width > 0 || rect.height > 0 || rect.left !== 0 || rect.top !== 0;
  }
  function isHidden(el2) {
    if (!el2 || el2.nodeType !== 1) return true;
    if (el2.hidden) return true;
    const view = viewOf(el2);
    if (!view) return false;
    let node = el2;
    while (node && node.nodeType === 1) {
      if (node.hidden || node.getAttribute("aria-hidden") === "true") return true;
      try {
        const style = view.getComputedStyle(node);
        if (style.display === "none" || style.visibility === "hidden") return true;
      } catch (error) {
        break;
      }
      node = node.parentElement;
    }
    const rect = el2.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return false;
    return !isJsdom(el2);
  }
  function isEditableField(el2) {
    if (!el2 || el2.nodeType !== 1 || isHidden(el2)) return false;
    if (el2.tagName === "TEXTAREA") return !el2.disabled;
    if (el2.tagName !== "INPUT") return false;
    const type = (el2.getAttribute("type") || "text").toLowerCase();
    if (BLOCKED_INPUT_TYPES.has(type)) return false;
    return !el2.disabled;
  }
  function looksLikeWeight(el2) {
    const blob = [
      el2.getAttribute("name"),
      el2.getAttribute("aria-label"),
      el2.getAttribute("id"),
      el2.getAttribute("data-testid")
    ].join(" ").toLowerCase();
    return blob.includes("weight");
  }
  function queryAllSafe(node, selector) {
    try {
      return node.querySelectorAll(selector);
    } catch (error) {
      return [];
    }
  }
  function deepQueryAll(root, selector) {
    const out = [];
    const stack = [root];
    while (stack.length) {
      const node = stack.pop();
      if (!node || typeof node.querySelectorAll !== "function") continue;
      out.push(...queryAllSafe(node, selector));
      for (const el2 of queryAllSafe(node, "*")) {
        if (el2.id === "boxsizes-root") continue;
        if (el2.shadowRoot) stack.push(el2.shadowRoot);
      }
    }
    return out;
  }
  function collectRoots(doc) {
    if (!doc.body) return [];
    const roots = [doc.body];
    const queue = [doc.body];
    while (queue.length) {
      const root = queue.shift();
      if (!root || typeof root.querySelectorAll !== "function") continue;
      for (const el2 of root.querySelectorAll("*")) {
        if (el2.id === "boxsizes-root") continue;
        if (el2.shadowRoot) {
          roots.push(el2.shadowRoot);
          queue.push(el2.shadowRoot);
        }
      }
    }
    return roots;
  }
  function findTextElements(doc, pattern) {
    const found = [];
    for (const root of collectRoots(doc)) {
      const showText = doc.defaultView?.NodeFilter?.SHOW_TEXT ?? 4;
      const walker = doc.createTreeWalker(root, showText);
      let node = walker.nextNode();
      while (node) {
        const text = node.nodeValue.replace(/\s+/g, " ").trim();
        const parent = node.parentElement;
        if (text && text.length <= 40 && parent && !SKIP_TAGS.has(parent.tagName) && pattern.test(text)) {
          found.push(parent);
        }
        node = walker.nextNode();
      }
    }
    return found;
  }
  function editableInputs(root) {
    return deepQueryAll(root, "input, textarea").filter((el2) => isEditableField(el2) && !looksLikeWeight(el2));
  }
  function distance(a, b) {
    const ar = a.getBoundingClientRect();
    const br = b.getBoundingClientRect();
    const dx = ar.left + ar.width / 2 - (br.left + br.width / 2);
    const dy = ar.top + ar.height / 2 - (br.top + br.height / 2);
    return Math.hypot(dx, dy);
  }
  function linkedByFor(label) {
    const owner = label.closest("label") || label;
    const id = owner.getAttribute("for");
    if (!id) return null;
    return label.ownerDocument.getElementById(id);
  }
  function closestInput(label, maxDist) {
    if (!hasLayout(label)) return null;
    const root = label.ownerDocument.body || label.ownerDocument;
    let best = null;
    let bestD = Infinity;
    for (const input of editableInputs(root)) {
      const d = distance(label, input);
      if (d < bestD) {
        bestD = d;
        best = input;
      }
    }
    return best && bestD <= maxDist ? best : null;
  }
  function inputForLabel(label) {
    const linked = linkedByFor(label);
    if (isEditableField(linked)) return linked;
    const inside = editableInputs(label);
    if (inside.length === 1) return inside[0];
    const holder = label.closest("label");
    if (holder && holder !== label) {
      const inputs = editableInputs(holder);
      if (inputs.length === 1) return inputs[0];
    }
    const parent = label.parentElement;
    if (parent) {
      const inputs = editableInputs(parent).filter((input) => !label.contains(input));
      if (inputs.length === 1) return inputs[0];
    }
    let prev = label.previousElementSibling;
    for (let i = 0; i < 3 && prev; i += 1, prev = prev.previousElementSibling) {
      if (isEditableField(prev) && !looksLikeWeight(prev)) return prev;
      const inner = editableInputs(prev);
      if (inner.length === 1 && !looksLikeWeight(inner[0])) return inner[0];
    }
    let sib = label.nextElementSibling;
    for (let i = 0; i < 3 && sib; i += 1, sib = sib.nextElementSibling) {
      if (isEditableField(sib)) return sib;
      const inner = editableInputs(sib);
      if (inner.length === 1) return inner[0];
    }
    return closestInput(label, 240);
  }
  function distinctFields(fields) {
    const values = [fields.L, fields.W, fields.H];
    if (values.some((el2) => !el2)) return false;
    return new Set(values).size === 3;
  }
  function clustered(fields) {
    if (!distinctFields(fields)) return false;
    if (!hasLayout(fields.L)) return true;
    return distance(fields.L, fields.W) < 520 && distance(fields.L, fields.H) < 520;
  }
  function firstMatch(doc, selectors) {
    for (const selector of selectors) {
      const found = deepQueryAll(doc, selector).find((el2) => isEditableField(el2) && !looksLikeWeight(el2));
      if (found) return found;
    }
    return null;
  }
  function formScopes(doc) {
    const scopes = [];
    for (const holder of deepQueryAll(doc, '[aria-label="package" i]')) {
      if (holder.closest?.("#boxsizes-root") || isHidden(holder)) continue;
      let node = holder.parentElement;
      for (let steps = 0; node && steps < 14; steps += 1, node = node.parentElement) {
        if (node.querySelector?.('input[aria-label*="length" i]')) {
          if (!scopes.includes(node)) scopes.push(node);
          break;
        }
      }
    }
    return scopes;
  }
  function onTop(doc, scope) {
    const view = doc.defaultView;
    if (!view || typeof doc.elementsFromPoint !== "function") return false;
    const rect = scope.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0)) return false;
    const clampX = (x) => Math.min(view.innerWidth - 2, Math.max(1, x));
    const clampY = (y) => Math.min(view.innerHeight - 2, Math.max(1, y));
    const points = [
      [rect.left + rect.width / 2, rect.top + Math.min(rect.height / 2, 60)],
      [rect.left + 20, rect.top + 20],
      [rect.right - 20, rect.top + 20]
    ];
    return points.some(([x, y]) => {
      const hit = doc.elementsFromPoint(clampX(x), clampY(y)).find((el2) => el2.id !== "boxsizes-root" && !el2.closest?.("#boxsizes-root"));
      return Boolean(hit && scope.contains(hit));
    });
  }
  function activeScope(doc) {
    const scopes = formScopes(doc);
    if (scopes.length <= 1) return scopes[0] || null;
    for (const scope of scopes.slice().reverse()) {
      if (onTop(doc, scope)) return scope;
    }
    return scopes[scopes.length - 1];
  }
  function searchRoot(doc) {
    return activeScope(doc) || doc;
  }
  function findSizeByAttribute(doc) {
    const root = searchRoot(doc);
    const fields = {
      L: firstMatch(root, LENGTH_SELECTORS),
      W: firstMatch(root, WIDTH_SELECTORS),
      H: firstMatch(root, HEIGHT_SELECTORS)
    };
    return clustered(fields) ? fields : null;
  }
  function findSizeByLetter(doc) {
    const anchors = findTextElements(doc, SIZE_RE);
    const anchor = anchors[0] || null;
    const fields = { L: null, W: null, H: null };
    for (const key of ["L", "W", "H"]) {
      let best = null;
      let bestScore = Infinity;
      for (const label of findTextElements(doc, LETTER[key])) {
        const input = inputForLabel(label);
        if (!input) continue;
        const score = distance(label, input) + (anchor ? distance(label, anchor) : 0);
        if (score < bestScore) {
          bestScore = score;
          best = input;
        }
      }
      fields[key] = best;
    }
    return clustered(fields) ? fields : null;
  }
  function climb(el2, pred) {
    let node = el2.parentElement;
    let steps = 0;
    while (node && steps < 8) {
      if (pred(node)) return node;
      node = node.parentElement;
      steps += 1;
    }
    return null;
  }
  function findSizeByRow(doc) {
    for (const label of findTextElements(doc, SIZE_RE)) {
      const container = climb(label, (el2) => editableInputs(el2).length >= 3);
      if (!container) continue;
      let inputs = editableInputs(container);
      if (hasLayout(label)) {
        const near = inputs.filter((el2) => distance(el2, label) < 360);
        if (near.length >= 3) inputs = near;
      }
      const closest = inputs.map((el2) => ({ el: el2, d: distance(el2, label) })).sort((a, b) => a.d - b.d).slice(0, 3).map((item) => item.el).sort((a, b) => {
        const ar = a.getBoundingClientRect();
        const br = b.getBoundingClientRect();
        return ar.left - br.left || ar.top - br.top;
      });
      if (closest.length === 3 && new Set(closest).size === 3) {
        return { L: closest[0], W: closest[1], H: closest[2] };
      }
    }
    return null;
  }
  function packageDialog(doc) {
    const markers = findTextElements(doc, /^save packages$/i).filter((el2) => !isHidden(el2) && !el2.closest?.("#boxsizes-root"));
    for (const marker of markers) {
      let node = marker.parentElement;
      for (let steps = 0; node && node !== doc.body && steps < 20; steps += 1, node = node.parentElement) {
        const hasAdd = findTextElements(doc, /^add package$/i).some((el2) => node.contains(el2));
        const hasPackage = findTextElements(doc, /^package \d+$/i).some((el2) => node.contains(el2));
        if (hasAdd && hasPackage) return node;
      }
    }
    return null;
  }
  function packageCards(dialog) {
    const titles = findTextElements(dialog.ownerDocument, /^package \d+$/i).filter((el2) => dialog.contains(el2) && !isHidden(el2));
    const byNumber = /* @__PURE__ */ new Map();
    for (const title of titles) {
      const n = Number((title.textContent || "").match(/\d+/)?.[0]);
      if (!n || byNumber.has(n)) continue;
      let node = title.parentElement;
      for (let steps = 0; node && node !== dialog && steps < 10; steps += 1, node = node.parentElement) {
        const edit = deepQueryAll(node, "button, a").find((el2) => /^edit$/i.test((el2.textContent || "").trim()) && !isHidden(el2));
        if (!edit) continue;
        byNumber.set(n, { n, edit });
        break;
      }
    }
    return [...byNumber.values()].sort((a, b) => a.n - b.n);
  }
  function sizeInputsWithin(root) {
    const doc = root.ownerDocument;
    const sizeLabel = findTextElements(doc, SIZE_RE).find((el2) => root.contains(el2) && !isHidden(el2));
    const fields = { L: null, W: null, H: null };
    for (const key of ["L", "W", "H"]) {
      let best = null;
      let bestScore = Infinity;
      for (const label of findTextElements(doc, LETTER[key])) {
        if (!root.contains(label) || isHidden(label)) continue;
        const input = inputForLabel(label);
        if (!input || !root.contains(input) || looksLikeWeight(input)) continue;
        let score = 0;
        if (hasLayout(label) && hasLayout(input)) score += distance(label, input);
        if (sizeLabel && hasLayout(label) && hasLayout(sizeLabel)) score += distance(label, sizeLabel);
        if (score < bestScore) {
          bestScore = score;
          best = input;
        }
      }
      fields[key] = best;
    }
    if (distinctFields(fields)) return fields;
    const byAttr = {
      L: firstMatch(root, LENGTH_SELECTORS),
      W: firstMatch(root, WIDTH_SELECTORS),
      H: firstMatch(root, HEIGHT_SELECTORS)
    };
    return clustered(byAttr) ? byAttr : null;
  }
  async function focusAddedPackage(doc) {
    const dialog = packageDialog(doc);
    if (!dialog) return false;
    if (sizeInputsWithin(dialog)) return true;
    const cards = packageCards(dialog);
    if (!cards.length) return false;
    activate(cards[cards.length - 1].edit);
    for (let tries = 0; tries < 10 && !sizeInputsWithin(dialog); tries += 1) {
      await delay(80);
    }
    return Boolean(sizeInputsWithin(dialog));
  }
  function saveAddedPackage(doc) {
    const dialog = packageDialog(doc);
    if (!dialog) return;
    const save = deepQueryAll(dialog, "button, a").find((el2) => {
      return /^save$/i.test((el2.textContent || "").trim()) && !isHidden(el2);
    });
    if (save) activate(save);
  }
  function findSizeInputs(doc) {
    const dialog = packageDialog(doc);
    if (dialog) {
      const added = sizeInputsWithin(dialog);
      if (added) return { ...added, how: "dialog" };
    }
    const byAttr = findSizeByAttribute(doc);
    if (byAttr) return { ...byAttr, how: "attribute" };
    const byLetter = findSizeByLetter(doc);
    if (byLetter) return { ...byLetter, how: "label" };
    const byRow = findSizeByRow(doc);
    if (byRow) return { ...byRow, how: "row" };
    return { L: null, W: null, H: null, how: "" };
  }
  function isNumberArrow(el2) {
    const testid = (el2.getAttribute("data-testid") || "").toLowerCase();
    if (testid.includes("number-arrow")) return true;
    const aria = (el2.getAttribute("aria-label") || "").trim().toLowerCase();
    return aria === "increase" || aria === "decrease";
  }
  function isPackageControl(el2) {
    if (!el2 || el2.nodeType !== 1 || isHidden(el2)) return false;
    if (el2.id === "boxsizes-root" || el2.closest?.("#boxsizes-root")) return false;
    if (isNumberArrow(el2)) return false;
    const tag = el2.tagName;
    if (tag === "SELECT") return true;
    if (tag === "INPUT" && (el2.getAttribute("type") || "").toLowerCase() === "number") return false;
    if (tag === "INPUT" || tag === "TEXTAREA") return isEditableField(el2);
    const role = (el2.getAttribute("role") || "").toLowerCase();
    if (role === "combobox") return true;
    if (tag === "BUTTON") return true;
    return false;
  }
  function controlsIn(root) {
    const seen = /* @__PURE__ */ new Set();
    return deepQueryAll(root, 'button, select, input, textarea, [role="combobox"]').filter((el2) => {
      if (seen.has(el2) || !isPackageControl(el2)) return false;
      seen.add(el2);
      return true;
    });
  }
  function controlForLabel(label) {
    const linked = linkedByFor(label);
    if (isPackageControl(linked)) return linked;
    const parent = label.parentElement;
    if (parent) {
      const controls = controlsIn(parent).filter((el2) => el2 !== label && !label.contains(el2));
      if (controls.length === 1) return controls[0];
    }
    let sib = label.nextElementSibling;
    for (let i = 0; i < 4 && sib; i += 1, sib = sib.nextElementSibling) {
      if (isPackageControl(sib)) return sib;
      const inner = controlsIn(sib);
      if (inner.length === 1) return inner[0];
    }
    if (!hasLayout(label)) return null;
    const root = label.ownerDocument.body || label.ownerDocument;
    let best = null;
    let bestD = Infinity;
    for (const control of controlsIn(root)) {
      const d = distance(label, control);
      if (d < bestD && d <= 280) {
        bestD = d;
        best = control;
      }
    }
    return best;
  }
  function packageByAria(doc, sizeSet) {
    const root = searchRoot(doc);
    for (const holder of deepQueryAll(root, '[aria-label="package" i]')) {
      if (holder.closest?.("#boxsizes-root") || isHidden(holder)) continue;
      if (isPackageControl(holder) && !sizeSet.has(holder)) return holder;
      const inner = deepQueryAll(holder, 'select, [role="combobox"], button').find((el2) => isPackageControl(el2) && !sizeSet.has(el2));
      if (inner) return inner;
    }
    return null;
  }
  function findPackageControl(doc) {
    const size = findSizeInputs(doc);
    const sizeSet = new Set([size.L, size.W, size.H].filter(Boolean));
    const byAria = packageByAria(doc, sizeSet);
    if (byAria) return byAria;
    const labels = findTextElements(doc, /^package$/i);
    let best = null;
    let bestScore = Infinity;
    for (const label of labels) {
      const control = controlForLabel(label);
      if (!control || sizeSet.has(control)) continue;
      const anchor = size.L || size.W || size.H || label;
      let score = distance(control, anchor);
      const role = (control.getAttribute("role") || "").toLowerCase();
      if (control.tagName === "SELECT" || role === "combobox") score -= 40;
      else if (control.tagName === "BUTTON") score += 30;
      if (score < bestScore) {
        bestScore = score;
        best = control;
      }
    }
    if (best) return best;
    return deepQueryAll(doc, '[aria-label="package" i], [data-testid*="package" i]').find((el2) => {
      return isPackageControl(el2) && !sizeSet.has(el2);
    }) || null;
  }
  function readControlText(el2) {
    if (!el2) return "";
    const tag = el2.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return String(el2.value || "").trim();
    if (tag === "SELECT") {
      const selected = el2.selectedOptions && el2.selectedOptions[0];
      return String(selected?.textContent || "").trim();
    }
    const raw = el2.innerText || el2.textContent || "";
    const first = raw.split("\n").map((line) => line.trim()).find(Boolean) || "";
    return first.replace(/\s+/g, " ").trim();
  }
  function readPackageName(doc) {
    return readControlText(findPackageControl(doc));
  }
  function parseDim(value) {
    const n = parseFloat(String(value ?? "").replace(/,/g, "").trim());
    return Number.isFinite(n) ? n : null;
  }
  function readDimensionValues(doc) {
    const size = findSizeInputs(doc);
    return {
      L: size.L ? parseDim(size.L.value) : null,
      W: size.W ? parseDim(size.W.value) : null,
      H: size.H ? parseDim(size.H.value) : null
    };
  }
  function sameDim(actual, expected) {
    return actual !== null && Math.abs(actual - Number(expected)) < 1e-3;
  }
  function inspectForm(doc) {
    const size = findSizeInputs(doc);
    const pkg = findPackageControl(doc);
    return {
      how: size.how,
      packageName: pkg ? readControlText(pkg) : "",
      length: size.L ? size.L.value : "",
      width: size.W ? size.W.value : "",
      height: size.H ? size.H.value : "",
      ready: Boolean(size.L && size.W && size.H),
      packageFound: Boolean(pkg)
    };
  }
  function setNativeValue(el2, value) {
    const view = viewOf(el2);
    const tag = el2.tagName;
    const proto = tag === "TEXTAREA" ? view.HTMLTextAreaElement.prototype : tag === "SELECT" ? view.HTMLSelectElement.prototype : view.HTMLInputElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto, "value");
    if (desc && desc.set) desc.set.call(el2, value);
    else el2.value = value;
    const tracker = el2._valueTracker;
    if (tracker && typeof tracker.setValue === "function") tracker.setValue("");
  }
  function dispatchInput(el2) {
    const view = viewOf(el2);
    try {
      const InputCtor = view.InputEvent || view.Event;
      el2.dispatchEvent(new InputCtor("input", {
        bubbles: true,
        composed: true,
        data: String(el2.value ?? ""),
        inputType: "insertText"
      }));
    } catch (error) {
      el2.dispatchEvent(new view.Event("input", { bubbles: true, composed: true }));
    }
    el2.dispatchEvent(new view.Event("change", { bubbles: true, composed: true }));
  }
  function writeControlValue(el2, value, { focus = false } = {}) {
    if (!el2) return false;
    const text = String(value);
    const tag = el2.tagName;
    if (tag === "SELECT") {
      const option = Array.from(el2.options || []).find((opt) => namesMatch(opt.textContent, text) || opt.value === text);
      if (!option) return false;
      if (focus) el2.focus();
      setNativeValue(el2, option.value);
      dispatchInput(el2);
      return true;
    }
    if (tag !== "INPUT" && tag !== "TEXTAREA") return false;
    if (focus) el2.focus();
    setNativeValue(el2, text);
    dispatchInput(el2);
    if (focus && typeof el2.blur === "function") el2.blur();
    return true;
  }
  function stageDimensions(size, box) {
    setNativeValue(size.W, dimText(box.w));
    setNativeValue(size.H, dimText(box.h));
    setNativeValue(size.L, dimText(box.l));
  }
  function dimensionMismatches(size, box) {
    if (!size || !size.L || !size.W || !size.H) return ["W", "H", "L"];
    const want = { L: box.l, W: box.w, H: box.h };
    return ["W", "H", "L"].filter((key) => !sameDim(parseDim(size[key].value), want[key]));
  }
  var fillTicket = 0;
  function fillDimensions(doc, box, { focus = false } = {}) {
    const size = findSizeInputs(doc);
    if (!size.L || !size.W || !size.H) return false;
    const ticket = ++fillTicket;
    stageDimensions(size, box);
    dispatchInput(size.W);
    dispatchInput(size.H);
    dispatchInput(size.L);
    stageDimensions(size, box);
    if (focus && typeof size.L.blur === "function") size.L.blur();
    repairDimensions(doc, box, ticket);
    return true;
  }
  function repairDimensions(doc, box, ticket) {
    delay(40).then(() => {
      if (ticket !== fillTicket) return;
      const size = findSizeInputs(doc);
      const bad = dimensionMismatches(size, box);
      if (!size.L || !size.W || !size.H || !bad.length) return;
      stageDimensions(size, box);
      for (const key of bad) dispatchInput(size[key]);
      stageDimensions(size, box);
      const later = doc.defaultView && doc.defaultView.queueMicrotask ? doc.defaultView.queueMicrotask.bind(doc.defaultView) : queueMicrotask;
      later(() => {
        if (ticket !== fillTicket) return;
        const latest = findSizeInputs(doc);
        if (latest.L && latest.W && latest.H && dimensionMismatches(latest, box).length) {
          stageDimensions(latest, box);
        }
      });
      return delay(40);
    }).then(() => {
      if (ticket !== fillTicket) return;
      const latest = findSizeInputs(doc);
      if (latest.L && latest.W && latest.H && dimensionMismatches(latest, box).length) {
        stageDimensions(latest, box);
      }
    }).catch(() => {
    });
  }
  async function settleDimensions(doc, box) {
    const generation = applyGeneration;
    const size = findSizeInputs(doc);
    if (!size.L || !size.W || !size.H) return;
    const bad = dimensionMismatches(size, box);
    if (!bad.length) return;
    stageDimensions(size, box);
    for (const key of bad) dispatchInput(size[key]);
    stageDimensions(size, box);
    await delay(50);
    if (generation !== applyGeneration) return;
    const latest = findSizeInputs(doc);
    if (latest.L && latest.W && latest.H && dimensionMismatches(latest, box).length) {
      stageDimensions(latest, box);
    }
  }
  function textLines(el2) {
    const raw = (el2.innerText || el2.textContent || "").trim();
    const lines = raw.split(/\n+/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
    return lines.length ? lines : [raw.replace(/\s+/g, " ").trim()];
  }
  function ownText(el2) {
    let text = "";
    for (const child of el2.childNodes) {
      if (child.nodeType === 3) text += child.nodeValue;
    }
    return text.replace(/\s+/g, " ").trim();
  }
  function exactName(el2, name) {
    const own = ownText(el2);
    if (namesMatch(own, name)) return true;
    if (el2.childElementCount > 2) return false;
    const text = (el2.textContent || "").replace(/\s+/g, " ").trim();
    return text.length > 0 && text.length <= 48 && namesMatch(text, name);
  }
  function findOption(doc, name, control) {
    const roleNodes = deepQueryAll(doc, '[role="option"], [role="listbox"] li, [role="menu"] [role="menuitem"]');
    const roleHit = roleNodes.find((el2) => {
      if (el2 === control || isHidden(el2)) return false;
      return textLines(el2).some((line) => namesMatch(line, name));
    });
    if (roleHit) return roleHit;
    const menus = deepQueryAll(doc, MENU_SELECTOR).filter((el2) => !isHidden(el2));
    for (const menu of menus) {
      const hit = deepQueryAll(menu, "button, li, a, div, span").find((el2) => {
        if (el2 === control || isHidden(el2) || !exactName(el2, name)) return false;
        return !Array.from(el2.children).some((child) => exactName(child, name));
      });
      if (hit) return hit.closest("button, li, a, [role='option']") || hit;
    }
    const controlRect = control.getBoundingClientRect();
    let best = null;
    let bestScore = Infinity;
    for (const el2 of deepQueryAll(doc, "li, button, div, span, a")) {
      if (el2 === control || isHidden(el2) || !exactName(el2, name)) continue;
      if (el2.querySelector("*") && Array.from(el2.children).some((child) => exactName(child, name))) continue;
      const rect = el2.getBoundingClientRect();
      const near = Math.abs((rect.top || 0) - (controlRect.bottom || 0)) + Math.abs((rect.left || 0) - (controlRect.left || 0));
      const score = near + el2.childElementCount * 20;
      if (score < bestScore) {
        bestScore = score;
        best = el2;
      }
    }
    return best;
  }
  function activate(el2) {
    const view = viewOf(el2);
    const opts = { bubbles: true, composed: true, cancelable: true, view };
    if (typeof el2.scrollIntoView === "function") el2.scrollIntoView({ block: "nearest" });
    if (view.PointerEvent) {
      el2.dispatchEvent(new view.PointerEvent("pointerdown", opts));
      el2.dispatchEvent(new view.PointerEvent("pointerup", opts));
    }
    el2.dispatchEvent(new view.MouseEvent("mousedown", opts));
    el2.dispatchEvent(new view.MouseEvent("mouseup", opts));
    if (typeof el2.click === "function") el2.click();
  }
  function pressKey(el2, key) {
    const view = viewOf(el2);
    el2.dispatchEvent(new view.KeyboardEvent("keydown", {
      key,
      bubbles: true,
      composed: true,
      cancelable: true
    }));
  }
  function findPackageSearch(doc, control) {
    const size = findSizeInputs(doc);
    const sizeSet = new Set([size.L, size.W, size.H].filter(Boolean));
    const popup = deepQueryAll(doc, '[role="listbox"] input, [role="menu"] input, [role="dialog"] input').find((el2) => el2 !== control && !sizeSet.has(el2) && isEditableField(el2));
    if (popup) return popup;
    const active = doc.activeElement;
    if (!active || active === control || sizeSet.has(active) || !isEditableField(active)) return null;
    const role = (active.getAttribute("role") || "").toLowerCase();
    if (role === "combobox" || role === "searchbox") return active;
    return null;
  }
  async function choosePackage(doc, name) {
    const control = findPackageControl(doc);
    if (!control) return false;
    if (namesMatch(readControlText(control), name)) return true;
    if (control.tagName === "SELECT") return writeControlValue(control, name);
    if (control.tagName === "INPUT" || control.tagName === "TEXTAREA") {
      writeControlValue(control, name, { focus: true });
      await delay(120);
      const option2 = findOption(doc, name, control);
      if (option2) activate(option2);
      else pressKey(control, "Enter");
      await delay(80);
      return namesMatch(readPackageName(doc), name) || namesMatch(readControlText(control), name);
    }
    activate(control);
    await delay(160);
    const search = findPackageSearch(doc, control);
    if (search) writeControlValue(search, name, { focus: true });
    if (search) await delay(160);
    const option = findOption(doc, name, control);
    if (option) {
      activate(option);
      await delay(200);
      return namesMatch(readPackageName(doc), name);
    }
    pressKey(doc.activeElement && doc.activeElement !== doc.body ? doc.activeElement : control, "Escape");
    return false;
  }
  function sanitizeBox(box) {
    if (!box) return null;
    const l = Number(box.l);
    const w = Number(box.w);
    const h = Number(box.h);
    const name = String(box.name || "").trim();
    if (!name || !Number.isFinite(l) || !Number.isFinite(w) || !Number.isFinite(h)) return null;
    return { name, l, w, h, shortcut: box.shortcut || "" };
  }
  function inputBesideLabel(root, idPattern, textPattern) {
    const labels = deepQueryAll(root, "label").filter((label) => {
      return idPattern.test(label.id || "") || textPattern.test((label.textContent || "").trim());
    });
    for (const label of labels) {
      let node = label.parentElement;
      for (let steps = 0; node && steps < 3; steps += 1, node = node.parentElement) {
        const input = node.querySelector?.("input");
        if (input && !isHidden(input)) return input;
      }
    }
    return null;
  }
  function readWeightLb(doc) {
    const root = searchRoot(doc);
    const lbInput = inputBesideLabel(root, /^pounds?$/i, /^\(?lbs?\)?$/i);
    const ozInput = inputBesideLabel(root, /^ounces?$/i, /^\(?oz\)?$/i);
    if (!lbInput && !ozInput) return null;
    const lb = parseDim(lbInput?.value) || 0;
    const oz = parseDim(ozInput?.value) || 0;
    return lb + oz / 16;
  }
  function readRequested(doc) {
    const root = searchRoot(doc);
    const label = deepQueryAll(root, "div, span, label, dt, th").find((el2) => el2.childElementCount === 0 && /^requested$/i.test((el2.textContent || "").trim()) && !isHidden(el2));
    if (!label) return "";
    const holder = label.nextElementSibling || label.parentElement?.nextElementSibling;
    if (!holder) return "";
    const leaf = deepQueryAll(holder, "*").find((el2) => {
      const text2 = (el2.textContent || "").trim();
      return el2.childElementCount === 0 && text2 && !/^\(?(un)?mapped\)?$/i.test(text2) && !/^browse rates$/i.test(text2);
    });
    const text = leaf ? leaf.textContent : holder.textContent;
    return String(text || "").replace(/\((un)?mapped\)/gi, "").replace(/browse rates/gi, "").replace(/\s+/g, " ").trim();
  }
  function findServiceControl(doc) {
    const root = searchRoot(doc);
    for (const holder of deepQueryAll(root, '[aria-label="service" i]')) {
      if (holder.closest?.("#boxsizes-root") || isHidden(holder)) continue;
      if (isPackageControl(holder)) return holder;
      const inner = deepQueryAll(holder, 'select, [role="combobox"], button, input').find((el2) => isPackageControl(el2));
      if (inner) return inner;
    }
    return null;
  }
  function readServiceName(doc) {
    return readControlText(findServiceControl(doc));
  }
  function findServiceOption(doc, service, account) {
    const menus = deepQueryAll(doc, MENU_SELECTOR).filter((el2) => !el2.closest?.("#boxsizes-root"));
    const candidates = [];
    const seen = /* @__PURE__ */ new Set();
    for (const menu of menus) {
      for (const button of deepQueryAll(menu, "button, [role='option'], li")) {
        if (seen.has(button)) continue;
        seen.add(button);
        if (isHidden(button) || !namesMatch((button.textContent || "").trim(), service)) continue;
        let group = button.parentElement;
        let heading = "";
        for (let steps = 0; group && steps < 4; steps += 1, group = group.parentElement) {
          const head = Array.from(group.querySelectorAll("*")).find((el2) => {
            return el2.childElementCount === 0 && !el2.closest("button") && (el2.textContent || "").trim();
          });
          if (head) {
            heading = (head.textContent || "").replace(/\s+/g, " ").trim();
            break;
          }
        }
        candidates.push({ button, heading });
      }
    }
    const usable = candidates.filter((item) => !/do not use/i.test(item.heading));
    const wanted = usable.find((item) => item.heading.toLowerCase().includes(String(account).toLowerCase()));
    return wanted ? wanted.button : null;
  }
  async function chooseService(doc, service, account = UPS_ACCOUNT) {
    const control = findServiceControl(doc);
    if (!control) return false;
    if (namesMatch(readControlText(control), service)) return true;
    if (control.tagName === "INPUT" || control.tagName === "TEXTAREA") {
      activate(control);
      await delay(160);
      writeControlValue(control, service, { focus: true });
    } else {
      activate(control);
    }
    let option = null;
    for (let tries = 0; tries < 10 && !option; tries += 1) {
      await delay(150);
      option = findServiceOption(doc, service, account);
    }
    if (!option) {
      pressKey(doc.activeElement && doc.activeElement !== doc.body ? doc.activeElement : control, "Escape");
      return false;
    }
    activate(option);
    await delay(350);
    const after = readServiceName(doc);
    return after ? namesMatch(after, service) : true;
  }
  async function applyService(doc, box) {
    const safe = sanitizeBox(box);
    if (!safe) return { wanted: "", reason: "no box", needsWeight: false, set: false };
    const decision = serviceForBox(safe, { weightLb: readWeightLb(doc), requested: readRequested(doc) });
    const result = {
      wanted: decision.service,
      reason: decision.reason,
      needsWeight: Boolean(decision.needsWeight),
      set: false
    };
    if (!decision.service) return result;
    try {
      result.set = await chooseService(doc, decision.service);
    } catch (error) {
      result.set = false;
    }
    result.now = readServiceName(doc);
    return result;
  }
  var applyGeneration = 0;
  function checkApplied(doc, box) {
    const packageName = readPackageName(doc);
    const got = readDimensionValues(doc);
    const packageOk = namesMatch(packageName, box.name);
    const dimsOk = sameDim(got.L, box.l) && sameDim(got.W, box.w) && sameDim(got.H, box.h);
    return { packageOk, dimsOk, packageName, got };
  }
  async function applyBox(doc, box, { focus = true, setService = true } = {}) {
    const safe = sanitizeBox(box);
    if (!safe) return { packageSet: false, dimsSet: false, verified: false };
    const generation = ++applyGeneration;
    const stale = (packageSet2, dimsSet2) => ({ packageSet: packageSet2, dimsSet: dimsSet2, verified: false, stale: true });
    const addedPackage = await focusAddedPackage(doc);
    if (generation !== applyGeneration) return stale(false, false);
    if (addedPackage) {
      let dimsSet2 = false;
      let got = { L: null, W: null, H: null };
      for (let pass = 0; pass < 2; pass += 1) {
        dimsSet2 = fillDimensions(doc, safe, { focus }) || dimsSet2;
        await delay(pass === 0 ? 120 : 200);
        if (generation !== applyGeneration) return stale(true, dimsSet2);
        got = readDimensionValues(doc);
        if (sameDim(got.L, safe.l) && sameDim(got.W, safe.w) && sameDim(got.H, safe.h)) break;
      }
      if (!sameDim(got.L, safe.l) || !sameDim(got.W, safe.w) || !sameDim(got.H, safe.h)) {
        await settleDimensions(doc, safe);
        if (generation !== applyGeneration) return stale(true, dimsSet2);
        got = readDimensionValues(doc);
      }
      const dimsOk = sameDim(got.L, safe.l) && sameDim(got.W, safe.w) && sameDim(got.H, safe.h);
      if (dimsOk) saveAddedPackage(doc);
      const result2 = {
        packageSet: true,
        dimsSet: dimsOk,
        verified: dimsOk,
        packageName: safe.name,
        got
      };
      if (setService && result2.verified) {
        result2.service = await applyService(doc, safe);
        if (generation !== applyGeneration) return { ...result2, stale: true };
      }
      return result2;
    }
    let packageSet = namesMatch(readPackageName(doc), safe.name);
    if (!packageSet) {
      try {
        packageSet = await choosePackage(doc, safe.name);
      } catch (error) {
        packageSet = false;
      }
      if (generation !== applyGeneration) return stale(packageSet, false);
      await delay(320);
      if (generation !== applyGeneration) return stale(packageSet, false);
    }
    let dimsSet = false;
    let check = null;
    for (let pass = 0; pass < 2; pass += 1) {
      dimsSet = fillDimensions(doc, safe, { focus }) || dimsSet;
      await delay(pass === 0 ? 250 : 400);
      if (generation !== applyGeneration) return stale(packageSet, dimsSet);
      check = checkApplied(doc, safe);
      if (check.dimsOk) break;
    }
    if (check && !check.dimsOk) {
      await settleDimensions(doc, safe);
      if (generation !== applyGeneration) return stale(packageSet, dimsSet);
      check = checkApplied(doc, safe);
    }
    const result = {
      packageSet: check.packageOk,
      dimsSet,
      verified: check.packageOk && check.dimsOk,
      packageName: check.packageName,
      got: check.got
    };
    if (setService && result.verified) {
      result.service = await applyService(doc, safe);
      if (generation !== applyGeneration) return { ...result, stale: true };
    }
    return result;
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
  function shouldRequestPopupOnLoad(savedMode) {
    return normalizeWindowMode(savedMode) === WINDOW_MODE_POPUP;
  }
  function loadWindowAction(savedMode) {
    return shouldRequestPopupOnLoad(savedMode) ? "popup" : null;
  }
  function choiceWindowAction(mode) {
    return normalizeWindowMode(mode) === WINDOW_MODE_POPUP ? "popup" : "page";
  }

  // src/content.js
  var resultObserver = null;
  var statusTimer = 0;
  var keyListener = null;
  var resizeListener = null;
  var outsideListener = null;
  var shadowListener = null;
  var runtimeListener = null;
  var storageListener = null;
  if (hostAllowed(location.hostname)) {
    mount();
    window.setInterval(() => {
      if (!document.getElementById("boxsizes-root")) mount();
    }, 2e3);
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
    const status = el("p", "bs-status", "Looking for the package fields\u2026");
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
    const pending = /* @__PURE__ */ new Map();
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
      autoButton.title = next ? "Auto-fill is on. Picking a package in ShipStation's Package list fills its inches. Opening an order never changes it." : "Auto-fill is off. Click a card or use its preset hotkey.";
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
      }
    }
    function showToast(message) {
      toast.textContent = message;
      toast.hidden = false;
      const warn = message.startsWith("\u26A0");
      toast.classList.toggle("bs-toast-warn", warn);
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => {
        toast.hidden = true;
      }, warn ? 9e3 : 2800);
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
        text = `Package \u201C${form.packageName}\u201D \xB7 ${form.length} \xD7 ${form.width} \xD7 ${form.height}`;
      } else if (form.ready) {
        text = `Size fields ${form.length} \xD7 ${form.width} \xD7 ${form.height}`;
      } else if (form.packageFound) {
        text = form.packageName ? `Package \u201C${form.packageName}\u201D \xB7 size fields not found` : "Package field found \xB7 size fields not found";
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
        }, 12e3);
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
            shortcut: box.shortcut || ""
          }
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
          source: detail.source === SOURCE_SCAN ? SOURCE_SCAN : "network"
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
      [CATALOG_STORAGE_KEY]: []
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
          () => sendResponse({ ok: false, reason: "failed" })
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
      if (changes.autoFill && changes.autoFill.newValue !== false !== autoFill) {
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
      "M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.5.5 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.5.5 0 0 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.31-.08.63-.08.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.03-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z"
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
  function ownText2(node) {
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
    const own = ownText2(node);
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
      const own = ownText2(node);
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
      top: Math.min(maxTop, Math.max(8, y))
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
})();
