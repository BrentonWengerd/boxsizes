/**
 * Read package types and presets from ShipStation payloads and the presets table.
 * A card keeps only a name, inches, and a hotkey. Addresses, phones, line items,
 * and shipment weights are never copied out of a payload.
 */
import { normalizeName } from "./boxes.js";

export const CATALOG_ATTR = "data-boxsizes-catalog";
export const CATALOG_EVENT = "boxsizes-catalog";
export const CATALOG_SOURCE_ATTR = "data-boxsizes-catalog-source";
export const SOURCE_NETWORK = "network";
export const SOURCE_SCAN = "scan";

const PACKAGE_MENU = [
  '[role="listbox"]',
  '[role="menu"]',
  "#dropdown-wrapper-container",
  ".dropdown-menu-top-level-wrapper",
  '[aria-label="package" i]',
].join(", ");

const SKIP_WALK = new Set([
  "shipto",
  "billto",
  "shipfrom",
  "ship_to",
  "bill_to",
  "ship_from",
  "shippingaddress",
  "billingaddress",
  "address",
  "addresses",
  "customer",
  "recipient",
  "buyer",
  "phone",
  "phones",
  "email",
  "orderitems",
  "lineitems",
  "items",
  "products",
  "weight",
  "weights",
]);

const BLOCKED_KEYS = new Set([
  "phone",
  "phonenumber",
  "mobile",
  "email",
  "emailaddress",
  "customeremail",
  "street",
  "street1",
  "street2",
  "address1",
  "address2",
  "shipto",
  "billto",
  "shippingaddress",
  "billingaddress",
  "sku",
  "productsku",
  "quantity",
  "qty",
  "unitprice",
  "orderitemid",
  "trackingnumber",
  "insuredvalue",
  "shipmentid",
  "orderid",
  "ordernumber",
  "items",
  "lineitems",
  "orderitems",
]);

function field(obj, names) {
  if (!obj || typeof obj !== "object") return undefined;
  const wanted = new Set(names.map((name) => name.toLowerCase()));
  for (const key of Object.keys(obj)) {
    if (wanted.has(key.toLowerCase())) return obj[key];
  }
  return undefined;
}

function asInches(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    if ("value" in value || "amount" in value || "inches" in value) {
      value = value.value ?? value.amount ?? value.inches;
    }
  }
  if (typeof value === "string") value = value.replace(/,/g, "").trim();
  if (value === "" || value == null || typeof value === "boolean" || typeof value === "object") return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

function readName(obj) {
  const value = field(obj, ["name", "packageName", "packageTypeName", "displayName"]);
  if (typeof value !== "string") return "";
  const name = value.replace(/\s+/g, " ").trim();
  if (!name || name.length > 80) return "";
  return name;
}

function readHotkey(obj) {
  const value = field(obj, ["hotkey", "shortcut", "hotKey"]);
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim();
}

function readDimensions(obj, depth = 0) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj) || depth > 2) return null;
  const direct = {
    l: asInches(field(obj, ["length", "l"])),
    w: asInches(field(obj, ["width", "w"])),
    h: asInches(field(obj, ["height", "h"])),
  };
  if (direct.l != null && direct.w != null && direct.h != null) return direct;
  if (depth > 0) return null;
  const nested = field(obj, ["dimensions", "dimension", "size"]);
  if (Array.isArray(nested) && nested.length >= 3) {
    const dims = { l: asInches(nested[0]), w: asInches(nested[1]), h: asInches(nested[2]) };
    if (dims.l != null && dims.w != null && dims.h != null) return dims;
  }
  if (nested && typeof nested === "object" && !Array.isArray(nested)) return readDimensions(nested, depth + 1);
  return null;
}

function positiveWeight(obj) {
  const weight = field(obj, ["weight", "weightOz", "weightLb"]);
  if (weight == null || weight === "" || weight === 0 || weight === "0") return false;
  if (typeof weight === "number") return weight > 0;
  if (typeof weight === "string") {
    const n = Number(weight);
    return Number.isFinite(n) && n > 0;
  }
  if (typeof weight === "object") {
    const value = field(weight, ["value", "weight", "pounds", "lb", "ounces", "oz"]);
    if (value == null || value === "" || value === 0 || value === "0") return false;
    const n = Number(value);
    return !Number.isFinite(n) || n > 0;
  }
  return false;
}

function blockedRecord(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return true;
  for (const key of Object.keys(obj)) {
    if (BLOCKED_KEYS.has(key.toLowerCase())) return true;
  }
  return positiveWeight(obj);
}

function readPackageType(obj) {
  if (blockedRecord(obj)) return null;
  const name = readName(obj);
  const dims = readDimensions(obj);
  if (!name || !dims) return null;
  return { name, l: dims.l, w: dims.w, h: dims.h };
}

function readPreset(obj) {
  if (blockedRecord(obj)) return null;
  const name = readName(obj);
  const shortcut = readHotkey(obj);
  if (!name || !shortcut) return null;
  return { name, shortcut };
}

function walk(node, visit, depth) {
  if (node == null || depth > 14) return;
  if (Array.isArray(node)) {
    visit(node);
    const count = Math.min(node.length, 400);
    for (let i = 0; i < count; i += 1) walk(node[i], visit, depth + 1);
    return;
  }
  if (typeof node !== "object") return;
  for (const key of Object.keys(node)) {
    if (SKIP_WALK.has(key.toLowerCase())) continue;
    walk(node[key], visit, depth + 1);
  }
}

function isCatalogList(matches, objects) {
  if (!matches.length) return false;
  if (matches.length === objects.length) return true;
  return matches.length >= 2 && matches.length * 2 >= objects.length;
}

function takeBest(lists) {
  let best = [];
  for (const list of lists) {
    if (list.length > best.length) best = list;
  }
  return best;
}

export function dedupePackages(list) {
  const map = new Map();
  for (const item of list || []) {
    const key = normalizeName(item && item.name);
    if (!key) continue;
    map.set(key, { name: item.name, l: item.l, w: item.w, h: item.h });
  }
  return [...map.values()];
}

export function mergePresets(existing, incoming) {
  const map = new Map();
  for (const item of existing || []) {
    const key = normalizeName(item && item.name);
    if (!key) continue;
    map.set(key, {
      name: String(item.name || "").trim(),
      shortcut: String(item.shortcut || "").trim(),
    });
  }
  for (const item of incoming || []) {
    const name = String((item && item.name) || "").trim();
    const key = normalizeName(name);
    if (!key) continue;
    const shortcut = String((item && (item.shortcut || item.hotkey)) || "").trim();
    const prev = map.get(key);
    map.set(key, {
      name: name || (prev && prev.name) || "",
      shortcut: shortcut || (prev && prev.shortcut) || "",
    });
  }
  return [...map.values()];
}

function dedupePresets(list) {
  return mergePresets([], list);
}

export function extractCatalogParts(data) {
  const packageLists = [];
  const presetLists = [];
  if (!data || typeof data !== "object") return { packages: [], presets: [] };
  walk(data, (node) => {
    if (!Array.isArray(node) || !node.length) return;
    const objects = [];
    for (const item of node) {
      if (item && typeof item === "object" && !Array.isArray(item)) objects.push(item);
    }
    if (!objects.length) return;
    const packages = [];
    const presets = [];
    for (const obj of objects) {
      const pkg = readPackageType(obj);
      const preset = readPreset(obj);
      if (pkg) packages.push(pkg);
      if (preset) presets.push(preset);
    }
    if (isCatalogList(packages, objects)) packageLists.push(packages);
    if (isCatalogList(presets, objects)) presetLists.push(presets);
  }, 0);

  if (!packageLists.length) {
    const lone = lonePackage(data);
    if (lone) packageLists.push([lone]);
  }
  if (!presetLists.length) {
    const lone = lonePreset(data);
    if (lone) presetLists.push([lone]);
  }
  return {
    packages: dedupePackages(takeBest(packageLists)),
    presets: dedupePresets(takeBest(presetLists)),
  };
}

function lonePackage(data) {
  const direct = readPackageType(data);
  if (direct) return direct;
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  for (const value of Object.values(data)) {
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    const pkg = readPackageType(value);
    if (pkg) return pkg;
  }
  return null;
}

function lonePreset(data) {
  const direct = readPreset(data);
  if (direct) return direct;
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  for (const value of Object.values(data)) {
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    const preset = readPreset(value);
    if (preset) return preset;
  }
  return null;
}

export function joinCatalog(packageTypes, presets) {
  const hotkeys = new Map();
  for (const preset of presets || []) {
    const key = normalizeName(preset && preset.name);
    const shortcut = String((preset && (preset.shortcut || preset.hotkey)) || "").trim();
    if (!key || !shortcut) continue;
    hotkeys.set(key, shortcut);
  }
  const seen = new Set();
  const cards = [];
  for (const pkg of packageTypes || []) {
    const name = String((pkg && pkg.name) || "").trim();
    const key = normalizeName(name);
    const l = Number(pkg && pkg.l);
    const w = Number(pkg && pkg.w);
    const h = Number(pkg && pkg.h);
    if (!key || seen.has(key) || !Number.isFinite(l) || !Number.isFinite(w) || !Number.isFinite(h)) continue;
    seen.add(key);
    cards.push({ name, l, w, h, shortcut: hotkeys.get(key) || "" });
  }
  return cards;
}

function sameList(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function upsertPackage(list, item) {
  const key = normalizeName(item.name);
  let found = false;
  const next = list.map((current) => {
    if (normalizeName(current.name) !== key) return current;
    found = true;
    return item;
  });
  if (!found) next.push(item);
  return next;
}

export function createCatalogStore() {
  let packageTypes = [];
  let presets = [];
  let domPresets = [];

  function current() {
    return joinCatalog(packageTypes, mergePresets(presets, domPresets));
  }

  function notePayload(data) {
    const found = extractCatalogParts(data);
    let changed = false;
    if (found.packages.length >= 2 || (found.packages.length === 1 && packageTypes.length === 0)) {
      const next = dedupePackages(found.packages);
      if (!sameList(next, packageTypes)) {
        packageTypes = next;
        changed = true;
      }
    } else if (found.packages.length === 1) {
      const next = upsertPackage(packageTypes, found.packages[0]);
      if (!sameList(next, packageTypes)) {
        packageTypes = next;
        changed = true;
      }
    }
    if (found.presets.length >= 2 || (found.presets.length === 1 && presets.length === 0)) {
      const next = dedupePresets(found.presets);
      if (!sameList(next, presets)) {
        presets = next;
        changed = true;
      }
    } else if (found.presets.length === 1) {
      const next = mergePresets(presets, found.presets);
      if (!sameList(next, presets)) {
        presets = next;
        changed = true;
      }
    }
    return { changed, catalog: current() };
  }

  function noteDomPresets(rows) {
    if (!rows || !rows.length) return { changed: false, catalog: current() };
    const next = mergePresets(domPresets, rows);
    const changed = !sameList(next, domPresets);
    if (changed) domPresets = next;
    return { changed, catalog: current() };
  }

  // A visible package menu can be a partial grid. Update rows it shows, and
  // replace the list only when the menu is at least as long as what we have.
  function noteDomPackages(rows) {
    const incoming = dedupePackages(rows);
    if (incoming.length < 2) return { changed: false, catalog: current() };
    let next;
    if (incoming.length >= packageTypes.length) next = incoming;
    else {
      next = packageTypes.slice();
      for (const item of incoming) next = upsertPackage(next, item);
    }
    const changed = !sameList(next, packageTypes);
    if (changed) packageTypes = next;
    return { changed, catalog: current() };
  }

  // Memory already on the page is not a fresh response. Keep a longer list.
  function noteIfRicher(found) {
    let changed = false;
    const packages = found && found.packages;
    const presetRows = found && found.presets;
    if (packages && packages.length >= 2 && packages.length >= packageTypes.length) {
      const next = dedupePackages(packages);
      if (!sameList(next, packageTypes)) {
        packageTypes = next;
        changed = true;
      }
    }
    if (presetRows && presetRows.length) {
      const next = mergePresets(presets, presetRows);
      if (!sameList(next, presets)) {
        presets = next;
        changed = true;
      }
    }
    return { changed, catalog: current() };
  }

  return { notePayload, noteDomPresets, noteDomPackages, noteIfRicher, catalog: current };
}

function cellText(el) {
  return String(el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
}

function rowCells(row) {
  const direct = [...row.children].filter((el) => {
    const tag = el.tagName;
    const role = (el.getAttribute("role") || "").toLowerCase();
    return tag === "TD" || tag === "TH" || role === "cell" || role === "gridcell" || role === "columnheader";
  });
  if (direct.length) return direct;
  return [...row.querySelectorAll("td, [role='cell'], [role='gridcell']")];
}

const DIM_RE = /^(\d+(?:\.\d+)?)\s*[×x✕]\s*(\d+(?:\.\d+)?)\s*[×x✕]\s*(\d+(?:\.\d+)?)(?:\s*(?:in|inch|inches|"))?\s*$/i;

function isSizeLine(line) {
  return DIM_RE.test(line) && (/[×✕]|\s/.test(line));
}

function elementText(el) {
  if (!el) return "";
  const lines = [];
  const walk = (node) => {
    if (!node) return;
    if (node.nodeType === 3) {
      const text = String(node.nodeValue || "").replace(/\s+/g, " ").trim();
      if (text) lines.push(text);
      return;
    }
    if (node.nodeType !== 1) return;
    for (const child of node.childNodes) walk(child);
  };
  walk(el);
  if (lines.length) return lines.join("\n");
  return String(el.textContent || "");
}

export function cardFromText(text) {
  const lines = String(text || "")
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (!lines.length || lines.length > 6) return null;
  if (lines.length === 1) {
    const inline = lines[0].match(/^(.*?)(\d+(?:\.\d+)?)\s*[×x✕]\s*(\d+(?:\.\d+)?)\s*[×x✕]\s*(\d+(?:\.\d+)?)(?:\s*(?:in|inch|inches|"))?\s*$/i);
    if (!inline) return null;
    const sizePart = lines[0].slice(inline[1].length);
    if (!/[×✕]|\s/.test(sizePart)) return null;
    const name = inline[1].replace(/[\s·•|,–-]+$/g, "").trim();
    if (!name || name.length > 80 || /^package$/i.test(name)) return null;
    return { name, l: Number(inline[2]), w: Number(inline[3]), h: Number(inline[4]) };
  }
  let dims = null;
  const names = [];
  for (const line of lines) {
    if (isSizeLine(line)) {
      if (dims) return null;
      const match = line.match(DIM_RE);
      dims = { l: Number(match[1]), w: Number(match[2]), h: Number(match[3]) };
    } else if (!/^\d{1,2}$/.test(line)) {
      names.push(line);
    }
  }
  if (!dims || !names.length) return null;
  const name = names.join(" ").replace(/\s+/g, " ").trim();
  if (!name || name.length > 80 || /^package$/i.test(name)) return null;
  return { name, l: dims.l, w: dims.w, h: dims.h };
}

function deepNodes(root, selector) {
  const out = [];
  const stack = [root];
  while (stack.length) {
    const node = stack.pop();
    if (!node || typeof node.querySelectorAll !== "function") continue;
    try {
      out.push(...node.querySelectorAll(selector));
    } catch (error) {
      continue;
    }
    let all = [];
    try {
      all = [...node.querySelectorAll("*")];
    } catch (error) {
      all = [];
    }
    for (const el of all) {
      if (el.id === "boxsizes-root") continue;
      if (el.shadowRoot) stack.push(el.shadowRoot);
    }
  }
  return out;
}

function cardsFrom(nodes) {
  const matches = [];
  for (const node of nodes) {
    if (!node || (node.closest && node.closest("#boxsizes-root"))) continue;
    if (node.id === "boxsizes-root") continue;
    const card = cardFromText(elementText(node));
    if (!card) continue;
    matches.push({ el: node, card });
  }
  const leaves = matches.filter((item) => {
    return !matches.some((other) => other.el !== item.el && item.el.contains && item.el.contains(other.el));
  });
  const found = [];
  const seen = new Set();
  for (const item of leaves) {
    const key = normalizeName(item.card.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    found.push(item.card);
  }
  return found;
}

export function readPackageMenu(doc) {
  if (!doc || typeof doc.querySelectorAll !== "function") return [];
  const root = doc.body || doc;
  const menus = deepNodes(root, PACKAGE_MENU);
  const fromMenus = cardsFrom(menus.flatMap((menu) => {
    if (menu.tagName === "SELECT") return [...(menu.options || [])];
    return [...menu.querySelectorAll("button, [role='option'], [role='menuitem'], [role='gridcell'], li, div")];
  }));
  if (fromMenus.length >= 2) return fromMenus;
  const loose = cardsFrom(deepNodes(root, "button, [role='option'], [role='menuitem'], [role='gridcell'], li"));
  return loose.length >= 2 ? loose : fromMenus;
}

export function safeCatalogGetUrl(url, pageHref) {
  let page;
  let parsed;
  try {
    page = new URL(String(pageHref || ""));
    parsed = new URL(String(url || ""), page);
  } catch (error) {
    return "";
  }
  if (parsed.origin !== page.origin) return "";
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "";
  if (parsed.username || parsed.password) return "";
  return parsed.href;
}

export function rememberCatalogGet(state, info) {
  const current = state && typeof state === "object" ? { url: String(state.url || ""), score: Number(state.score) || 0 } : { url: "", score: 0 };
  const method = String((info && info.method) || "GET").toUpperCase();
  if (method !== "GET") return current;
  const safe = safeCatalogGetUrl(info && info.url, info && info.pageHref);
  if (!safe) return current;
  const packages = Number(info && info.packages) || 0;
  const presets = Number(info && info.presets) || 0;
  if (packages < 2 && presets < 2) return current;
  const score = packages * 10 + presets;
  if (score < current.score) return current;
  return { url: safe, score };
}

function reactContainer(doc) {
  if (!doc) return null;
  const hosts = [doc.getElementById && doc.getElementById("root"), doc.getElementById && doc.getElementById("app"), doc.body].filter(Boolean);
  for (const host of hosts) {
    let keys = [];
    try {
      keys = Object.keys(host);
    } catch (error) {
      continue;
    }
    for (const key of keys) {
      if (key.startsWith("__reactContainer") || key.startsWith("__reactFiber") || key.startsWith("_reactRootContainer")) {
        try {
          return host[key];
        } catch (error) {
          return null;
        }
      }
    }
  }
  return null;
}

export function fiberProps(fiber, limit = 1500) {
  const found = [];
  const seen = new Set();
  const stack = [fiber];
  let storeState = null;
  while (stack.length && seen.size < limit) {
    const node = stack.pop();
    if (!node || typeof node !== "object" || seen.has(node)) continue;
    seen.add(node);
    try {
      if (node.memoizedProps && typeof node.memoizedProps === "object") found.push(node.memoizedProps);
      if (node.memoizedState && typeof node.memoizedState === "object") found.push(node.memoizedState);
      const store = node.stateNode && node.stateNode.store;
      if (!storeState && store && typeof store.getState === "function") storeState = store.getState();
    } catch (error) {
      // A getter that throws is skipped.
    }
    if (node.child) stack.push(node.child);
    if (node.sibling) stack.push(node.sibling);
  }
  if (storeState && typeof storeState === "object") found.push(storeState);
  return found;
}

export function memoryCandidates(win) {
  const found = [];
  if (!win || typeof win !== "object") return found;
  for (const key of ["__NEXT_DATA__", "__PRELOADED_STATE__", "__INITIAL_STATE__", "__APOLLO_STATE__"]) {
    try {
      const value = win[key];
      if (value && typeof value === "object") found.push(value);
    } catch (error) {
      // A blocked global is skipped.
    }
  }
  try {
    const fiber = reactContainer(win.document);
    if (fiber) found.push(...fiberProps(fiber));
  } catch (error) {
    // The page store is optional.
  }
  return found;
}

export function readPresetRows(doc) {
  if (!doc || typeof doc.querySelectorAll !== "function") return [];
  const tables = doc.querySelectorAll("table, [role='table'], [role='grid']");
  const rows = [];
  const seen = new Set();
  for (const table of tables) {
    const headers = [...table.querySelectorAll("th, [role='columnheader']")].map((el) => cellText(el).toLowerCase());
    const nameIdx = headers.findIndex((header) => header === "name");
    const hotIdx = headers.findIndex((header) => header === "hotkey" || header === "shortcut");
    if (nameIdx < 0 || hotIdx < 0) continue;
    for (const row of table.querySelectorAll("tr, [role='row']")) {
      if (row.querySelector("th, [role='columnheader']")) continue;
      const cells = rowCells(row);
      if (cells.length <= Math.max(nameIdx, hotIdx)) continue;
      const name = cellText(cells[nameIdx]);
      const shortcut = cellText(cells[hotIdx]);
      if (!name || /^name$/i.test(name)) continue;
      const key = normalizeName(name);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      rows.push({ name, shortcut });
    }
  }
  return rows;
}
