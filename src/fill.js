import { namesMatch } from "./boxes.js";

export const CMD_ATTR = "data-boxsizes-cmd";
export const RES_ATTR = "data-boxsizes-res";
export const MENU_SELECTOR = '[role="listbox"], [role="menu"], #dropdown-wrapper-container, .dropdown-menu-top-level-wrapper';

const SIZE_RE = /^(size(\s*\((in|inches|cm|centimeters)\))?|dimensions)$/i;
const LETTER = {
  L: /^(l|length)\.?$/i,
  W: /^(w|width)\.?$/i,
  H: /^(h|height)\.?$/i,
};
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "OPTION"]);
const BLOCKED_INPUT_TYPES = new Set([
  "hidden",
  "checkbox",
  "radio",
  "button",
  "submit",
  "file",
  "image",
  "reset",
]);

const LENGTH_SELECTORS = [
  'input[name="length" i]',
  'input[aria-label="length" i]',
  'input[aria-label*="length" i]',
  'input[data-testid*="length" i]',
  'input[id*="length" i]',
];
const WIDTH_SELECTORS = [
  'input[name="width" i]',
  'input[aria-label="width" i]',
  'input[aria-label*="width" i]',
  'input[data-testid*="width" i]',
  'input[id*="width" i]',
];
const HEIGHT_SELECTORS = [
  'input[name="height" i]',
  'input[aria-label="height" i]',
  'input[aria-label*="height" i]',
  'input[data-testid*="height" i]',
  'input[id*="height" i]',
];

export function dimText(value) {
  const n = Number(value);
  return Number.isFinite(n) ? String(n) : "";
}

export function delay(ms) {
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

export function isHidden(el) {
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
    el.getAttribute("data-testid"),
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
    H: firstMatch(doc, HEIGHT_SELECTORS),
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
    const closest = inputs
      .map((el) => ({ el, d: distance(el, label) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 3)
      .map((item) => item.el)
      .sort((a, b) => {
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

export function findSizeInputs(doc) {
  const byAttr = findSizeByAttribute(doc);
  if (byAttr) return { ...byAttr, how: "attribute" };
  const byLetter = findSizeByLetter(doc);
  if (byLetter) return { ...byLetter, how: "label" };
  const byRow = findSizeByRow(doc);
  if (byRow) return { ...byRow, how: "row" };
  return { L: null, W: null, H: null, how: "" };
}

// The +/- arrows on ShipStation's number fields sit closer to the word
// "Package" than the package dropdown does. They must never count as the
// package control: clicking one changes the length.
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
  const seen = new Set();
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

// ShipStation wraps the package dropdown in <div aria-label="Package">.
// Use that first; only fall back to guessing by distance when it is missing.
function packageByAria(doc, sizeSet) {
  for (const holder of deepQueryAll(doc, '[aria-label="package" i]')) {
    if (holder.closest?.("#boxsizes-root") || isHidden(holder)) continue;
    if (isPackageControl(holder) && !sizeSet.has(holder)) return holder;
    const inner = deepQueryAll(holder, 'select, [role="combobox"], button')
      .find((el) => isPackageControl(el) && !sizeSet.has(el));
    if (inner) return inner;
  }
  return null;
}

export function findPackageControl(doc) {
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

export function readControlText(el) {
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

export function readPackageName(doc) {
  return readControlText(findPackageControl(doc));
}

function parseDim(value) {
  const n = parseFloat(String(value ?? "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : null;
}

export function readDimensionValues(doc) {
  const size = findSizeInputs(doc);
  return {
    L: size.L ? parseDim(size.L.value) : null,
    W: size.W ? parseDim(size.W.value) : null,
    H: size.H ? parseDim(size.H.value) : null,
  };
}

function sameDim(actual, expected) {
  return actual !== null && Math.abs(actual - Number(expected)) < 0.001;
}

export function dimensionsMatch(doc, box) {
  const got = readDimensionValues(doc);
  return sameDim(got.L, box.l) && sameDim(got.W, box.w) && sameDim(got.H, box.h);
}

export function inspectForm(doc) {
  const size = findSizeInputs(doc);
  const pkg = findPackageControl(doc);
  return {
    how: size.how,
    packageName: pkg ? readControlText(pkg) : "",
    length: size.L ? size.L.value : "",
    width: size.W ? size.W.value : "",
    height: size.H ? size.H.value : "",
    ready: Boolean(size.L && size.W && size.H),
    packageFound: Boolean(pkg),
  };
}

function setNativeValue(el, value) {
  const view = viewOf(el);
  const tag = el.tagName;
  const proto = tag === "TEXTAREA"
    ? view.HTMLTextAreaElement.prototype
    : tag === "SELECT"
      ? view.HTMLSelectElement.prototype
      : view.HTMLInputElement.prototype;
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
      inputType: "insertText",
    }));
  } catch (error) {
    el.dispatchEvent(new view.Event("input", { bubbles: true, composed: true }));
  }
  el.dispatchEvent(new view.Event("change", { bubbles: true, composed: true }));
}

export function writeControlValue(el, value, { focus = false } = {}) {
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

export function fillDimensions(doc, box, { focus = false } = {}) {
  const size = findSizeInputs(doc);
  const plan = [
    [size.L, box.l],
    [size.W, box.w],
    [size.H, box.h],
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

  // ShipStation opens the package list in a portal at the end of the page.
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
    cancelable: true,
  }));
}

function findPackageSearch(doc, control) {
  const size = findSizeInputs(doc);
  const sizeSet = new Set([size.L, size.W, size.H].filter(Boolean));
  const popup = deepQueryAll(doc, '[role="listbox"] input, [role="menu"] input, [role="dialog"] input')
    .find((el) => el !== control && !sizeSet.has(el) && isEditableField(el));
  if (popup) return popup;
  const active = doc.activeElement;
  if (!active || active === control || sizeSet.has(active) || !isEditableField(active)) return null;
  const role = (active.getAttribute("role") || "").toLowerCase();
  if (role === "combobox" || role === "searchbox") return active;
  return null;
}

export async function choosePackage(doc, name) {
  const control = findPackageControl(doc);
  if (!control) return false;
  if (namesMatch(readControlText(control), name)) return true;
  if (control.tagName === "SELECT") return writeControlValue(control, name);

  if (control.tagName === "INPUT" || control.tagName === "TEXTAREA") {
    writeControlValue(control, name, { focus: true });
    await delay(120);
    const option = findOption(doc, name, control);
    if (option) activate(option);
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
  return { name, l, w, h, mismatch: Boolean(box.mismatch), shortcut: box.shortcut || "" };
}

let applyGeneration = 0;

// Reads the form back after a fill: does the package name and every size
// field show what was asked for?
export function checkApplied(doc, box) {
  const packageName = readPackageName(doc);
  const got = readDimensionValues(doc);
  const packageOk = namesMatch(packageName, box.name);
  const dimsOk = sameDim(got.L, box.l) && sameDim(got.W, box.w) && sameDim(got.H, box.h);
  return { packageOk, dimsOk, packageName, got };
}

// Pick the package first (ShipStation then fills its own saved size), then
// write the saved inches, then read everything back. A second pass covers
// a field that ShipStation re-rendered after the first write.
export async function applyBox(doc, box, { focus = true } = {}) {
  const safe = sanitizeBox(box);
  if (!safe) return { packageSet: false, dimsSet: false, verified: false };
  const generation = ++applyGeneration;
  const stale = (packageSet, dimsSet) => ({ packageSet, dimsSet, verified: false, stale: true });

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
    got: check.got,
  };
}
