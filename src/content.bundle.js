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
  function isPackageControl(el2) {
    if (!el2 || el2.nodeType !== 1 || isHidden(el2)) return false;
    if (el2.id === "boxsizes-root" || el2.closest?.("#boxsizes-root")) return false;
    const tag = el2.tagName;
    if (tag === "SELECT") return true;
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
  function findPackageControl(doc) {
    const size = findSizeInputs(doc);
    const sizeSet = new Set([size.L, size.W, size.H].filter(Boolean));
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
  function findOption(doc, name, control) {
    const nodes = deepQueryAll(doc, '[role="option"], [role="listbox"] li, [role="menu"] [role="menuitem"]');
    return nodes.find((el2) => {
      if (el2 === control || isHidden(el2)) return false;
      return textLines(el2).some((line) => namesMatch(line, name));
    }) || null;
  }
  function activate(el2) {
    const view = viewOf(el2);
    el2.dispatchEvent(new view.MouseEvent("mousedown", { bubbles: true, composed: true, cancelable: true }));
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
      await delay(80);
      return true;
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
  async function applyBox(doc, box2, { focus = true } = {}) {
    const safe = sanitizeBox(box2);
    if (!safe) return { packageSet: false, dimsSet: false };
    const generation = ++applyGeneration;
    const already = namesMatch(readPackageName(doc), safe.name);
    let dimsSet = fillDimensions(doc, safe, { focus });
    let packageSet = already;
    if (!already) {
      try {
        packageSet = await choosePackage(doc, safe.name);
      } catch (error) {
        packageSet = false;
      }
      if (generation !== applyGeneration) return { packageSet, dimsSet };
      if (packageSet) {
        await delay(320);
        if (generation !== applyGeneration) return { packageSet, dimsSet };
        dimsSet = fillDimensions(doc, safe, { focus }) || dimsSet;
      }
    }
    return { packageSet, dimsSet };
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
  .bs-wrap {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  .bs-launcher {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    border: 0;
    background: #1f6a45;
    color: #fff;
    border-radius: 999px;
    padding: 9px 14px 9px 10px;
    font-weight: 600;
    letter-spacing: 0.01em;
    cursor: grab;
    box-shadow: 0 10px 28px rgba(36, 28, 20, 0.2);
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
    width: 16px;
    height: 16px;
    border-radius: 4px;
    background: #fbf7f1;
    box-shadow: inset 0 0 0 2px #1f6a45, inset 0 -5px 0 #d7efe2;
  }
  .bs-dot {
    width: 8px;
    height: 8px;
    border-radius: 99px;
    background: #f0c36a;
  }
  .bs-dot.ready { background: #e9fff3; }
  .bs-panel {
    width: 360px;
    max-width: calc(100vw - 24px);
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
  }
  .bs-title {
    font-weight: 700;
    font-size: 15px;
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
    grid-template-columns: 1fr 1fr;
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
    max-width: 360px;
    background: #241c14;
    color: #fbf7f1;
    border-radius: 10px;
    padding: 8px 10px;
    font-size: 13px;
    box-shadow: 0 8px 20px rgba(36, 28, 20, 0.2);
  }
  .bs-foot { padding-bottom: 12px; }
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
    const status = el("p", "bs-status", "Looking for the package fields\u2026");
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
    const pending = /* @__PURE__ */ new Map();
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
      autoButton.title = next ? "Auto-fill is on. A matching package name fills its saved size." : "Auto-fill is off. Click a card or use a Control shortcut.";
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
        }, 2200);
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
    bindDrag(launcher, { onClick: () => setOpen(true) });
    bindDrag(header, {
      ignore: (event) => Boolean(event.target.closest("button, input, a"))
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
      const box2 = shortcut ? boxByShortcut(shortcut) : null;
      if (!box2) return;
      event.preventDefault();
      event.stopPropagation();
      onApply(box2);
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
  function describe(box2, result) {
    const size = formatSize(box2);
    if (!result || !result.dimsSet && !result.packageSet) {
      return "Couldn't find the package size fields. Open an order, then try again.";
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
  function clampPos(x, y) {
    const maxLeft = Math.max(8, window.innerWidth - 72);
    const maxTop = Math.max(8, window.innerHeight - 72);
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
