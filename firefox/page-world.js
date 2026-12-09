/* Built from src/page-world.js. Run npm run build after editing src. */
(() => {
  // src/boxes.js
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
  function setCatalog(catalog) {
    liveCatalog = sanitizeCatalog(catalog);
    return liveCatalog;
  }
  function boxByName(name, catalog = liveCatalog) {
    const list = Array.isArray(catalog) ? catalog : liveCatalog;
    return list.find((item) => namesMatch(item.name, name)) || null;
  }

  // src/catalog.js
  var CATALOG_ATTR = "data-boxsizes-catalog";
  var CATALOG_EVENT = "boxsizes-catalog";
  var CATALOG_SOURCE_ATTR = "data-boxsizes-catalog-source";
  var SOURCE_NETWORK = "network";
  var SOURCE_SCAN = "scan";
  var PACKAGE_MENU = [
    '[role="listbox"]',
    '[role="menu"]',
    "#dropdown-wrapper-container",
    ".dropdown-menu-top-level-wrapper",
    '[aria-label="package" i]'
  ].join(", ");
  var SKIP_WALK = /* @__PURE__ */ new Set([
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
    "weights"
  ]);
  var BLOCKED_KEYS = /* @__PURE__ */ new Set([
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
    "orderitems"
  ]);
  function field(obj, names) {
    if (!obj || typeof obj !== "object") return void 0;
    const wanted = new Set(names.map((name) => name.toLowerCase()));
    for (const key of Object.keys(obj)) {
      if (wanted.has(key.toLowerCase())) return obj[key];
    }
    return void 0;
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
      h: asInches(field(obj, ["height", "h"]))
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
  function dedupePackages(list) {
    const map = /* @__PURE__ */ new Map();
    for (const item of list || []) {
      const key = normalizeName(item && item.name);
      if (!key) continue;
      map.set(key, { name: item.name, l: item.l, w: item.w, h: item.h });
    }
    return [...map.values()];
  }
  function mergePresets(existing, incoming) {
    const map = /* @__PURE__ */ new Map();
    for (const item of existing || []) {
      const key = normalizeName(item && item.name);
      if (!key) continue;
      map.set(key, {
        name: String(item.name || "").trim(),
        shortcut: String(item.shortcut || "").trim()
      });
    }
    for (const item of incoming || []) {
      const name = String(item && item.name || "").trim();
      const key = normalizeName(name);
      if (!key) continue;
      const shortcut = String(item && (item.shortcut || item.hotkey) || "").trim();
      const prev = map.get(key);
      map.set(key, {
        name: name || prev && prev.name || "",
        shortcut: shortcut || prev && prev.shortcut || ""
      });
    }
    return [...map.values()];
  }
  function dedupePresets(list) {
    return mergePresets([], list);
  }
  function extractCatalogParts(data) {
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
      presets: dedupePresets(takeBest(presetLists))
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
  function joinCatalog(packageTypes, presets) {
    const hotkeys = /* @__PURE__ */ new Map();
    for (const preset of presets || []) {
      const key = normalizeName(preset && preset.name);
      const shortcut = String(preset && (preset.shortcut || preset.hotkey) || "").trim();
      if (!key || !shortcut) continue;
      hotkeys.set(key, shortcut);
    }
    const seen = /* @__PURE__ */ new Set();
    const cards = [];
    for (const pkg of packageTypes || []) {
      const name = String(pkg && pkg.name || "").trim();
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
  function createCatalogStore() {
    let packageTypes = [];
    let presets = [];
    let domPresets = [];
    function current() {
      return joinCatalog(packageTypes, mergePresets(presets, domPresets));
    }
    function notePayload(data) {
      const found = extractCatalogParts(data);
      let changed = false;
      if (found.packages.length >= 2 || found.packages.length === 1 && packageTypes.length === 0) {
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
      if (found.presets.length >= 2 || found.presets.length === 1 && presets.length === 0) {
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
  var DIM_RE = /^(\d+(?:\.\d+)?)\s*[×x✕]\s*(\d+(?:\.\d+)?)\s*[×x✕]\s*(\d+(?:\.\d+)?)(?:\s*(?:in|inch|inches|"))?\s*$/i;
  function isSizeLine(line) {
    return DIM_RE.test(line) && /[×✕]|\s/.test(line);
  }
  function elementText(el) {
    if (!el) return "";
    const lines = [];
    const walk2 = (node) => {
      if (!node) return;
      if (node.nodeType === 3) {
        const text = String(node.nodeValue || "").replace(/\s+/g, " ").trim();
        if (text) lines.push(text);
        return;
      }
      if (node.nodeType !== 1) return;
      for (const child of node.childNodes) walk2(child);
    };
    walk2(el);
    if (lines.length) return lines.join("\n");
    return String(el.textContent || "");
  }
  function cardFromText(text) {
    const lines = String(text || "").split(/\n+/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
    if (!lines.length || lines.length > 6) return null;
    if (lines.length === 1) {
      const inline = lines[0].match(/^(.*?)(\d+(?:\.\d+)?)\s*[×x✕]\s*(\d+(?:\.\d+)?)\s*[×x✕]\s*(\d+(?:\.\d+)?)(?:\s*(?:in|inch|inches|"))?\s*$/i);
      if (!inline) return null;
      const sizePart = lines[0].slice(inline[1].length);
      if (!/[×✕]|\s/.test(sizePart)) return null;
      const name2 = inline[1].replace(/[\s·•|,–-]+$/g, "").trim();
      if (!name2 || name2.length > 80 || /^package$/i.test(name2)) return null;
      return { name: name2, l: Number(inline[2]), w: Number(inline[3]), h: Number(inline[4]) };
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
      if (!node || node.closest && node.closest("#boxsizes-root")) continue;
      if (node.id === "boxsizes-root") continue;
      const card = cardFromText(elementText(node));
      if (!card) continue;
      matches.push({ el: node, card });
    }
    const leaves = matches.filter((item) => {
      return !matches.some((other) => other.el !== item.el && item.el.contains && item.el.contains(other.el));
    });
    const found = [];
    const seen = /* @__PURE__ */ new Set();
    for (const item of leaves) {
      const key = normalizeName(item.card.name);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      found.push(item.card);
    }
    return found;
  }
  function readPackageMenu(doc) {
    if (!doc || typeof doc.querySelectorAll !== "function") return [];
    const root = doc.body || doc;
    const menus = deepNodes(root, PACKAGE_MENU);
    const fromMenus = cardsFrom(menus.flatMap((menu) => {
      if (menu.tagName === "SELECT") return [...menu.options || []];
      return [...menu.querySelectorAll("button, [role='option'], [role='menuitem'], [role='gridcell'], li, div")];
    }));
    if (fromMenus.length >= 2) return fromMenus;
    const loose = cardsFrom(deepNodes(root, "button, [role='option'], [role='menuitem'], [role='gridcell'], li"));
    return loose.length >= 2 ? loose : fromMenus;
  }
  function safeCatalogGetUrl(url, pageHref) {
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
  function rememberCatalogGet(state, info) {
    const current = state && typeof state === "object" ? { url: String(state.url || ""), score: Number(state.score) || 0 } : { url: "", score: 0 };
    const method = String(info && info.method || "GET").toUpperCase();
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
  function fiberProps(fiber, limit = 1500) {
    const found = [];
    const seen = /* @__PURE__ */ new Set();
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
      }
      if (node.child) stack.push(node.child);
      if (node.sibling) stack.push(node.sibling);
    }
    if (storeState && typeof storeState === "object") found.push(storeState);
    return found;
  }
  function memoryCandidates(win) {
    const found = [];
    if (!win || typeof win !== "object") return found;
    for (const key of ["__NEXT_DATA__", "__PRELOADED_STATE__", "__INITIAL_STATE__", "__APOLLO_STATE__"]) {
      try {
        const value = win[key];
        if (value && typeof value === "object") found.push(value);
      } catch (error) {
      }
    }
    try {
      const fiber = reactContainer(win.document);
      if (fiber) found.push(...fiberProps(fiber));
    } catch (error) {
    }
    return found;
  }
  function readPresetRows(doc) {
    if (!doc || typeof doc.querySelectorAll !== "function") return [];
    const tables = doc.querySelectorAll("table, [role='table'], [role='grid']");
    const rows = [];
    const seen = /* @__PURE__ */ new Set();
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
      const hit = doc.elementsFromPoint(clampX(x), clampY(y)).find((el) => el.id !== "boxsizes-root" && !el.closest?.("#boxsizes-root"));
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
  function packageDialog(doc) {
    const markers = findTextElements(doc, /^save packages$/i).filter((el) => !isHidden(el) && !el.closest?.("#boxsizes-root"));
    for (const marker of markers) {
      let node = marker.parentElement;
      for (let steps = 0; node && node !== doc.body && steps < 20; steps += 1, node = node.parentElement) {
        const hasAdd = findTextElements(doc, /^add package$/i).some((el) => node.contains(el));
        const hasPackage = findTextElements(doc, /^package \d+$/i).some((el) => node.contains(el));
        if (hasAdd && hasPackage) return node;
      }
    }
    return null;
  }
  function packageCards(dialog) {
    const titles = findTextElements(dialog.ownerDocument, /^package \d+$/i).filter((el) => dialog.contains(el) && !isHidden(el));
    const byNumber = /* @__PURE__ */ new Map();
    for (const title of titles) {
      const n = Number((title.textContent || "").match(/\d+/)?.[0]);
      if (!n || byNumber.has(n)) continue;
      let node = title.parentElement;
      for (let steps = 0; node && node !== dialog && steps < 10; steps += 1, node = node.parentElement) {
        const edit = deepQueryAll(node, "button, a").find((el) => /^edit$/i.test((el.textContent || "").trim()) && !isHidden(el));
        if (!edit) continue;
        byNumber.set(n, { n, edit });
        break;
      }
    }
    return [...byNumber.values()].sort((a, b) => a.n - b.n);
  }
  function sizeInputsWithin(root) {
    const doc = root.ownerDocument;
    const sizeLabel = findTextElements(doc, SIZE_RE).find((el) => root.contains(el) && !isHidden(el));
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
    const save = deepQueryAll(dialog, "button, a").find((el) => {
      return /^save$/i.test((el.textContent || "").trim()) && !isHidden(el);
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
    const root = searchRoot(doc);
    for (const holder of deepQueryAll(root, '[aria-label="package" i]')) {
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
  function dimensionsMatch(doc, box) {
    const got = readDimensionValues(doc);
    return sameDim(got.L, box.l) && sameDim(got.W, box.w) && sameDim(got.H, box.h);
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
    const label = deepQueryAll(root, "div, span, label, dt, th").find((el) => el.childElementCount === 0 && /^requested$/i.test((el.textContent || "").trim()) && !isHidden(el));
    if (!label) return "";
    const holder = label.nextElementSibling || label.parentElement?.nextElementSibling;
    if (!holder) return "";
    const leaf = deepQueryAll(holder, "*").find((el) => {
      const text2 = (el.textContent || "").trim();
      return el.childElementCount === 0 && text2 && !/^\(?(un)?mapped\)?$/i.test(text2) && !/^browse rates$/i.test(text2);
    });
    const text = leaf ? leaf.textContent : holder.textContent;
    return String(text || "").replace(/\((un)?mapped\)/gi, "").replace(/browse rates/gi, "").replace(/\s+/g, " ").trim();
  }
  function findServiceControl(doc) {
    const root = searchRoot(doc);
    for (const holder of deepQueryAll(root, '[aria-label="service" i]')) {
      if (holder.closest?.("#boxsizes-root") || isHidden(holder)) continue;
      if (isPackageControl(holder)) return holder;
      const inner = deepQueryAll(holder, 'select, [role="combobox"], button, input').find((el) => isPackageControl(el));
      if (inner) return inner;
    }
    return null;
  }
  function readServiceName(doc) {
    return readControlText(findServiceControl(doc));
  }
  function findServiceOption(doc, service, account) {
    const menus = deepQueryAll(doc, MENU_SELECTOR).filter((el) => !el.closest?.("#boxsizes-root"));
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
          const head = Array.from(group.querySelectorAll("*")).find((el) => {
            return el.childElementCount === 0 && !el.closest("button") && (el.textContent || "").trim();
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
    const catalogStore = createCatalogStore();
    const xhrMeta = /* @__PURE__ */ new WeakMap();
    let unwatchNetwork = function unwatchIdle() {
    };
    let domTimer = 0;
    let domObserver = null;
    let fetchImpl = null;
    let seenGet = { url: "", score: 0 };
    function publishCatalog(catalog, source) {
      setCatalog(catalog);
      const json = JSON.stringify(catalog);
      const kind = source === SOURCE_SCAN ? SOURCE_SCAN : SOURCE_NETWORK;
      try {
        document.documentElement.setAttribute(CATALOG_SOURCE_ATTR, kind);
      } catch (error) {
      }
      if (document.documentElement.getAttribute(CATALOG_ATTR) !== json) {
        document.documentElement.setAttribute(CATALOG_ATTR, json);
      }
      try {
        const detail = { catalog, source: kind };
        document.dispatchEvent(new CustomEvent(CATALOG_EVENT, { detail }));
        window.dispatchEvent(new CustomEvent(CATALOG_EVENT, { detail }));
      } catch (error) {
      }
    }
    function noteRequest(data, request) {
      if (!request || String(request.method || "").toUpperCase() !== "GET") return;
      let parts = null;
      try {
        parts = extractCatalogParts(data);
      } catch (error) {
        return;
      }
      seenGet = rememberCatalogGet(seenGet, {
        url: request.url,
        pageHref: location.href,
        method: "GET",
        packages: parts.packages.length,
        presets: parts.presets.length
      });
    }
    function ingestData(data, request) {
      if (request) noteRequest(data, request);
      const result = catalogStore.notePayload(data);
      if (!result.changed) return;
      debug("catalog", result.catalog.length);
      publishCatalog(result.catalog, SOURCE_NETWORK);
    }
    function ingestText(text, request) {
      if (typeof text !== "string" || text.length > 25e5) return;
      const start = text.trimStart()[0];
      if (start !== "{" && start !== "[") return;
      try {
        ingestData(JSON.parse(text), request);
      } catch (error) {
      }
    }
    function observeResponse(response, request) {
      try {
        if (!response || typeof response.clone !== "function") return;
        const headers = response.headers;
        const type = headers && typeof headers.get === "function" ? headers.get("content-type") || "" : "";
        if (type && !/json|text\/plain|graphql/i.test(type)) return;
        let recorded = request;
        try {
          if (request && response.url) recorded = { url: response.url, method: "GET" };
        } catch (error) {
          recorded = request;
        }
        if (response.ok === false) recorded = null;
        response.clone().text().then((text) => ingestText(text, recorded)).catch(() => {
        });
      } catch (error) {
      }
    }
    function describeRequest(input, init) {
      let url = "";
      let method = "GET";
      try {
        if (typeof input === "string") url = input;
        else if (input && typeof input === "object") {
          if (typeof input.url === "string") url = input.url;
          if (typeof input.method === "string") method = input.method;
        }
        if (init && typeof init.method === "string") method = init.method;
      } catch (error) {
        return { url: "", method: "GET" };
      }
      return { url, method: String(method || "GET").toUpperCase() };
    }
    function onXhrLoad() {
      const meta = xhrMeta.get(this);
      const request = meta && meta.method === "GET" ? { url: meta.url, method: "GET" } : null;
      try {
        if (this.responseType === "json") {
          if (this.response) ingestData(this.response, request);
          return;
        }
        if (this.responseType && this.responseType !== "text") return;
        ingestText(this.responseText, request);
      } catch (error) {
      }
    }
    function watchNetwork() {
      const originalFetch = window.fetch;
      fetchImpl = typeof originalFetch === "function" ? originalFetch : null;
      if (typeof originalFetch === "function") {
        window.fetch = function boxsizesFetch(input, init) {
          const request = describeRequest(input, init);
          const pending = originalFetch.call(this, input, init);
          const recorded = request.method === "GET" ? request : null;
          Promise.resolve(pending).then((response) => observeResponse(response, recorded)).catch(() => {
          });
          return pending;
        };
      }
      const proto = window.XMLHttpRequest && window.XMLHttpRequest.prototype;
      const originalOpen = proto && proto.open;
      const originalSend = proto && proto.send;
      if (proto && typeof originalOpen === "function") {
        proto.open = function boxsizesOpen(method, url, ...args) {
          try {
            xhrMeta.set(this, {
              method: String(method || "GET").toUpperCase(),
              url: String(url || "")
            });
          } catch (error) {
          }
          return originalOpen.call(this, method, url, ...args);
        };
      }
      if (proto && typeof originalSend === "function") {
        proto.send = function boxsizesSend(...args) {
          this.addEventListener("load", onXhrLoad);
          return originalSend.apply(this, args);
        };
      }
      return function unwatch() {
        if (typeof originalFetch === "function") window.fetch = originalFetch;
        if (proto && typeof originalOpen === "function") proto.open = originalOpen;
        if (proto && typeof originalSend === "function") proto.send = originalSend;
      };
    }
    function readDomPresets() {
      let rows = [];
      try {
        rows = readPresetRows(document);
      } catch (error) {
        return;
      }
      const result = catalogStore.noteDomPresets(rows);
      if (!result.changed || !result.catalog.length) return;
      debug("presets", rows.length);
      publishCatalog(result.catalog, SOURCE_SCAN);
    }
    function ingestMenu() {
      let cards = [];
      try {
        cards = readPackageMenu(document);
      } catch (error) {
        return;
      }
      const result = catalogStore.noteDomPackages(cards);
      if (!result.changed || !result.catalog.length) return;
      debug("menu", cards.length);
      publishCatalog(result.catalog, SOURCE_SCAN);
    }
    function scanMemory() {
      let roots = [];
      try {
        roots = memoryCandidates(window);
      } catch (error) {
        return;
      }
      if (!roots.length) return;
      let parts = null;
      try {
        parts = extractCatalogParts(roots);
      } catch (error) {
        return;
      }
      const result = catalogStore.noteIfRicher(parts);
      if (!result.changed || !result.catalog.length) return;
      debug("memory", result.catalog.length);
      publishCatalog(result.catalog, SOURCE_SCAN);
    }
    function readLivePage() {
      readDomPresets();
      ingestMenu();
    }
    async function refetchSeen() {
      if (!seenGet.url || typeof fetchImpl !== "function") return;
      try {
        const response = await fetchImpl.call(window, seenGet.url, {
          method: "GET",
          credentials: "include"
        });
        observeResponse(response, { url: seenGet.url, method: "GET" });
      } catch (error) {
      }
    }
    async function refreshCatalog(options = {}) {
      readLivePage();
      scanMemory();
      if (options.refetch) await refetchSeen();
    }
    function restoreCatalog() {
      try {
        const raw = document.documentElement.getAttribute(CATALOG_ATTR);
        if (!raw) return;
        const saved = JSON.parse(raw);
        if (!Array.isArray(saved) || !saved.length) return;
        const result = catalogStore.notePayload({
          packageTypes: saved.map((box) => ({
            name: box.name,
            length: box.l,
            width: box.w,
            height: box.h
          })),
          presets: saved.filter((box) => box && box.shortcut).map((box) => ({
            name: box.name,
            hotkey: box.shortcut
          }))
        });
        setCatalog(result.catalog);
      } catch (error) {
      }
    }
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
      if (data.type === "reload") {
        await refreshCatalog({ refetch: true });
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
    async function applySeen(name) {
      if (paused || !auto || !armed()) {
        lastName = readPackageName(document);
        armedName = "";
        return;
      }
      if (!namesMatch(readPackageName(document), name)) {
        armedName = "";
        return;
      }
      const box = boxByName(name, catalogStore.catalog());
      if (!box) {
        lastName = name;
        armedName = name;
        return;
      }
      const already = dimensionsMatch(document, box);
      if (!already) {
        const size = findSizeInputs(document);
        if (!size.L || !size.W || !size.H) {
          armedName = "";
          return;
        }
        const wrote = fillDimensions(document, box, { focus: false });
        if (!wrote) {
          armedName = "";
          return;
        }
      }
      lastName = name;
      armedName = name;
      armUntil = 0;
      const service = await applyService(document, box);
      reply({ type: "auto", name: box.name, size: formatSize(box), service });
      if (!already) reinforce(name, box);
    }
    function reinforce(name, box) {
      window.clearTimeout(retryTimer);
      let passes = 2;
      const field2 = findSizeInputs(document).L;
      const again = () => {
        if (passes <= 0) return;
        passes -= 1;
        retryTimer = window.setTimeout(() => {
          const sameForm = findSizeInputs(document).L === field2;
          if (sameForm && !paused && auto && namesMatch(readPackageName(document), name) && !dimensionsMatch(document, box)) {
            fillDimensions(document, box, { focus: false });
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
      pendingTimer = window.setTimeout(() => {
        chain = chain.then(() => applySeen(name)).catch((error) => debug(error));
      }, 250);
    }
    const observer = new MutationObserver(onCommand);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: [CMD_ATTR] });
    unwatchNetwork = watchNetwork();
    domObserver = new MutationObserver(() => {
      window.clearTimeout(domTimer);
      domTimer = window.setTimeout(readLivePage, 250);
    });
    domObserver.observe(document.documentElement, { childList: true, subtree: true });
    restoreCatalog();
    refreshCatalog({ refetch: false });
    const rescan = () => refreshCatalog({ refetch: false });
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", rescan, { once: true });
    }
    if (document.readyState !== "complete") {
      window.addEventListener("load", rescan, { once: true });
    }
    const interval = window.setInterval(tick, 500);
    document.addEventListener("pointerdown", onUserAction, true);
    document.addEventListener("keydown", onUserAction, true);
    document.documentElement.setAttribute("data-boxsizes-page", "1");
    onCommand();
    globalThis.__BOXSIZES_CLEANUP__ = function cleanupBoxSizes() {
      observer.disconnect();
      if (domObserver) domObserver.disconnect();
      unwatchNetwork();
      window.clearInterval(interval);
      document.removeEventListener("pointerdown", onUserAction, true);
      document.removeEventListener("keydown", onUserAction, true);
      document.removeEventListener("DOMContentLoaded", rescan);
      window.removeEventListener("load", rescan);
      window.clearTimeout(pendingTimer);
      window.clearTimeout(retryTimer);
      window.clearTimeout(domTimer);
      document.documentElement.removeAttribute("data-boxsizes-page");
    };
  }
})();
