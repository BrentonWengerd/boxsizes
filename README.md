# Box Sizes

Fills ShipStation package dimensions from the package types on the account. Chrome and Firefox are packaged separately.

On [ship4.shipstation.com](https://ship4.shipstation.com/), a **Boxes** button opens a card for each package type. Click a card, or press its preset hotkey, and the widget picks that box in ShipStation's Package list, fills length, width, and height with that package type's inches, then reads the form back. If the package or any size didn't stick, a red message says what the order shows so staff can fix it before printing.

With Auto on, picking a package yourself in ShipStation's own Package list also fills that package type's inches. Opening or switching orders never changes an order's size.

## Service

Picking a box also sets the service, from `src/ship-rules.js`, using the 2025–2026 practice. This runs when the order’s requested ship via is **Best Way** or **US Mail**. US Mail comes in as Priority Mail, then follows the box. First Class, Media, Next Day, 2nd Day, pickup, and 3rd party stay as they are. The label is chosen on the account **UPS . 01**. An account named “Do not USE” is never picked.

| Box and weight | Service |
|---|---|
| #0, #2, #5 Mailer | left on USPS |
| Under 1 lb | left on USPS |
| Weight missing | not changed; the widget asks for the weight |
| Fits in 12 × 12 × 12, 1–9 lb | UPS Ground Saver (SurePost) |
| Fits in 12 × 12 × 12, 10–15 lb | UPS Ground |
| 15×15×15 up to 14 lb | SurePost |
| 24×12×6 up to 9 lb | SurePost |
| 16 lb and up, and any larger box | UPS Ground |

`src/` is the widget: the catalog reader, the fill, and the panel. It is not an installable package. `assets/` is the popup and icons. Each browser gets its own manifest and its own output.

## Chrome

Chrome is a zip you copy. `npm run build:chrome` runs `node scripts/build.mjs chrome` and writes `dist/boxsizes-chrome-<version>.zip`. `npm run build` writes that zip and the `firefox/` folder together. A push to `main` also attaches the zip to a release named `chrome-v<version>`.

1. Copy the zip and unzip it.
2. Open `chrome://extensions`.
3. Turn on **Developer mode**.
4. Choose **Load unpacked** and select the unzipped folder.
5. Open an order on https://ship4.shipstation.com/ and refresh the page.

After a code change, bump `version` in `chrome/manifest.json`, run `npm run build:chrome`, and copy the new zip. On a machine that already has it loaded, click **Reload** on the extension and refresh ShipStation.

## Firefox

Firefox updates itself from GitHub. It does not use the Chrome zip. Loading `firefox/` from `about:debugging` is temporary and does not check for updates.

1. Install the signed file from the [GitHub releases](https://github.com/BrentonWengerd/boxsizes/releases).
2. The installed copy reads `update_url` in `firefox/manifest.json`.

That URL is:

`https://raw.githubusercontent.com/BrentonWengerd/boxsizes/main/firefox/updates.json`

Firefox checks `updates.json` about every 24 hours, and when someone chooses **Check for Updates** on `about:addons`. Each entry has the version, the release download URL, and the SHA-256 of the signed `.xpi`. The add-on id is the `id` in `firefox/manifest.json`.

A push to `main` signs `firefox/` with Mozilla, uploads `boxsizes-<version>.xpi` to a release named `firefox-v<version>`, and commits the new hash into `updates.json`. Bump `version` in `firefox/manifest.json` before that push. Mozilla will not sign the same version twice.

The repository is public, so Firefox can read that file. Put `AMO_JWT_ISSUER` and `AMO_JWT_SECRET` in GitHub under Settings, Secrets and variables, Actions:

https://github.com/BrentonWengerd/boxsizes/settings/secrets/actions

Create them from the [AMO API credentials](https://addons.mozilla.org/developers/addon/api/key/) page. Do not put them in a file in this repo. To sign from this machine instead, run `bash scripts/release.sh`. It asks for those two values, builds `dist/`, signs the Firefox package, and publishes both GitHub releases.

## Add a site

Put the hostname in the `SITES` array in `src/sites.js`. A `*.shipstation.com` host only needs that line. For any other domain, also add `"*://that.host/*"` to `matches` and `host_permissions` in `chrome/manifest.json` and `firefox/manifest.json`.

## Change a box

Add or edit the package type in ShipStation. The name and the inches come from that package type. A preset with the same name supplies the hotkey. The Manage Presets dialog shows Name, Hotkey, and Actions. A package type with no preset still appears, with no shortcut. The widget reads these when Configure Shipment is open. No extension edit is required.

This folder is its own git repo: https://github.com/BrentonWengerd/boxsizes. It is not part of the ship connector repo.
