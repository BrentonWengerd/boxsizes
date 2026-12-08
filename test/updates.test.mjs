import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const chrome = JSON.parse(readFileSync(new URL("../chrome/manifest.json", import.meta.url), "utf8"));
const firefox = JSON.parse(readFileSync(new URL("../firefox/manifest.json", import.meta.url), "utf8"));
const updates = JSON.parse(readFileSync(new URL("../firefox/updates.json", import.meta.url), "utf8"));

test("Chrome and Firefox are separate packages", () => {
  assert.equal(chrome.manifest_version, 3);
  assert.equal(firefox.manifest_version, 3);
  assert.equal(chrome.browser_specific_settings, undefined);
  assert.match(chrome.version, /^\d+\.\d+\.\d+$/);
  assert.match(firefox.version, /^\d+\.\d+\.\d+$/);
});

test("Firefox checks the GitHub update manifest for this extension id", () => {
  const gecko = firefox.browser_specific_settings.gecko;
  assert.equal(gecko.id, "boxsizes@berlinseeds.com");
  assert.equal(
    gecko.update_url,
    "https://raw.githubusercontent.com/BrentonWengerd/boxsizes/main/firefox/updates.json",
  );
  assert.ok(Array.isArray(updates.addons[gecko.id].updates));
  assert.deepEqual(gecko.data_collection_permissions.required, ["none"]);
});
