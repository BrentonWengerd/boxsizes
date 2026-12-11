import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { JSDOM } from "jsdom";
import {
  WIDGET_HEIGHT,
  WIDGET_WIDTH,
  WINDOW_CHOICES,
  choiceWindowAction,
  isShipStationUrl,
  loadWindowAction,
  normalizeWindowMode,
  pickShipStationTab,
  shouldRequestPopupOnLoad,
  widgetCreateOptions,
} from "../src/window-mode.js";

test("the gear offers the page widget and the own window", () => {
  assert.deepEqual(
    WINDOW_CHOICES.map((choice) => choice.label),
    ["On this page", "Own window"],
  );
  assert.deepEqual(
    WINDOW_CHOICES.map((choice) => choice.mode),
    ["page", "popup"],
  );
});

test("window mode defaults to the page widget", () => {
  assert.equal(normalizeWindowMode(undefined), "page");
  assert.equal(normalizeWindowMode("page"), "page");
  assert.equal(normalizeWindowMode("other"), "page");
  assert.equal(normalizeWindowMode("popup"), "popup");
});

test("a saved own-window choice opens on load, and a saved page choice does not", () => {
  assert.equal(shouldRequestPopupOnLoad("popup"), true);
  assert.equal(loadWindowAction("popup"), "popup");
  assert.equal(shouldRequestPopupOnLoad("page"), false);
  assert.equal(loadWindowAction("page"), null);
  assert.equal(loadWindowAction(undefined), null);
  assert.equal(choiceWindowAction("popup"), "popup");
  assert.equal(choiceWindowAction("page"), "page");
});

test("the own window is an extension page and does not take the ShipStation tab", () => {
  const options = widgetCreateOptions("moz-extension://abc/panel.html");
  assert.equal(options.type, "popup");
  assert.equal(options.url, "moz-extension://abc/panel.html");
  assert.equal(options.width, WIDGET_WIDTH);
  assert.equal(options.height, WIDGET_HEIGHT);
  assert.equal(options.width, 520);
  assert.equal(options.height, 640);
  assert.equal("tabId" in options, false);
});

test("a click is sent to the tab that asked, or the active ShipStation tab", () => {
  const ship = { id: 4, url: "https://ship4.shipstation.com/orders", active: false };
  const other = { id: 9, url: "https://ship4.shipstation.com/orders/1", active: true };
  const extension = { id: 2, url: "moz-extension://abc/panel.html", active: true };
  assert.equal(isShipStationUrl(ship.url), true);
  assert.equal(isShipStationUrl(extension.url), false);
  assert.equal(pickShipStationTab([extension, other, ship], 4).id, 4);
  assert.equal(pickShipStationTab([extension, other, ship], 99).id, 9);
  assert.equal(pickShipStationTab([extension], null), null);
});

test("the background opens the widget page and never moves the ShipStation tab", () => {
  const source = readFileSync(new URL("../src/background.js", import.meta.url), "utf8");
  const panel = readFileSync(new URL("../src/panel.js", import.meta.url), "utf8");
  assert.match(source, /sender\.tab/);
  assert.match(source, /widgetCreateOptions/);
  assert.match(source, /getURL/);
  assert.match(source, /WIDGET_PAGE/);
  assert.match(source, /tabs\.sendMessage/);
  assert.match(source, /focused:\s*true/);
  assert.match(panel, /APPLY_MESSAGE/);
  assert.match(panel, /CONFIG_MESSAGE/);
  assert.match(panel, /Open a ShipStation order, then try again/);
  assert.doesNotMatch(source, /tabId/);
  assert.doesNotMatch(source, /type:\s*"normal"/);
  assert.doesNotMatch(panel, /applyBox/);
});

test("firefox keeps a scripts fallback and chrome stays on the service worker", () => {
  const chrome = JSON.parse(readFileSync(new URL("../chrome/manifest.json", import.meta.url), "utf8"));
  const firefox = JSON.parse(readFileSync(new URL("../firefox/manifest.json", import.meta.url), "utf8"));
  assert.equal(chrome.manifest_version, 3);
  assert.equal(firefox.manifest_version, 3);
  assert.equal(chrome.version, "1.0.20");
  assert.equal(firefox.version, "1.0.20");
  assert.ok(chrome.permissions.includes("storage"));
  assert.ok(chrome.permissions.includes("tabs"));
  assert.ok(firefox.permissions.includes("storage"));
  assert.ok(firefox.permissions.includes("tabs"));
  assert.equal(chrome.background.service_worker, "background.js");
  assert.equal(chrome.background.scripts, undefined);
  assert.deepEqual(firefox.background.scripts, ["background.js"]);
  assert.equal(firefox.background.service_worker, "background.js");
  assert.equal(firefox.browser_specific_settings.gecko.id, "boxsizes@berlinseeds.com");
  assert.equal(firefox.browser_specific_settings.gecko.strict_min_version, "128.0");
});

test("the launcher and the selected card use the purple theme", () => {
  const css = readFileSync(new URL("../src/styles.js", import.meta.url), "utf8");
  assert.match(css, /#6200EE/);
  assert.match(css, /#3700B3/);
  assert.match(css, /#fbf7f1/);
  assert.match(css, /#fbf1dc/);
  assert.match(css, /\.bs-launcher:hover/);
  assert.doesNotMatch(css, /#1f6a45/);
});

test("the settings gear sits after Hide and applies the saved window choice", async () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: "https://ship4.shipstation.com/orders",
    pretendToBeVisual: true,
  });
  const w = dom.window;
  globalThis.window = w;
  globalThis.document = w.document;
  globalThis.location = w.location;
  globalThis.MutationObserver = w.MutationObserver;
  globalThis.getComputedStyle = w.getComputedStyle.bind(w);
  w.setInterval = () => 0;
  w.clearInterval = () => {};
  w.setTimeout = () => 0;
  w.clearTimeout = () => {};
  w.requestAnimationFrame = (fn) => {
    fn();
    return 0;
  };

  const sent = [];
  const saved = [];
  globalThis.chrome = {
    storage: {
      local: {
        get(defaults, cb) {
          cb({ ...defaults, windowMode: "page" });
        },
        set(data, cb) {
          saved.push(data);
          if (cb) cb();
        },
      },
    },
    runtime: {
      sendMessage(message, cb) {
        sent.push(message);
        if (cb) cb();
      },
      get lastError() {
        return undefined;
      },
    },
  };

  await import("../src/content.js");
  const shadow = document.getElementById("boxsizes-root").shadowRoot;
  const header = shadow.querySelector(".bs-header");
  const buttons = [...header.querySelectorAll("button")].map((button) => button.className);
  const gear = shadow.querySelector(".bs-gear");
  const menu = shadow.querySelector(".bs-menu");
  const panel = shadow.querySelector(".bs-panel");
  const choices = [...menu.querySelectorAll(".bs-choice")];

  assert.deepEqual(buttons.slice(0, 4), ["bs-auto", "bs-reload", "bs-hide", "bs-gear"]);
  assert.deepEqual(
    [...header.children].map((node) => node.className),
    ["bs-title", "bs-auto", "bs-reload", "bs-hide", "bs-settings"],
  );
  assert.equal(header.querySelector(".bs-search"), null);
  assert.equal(shadow.querySelector(".bs-empty").textContent, "Waiting for the shipment form.");
  assert.equal(shadow.querySelector(".bs-flag"), null);
  assert.equal(gear.getAttribute("aria-label"), "Settings");
  assert.equal(gear.getAttribute("aria-expanded"), "false");
  assert.ok(gear.querySelector("svg"));
  assert.equal(menu.hidden, true);
  assert.deepEqual(
    choices.map((button) => button.textContent),
    ["On this page", "Own window"],
  );
  assert.equal(choices[0].getAttribute("aria-checked"), "true");
  assert.equal(choices[1].getAttribute("aria-checked"), "false");
  assert.deepEqual(sent, []);

  const leftBefore = panel.style.left;
  const reload = shadow.querySelector(".bs-reload");
  assert.equal(reload.getAttribute("aria-label"), "Reload boxes");
  assert.equal(reload.textContent.trim(), "");
  reload.dispatchEvent(new w.MouseEvent("pointerdown", { bubbles: true, composed: true, button: 0, clientX: 30, clientY: 4 }));
  assert.equal(panel.style.left, leftBefore);
  reload.click();
  assert.match(document.documentElement.getAttribute("data-boxsizes-cmd") || "", /"type":"reload"/);

  gear.dispatchEvent(new w.MouseEvent("pointerdown", { bubbles: true, composed: true, button: 0, clientX: 4, clientY: 4 }));
  gear.dispatchEvent(new w.MouseEvent("mouseover", { bubbles: true }));
  assert.equal(panel.style.left, leftBefore);

  gear.click();
  assert.equal(menu.hidden, false);
  assert.equal(gear.getAttribute("aria-expanded"), "true");

  choices[1].click();
  assert.equal(menu.hidden, true);
  assert.equal(choices[1].getAttribute("aria-checked"), "true");
  assert.equal(choices[0].getAttribute("aria-checked"), "false");
  assert.deepEqual(saved.at(-1), { windowMode: "popup" });
  assert.deepEqual(sent.at(-1), { type: "boxsizes:window", action: "popup" });

  gear.click();
  shadow.querySelector(".bs-search").dispatchEvent(new w.MouseEvent("pointerdown", { bubbles: true, composed: true }));
  assert.equal(menu.hidden, true);

  gear.click();
  document.body.dispatchEvent(new w.MouseEvent("pointerdown", { bubbles: true, composed: true }));
  assert.equal(menu.hidden, true);

  choices[0].click();
  assert.deepEqual(saved.at(-1), { windowMode: "page" });
  assert.deepEqual(sent.at(-1), { type: "boxsizes:window", action: "page" });
});
