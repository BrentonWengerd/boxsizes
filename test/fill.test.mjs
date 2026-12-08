import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { BOXES, boxByName, boxByShortcut, namesMatch, shortcutFromEvent } from "../src/boxes.js";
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

test("saved list has 28 boxes and unique shortcuts", () => {
  assert.equal(BOXES.length, 28);
  assert.equal(new Set(BOXES.map((box) => box.shortcut)).size, 28);
  assert.deepEqual(
    BOXES.filter((box) => box.mismatch).map((box) => box.name),
    ["12x17x12", "60x4x4"],
  );
  assert.equal(boxByShortcut("Ctrl+7").l, 22);
  assert.equal(boxByShortcut("Ctrl+M").l, 61);
  assert.equal(boxByShortcut("Ctrl+M").w, 4.15);
  assert.equal(boxByName("12 x 17 x 12").h, 12);
});

test("shortcuts are Control plus one character, without Command", () => {
  assert.equal(shortcutFromEvent({ key: "4", ctrlKey: true }), "Ctrl+4");
  assert.equal(shortcutFromEvent({ key: "a", ctrlKey: true }), "Ctrl+A");
  assert.equal(shortcutFromEvent({ key: "c", ctrlKey: true, metaKey: true }), "");
  assert.equal(shortcutFromEvent({ key: "c", ctrlKey: true, shiftKey: true }), "");
  assert.equal(shortcutFromEvent({ key: "Control", ctrlKey: true }), "");
});

test("sites are an exact host list, with optional wildcard entries", () => {
  const rules = ["ship4.shipstation.com", "*.example.com"];
  assert.equal(hostMatches("ship4.shipstation.com", rules), true);
  assert.equal(hostMatches("ship.shipstation.com", rules), false);
  assert.equal(hostMatches("www.example.com", rules), true);
  assert.equal(hostMatches("example.com", rules), true);
  assert.equal(hostMatches("notexample.com", rules), false);
  assert.equal(namesMatch("10x7x5", "10 x 7 x 5"), true);
});

test("fills saved inches, including a name that does not match", async () => {
  const document = shipment();
  const box = boxByName("12x17x12");
  document.getElementById("pkg").textContent = "12x17x12";
  const result = await applyBox(document, box);
  assert.equal(result.dimsSet, true);
  assert.equal(result.packageSet, true);
  assert.equal(document.getElementById("l").value, "22");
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
        const sizes = { "10x7x5": [10, 7, 5], "12x12x6": [12, 12, 6], "12x17x12": [22, 17, 12] };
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
  const result = await applyBox(document, boxByName("12x12x6"));
  assert.equal(arrowClicks(), 0);
  assert.equal(readPackageName(document), "12x12x6");
  assert.deepEqual([$("l").value, $("w").value, $("h").value], ["12", "12", "6"]);
  assert.equal(result.packageSet, true);
  assert.equal(result.verified, true);
});

test("ShipStation: a box whose name differs still gets its saved inches", async () => {
  const { document, $ } = shipStationSidebar();
  const result = await applyBox(document, boxByName("12x17x12"));
  assert.deepEqual([$("l").value, $("w").value, $("h").value], ["22", "17", "12"]);
  assert.equal(result.verified, true);
});

test("ShipStation: reports a problem when the package cannot be picked", async () => {
  const { document } = shipStationSidebar();
  const result = await applyBox(document, boxByName("Earth Mat Box"));
  assert.equal(result.packageSet, false);
  assert.equal(result.verified, false);
  assert.equal(result.packageName, "10x7x5");
});
