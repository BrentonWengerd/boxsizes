import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { visibleCatalog } from "../src/boxes.js";

const SAVED = [
  { name: "#0 Mailer", l: 6, w: 10, h: 2, shortcut: "" },
  { name: "FedEx Box", l: 0, w: 0, h: 0, shortcut: "" },
];

test("the page widget and the own window paint the saved catalog first", async () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: "https://ship4.shipstation.com/orders/awaiting-shipment",
    pretendToBeVisual: true,
  });
  const w = dom.window;
  globalThis.window = w;
  globalThis.document = w.document;
  globalThis.location = w.location;
  globalThis.MutationObserver = w.MutationObserver;
  globalThis.getComputedStyle = w.getComputedStyle.bind(w);
  globalThis.NodeFilter = w.NodeFilter;
  w.setInterval = () => 0;
  w.clearInterval = () => {};
  w.requestAnimationFrame = (fn) => {
    fn();
    return 0;
  };

  const stored = [];
  globalThis.chrome = {
    storage: {
      local: {
        get(defaults, cb) {
          cb({ ...defaults, windowMode: "page", boxCatalog: SAVED });
        },
        set(data, cb) {
          stored.push(data);
          if (cb) cb();
        },
      },
      onChanged: {
        addListener() {},
        removeListener() {},
      },
    },
    runtime: {
      sendMessage(message, cb) {
        if (cb) cb({ ok: true });
      },
      onMessage: {
        addListener() {},
        removeListener() {},
      },
      get lastError() {
        return undefined;
      },
    },
  };

  await import("../src/content.js");
  const shadow = document.getElementById("boxsizes-root").shadowRoot;
  const titles = [...shadow.querySelectorAll(".bs-group")].map((node) => node.textContent);
  const names = [...shadow.querySelectorAll(".bs-name")].map((node) => node.textContent);
  assert.deepEqual(titles, ["With a size", "No size yet"]);
  assert.deepEqual(names, visibleCatalog(SAVED, null).map((box) => box.name));
  assert.equal(shadow.querySelector(".bs-empty"), null);

  const search = shadow.querySelector(".bs-search");
  search.value = "fedex";
  search.dispatchEvent(new w.Event("input", { bubbles: true }));
  assert.deepEqual(
    [...shadow.querySelectorAll(".bs-group")].map((node) => node.textContent),
    ["No size yet"],
  );
  search.value = "";
  search.dispatchEvent(new w.Event("input", { bubbles: true }));

  const panel = shadow.querySelector(".bs-panel");
  const leftBefore = panel.style.left;
  const reload = shadow.querySelector(".bs-reload");
  assert.equal(reload.getAttribute("aria-label"), "Reload boxes");
  reload.dispatchEvent(new w.MouseEvent("pointerdown", { bubbles: true, composed: true, button: 0, clientX: 40, clientY: 8 }));
  assert.equal(panel.style.left, leftBefore);
  reload.click();
  assert.match(document.documentElement.getAttribute("data-boxsizes-cmd") || "", /"type":"reload"/);

  document.dispatchEvent(new w.CustomEvent("boxsizes-catalog", {
    detail: {
      source: "scan",
      catalog: [{ name: "Tiny", l: 1, w: 1, h: 1, shortcut: "" }],
    },
  }));
  assert.deepEqual(
    [...shadow.querySelectorAll(".bs-name")].map((node) => node.textContent),
    ["#0 Mailer", "FedEx Box"],
  );

  document.dispatchEvent(new w.CustomEvent("boxsizes-catalog", {
    detail: {
      source: "network",
      catalog: [
        { name: "Earth Mat Box", l: 95, w: 12, h: 4, shortcut: "" },
        { name: "Letter", l: 0, w: 0, h: 0, shortcut: "", phone: "555-0199" },
      ],
    },
  }));
  assert.deepEqual(
    [...shadow.querySelectorAll(".bs-group")].map((node) => node.textContent),
    ["With a size", "No size yet"],
  );
  assert.deepEqual(
    [...shadow.querySelectorAll(".bs-name")].map((node) => node.textContent),
    ["Earth Mat Box", "Letter"],
  );
  const savedWrite = stored.find((entry) => Array.isArray(entry.boxCatalog));
  assert.ok(savedWrite);
  assert.deepEqual(savedWrite.boxCatalog.map((box) => box.name), ["Earth Mat Box", "Letter"]);
  assert.equal(JSON.stringify(savedWrite.boxCatalog).includes("555"), false);
  for (const box of savedWrite.boxCatalog) {
    assert.deepEqual(Object.keys(box).sort(), ["h", "l", "name", "shortcut", "w"]);
  }

  await import("../src/panel.js");
  const own = document.body.querySelector("#boxsizes-root").shadowRoot;
  assert.equal(own.querySelector(".bs-empty"), null);
  assert.deepEqual(
    [...own.querySelectorAll(".bs-group")].map((node) => node.textContent),
    ["With a size", "No size yet"],
  );
  assert.deepEqual(
    [...own.querySelectorAll(".bs-name")].map((node) => node.textContent),
    visibleCatalog(SAVED, null).map((box) => box.name),
  );
  assert.equal(own.querySelector(".bs-reload").getAttribute("aria-label"), "Reload boxes");
});
