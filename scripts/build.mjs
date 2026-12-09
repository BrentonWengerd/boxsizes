import { spawnSync } from "node:child_process";
import { build } from "esbuild";
import { cpSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const asked = process.argv[2];
const targets = asked === "chrome" || asked === "firefox" ? [asked] : ["chrome", "firefox"];

const bundles = [
  ["src/page-world.js", "page-world.js"],
  ["src/content.js", "content.js"],
  ["src/popup.js", "popup.js"],
  ["src/background.js", "background.js"],
  ["src/panel.js", "panel.js"],
];

function readManifest(dir) {
  return JSON.parse(readFileSync(join(root, dir, "manifest.json"), "utf8"));
}

function copyAssets(dir) {
  cpSync(join(root, "assets", "popup.html"), join(root, dir, "popup.html"));
  cpSync(join(root, "assets", "popup.css"), join(root, dir, "popup.css"));
  cpSync(join(root, "assets", "panel.html"), join(root, dir, "panel.html"));
  mkdirSync(join(root, dir, "icons"), { recursive: true });
  cpSync(join(root, "assets", "icons"), join(root, dir, "icons"), { recursive: true });
}

async function emit(dir) {
  copyAssets(dir);
  for (const [entry, outfile] of bundles) {
    await build({
      absWorkingDir: root,
      entryPoints: [entry],
      bundle: true,
      format: "iife",
      target: dir === "firefox" ? ["firefox128"] : ["chrome120"],
      outfile: join(root, dir, outfile),
      banner: {
        js: `/* Built from ${entry}. Run npm run build after editing src. */`,
      },
    });
  }
}

function zipChrome(version) {
  const dist = join(root, "dist");
  mkdirSync(dist, { recursive: true });
  const out = join(dist, `boxsizes-chrome-${version}.zip`);
  rmSync(out, { force: true });
  const result = spawnSync(
    "zip",
    ["-r", "-X", out, "manifest.json", "background.js", "page-world.js", "content.js", "popup.js", "popup.html", "popup.css", "panel.js", "panel.html", "icons"],
    { cwd: join(root, "chrome"), stdio: "inherit" },
  );
  if (result.status !== 0) throw new Error("Could not zip the Chrome extension.");
  console.log(out);
}

for (const dir of targets) {
  await emit(dir);
  const version = readManifest(dir).version;
  console.log(`Built ${dir} ${version}.`);
  if (dir === "chrome") zipChrome(version);
}
