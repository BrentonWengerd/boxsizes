import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { acceptCatalog, boxByName, boxByShortcut, groupCatalog, hasSize, hotkeyMatchesEvent, visibleCatalog } from "../src/boxes.js";
import {
  createCatalogStore,
  extractCatalogParts,
  fiberProps,
  readPackageMenu,
  readPresetRows,
  rememberCatalogGet,
} from "../src/catalog.js";

test("preset hotkeys match the modifier they name", () => {
  assert.equal(hotkeyMatchesEvent("Cmd + 1", { key: "1", metaKey: true }), true);
  assert.equal(hotkeyMatchesEvent("Cmd + 1", { key: "1", ctrlKey: true }), false);
  assert.equal(hotkeyMatchesEvent("Cmd + L", { key: "l", metaKey: true }), true);
  assert.equal(hotkeyMatchesEvent("Cmd + L", { key: "L", metaKey: true, shiftKey: true }), false);
  assert.equal(hotkeyMatchesEvent("Ctrl + 5", { key: "5", ctrlKey: true }), true);
  assert.equal(hotkeyMatchesEvent("Ctrl + 5", { key: "5", metaKey: true }), false);
  assert.equal(hotkeyMatchesEvent("Ctrl + 5", { key: "5", ctrlKey: true, metaKey: true }), false);
  assert.equal(hotkeyMatchesEvent("Ctrl + 5", { key: "5", ctrlKey: true, repeat: true }), false);

  const cards = [
    { name: "12x12x6", l: 12, w: 12, h: 6, shortcut: "Cmd + L" },
    { name: "10x7x5", l: 10, w: 7, h: 5, shortcut: "Ctrl + 5" },
  ];
  assert.equal(boxByShortcut({ key: "l", metaKey: true }, cards).name, "12x12x6");
  assert.equal(boxByShortcut({ key: "5", ctrlKey: true }, cards).name, "10x7x5");
  assert.equal(boxByShortcut({ key: "1", metaKey: true }, cards), null);
});

test("a package-type payload and a preset payload become cards", () => {
  const store = createCatalogStore();
  assert.equal(store.catalog().length, 0);
  assert.equal(boxByName("12x17x12"), null);

  store.notePayload({
    presets: [
      { name: "12x12x6", hotkey: "Cmd + 5" },
      { name: "12 x 17 x 12", hotKey: "Ctrl + 5" },
      { name: "Ghost", shortcut: "Cmd + 1" },
    ],
  });
  assert.equal(store.catalog().length, 0);

  store.notePayload({
    data: {
      packageTypes: [
        { name: "12x12x6", length: 12, width: 12, height: 6 },
        { name: "12x17x12", length: 12, width: 17, height: 12 },
        { name: "60x4x4", dimensions: { l: 60, w: 4, h: 4 } },
        { name: "Shelf Bin", length: 18, width: 12, height: 8 },
      ],
    },
  });

  const cards = store.catalog();
  assert.deepEqual(cards.map((box) => box.name), ["12x12x6", "12x17x12", "60x4x4", "Shelf Bin"]);
  assert.deepEqual(cards[0], { name: "12x12x6", l: 12, w: 12, h: 6, shortcut: "Cmd + 5" });
  assert.deepEqual(cards[1], { name: "12x17x12", l: 12, w: 17, h: 12, shortcut: "Ctrl + 5" });
  assert.deepEqual(cards[2], { name: "60x4x4", l: 60, w: 4, h: 4, shortcut: "" });
  assert.deepEqual(cards[3], { name: "Shelf Bin", l: 18, w: 12, h: 8, shortcut: "" });
  assert.equal(cards.some((box) => box.name === "Ghost"), false);
  assert.equal(boxByName("12x17x12", cards).l, 12);
  assert.equal(boxByName("12x17x12", cards).w, 17);
  assert.equal(boxByName("12x17x12", cards).h, 12);
});

test("a newer package list replaces the catalog and keeps ShipStation inches", () => {
  const store = createCatalogStore();
  store.notePayload({
    packageTypes: [
      { name: "Old", length: 1, width: 1, height: 1 },
      { name: "12x17x12", length: 22, width: 17, height: 12 },
    ],
  });
  store.notePayload({
    packageTypes: [
      { name: "12x17x12", length: 12, width: 17, height: 12 },
      { name: "Fresh", length: 9, width: 8, height: 7 },
    ],
  });
  const cards = store.catalog();
  assert.deepEqual(cards.map((box) => box.name), ["12x17x12", "Fresh"]);
  assert.deepEqual([cards[0].l, cards[0].w, cards[0].h], [12, 17, 12]);
  assert.equal(cards[0].shortcut, "");
  assert.equal(cards[1].shortcut, "");
});

test("catalog extraction ignores addresses, phones, line items, and shipment weight", () => {
  const store = createCatalogStore();
  store.notePayload({
    packageTypes: [
      { name: "10x7x5", l: 10, w: 7, h: 5 },
      { name: "Plain", length: 4, width: 4, height: 4 },
    ],
  });
  const result = store.notePayload({
    shipTo: { name: "Pat Example", phone: "555-0199", street1: "9 Oak Ave" },
    items: [{ name: "Seeds", sku: "SEED", quantity: 2, unitPrice: 3 }],
    packages: [
      {
        name: "On the order",
        length: 4,
        width: 4,
        height: 4,
        weight: { value: 2, units: "pounds" },
      },
    ],
  });
  assert.equal(result.changed, false);
  const blob = JSON.stringify(store.catalog());
  assert.equal(blob.includes("555"), false);
  assert.equal(blob.includes("Pat"), false);
  assert.equal(blob.includes("Seeds"), false);
  assert.equal(blob.includes("Oak"), false);
  assert.deepEqual(store.catalog().map((box) => box.name), ["10x7x5", "Plain"]);
  for (const box of store.catalog()) {
    assert.deepEqual(Object.keys(box).sort(), ["h", "l", "name", "shortcut", "w"]);
  }
});

test("an open Manage Presets table supplies hotkeys", () => {
  const store = createCatalogStore();
  store.notePayload({
    packageTypes: [
      { name: "12x12x6", length: 12, width: 12, height: 6 },
      { name: "Plain", length: 4, width: 4, height: 4 },
    ],
  });
  const document = new JSDOM(`<!doctype html><body>
    <div role="dialog" aria-label="Manage Presets">
      <table>
        <thead><tr><th>Name</th><th>Hotkey</th><th>Actions</th></tr></thead>
        <tbody>
          <tr><td>12x12x6</td><td>Cmd + L</td><td><button>Edit</button></td></tr>
          <tr><td>Plain</td><td></td><td><button>Edit</button></td></tr>
        </tbody>
      </table>
    </div>
  </body>`).window.document;
  const rows = readPresetRows(document);
  assert.deepEqual(rows, [
    { name: "12x12x6", shortcut: "Cmd + L" },
    { name: "Plain", shortcut: "" },
  ]);
  store.noteDomPresets(rows);
  const cards = store.catalog();
  assert.equal(cards[0].shortcut, "Cmd + L");
  assert.equal(cards[0].l, 12);
  assert.equal(cards[1].shortcut, "");
});

test("a saved catalog is what the widget shows before a new payload", () => {
  const saved = [
    { name: "#0 Mailer", l: 6, w: 10, h: 2, shortcut: "" },
    { name: "FedEx Box", l: 0, w: 0, h: 0, shortcut: "" },
  ];
  const store = createCatalogStore();
  assert.equal(store.catalog().length, 0);
  const shown = store.catalog().length ? store.catalog() : visibleCatalog(saved, null);
  assert.deepEqual(shown, visibleCatalog(saved, null));
  assert.deepEqual(shown.map((box) => box.name), ["#0 Mailer", "FedEx Box"]);
  const newer = [{ name: "Earth Mat Box", l: 95, w: 12, h: 4, shortcut: "" }];
  assert.deepEqual(visibleCatalog(saved, newer).map((box) => box.name), ["Earth Mat Box"]);
  assert.deepEqual(acceptCatalog(saved, [{ name: "Tiny", l: 1, w: 1, h: 1, shortcut: "" }], "scan").map((box) => box.name), [
    "#0 Mailer",
    "FedEx Box",
  ]);
});

test("a mixed list splits into the two titles in that order", () => {
  const groups = groupCatalog([
    { name: "FedEx Box", l: 0, w: 0, h: 0, shortcut: "" },
    { name: "#0 Mailer", l: 6, w: 10, h: 2, shortcut: "" },
    { name: "Letter", l: 0, w: 0, h: 0, shortcut: "" },
    { name: "10x7x5", l: 10, w: 7, h: 5, shortcut: "Ctrl + 5" },
  ]);
  assert.deepEqual(groups.map((group) => group.title), ["With a size", "No size yet"]);
  assert.deepEqual(groups[0].boxes.map((box) => box.name), ["#0 Mailer", "10x7x5"]);
  assert.deepEqual(groups[1].boxes.map((box) => box.name), ["FedEx Box", "Letter"]);
  const searched = groupCatalog(
    [
      { name: "#0 Mailer", l: 6, w: 10, h: 2, shortcut: "" },
      { name: "FedEx Box", l: 0, w: 0, h: 0, shortcut: "" },
    ],
    "fedex",
  );
  assert.deepEqual(searched.map((group) => group.title), ["No size yet"]);
});

test("all-zero boxes are not in the first group", () => {
  const mixed = groupCatalog([
    { name: "Tube", l: 0, w: 0, h: 0, shortcut: "" },
    { name: "12x12x6", l: 12, w: 12, h: 6, shortcut: "" },
    { name: "Letter", l: 0, w: 0, h: 0, shortcut: "" },
  ]);
  assert.equal(mixed[0].title, "With a size");
  assert.equal(mixed[0].boxes.some((box) => !hasSize(box)), false);
  const onlyZero = groupCatalog([
    { name: "Letter", l: 0, w: 0, h: 0, shortcut: "" },
    { name: "Tube", l: 0, w: 0, h: 0, shortcut: "" },
  ]);
  assert.equal(onlyZero.length, 1);
  assert.equal(onlyZero[0].title, "No size yet");
  assert.equal(onlyZero.some((group) => group.title === "With a size"), false);
});

test("a box with one non-zero side stays in With a size", () => {
  const groups = groupCatalog([
    { name: "Flat", l: 0, w: 0, h: 0.25, shortcut: "" },
    { name: "Letter", l: 0, w: 0, h: 0, shortcut: "" },
  ]);
  assert.equal(groups[0].title, "With a size");
  assert.deepEqual(groups[0].boxes.map((box) => box.name), ["Flat"]);
  assert.equal(hasSize(groups[0].boxes[0]), true);
  assert.equal(groups[1].title, "No size yet");
  assert.equal(groups[1].boxes.some((box) => hasSize(box)), false);
});

test("a package menu on the page is read without customer fields", () => {
  const document = new JSDOM(`<!doctype html><body>
    <div id="dropdown-wrapper-container">
      <button><span>#0 Mailer</span><span>6 × 10 × 2</span></button>
      <button><span>10x7x5</span><span>10 × 7 × 5</span></button>
      <button><span>FedEx® Box</span><span>0 × 0 × 0</span></button>
    </div>
    <p>Pat Example 555-0199 9 Oak Ave</p>
  </body>`).window.document;
  const cards = readPackageMenu(document);
  assert.deepEqual(cards.map((box) => box.name), ["#0 Mailer", "10x7x5", "FedEx® Box"]);
  assert.deepEqual([cards[2].l, cards[2].w, cards[2].h], [0, 0, 0]);
  const blob = JSON.stringify(cards);
  assert.equal(blob.includes("Pat"), false);
  assert.equal(blob.includes("555"), false);
  assert.equal(blob.includes("Oak"), false);
});

test("only a same-origin package GET is remembered for reload", () => {
  const page = "https://ship4.shipstation.com/orders/1";
  const kept = rememberCatalogGet({ url: "", score: 0 }, {
    url: "/api/package-types",
    pageHref: page,
    method: "GET",
    packages: 4,
    presets: 0,
  });
  assert.equal(kept.url, "https://ship4.shipstation.com/api/package-types");
  const post = rememberCatalogGet(kept, {
    url: "https://ship4.shipstation.com/api/package-types",
    pageHref: page,
    method: "POST",
    packages: 4,
    presets: 0,
  });
  assert.equal(post.url, kept.url);
  const other = rememberCatalogGet(kept, {
    url: "https://example.com/api/package-types",
    pageHref: page,
    method: "GET",
    packages: 9,
    presets: 0,
  });
  assert.equal(other.url, kept.url);
});

test("a shorter menu or memory list does not drop boxes", () => {
  const store = createCatalogStore();
  store.notePayload({
    packageTypes: [
      { name: "#0 Mailer", length: 6, width: 10, height: 2 },
      { name: "10x7x5", length: 10, width: 7, height: 5 },
      { name: "FedEx Box", length: 0, width: 0, height: 0 },
    ],
  });
  store.noteDomPackages([
    { name: "#0 Mailer", l: 6, w: 10, h: 2 },
    { name: "10x7x5", l: 10, w: 7, h: 5 },
  ]);
  assert.deepEqual(store.catalog().map((box) => box.name), ["#0 Mailer", "10x7x5", "FedEx Box"]);
  const fiber = {
    memoizedProps: {
      shipTo: { name: "Pat Example", phone: "555-0199" },
      packageTypes: [
        { name: "Earth Mat Box", length: 95, width: 12, height: 4 },
        { name: "#0 Mailer", length: 6, width: 10, height: 2 },
      ],
    },
    child: null,
    sibling: null,
  };
  const richer = createCatalogStore();
  richer.noteIfRicher(extractCatalogParts(fiberProps(fiber)));
  const names = richer.catalog().map((box) => box.name);
  assert.deepEqual(names, ["Earth Mat Box", "#0 Mailer"]);
  assert.equal(JSON.stringify(richer.catalog()).includes("555"), false);
  richer.noteIfRicher(extractCatalogParts({
    packageTypes: [{ name: "Only", length: 1, width: 1, height: 1 }],
  }));
  assert.deepEqual(richer.catalog().map((box) => box.name), names);
});
