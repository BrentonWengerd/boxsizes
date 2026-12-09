import { boxByName, formatSize, namesMatch, setCatalog } from "./boxes.js";
import {
  CATALOG_ATTR,
  CATALOG_EVENT,
  CATALOG_SOURCE_ATTR,
  SOURCE_NETWORK,
  SOURCE_SCAN,
  createCatalogStore,
  extractCatalogParts,
  memoryCandidates,
  readPackageMenu,
  readPresetRows,
  rememberCatalogGet,
} from "./catalog.js";
import { hostAllowed } from "./sites.js";
import {
  CMD_ATTR,
  MENU_SELECTOR,
  RES_ATTR,
  applyBox,
  applyService,
  dimensionsMatch,
  fillDimensions,
  findPackageControl,
  findSizeInputs,
  readPackageName,
} from "./fill.js";

// Auto only reacts to a package a person just picked in ShipStation's own
// dropdown. Opening or switching orders changes the package name too, and
// that must never rewrite an order's size.
const ARM_MS = 10000;

const previousCleanup = globalThis.__BOXSIZES_CLEANUP__;
if (typeof previousCleanup === "function") previousCleanup();

if (!hostAllowed(location.hostname)) {
  globalThis.__BOXSIZES_CLEANUP__ = function cleanupSkipped() {};
} else {
  boot();
}

function debug(...args) {
  try {
    if (globalThis.localStorage?.getItem("boxsizesDebug") === "1") {
      console.log("[boxsizes]", ...args);
    }
  } catch (error) {
    // Storage can be blocked. Debugging is optional.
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
  const xhrMeta = new WeakMap();
  let unwatchNetwork = function unwatchIdle() {};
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
      // The catalog attribute still carries the cards.
    }
    if (document.documentElement.getAttribute(CATALOG_ATTR) !== json) {
      document.documentElement.setAttribute(CATALOG_ATTR, json);
    }
    try {
      const detail = { catalog, source: kind };
      document.dispatchEvent(new CustomEvent(CATALOG_EVENT, { detail }));
      window.dispatchEvent(new CustomEvent(CATALOG_EVENT, { detail }));
    } catch (error) {
      // The attribute is what the content script reads.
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
      presets: parts.presets.length,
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
    if (typeof text !== "string" || text.length > 2500000) return;
    const start = text.trimStart()[0];
    if (start !== "{" && start !== "[") return;
    try {
      ingestData(JSON.parse(text), request);
    } catch (error) {
      // Not a JSON catalog.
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
      response.clone().text().then((text) => ingestText(text, recorded)).catch(() => {});
    } catch (error) {
      // A body that cannot be cloned is ignored.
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
      // responseText throws for non-text response types.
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
        Promise.resolve(pending).then((response) => observeResponse(response, recorded)).catch(() => {});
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
            url: String(url || ""),
          });
        } catch (error) {
          // The request still proceeds.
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
        credentials: "include",
      });
      observeResponse(response, { url: seenGet.url, method: "GET" });
    } catch (error) {
      // The cards already on screen stay as they are.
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
          height: box.h,
        })),
        presets: saved.filter((box) => box && box.shortcut).map((box) => ({
          name: box.name,
          hotkey: box.shortcut,
        })),
      });
      setCatalog(result.catalog);
    } catch (error) {
      // The next response will fill the catalog.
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
    const field = findSizeInputs(document).L;
    const again = () => {
      if (passes <= 0) return;
      passes -= 1;
      retryTimer = window.setTimeout(() => {
        const sameForm = findSizeInputs(document).L === field;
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
      // A different order was opened, or ShipStation re-rendered. Remember
      // its package and leave its size alone.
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
  // Hooks only see requests that start after this script. Also read the menu,
  // the presets table, and any package list the page already holds in memory.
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
