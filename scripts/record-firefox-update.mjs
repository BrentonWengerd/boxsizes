// Point firefox/updates.json at a Mozilla-signed .xpi.
// Usage: node scripts/record-firefox-update.mjs path/to/signed.xpi
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const signedPath = process.argv[2];
if (!signedPath) {
  console.error("Pass the Mozilla-signed .xpi path.");
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(join(root, "firefox", "manifest.json"), "utf8"));
const gecko = manifest.browser_specific_settings.gecko;
const version = manifest.version;
const id = gecko.id;
const bytes = readFileSync(signedPath);
const hash = createHash("sha256").update(bytes).digest("hex");
const fileName = `boxsizes-${version}.xpi`;
const updateLink = `https://github.com/BrentonWengerd/boxsizes/releases/download/firefox-v${version}/${fileName}`;

const updatesPath = join(root, "firefox", "updates.json");
const updates = JSON.parse(readFileSync(updatesPath, "utf8"));
const list = updates.addons?.[id]?.updates || [];
const entry = {
  version,
  update_link: updateLink,
  update_hash: `sha256:${hash}`,
  applications: {
    gecko: { strict_min_version: gecko.strict_min_version || "128.0" },
  },
};
const without = list.filter((item) => item.version !== version);
without.push(entry);
updates.addons = { [id]: { updates: without } };
writeFileSync(updatesPath, `${JSON.stringify(updates, null, 2)}\n`);

const dist = join(root, "dist");
mkdirSync(dist, { recursive: true });
copyFileSync(signedPath, join(dist, fileName));
console.log(`${basename(signedPath)} -> ${fileName}`);
console.log(updateLink);
console.log(`sha256:${hash}`);
