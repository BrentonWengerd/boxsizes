/* Built from src/content.js. Run npm run build after editing src. */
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
  function boxByShortcut(shortcut) {
    return BOXES.find((item) => item.shortcut === shortcut) || null;
  }
  function boxByName(name) {
    return BOXES.find((item) => namesMatch(item.name, name)) || null;
  }
  function shortcutFromEvent(event) {
    if (!event || event.repeat) return "";
    if (!event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return "";
    const key = event.key;
    if (!key || key === "Control" || key.length !== 1) return "";
    return `Ctrl+${key.toUpperCase()}`;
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
  function findSizeInputs(doc) {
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
    for (const holder of deepQueryAll(doc, '[aria-label="package" i]')) {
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
  function fillDimensions(doc, box2, { focus = false } = {}) {
    const size = findSizeInputs(doc);
    const plan = [
      [size.L, box2.l],
      [size.W, box2.w],
      [size.H, box2.h]
    ];
    if (plan.some(([el2]) => !el2)) return false;
    for (const [el2, value] of plan) writeControlValue(el2, dimText(value), { focus });
    return true;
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
    background: #1f6a45;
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
  .bs-launcher:focus-visible,
  .bs-hide:focus-visible,
  .bs-auto:focus-visible,
  .bs-card:focus-visible,
  .bs-search:focus-visible {
    outline: 2px solid #1f6a45;
    outline-offset: 2px;
  }
  .bs-mark {
    width: 18px;
    height: 18px;
    border-radius: 4px;
    background: #fbf7f1;
    box-shadow: inset 0 0 0 2px #1f6a45, inset 0 -6px 0 #d7efe2;
  }
  .bs-dot {
    width: 9px;
    height: 9px;
    border-radius: 99px;
    background: #f0c36a;
  }
  .bs-dot.ready { background: #e9fff3; }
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
    padding: 12px 12px 8px;
    cursor: grab;
    user-select: none;
    touch-action: none;
  }
  .bs-header:active { cursor: grabbing; }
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
  .bs-auto[aria-pressed="true"] {
    background: #1f6a45;
    border-color: #1f6a45;
    color: #fff;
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
  .bs-card:hover { border-color: #1f6a45; }
  .bs-card.bs-on {
    border-color: #1f6a45;
    box-shadow: inset 0 0 0 1px #1f6a45;
  }
  .bs-card.bs-warn { background: #fbf1dc; border-color: #e4c48a; }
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

  // src/content.js
  var resultObserver = null;
  var statusTimer = 0;
  var keyListener = null;
  var resizeListener = null;
  if (hostAllowed(location.hostname)) {
    mount();
    window.setInterval(() => {
      if (!document.getElementById("boxsizes-root")) mount();
    }, 2e3);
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
    let storageReady = false;
    let seenPath = location.pathname;
    let activeName = "";
    let applying = false;
    let toastTimer = 0;
    let seq = 0;
    const pending = /* @__PURE__ */ new Map();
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
      autoButton.title = next ? "Auto-fill is on. Picking a saved box in ShipStation's Package list fills its saved size. Opening an order never changes it." : "Auto-fill is off. Click a card or use a Control shortcut.";
      send({ type: "config", autoFill });
      storageSet({ autoFill });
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
      const q = query.trim().toLowerCase();
      const shown = BOXES.filter((box2) => {
        if (!q) return true;
        return `${box2.name} ${box2.l} ${box2.w} ${box2.h} ${box2.shortcut}`.toLowerCase().includes(q);
      });
      list.replaceChildren();
      if (!shown.length) {
        list.append(el("p", "bs-empty", "No box matches that search."));
        return;
      }
      for (const box2 of shown) list.append(card(box2));
    }
    function card(box2) {
      const button = el("button", "bs-card");
      button.type = "button";
      button.dataset.name = box2.name;
      if (box2.mismatch) button.classList.add("bs-warn");
      if (box2.name === activeName) button.classList.add("bs-on");
      button.setAttribute("aria-keyshortcuts", box2.shortcut.replace("Ctrl+", "Control+"));
      const topRow = el("span", "bs-card-top");
      topRow.append(el("span", "bs-name", box2.name), kbd(box2.shortcut));
      button.append(topRow, el("span", "bs-dims", formatSize(box2)));
      if (box2.mismatch) {
        button.title = `${box2.name} is saved as ${formatSize(box2)} inches.`;
        button.append(el("span", "bs-flag", "Name differs"));
      } else {
        button.title = `${box2.name}, ${formatSize(box2)} inches, ${box2.shortcut}`;
      }
      button.addEventListener("click", () => onApply(box2));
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
    function requestApply(box2) {
      const id = ++seq;
      return new Promise((resolve) => {
        const timer = window.setTimeout(() => {
          pending.delete(id);
          resolve(null);
        }, 5e3);
        pending.set(id, (result) => {
          window.clearTimeout(timer);
          resolve(result);
        });
        send({
          type: "apply",
          id,
          box: {
            name: box2.name,
            l: box2.l,
            w: box2.w,
            h: box2.h,
            mismatch: box2.mismatch,
            shortcut: box2.shortcut
          }
        });
      });
    }
    async function onApply(box2) {
      if (applying) return;
      applying = true;
      markActive(box2.name);
      try {
        let result = await requestApply(box2);
        if (!result) result = await applyBox(document, box2, { focus: true });
        showToast(describe(box2, result));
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
      const box2 = shortcut ? boxByShortcut(shortcut) : null;
      if (!box2) return;
      event.preventDefault();
      event.stopPropagation();
      onApply(box2);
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
  function describe(box2, result) {
    const size = formatSize(box2);
    if (!result || !result.dimsSet && !result.packageSet) {
      return "Couldn't find the package size fields. Open an order, then try again.";
    }
    if (result.verified === false && !result.stale) {
      const got = result.got || {};
      const shown = [got.L, got.W, got.H].map((v) => v === null || v === void 0 ? "?" : v).join(" \xD7 ");
      const pkg = result.packageName || "not set";
      return `\u26A0 Check this order: package is \u201C${pkg}\u201D, size is ${shown}. Expected ${box2.name} at ${size}.`;
    }
    if (result.dimsSet && box2.mismatch) return `Applied saved size ${size}`;
    if (result.dimsSet && result.packageSet) return `Applied ${box2.name}`;
    if (result.dimsSet) return `Filled size ${size}`;
    return `Set package to ${box2.name}`;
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
  function storageSet(data) {
    try {
      chrome.storage.local.set(data);
    } catch (error) {
    }
  }
})();
