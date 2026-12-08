/* Built from src/page-world.js. Run npm run build after editing src. */
(() => {
  // src/boxes.js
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
  function formatSize(box2) {
    return `${box2.l} \xD7 ${box2.w} \xD7 ${box2.h}`;
  }
  function box(name, l, w, h, shortcut, mismatch = false) {
    return { name, l, w, h, shortcut, mismatch };
  }
  var BOXES = [
    box("#0 Mailer", 6, 10, 1, "Ctrl+1"),
    box("#2 Mailer", 8.5, 12, 2, "Ctrl+2"),
    box("#5 Mailer", 10.5, 16, 3, "Ctrl+3"),
    box("10x7x5", 10, 7, 5, "Ctrl+4"),
    box("12x12x6", 12, 12, 6, "Ctrl+5"),
    box("12x12x12", 12, 12, 12, "Ctrl+6"),
    box("12x17x12", 22, 17, 12, "Ctrl+7", true),
    box("15x15x15", 15, 15, 15, "Ctrl+8"),
    box("15x15x21", 15, 15, 21, "Ctrl+9"),
    box("20x20x20", 20, 20, 20, "Ctrl+0"),
    box("24x6x6", 24, 6, 6, "Ctrl+A"),
    box("24x12x6", 24, 12, 6, "Ctrl+B"),
    box("26x12x10", 26, 12, 10, "Ctrl+C"),
    box("28x12x10", 28, 12, 10, "Ctrl+D"),
    box("28x19x7", 28, 19, 7, "Ctrl+E"),
    box("28x20x10", 28, 20, 10, "Ctrl+F"),
    box("38x8x8", 38, 8, 8, "Ctrl+G"),
    box("42x16x8", 42, 16, 8, "Ctrl+H"),
    box("48x8x3", 48, 8, 3, "Ctrl+I"),
    box("49x8x8", 49, 8, 8, "Ctrl+J"),
    box("49x12x12", 49, 12, 12, "Ctrl+K"),
    box("49x16x8", 49, 16, 8, "Ctrl+L"),
    box("60x4x4", 61, 4.15, 4.15, "Ctrl+M", true),
    box("60x8x3", 60, 8, 3, "Ctrl+N"),
    box("60x10x5", 60, 10, 5, "Ctrl+O"),
    box("60x10x10", 60, 10, 10, "Ctrl+Q"),
    box("Earth Mat Box", 95, 12, 12, "Ctrl+R"),
    box("Row Cover Hoop Box", 34, 30, 4, "Ctrl+S")
  ];
  function boxByName(name) {
    return BOXES.find((item) => namesMatch(item.name, name)) || null;
  }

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
  function viewOf(el) {
    return el.ownerDocument.defaultView;
  }
  function isJsdom(el) {
    const ua = viewOf(el)?.navigator?.userAgent || "";
    return ua.includes("jsdom");
  }
  function hasLayout(el) {
    const rect = el.getBoundingClientRect();
    return rect.width > 0 || rect.height > 0 || rect.left !== 0 || rect.top !== 0;
  }
  function isHidden(el) {
    if (!el || el.nodeType !== 1) return true;
    if (el.hidden) return true;
    const view = viewOf(el);
    if (!view) return false;
    let node = el;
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
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return false;
    return !isJsdom(el);
  }
  function isEditableField(el) {
    if (!el || el.nodeType !== 1 || isHidden(el)) return false;
    if (el.tagName === "TEXTAREA") return !el.disabled;
    if (el.tagName !== "INPUT") return false;
    const type = (el.getAttribute("type") || "text").toLowerCase();
    if (BLOCKED_INPUT_TYPES.has(type)) return false;
    return !el.disabled;
  }
  function looksLikeWeight(el) {
    const blob = [
      el.getAttribute("name"),
      el.getAttribute("aria-label"),
      el.getAttribute("id"),
      el.getAttribute("data-testid")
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
      for (const el of queryAllSafe(node, "*")) {
        if (el.id === "boxsizes-root") continue;
        if (el.shadowRoot) stack.push(el.shadowRoot);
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
      for (const el of root.querySelectorAll("*")) {
        if (el.id === "boxsizes-root") continue;
        if (el.shadowRoot) {
          roots.push(el.shadowRoot);
          queue.push(el.shadowRoot);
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
    return deepQueryAll(root, "input, textarea").filter((el) => isEditableField(el) && !looksLikeWeight(el));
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
    if (values.some((el) => !el)) return false;
    return new Set(values).size === 3;
  }
  function clustered(fields) {
    if (!distinctFields(fields)) return false;
    if (!hasLayout(fields.L)) return true;
    return distance(fields.L, fields.W) < 520 && distance(fields.L, fields.H) < 520;
  }
  function firstMatch(doc, selectors) {
    for (const selector of selectors) {
      const found = deepQueryAll(doc, selector).find((el) => isEditableField(el) && !looksLikeWeight(el));
      if (found) return found;
    }
    return null;
  }
  function findSizeByAttribute(doc) {
    const fields = {
      L: firstMatch(doc, LENGTH_SELECTORS),
      W: firstMatch(doc, WIDTH_SELECTORS),
      H: firstMatch(doc, HEIGHT_SELECTORS)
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
  function climb(el, pred) {
    let node = el.parentElement;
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
      const container = climb(label, (el) => editableInputs(el).length >= 3);
      if (!container) continue;
      let inputs = editableInputs(container);
      if (hasLayout(label)) {
        const near = inputs.filter((el) => distance(el, label) < 360);
        if (near.length >= 3) inputs = near;
      }
      const closest = inputs.map((el) => ({ el, d: distance(el, label) })).sort((a, b) => a.d - b.d).slice(0, 3).map((item) => item.el).sort((a, b) => {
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
  function findSizeInputs(doc) {
    const byAttr = findSizeByAttribute(doc);
    if (byAttr) return { ...byAttr, how: "attribute" };
    const byLetter = findSizeByLetter(doc);
    if (byLetter) return { ...byLetter, how: "label" };
    const byRow = findSizeByRow(doc);
    if (byRow) return { ...byRow, how: "row" };
    return { L: null, W: null, H: null, how: "" };
  }
  function isNumberArrow(el) {
    const testid = (el.getAttribute("data-testid") || "").toLowerCase();
    if (testid.includes("number-arrow")) return true;
    const aria = (el.getAttribute("aria-label") || "").trim().toLowerCase();
    return aria === "increase" || aria === "decrease";
  }
  function isPackageControl(el) {
    if (!el || el.nodeType !== 1 || isHidden(el)) return false;
    if (el.id === "boxsizes-root" || el.closest?.("#boxsizes-root")) return false;
    if (isNumberArrow(el)) return false;
    const tag = el.tagName;
    if (tag === "SELECT") return true;
    if (tag === "INPUT" && (el.getAttribute("type") || "").toLowerCase() === "number") return false;
    if (tag === "INPUT" || tag === "TEXTAREA") return isEditableField(el);
    const role = (el.getAttribute("role") || "").toLowerCase();
    if (role === "combobox") return true;
    if (tag === "BUTTON") return true;
    return false;
  }
  function controlsIn(root) {
    const seen = /* @__PURE__ */ new Set();
    return deepQueryAll(root, 'button, select, input, textarea, [role="combobox"]').filter((el) => {
      if (seen.has(el) || !isPackageControl(el)) return false;
      seen.add(el);
      return true;
    });
  }
  function controlForLabel(label) {
    const linked = linkedByFor(label);
    if (isPackageControl(linked)) return linked;
    const parent = label.parentElement;
    if (parent) {
      const controls = controlsIn(parent).filter((el) => el !== label && !label.contains(el));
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
    for (const holder of deepQueryAll(doc, '[aria-label="package" i]')) {
      if (holder.closest?.("#boxsizes-root") || isHidden(holder)) continue;
      if (isPackageControl(holder) && !sizeSet.has(holder)) return holder;
      const inner = deepQueryAll(holder, 'select, [role="combobox"], button').find((el) => isPackageControl(el) && !sizeSet.has(el));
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
    return deepQueryAll(doc, '[aria-label="package" i], [data-testid*="package" i]').find((el) => {
      return isPackageControl(el) && !sizeSet.has(el);
    }) || null;
  }
  function readControlText(el) {
    if (!el) return "";
    const tag = el.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return String(el.value || "").trim();
    if (tag === "SELECT") {
      const selected = el.selectedOptions && el.selectedOptions[0];
      return String(selected?.textContent || "").trim();
    }
    const raw = el.innerText || el.textContent || "";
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
  function dimensionsMatch(doc, box2) {
    const got = readDimensionValues(doc);
    return sameDim(got.L, box2.l) && sameDim(got.W, box2.w) && sameDim(got.H, box2.h);
  }
  function setNativeValue(el, value) {
    const view = viewOf(el);
    const tag = el.tagName;
    const proto = tag === "TEXTAREA" ? view.HTMLTextAreaElement.prototype : tag === "SELECT" ? view.HTMLSelectElement.prototype : view.HTMLInputElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto, "value");
    if (desc && desc.set) desc.set.call(el, value);
    else el.value = value;
    const tracker = el._valueTracker;
    if (tracker && typeof tracker.setValue === "function") tracker.setValue("");
  }
  function dispatchInput(el) {
    const view = viewOf(el);
    try {
      const InputCtor = view.InputEvent || view.Event;
      el.dispatchEvent(new InputCtor("input", {
        bubbles: true,
        composed: true,
        data: String(el.value ?? ""),
        inputType: "insertText"
      }));
    } catch (error) {
      el.dispatchEvent(new view.Event("input", { bubbles: true, composed: true }));
    }
    el.dispatchEvent(new view.Event("change", { bubbles: true, composed: true }));
  }
  function writeControlValue(el, value, { focus = false } = {}) {
    if (!el) return false;
    const text = String(value);
    const tag = el.tagName;
    if (tag === "SELECT") {
      const option = Array.from(el.options || []).find((opt) => namesMatch(opt.textContent, text) || opt.value === text);
      if (!option) return false;
      if (focus) el.focus();
      setNativeValue(el, option.value);
      dispatchInput(el);
      return true;
    }
    if (tag !== "INPUT" && tag !== "TEXTAREA") return false;
    if (focus) el.focus();
    setNativeValue(el, text);
    dispatchInput(el);
    if (focus && typeof el.blur === "function") el.blur();
    return true;
  }
  function fillDimensions(doc, box2, { focus = false } = {}) {
    const size = findSizeInputs(doc);
    const plan = [
      [size.L, box2.l],
      [size.W, box2.w],
      [size.H, box2.h]
    ];
    if (plan.some(([el]) => !el)) return false;
    for (const [el, value] of plan) writeControlValue(el, dimText(value), { focus });
    return true;
  }
  function textLines(el) {
    const raw = (el.innerText || el.textContent || "").trim();
    const lines = raw.split(/\n+/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
    return lines.length ? lines : [raw.replace(/\s+/g, " ").trim()];
  }
  function ownText(el) {
    let text = "";
    for (const child of el.childNodes) {
      if (child.nodeType === 3) text += child.nodeValue;
    }
    return text.replace(/\s+/g, " ").trim();
  }
  function exactName(el, name) {
    const own = ownText(el);
    if (namesMatch(own, name)) return true;
    if (el.childElementCount > 2) return false;
    const text = (el.textContent || "").replace(/\s+/g, " ").trim();
    return text.length > 0 && text.length <= 48 && namesMatch(text, name);
  }
  function findOption(doc, name, control) {
    const roleNodes = deepQueryAll(doc, '[role="option"], [role="listbox"] li, [role="menu"] [role="menuitem"]');
    const roleHit = roleNodes.find((el) => {
      if (el === control || isHidden(el)) return false;
      return textLines(el).some((line) => namesMatch(line, name));
    });
    if (roleHit) return roleHit;
    const menus = deepQueryAll(doc, MENU_SELECTOR).filter((el) => !isHidden(el));
    for (const menu of menus) {
      const hit = deepQueryAll(menu, "button, li, a, div, span").find((el) => {
        if (el === control || isHidden(el) || !exactName(el, name)) return false;
        return !Array.from(el.children).some((child) => exactName(child, name));
      });
      if (hit) return hit.closest("button, li, a, [role='option']") || hit;
    }
    const controlRect = control.getBoundingClientRect();
    let best = null;
    let bestScore = Infinity;
    for (const el of deepQueryAll(doc, "li, button, div, span, a")) {
      if (el === control || isHidden(el) || !exactName(el, name)) continue;
      if (el.querySelector("*") && Array.from(el.children).some((child) => exactName(child, name))) continue;
      const rect = el.getBoundingClientRect();
      const near = Math.abs((rect.top || 0) - (controlRect.bottom || 0)) + Math.abs((rect.left || 0) - (controlRect.left || 0));
      const score = near + el.childElementCount * 20;
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }
    return best;
  }
  function activate(el) {
    const view = viewOf(el);
    const opts = { bubbles: true, composed: true, cancelable: true, view };
    if (typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "nearest" });
    if (view.PointerEvent) {
      el.dispatchEvent(new view.PointerEvent("pointerdown", opts));
      el.dispatchEvent(new view.PointerEvent("pointerup", opts));
    }
    el.dispatchEvent(new view.MouseEvent("mousedown", opts));
    el.dispatchEvent(new view.MouseEvent("mouseup", opts));
    if (typeof el.click === "function") el.click();
  }
  function pressKey(el, key) {
    const view = viewOf(el);
    el.dispatchEvent(new view.KeyboardEvent("keydown", {
      key,
      bubbles: true,
      composed: true,
      cancelable: true
    }));
  }
  function findPackageSearch(doc, control) {
    const size = findSizeInputs(doc);
    const sizeSet = new Set([size.L, size.W, size.H].filter(Boolean));
    const popup = deepQueryAll(doc, '[role="listbox"] input, [role="menu"] input, [role="dialog"] input').find((el) => el !== control && !sizeSet.has(el) && isEditableField(el));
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
  function sanitizeBox(box2) {
    if (!box2) return null;
    const l = Number(box2.l);
    const w = Number(box2.w);
    const h = Number(box2.h);
    const name = String(box2.name || "").trim();
    if (!name || !Number.isFinite(l) || !Number.isFinite(w) || !Number.isFinite(h)) return null;
    return { name, l, w, h, mismatch: Boolean(box2.mismatch), shortcut: box2.shortcut || "" };
  }
  var applyGeneration = 0;
  function checkApplied(doc, box2) {
    const packageName = readPackageName(doc);
    const got = readDimensionValues(doc);
    const packageOk = namesMatch(packageName, box2.name);
    const dimsOk = sameDim(got.L, box2.l) && sameDim(got.W, box2.w) && sameDim(got.H, box2.h);
    return { packageOk, dimsOk, packageName, got };
  }
  async function applyBox(doc, box2, { focus = true } = {}) {
    const safe = sanitizeBox(box2);
    if (!safe) return { packageSet: false, dimsSet: false, verified: false };
    const generation = ++applyGeneration;
    const stale = (packageSet2, dimsSet2) => ({ packageSet: packageSet2, dimsSet: dimsSet2, verified: false, stale: true });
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
    return {
      packageSet: check.packageOk,
      dimsSet,
      verified: check.packageOk && check.dimsOk,
      packageName: check.packageName,
      got: check.got
    };
  }

  // src/page-world.js
  var ARM_MS = 1e4;
  var previousCleanup = globalThis.__BOXSIZES_CLEANUP__;
  if (typeof previousCleanup === "function") previousCleanup();
  if (!hostAllowed(location.hostname)) {
    globalThis.__BOXSIZES_CLEANUP__ = function cleanupSkipped() {
    };
  } else {
    boot();
  }
  function debug(...args) {
    try {
      if (globalThis.localStorage?.getItem("boxsizesDebug") === "1") {
        console.log("[boxsizes]", ...args);
      }
    } catch (error) {
    }
  }
  function boot() {
    if (!document.documentElement) {
      document.addEventListener("DOMContentLoaded", boot, { once: true });
      return;
    }
    let auto = false;
    let configured = false;
    let paused = false;
    let lastName = "";
    let armedName = "";
    let pendingTimer = 0;
    let retryTimer = 0;
    let chain = Promise.resolve();
    let armUntil = 0;
    function armed() {
      return Date.now() < armUntil;
    }
    function onUserAction(event) {
      const path = typeof event.composedPath === "function" ? event.composedPath() : [event.target];
      const target = path.find((node) => node && node.nodeType === 1);
      if (!target || target.closest?.("#boxsizes-root")) return;
      if (target.closest?.(MENU_SELECTOR) && armed()) {
        armUntil = Date.now() + ARM_MS;
        return;
      }
      const control = findPackageControl(document);
      if (control && (control === target || control.contains(target))) {
        armUntil = Date.now() + ARM_MS;
      }
    }
    function reply(payload) {
      document.documentElement.setAttribute(RES_ATTR, JSON.stringify({ ...payload, t: Date.now() }));
    }
    function rememberPackage() {
      lastName = readPackageName(document);
      armedName = lastName;
    }
    async function runCommand(data) {
      if (!data || typeof data !== "object") return;
      if (data.type === "config") {
        auto = Boolean(data.autoFill);
        configured = true;
        debug("auto", auto);
        return;
      }
      if (data.type !== "apply") return;
      paused = true;
      window.clearTimeout(pendingTimer);
      try {
        const result = await applyBox(document, data.box, { focus: true });
        rememberPackage();
        debug("apply", data.box && data.box.name, result);
        reply({ type: "result", id: data.id, result });
      } catch (error) {
        debug(error);
        reply({ type: "result", id: data.id, result: { packageSet: false, dimsSet: false } });
      } finally {
        window.setTimeout(() => {
          paused = false;
        }, 700);
      }
    }
    function onCommand() {
      const raw = document.documentElement.getAttribute(CMD_ATTR);
      if (!raw) return;
      document.documentElement.removeAttribute(CMD_ATTR);
      let data;
      try {
        data = JSON.parse(raw);
      } catch (error) {
        return;
      }
      chain = chain.then(() => runCommand(data)).catch((error) => debug(error));
    }
    function applySeen(name) {
      if (paused || !auto || !armed()) {
        lastName = readPackageName(document);
        armedName = "";
        return;
      }
      if (!namesMatch(readPackageName(document), name)) {
        armedName = "";
        return;
      }
      const box2 = boxByName(name);
      if (!box2) {
        lastName = name;
        armedName = name;
        return;
      }
      if (dimensionsMatch(document, box2)) {
        lastName = name;
        armedName = name;
        return;
      }
      const size = findSizeInputs(document);
      if (!size.L || !size.W || !size.H) {
        armedName = "";
        return;
      }
      const wrote = fillDimensions(document, box2, { focus: false });
      if (!wrote) {
        armedName = "";
        return;
      }
      lastName = name;
      armedName = name;
      armUntil = 0;
      reply({ type: "auto", name: box2.name, size: formatSize(box2), mismatch: Boolean(box2.mismatch) });
      reinforce(name, box2);
    }
    function reinforce(name, box2) {
      window.clearTimeout(retryTimer);
      let passes = 2;
      const field = findSizeInputs(document).L;
      const again = () => {
        if (passes <= 0) return;
        passes -= 1;
        retryTimer = window.setTimeout(() => {
          const sameForm = findSizeInputs(document).L === field;
          if (sameForm && !paused && auto && namesMatch(readPackageName(document), name) && !dimensionsMatch(document, box2)) {
            fillDimensions(document, box2, { focus: false });
          }
          again();
        }, 450);
      };
      again();
    }
    function tick() {
      if (!configured || !auto || paused) return;
      const name = readPackageName(document);
      if (!name || namesMatch(name, lastName) || namesMatch(name, armedName)) return;
      if (!armed()) {
        lastName = name;
        armedName = name;
        return;
      }
      armedName = name;
      window.clearTimeout(pendingTimer);
      pendingTimer = window.setTimeout(() => applySeen(name), 250);
    }
    const observer = new MutationObserver(onCommand);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: [CMD_ATTR] });
    const interval = window.setInterval(tick, 500);
    document.addEventListener("pointerdown", onUserAction, true);
    document.addEventListener("keydown", onUserAction, true);
    document.documentElement.setAttribute("data-boxsizes-page", "1");
    onCommand();
    globalThis.__BOXSIZES_CLEANUP__ = function cleanupBoxSizes() {
      observer.disconnect();
      window.clearInterval(interval);
      document.removeEventListener("pointerdown", onUserAction, true);
      document.removeEventListener("keydown", onUserAction, true);
      window.clearTimeout(pendingTimer);
      window.clearTimeout(retryTimer);
      document.documentElement.removeAttribute("data-boxsizes-page");
    };
  }
})();
