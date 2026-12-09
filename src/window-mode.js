/** Where the box list is shown. "page" keeps it on ShipStation. "popup" is its own window. */
export const WINDOW_MODE_PAGE = "page";
export const WINDOW_MODE_POPUP = "popup";

export const WINDOW_MESSAGE = "boxsizes:window";
export const APPLY_MESSAGE = "boxsizes:apply";
export const CONFIG_MESSAGE = "boxsizes:config";
export const RELOAD_MESSAGE = "boxsizes:reload";

export const WIDGET_PAGE = "panel.html";
export const WIDGET_WIDTH = 520;
export const WIDGET_HEIGHT = 640;

export const WINDOW_CHOICES = [
  { mode: WINDOW_MODE_PAGE, label: "On this page" },
  { mode: WINDOW_MODE_POPUP, label: "Own window" },
];

export function normalizeWindowMode(value) {
  return value === WINDOW_MODE_POPUP ? WINDOW_MODE_POPUP : WINDOW_MODE_PAGE;
}

/** A saved popup mode opens the widget window when ShipStation loads. */
export function shouldRequestPopupOnLoad(savedMode) {
  return normalizeWindowMode(savedMode) === WINDOW_MODE_POPUP;
}

/** "popup" when the page should open the widget window, otherwise nothing. */
export function loadWindowAction(savedMode) {
  return shouldRequestPopupOnLoad(savedMode) ? "popup" : null;
}

/** The gear menu applies either mode immediately. */
export function choiceWindowAction(mode) {
  return normalizeWindowMode(mode) === WINDOW_MODE_POPUP ? "popup" : "page";
}

/** Options for the widget window. The ShipStation tab is never moved into it. */
export function widgetCreateOptions(pageUrl) {
  return {
    url: pageUrl,
    type: "popup",
    width: WIDGET_WIDTH,
    height: WIDGET_HEIGHT,
  };
}

export function isShipStationUrl(url) {
  try {
    const host = new URL(String(url || "")).hostname.toLowerCase();
    return host === "shipstation.com" || host.endsWith(".shipstation.com");
  } catch (error) {
    return false;
  }
}

/** The tab that asked for the window, or the active ShipStation tab. */
export function pickShipStationTab(tabs, rememberedId) {
  const list = [];
  const seen = new Set();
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
