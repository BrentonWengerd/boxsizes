/* Built from src/background.js. Run npm run build after editing src. */
(() => {
  // src/window-mode.js
  var WINDOW_MESSAGE = "boxsizes:window";
  var APPLY_MESSAGE = "boxsizes:apply";
  var CONFIG_MESSAGE = "boxsizes:config";
  var RELOAD_MESSAGE = "boxsizes:reload";
  var WIDGET_PAGE = "panel.html";
  var WIDGET_WIDTH = 520;
  var WIDGET_HEIGHT = 640;
  function widgetCreateOptions(pageUrl) {
    return {
      url: pageUrl,
      type: "popup",
      width: WIDGET_WIDTH,
      height: WIDGET_HEIGHT
    };
  }
  function isShipStationUrl(url) {
    try {
      const host = new URL(String(url || "")).hostname.toLowerCase();
      return host === "shipstation.com" || host.endsWith(".shipstation.com");
    } catch (error) {
      return false;
    }
  }
  function pickShipStationTab(tabs, rememberedId) {
    const list = [];
    const seen = /* @__PURE__ */ new Set();
    for (const tab of Array.isArray(tabs) ? tabs : []) {
      if (!tab || tab.id == null || seen.has(tab.id) || !isShipStationUrl(tab.url || tab.pendingUrl)) continue;
      seen.add(tab.id);
      list.push(tab);
    }
    if (rememberedId != null) {
      const remembered = list.find((tab) => tab.id === rememberedId);
      if (remembered) return remembered;
    }
    return list.find((tab) => tab.active) || list[0] || null;
  }

  // src/background.js
  var ext = globalThis.chrome ?? globalThis.browser;
  var WIDGET_KEY = "widgetWindowId";
  var SHIP_KEY = "shipTabId";
  var widgetWindowId = null;
  var shipTabId = null;
  var chain = Promise.resolve();
  ext.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || typeof message !== "object") return;
    if (message.type === WINDOW_MESSAGE) {
      rememberShipTab(sender && sender.tab);
      if (message.action !== "popup" && message.action !== "page" && message.action !== "close") {
        sendResponse({ ok: false, reason: "bad-action" });
        return;
      }
      enqueue(() => applyWindowAction(message.action)).then(sendResponse, (error) => {
        sendResponse({ ok: false, reason: error && error.message ? error.message : "failed" });
      });
      return true;
    }
    if (message.type === APPLY_MESSAGE || message.type === CONFIG_MESSAGE || message.type === RELOAD_MESSAGE) {
      enqueue(() => forwardToShipStation(message)).then(sendResponse, (error) => {
        sendResponse({ ok: false, reason: error && error.message ? error.message : "failed" });
      });
      return true;
    }
  });
  ext.windows.onRemoved.addListener((windowId) => {
    if (windowId !== widgetWindowId) return;
    widgetWindowId = null;
    writeWidgetId(null);
  });
  function rememberShipTab(tab) {
    if (!tab || tab.id == null || !isShipStationUrl(tab.url || tab.pendingUrl)) return;
    shipTabId = tab.id;
    const session = ext.storage && ext.storage.session;
    if (!session) return;
    session.set({ [SHIP_KEY]: shipTabId }).catch(() => {
    });
  }
  function enqueue(task) {
    const next = chain.then(task, task);
    chain = next.then(() => {
    }, () => {
    });
    return next;
  }
  async function applyWindowAction(action) {
    if (action === "popup") return openOrFocusWidget();
    return closeWidget();
  }
  async function openOrFocusWidget() {
    const existing = await focusWidget();
    if (existing != null) return { ok: true, windowId: existing, focused: true };
    const pageUrl = ext.runtime.getURL(WIDGET_PAGE);
    const created = await ext.windows.create(widgetCreateOptions(pageUrl));
    if (created && Number.isInteger(created.id)) {
      widgetWindowId = created.id;
      await writeWidgetId(created.id);
    }
    return { ok: true, windowId: created ? created.id : void 0 };
  }
  async function focusWidget() {
    const id = await readWidgetId();
    if (!Number.isInteger(id)) return null;
    try {
      const win = await ext.windows.get(id);
      if (!win) return null;
      await ext.windows.update(id, { focused: true });
      widgetWindowId = id;
      return id;
    } catch (error) {
      widgetWindowId = null;
      await writeWidgetId(null);
      return null;
    }
  }
  async function closeWidget() {
    const id = await readWidgetId();
    widgetWindowId = null;
    await writeWidgetId(null);
    if (!Number.isInteger(id)) return { ok: true, skipped: true };
    try {
      await ext.windows.remove(id);
    } catch (error) {
      return { ok: true, skipped: true };
    }
    return { ok: true, closed: true };
  }
  async function forwardToShipStation(message) {
    const tab = await findShipTab();
    if (!tab) return { ok: false, reason: "no-shipstation" };
    try {
      const result = await ext.tabs.sendMessage(tab.id, message);
      if (result && typeof result === "object") return result;
      return { ok: true };
    } catch (error) {
      return { ok: false, reason: "no-shipstation" };
    }
  }
  async function findShipTab() {
    if (!Number.isInteger(shipTabId)) shipTabId = await readShipTabId();
    let tabs = [];
    try {
      tabs = await ext.tabs.query({ url: ["*://ship4.shipstation.com/*", "*://*.shipstation.com/*"] });
    } catch (error) {
      tabs = [];
    }
    if (Number.isInteger(shipTabId)) {
      try {
        const remembered = await ext.tabs.get(shipTabId);
        if (remembered) tabs = tabs.concat([remembered]);
      } catch (error) {
        shipTabId = null;
      }
    }
    const picked = pickShipStationTab(tabs, shipTabId);
    if (!picked) return null;
    rememberShipTab(picked);
    return picked;
  }
  async function readWidgetId() {
    if (Number.isInteger(widgetWindowId)) return widgetWindowId;
    const session = ext.storage && ext.storage.session;
    if (!session) return null;
    try {
      const data = await session.get({ [WIDGET_KEY]: null });
      const id = data && data[WIDGET_KEY];
      if (Number.isInteger(id)) {
        widgetWindowId = id;
        return id;
      }
    } catch (error) {
    }
    return null;
  }
  async function writeWidgetId(id) {
    widgetWindowId = Number.isInteger(id) ? id : null;
    const session = ext.storage && ext.storage.session;
    if (!session) return;
    try {
      await session.set({ [WIDGET_KEY]: widgetWindowId });
    } catch (error) {
    }
  }
  async function readShipTabId() {
    const session = ext.storage && ext.storage.session;
    if (!session) return null;
    try {
      const data = await session.get({ [SHIP_KEY]: null });
      const id = data && data[SHIP_KEY];
      return Number.isInteger(id) ? id : null;
    } catch (error) {
      return null;
    }
  }
})();
