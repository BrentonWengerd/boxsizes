import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { boxByName, namesMatch } from "../src/boxes.js";
import {
  applyBox,
  choosePackage,
  findPackageControl,
  dimensionsMatch,
  fillDimensions,
  findSizeInputs,
  inspectForm,
  readPackageName,
  writeControlValue,
} from "../src/fill.js";
import { hostMatches } from "../src/sites.js";

function doc(html) {
  return new JSDOM(`<!doctype html><html><body>${html}</body></html>`).window.document;
}

const RULE_BOXES = [
  { name: "#0 Mailer", l: 6, w: 10, h: 1 },
  { name: "#5 Mailer", l: 10.5, w: 16, h: 3 },
  { name: "10x7x5", l: 10, w: 7, h: 5 },
  { name: "12x12x6", l: 12, w: 12, h: 6 },
  { name: "12x12x12", l: 12, w: 12, h: 12 },
  { name: "12x17x12", l: 12, w: 17, h: 12 },
  { name: "15x15x15", l: 15, w: 15, h: 15 },
  { name: "24x12x6", l: 24, w: 12, h: 6 },
  { name: "26x12x10", l: 26, w: 12, h: 10 },
  { name: "60x8x3", l: 60, w: 8, h: 3 },
  { name: "Earth Mat Box", l: 95, w: 12, h: 12 },
];

function ruleBox(name) {
  return boxByName(name, RULE_BOXES);
}

function shipment(extra = "") {
  return doc(`
    <div>
      <span>Package</span>
      <button id="pkg" role="combobox">10x7x5</button>
    </div>
    <div>
      <div>Size (in)</div>
      <label>L<input id="l" value="1"></label>
      <label>W<input id="w" value="2"></label>
      <label>H<input id="h" value="3"></label>
    </div>
    ${extra}
  `);
}

test("sites are an exact host list, with optional wildcard entries", () => {
  const rules = ["ship4.shipstation.com", "*.example.com"];
  assert.equal(hostMatches("ship4.shipstation.com", rules), true);
  assert.equal(hostMatches("ship.shipstation.com", rules), false);
  assert.equal(hostMatches("www.example.com", rules), true);
  assert.equal(hostMatches("example.com", rules), true);
  assert.equal(hostMatches("notexample.com", rules), false);
  assert.equal(namesMatch("10x7x5", "10 x 7 x 5"), true);
});

test("types the inches on the box object, with no name override", async () => {
  const document = shipment();
  const box = { name: "12x17x12", l: 12, w: 17, h: 12 };
  document.getElementById("pkg").textContent = "12x17x12";
  const result = await applyBox(document, box);
  assert.equal(result.dimsSet, true);
  assert.equal(result.packageSet, true);
  assert.equal(document.getElementById("l").value, "12");
  assert.equal(document.getElementById("w").value, "17");
  assert.equal(document.getElementById("h").value, "12");
  assert.equal(dimensionsMatch(document, box), true);
});

test("finds inputs nested with each letter and ignores weight", () => {
  const document = doc(`
    <div>
      <span>Package</span>
      <button role="combobox">10x7x5</button>
    </div>
    <label>Weight<input id="weight" aria-label="Weight" value="9"></label>
    <div>
      <div>Size (in)</div>
      <div><span>L</span><input id="l" value="4"></div>
      <div><span>W</span><input id="w" value="5"></div>
      <div><span>H</span><input id="h" value="6"></div>
    </div>
  `);
  const size = findSizeInputs(document);
  assert.equal(size.L.id, "l");
  assert.equal(size.W.id, "w");
  assert.equal(size.H.id, "h");
  assert.equal(fillDimensions(document, { l: 10, w: 7, h: 5 }), true);
  assert.equal(document.getElementById("weight").value, "9");
  assert.equal(document.getElementById("l").value, "10");
});

test("uses length, width, and height labels when letter labels are absent", () => {
  const document = doc(`
    <input id="weight" aria-label="Weight" value="2">
    <input id="l" aria-label="Length" value="">
    <input id="w" aria-label="Width" value="">
    <input id="h" aria-label="Height" value="">
  `);
  const form = inspectForm(document);
  assert.equal(form.ready, true);
  assert.equal(form.how, "attribute");
  fillDimensions(document, { l: 8.5, w: 12, h: 2 });
  assert.equal(document.getElementById("l").value, "8.5");
  assert.equal(document.getElementById("weight").value, "2");
});

test("reads three inputs beside Size when letters are not in the DOM", () => {
  const document = doc(`
    <div>
      <span>Package</span>
      <div role="combobox">24x6x6</div>
    </div>
    <section>
      <div>Size (in)</div>
      <input id="l">
      <input id="w">
      <input id="h">
    </section>
  `);
  const size = findSizeInputs(document);
  assert.equal(size.how, "row");
  assert.equal(size.L.id, "l");
  assert.equal(readPackageName(document), "24x6x6");
});

test("writes through the prototype setter and dispatches input", () => {
  const document = doc(`<input id="field" aria-label="Length">`);
  const input = document.getElementById("field");
  const desc = Object.getOwnPropertyDescriptor(document.defaultView.HTMLInputElement.prototype, "value");
  let instanceSets = 0;
  Object.defineProperty(input, "value", {
    configurable: true,
    get() {
      return desc.get.call(this);
    },
    set() {
      instanceSets += 1;
    },
  });
  input._valueTracker = { setValue(value) { input.dataset.tracker = value; } };
  const events = [];
  input.addEventListener("input", () => events.push("input"));
  input.addEventListener("change", () => events.push("change"));
  assert.equal(writeControlValue(input, "4.15"), true);
  assert.equal(instanceSets, 0);
  assert.equal(desc.get.call(input), "4.15");
  assert.equal(input.dataset.tracker, "");
  assert.deepEqual(events, ["input", "change"]);
});

test("chooses a package row that is only plain text", async () => {
  const document = doc(`
    <div>
      <span>Package</span>
      <button id="pkg">Package</button>
    </div>
    <div id="menu">
      <div id="a">10x7x5</div>
      <div id="b">12x12x6</div>
    </div>
    <div>Size</div>
    <input id="l" value="0"><span>L</span>
    <input id="w" value="12"><span>W</span>
    <input id="h" value="6"><span>H</span>
  `);
  document.getElementById("b").addEventListener("click", () => {
    document.getElementById("pkg").textContent = "12x12x6";
    document.getElementById("l").value = "12";
    document.getElementById("w").value = "12";
    document.getElementById("h").value = "6";
  });
  assert.equal(await choosePackage(document, "12x12x6"), true);
  assert.equal(readPackageName(document), "12x12x6");
  assert.equal(document.getElementById("l").value, "12");
});

test("reads size when the letter sits after each input", () => {
  const document = doc(`
    <div>
      <span>Package</span>
      <button>Package</button>
    </div>
    <div>Size</div>
    <div>
      <input id="l" value="0"><span>L</span>
      <input id="w" value="12"><span>W</span>
      <input id="h" value="6"><span>H</span>
    </div>
  `);
  const size = findSizeInputs(document);
  assert.equal(size.L.id, "l");
  assert.equal(size.W.id, "w");
  assert.equal(size.H.id, "h");
  assert.equal(inspectForm(document).length, "0");
});

test("chooses a package option by its saved name", async () => {
  const document = doc(`
    <div>
      <span>Package</span>
      <button id="pkg" role="combobox">Old</button>
    </div>
    <div role="listbox">
      <div role="option" id="opt">10x7x5</div>
    </div>
  `);
  let clicks = 0;
  document.getElementById("opt").addEventListener("click", () => {
    clicks += 1;
    document.getElementById("pkg").textContent = "10x7x5";
  });
  assert.equal(await choosePackage(document, "10x7x5"), true);
  assert.equal(clicks, 1);
  assert.equal(readPackageName(document), "10x7x5");
});

// Mirrors ShipStation's sidebar: the package dropdown sits in
// <div aria-label="Package">, the size fields are number inputs with +/-
// arrow buttons, and the package list opens in a portal at the end of the page.
function shipStationSidebar() {
  const document = doc(`
    <div>
      <div><div>Package</div></div>
      <div aria-label="Package"><button id="pkg" type="button"><div>10x7x5</div><div></div></button></div>
      <div><div>Size</div></div>
      <div>
        <div><div><input id="l" aria-label="length input" type="number" value="10">
          <div><button id="l-up" aria-label="Increase" data-testid="number-arrow-up"></button>
          <button id="l-down" aria-label="Decrease" data-testid="number-arrow-down"></button></div></div>
          <label id="length">L</label></div>
        <div><div><input id="w" aria-label="width input" type="number" value="7">
          <div><button aria-label="Increase" data-testid="number-arrow-up"></button>
          <button aria-label="Decrease" data-testid="number-arrow-down"></button></div></div>
          <label id="width">W</label></div>
        <div><div><input id="h" aria-label="height input" type="number" value="5">
          <div><button aria-label="Increase" data-testid="number-arrow-up"></button>
          <button aria-label="Decrease" data-testid="number-arrow-down"></button></div></div>
          <label id="height">H</label></div>
      </div>
    </div>
    <div id="dropdown-wrapper-container"></div>
  `);
  const $ = (id) => document.getElementById(id);
  let arrowClicks = 0;
  for (const arrow of document.querySelectorAll('[data-testid^="number-arrow"]')) {
    arrow.addEventListener("click", () => { arrowClicks += 1; });
  }
  // Opening the dropdown renders the custom package list into the portal.
  $("pkg").addEventListener("click", () => {
    $("dropdown-wrapper-container").innerHTML = `
      <div class="dropdown-menu-top-level-wrapper"><div>
        <div class="dropdown-menu-item-group"><div><div>My Custom Packages</div>
          <button class="dropdown-menu-item">10x7x5</button>
          <button class="dropdown-menu-item">12x12x6</button>
          <button class="dropdown-menu-item">12x17x12</button>
        </div></div></div></div>`;
    for (const option of $("dropdown-wrapper-container").querySelectorAll("button")) {
      option.addEventListener("click", () => {
        const sizes = { "10x7x5": [10, 7, 5], "12x12x6": [12, 12, 6], "12x17x12": [12, 17, 12] };
        const name = option.textContent.trim();
        $("pkg").firstElementChild.textContent = name;
        [$("l").value, $("w").value, $("h").value] = sizes[name].map(String);
        $("dropdown-wrapper-container").innerHTML = "";
      });
    }
  });
  return { document, $, arrowClicks: () => arrowClicks };
}

test("ShipStation: the package control is the dropdown, never a number arrow", async () => {
  const { document, $ } = shipStationSidebar();
  assert.equal(findPackageControl(document).id, "pkg");
  assert.equal(readPackageName(document), "10x7x5");
  assert.equal(inspectForm(document).packageFound, true);
});

test("ShipStation: picking a box sets the package and all three sizes", async () => {
  const { document, $, arrowClicks } = shipStationSidebar();
  const result = await applyBox(document, ruleBox("12x12x6"));
  assert.equal(arrowClicks(), 0);
  assert.equal(readPackageName(document), "12x12x6");
  assert.deepEqual([$("l").value, $("w").value, $("h").value], ["12", "12", "6"]);
  assert.equal(result.packageSet, true);
  assert.equal(result.verified, true);
});

test("ShipStation: 12x17x12 keeps the inches on the box object", async () => {
  const { document, $ } = shipStationSidebar();
  const box = { name: "12x17x12", l: 12, w: 17, h: 12 };
  const result = await applyBox(document, box);
  assert.deepEqual([$("l").value, $("w").value, $("h").value], ["12", "17", "12"]);
  assert.equal(result.verified, true);
});

test("ShipStation: reports a problem when the package cannot be picked", async () => {
  const { document } = shipStationSidebar();
  const result = await applyBox(document, ruleBox("Earth Mat Box"));
  assert.equal(result.packageSet, false);
  assert.equal(result.verified, false);
  assert.equal(result.packageName, "10x7x5");
});

import { SERVICE, fitsInCube, serviceForBox } from "../src/ship-rules.js";

test("rules: 2025–2026 weight practice", () => {
  const ask = (name, weightLb, requested = "Best Way") => serviceForBox(ruleBox(name), { weightLb, requested });
  assert.equal(ask("10x7x5", 3).service, SERVICE.saver);
  assert.equal(ask("12x12x6", 9).service, SERVICE.saver);
  assert.equal(ask("12x12x6", 10).service, SERVICE.ground);
  assert.equal(ask("12x12x12", 16).service, SERVICE.ground);
  assert.equal(ask("10x7x5", 0.5).service, "");
  assert.equal(ask("26x12x10", 8).service, SERVICE.ground);
  assert.equal(ask("12x17x12", 12).service, SERVICE.ground);
  assert.equal(ask("15x15x15", 14).service, SERVICE.saver);
  assert.equal(ask("15x15x15", 15).service, SERVICE.ground);
  assert.equal(ask("24x12x6", 9).service, SERVICE.saver);
  assert.equal(ask("24x12x6", 10).service, SERVICE.ground);
  assert.equal(ask("24x12x6", null).needsWeight, true);
  assert.equal(ask("24x12x6", null).service, "");
  assert.equal(fitsInCube(ruleBox("12x12x12")), true);
  assert.equal(fitsInCube(ruleBox("15x15x15")), false);
});

test("rules: mailers and named ship methods stay as they are", () => {
  assert.equal(serviceForBox(ruleBox("#0 Mailer"), { weightLb: 0.3, requested: "Best Way" }).service, "");
  assert.equal(serviceForBox(ruleBox("#5 Mailer"), { weightLb: 4, requested: "Best Way" }).service, "");
  assert.equal(serviceForBox(ruleBox("12x12x6"), { weightLb: 5, requested: "US Mail" }).service, SERVICE.saver);
  assert.equal(serviceForBox(ruleBox("12x12x6"), { weightLb: 5, requested: "US Mail . First Class" }).service, "");
  assert.equal(serviceForBox(ruleBox("12x12x6"), { weightLb: 5, requested: "US Mail . Media" }).service, "");
  assert.equal(serviceForBox(ruleBox("12x12x6"), { weightLb: 5, requested: "UPS . Next Day Air" }).service, "");
  assert.equal(serviceForBox(ruleBox("12x12x6"), { weightLb: 5, requested: "Pickup" }).service, "");
  assert.equal(serviceForBox(ruleBox("12x12x6"), { weightLb: 5, requested: "" }).service, "");
});

function sidebarWithService({ requested = "Best Way", lb = "5", oz = "0", service = "Best Way", weight = true } = {}) {
  const document = doc(`
    <div>
      <div><div>Requested</div><div><span>${requested}</span></div></div>
      ${weight ? `<div><div><div><input id="lb" type="number" value="${lb}"></div><label id="pounds">(lb)</label></div>
        <div><div><input id="oz" type="number" value="${oz}"></div><label id="ounces">(oz)</label></div></div>` : ""}
      <div><div>Package</div></div>
      <div aria-label="Package"><button id="pkg" type="button"><div>10x7x5</div><div></div></button></div>
      <div aria-label="Service"><button id="svc" type="button"><div>${service}</div></button></div>
      <div><div>Size</div></div>
      <div>
        <div><div><input id="l" aria-label="length input" type="number" value="10"></div><label>L</label></div>
        <div><div><input id="w" aria-label="width input" type="number" value="7"></div><label>W</label></div>
        <div><div><input id="h" aria-label="height input" type="number" value="5"></div><label>H</label></div>
      </div>
    </div>
    <div id="dropdown-wrapper-container"></div>
  `);
  const $ = (id) => document.getElementById(id);
  const sizes = {
    "10x7x5": [10, 7, 5],
    "12x12x6": [12, 12, 6],
    "12x12x12": [12, 12, 12],
    "15x15x15": [15, 15, 15],
    "24x12x6": [24, 12, 6],
  };
  $("pkg").addEventListener("click", () => {
    const buttons = Object.keys(sizes).map((name) => `<button class="dropdown-menu-item">${name}</button>`).join("");
    $("dropdown-wrapper-container").innerHTML = `<div class="dropdown-menu-top-level-wrapper"><div>
      <div class="dropdown-menu-item-group"><div><div>My Custom Packages</div>${buttons}</div></div></div></div>`;
    for (const option of $("dropdown-wrapper-container").querySelectorAll("button")) {
      option.addEventListener("click", () => {
        const name = option.textContent.trim();
        $("pkg").firstElementChild.textContent = name;
        [$("l").value, $("w").value, $("h").value] = sizes[name].map(String);
        $("dropdown-wrapper-container").innerHTML = "";
      });
    }
  });
  $("svc").addEventListener("click", () => {
    const group = (head) => `<div class="dropdown-menu-item-group" data-account="${head}"><div>${head}</div>
      <button class="dropdown-menu-item">UPS® Ground</button>
      <button class="dropdown-menu-item">UPS Ground Saver® 1 lb or Greater</button></div>`;
    $("dropdown-wrapper-container").innerHTML = `<div class="dropdown-menu-top-level-wrapper"><div>
      ${group("Stamps.com - Do not USE")}${group("UPS - UPS . 01")}${group("UPS - UPS . 02")}</div></div>`;
    for (const option of $("dropdown-wrapper-container").querySelectorAll("button")) {
      option.addEventListener("click", () => {
        const head = option.closest("[data-account]").getAttribute("data-account");
        $("svc").firstElementChild.textContent = option.textContent.trim();
        $("svc").dataset.account = head;
        $("dropdown-wrapper-container").innerHTML = "";
      });
    }
  });
  return { document, $ };
}

test("ShipStation: a mid-weight 12x12x6 on Best Way sets SurePost on UPS . 01", async () => {
  const { document, $ } = sidebarWithService({ requested: "Best Way", lb: "5" });
  const result = await applyBox(document, ruleBox("12x12x6"));
  assert.equal(result.verified, true);
  assert.equal(result.service.set, true);
  assert.equal($("svc").textContent.trim(), SERVICE.saver);
  assert.equal($("svc").dataset.account, "UPS - UPS . 01");
});

test("ShipStation: a heavy box gets UPS Ground, and US Mail follows the box", async () => {
  let view = sidebarWithService({ requested: "Best Way", lb: "12" });
  await applyBox(view.document, ruleBox("24x12x6"));
  assert.equal(view.$("svc").textContent.trim(), SERVICE.ground);
  assert.equal(view.$("svc").dataset.account, "UPS - UPS . 01");

  view = sidebarWithService({ requested: "US Mail", lb: "3", service: "USPS Priority Mail" });
  const result = await applyBox(view.document, ruleBox("10x7x5"));
  assert.equal(result.service.set, true);
  assert.equal(view.$("svc").textContent.trim(), SERVICE.saver);
  assert.equal(view.$("svc").dataset.account, "UPS - UPS . 01");
});

test("an open added package gets every side, including length", async () => {
  const document = doc(`
    <div>
      <div aria-label="Package"><button id="pkg" type="button"><div>10x7x5</div></button></div>
      <div>Size</div>
      <input id="ol" aria-label="length input" value="10">
      <input id="ow" aria-label="width input" value="7">
      <input id="oh" aria-label="height input" value="5">
    </div>
    <div id="dialog">
      <div>Package Configuration</div>
      <div><span>Package 1</span><button id="edit1" type="button">Edit</button></div>
      <div id="editor">
        <div>Package 2</div>
        <div>Size</div>
        <input id="lb" aria-label="weight pounds" value="0"><span>(lb)</span>
        <input id="oz" aria-label="weight ounces" value="6.4"><span>(oz)</span>
        <div><input id="pl" value="12"><span>L</span></div>
        <div><input id="pw" value="12"><span>W</span></div>
        <div><input id="ph" value="12"><span>H</span></div>
        <button id="preset" type="button">Apply Custom Package Size</button>
        <button id="save" type="button">Save</button>
      </div>
      <button type="button">Add Package</button>
      <button type="button">Save Packages</button>
    </div>
  `);
  const $ = (id) => document.getElementById(id);
  let originalClicks = 0;
  let presetClicks = 0;
  let lengthWrites = 0;
  $("pkg").addEventListener("click", () => { originalClicks += 1; });
  $("preset").addEventListener("click", () => { presetClicks += 1; });
  $("edit1").addEventListener("click", () => { throw new Error("closed package was opened"); });
  $("pl").addEventListener("input", () => {
    lengthWrites += 1;
    if (lengthWrites === 1) $("pl").value = "12";
  });
  const result = await applyBox(document, { name: "60x8x3", l: 60, w: 8, h: 3 }, { setService: false });
  assert.equal(originalClicks, 0);
  assert.equal(presetClicks, 0);
  assert.deepEqual([$("pl").value, $("pw").value, $("ph").value], ["60", "8", "3"]);
  assert.deepEqual([$("ol").value, $("ow").value, $("oh").value], ["10", "7", "5"]);
  assert.deepEqual([$("lb").value, $("oz").value], ["0", "6.4"]);
  assert.equal($("pkg").textContent.trim(), "10x7x5");
  assert.equal(result.verified, true);
});

test("an open added package keeps width and height when a stale size snapshot clobbers them", async () => {
  const document = doc(`
    <div>
      <div aria-label="Package"><button id="pkg" type="button"><div>10x7x5</div></button></div>
      <div>Size</div>
      <input id="ol" aria-label="length input" value="10">
      <input id="ow" aria-label="width input" value="7">
      <input id="oh" aria-label="height input" value="5">
    </div>
    <div id="dialog">
      <div>Package Configuration</div>
      <div><span>Package 1</span><button type="button">Edit</button></div>
      <div id="editor">
        <div>Package 2</div>
        <div>Size</div>
        <input id="lb" aria-label="weight pounds" value="15"><span>(lb)</span>
        <input id="oz" aria-label="weight ounces" value="11.9999"><span>(oz)</span>
        <div><input id="pl" value="0"><span>L</span></div>
        <div><input id="pw" value="0"><span>W</span></div>
        <div><input id="ph" value="0"><span>H</span></div>
        <button id="save" type="button">Save</button>
      </div>
      <button type="button">Add Package</button>
      <button type="button">Save Packages</button>
    </div>
  `);
  const $ = (id) => document.getElementById(id);
  const fields = { L: $("pl"), W: $("pw"), H: $("ph") };
  let stale = { L: "0", W: "0", H: "0" };
  let pending = null;
  const paint = (next) => {
    for (const side of ["L", "W", "H"]) fields[side].value = next[side];
  };
  const flush = () => {
    if (!pending) return;
    stale = pending;
    pending = null;
    paint(stale);
  };
  for (const key of ["L", "W", "H"]) {
    fields[key].addEventListener("input", () => {
      pending = { ...stale, [key]: fields[key].value };
      queueMicrotask(flush);
    });
  }
  const result = await applyBox(document, ruleBox("24x12x6"), { setService: false });
  assert.deepEqual([fields.L.value, fields.W.value, fields.H.value], ["24", "12", "6"]);
  assert.deepEqual([$("ol").value, $("ow").value, $("oh").value], ["10", "7", "5"]);
  assert.deepEqual([$("lb").value, $("oz").value], ["15", "11.9999"]);
  assert.equal($("pkg").textContent.trim(), "10x7x5");
  assert.equal(result.verified, true);
});

test("an added package gets the size, and the original package stays", async () => {
  const document = doc(`
    <div>
      <div aria-label="Package"><button id="pkg" type="button"><div>10x7x5</div></button></div>
      <div>Size</div>
      <input id="ol" aria-label="length input" value="10">
      <input id="ow" aria-label="width input" value="7">
      <input id="oh" aria-label="height input" value="5">
    </div>
    <div id="dialog">
      <div>Package Configuration</div>
      <div><span>Package 1</span><button type="button">Edit</button></div>
      <div id="card2">
        <span>Package 2</span>
        <button id="edit2" type="button">Edit</button>
        <div id="editor" hidden>
          <div>Package 2</div>
          <div>Size</div>
          <div><input id="pl" value="0"><span>L</span></div>
          <div><input id="pw" value="0"><span>W</span></div>
          <div><input id="ph" value="0"><span>H</span></div>
          <button id="save" type="button">Save</button>
        </div>
      </div>
      <button type="button">Add Package</button>
      <button type="button">Save Packages</button>
    </div>
  `);
  const $ = (id) => document.getElementById(id);
  let originalClicks = 0;
  let saved = 0;
  $("pkg").addEventListener("click", () => { originalClicks += 1; });
  $("edit2").addEventListener("click", () => { $("editor").hidden = false; });
  $("save").addEventListener("click", () => { saved += 1; });
  const result = await applyBox(document, ruleBox("12x12x6"), { setService: false });
  assert.equal(originalClicks, 0);
  assert.equal(saved, 1);
  assert.deepEqual([$("pl").value, $("pw").value, $("ph").value], ["12", "12", "6"]);
  assert.deepEqual([$("ol").value, $("ow").value, $("oh").value], ["10", "7", "5"]);
  assert.equal($("pkg").textContent.trim(), "10x7x5");
  assert.equal(result.verified, true);
});

test("ShipStation: a missing weight does not change the service", async () => {
  const { document, $ } = sidebarWithService({ requested: "Best Way", weight: false, service: "Best Way" });
  const result = await applyBox(document, ruleBox("12x12x6"));
  assert.equal(result.verified, true);
  assert.equal(result.service.needsWeight, true);
  assert.equal(result.service.wanted, "");
  assert.equal($("svc").textContent.trim(), "Best Way");
});
