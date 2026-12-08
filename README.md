# Box Sizes

Chrome extension that fills ShipStation package dimensions from Berlin Seeds' saved box list.

On [ship4.shipstation.com](https://ship4.shipstation.com/), a **Boxes** button opens cards for each saved box. Click a card, or press its Control shortcut, and the widget picks that box in ShipStation's Package list, fills length, width, and height with the saved size, then reads the form back. If the package or any size didn't stick, a red message says what the order shows so staff can fix it before printing.

With Auto on, picking a saved box yourself in ShipStation's own Package list also fills its saved size. Opening or switching orders never changes an order's size.

Two names do not match their saved size. The extension uses the saved inches:

- `12x17x12` is 22 × 17 × 12
- `60x4x4` is 61 × 4.15 × 4.15

## Load it in Chrome

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Choose **Load unpacked**.
4. Select this folder.
5. Open an order on https://ship4.shipstation.com/ and refresh the page.

After a code change, run `npm run build`, click **Reload** on this extension, then refresh ShipStation. Chrome runs the built files. The page filler cannot use `import` — that syntax is what produced “Cannot use import statement outside a module.”

## Add a site

Put the hostname in the `SITES` array in `src/sites.js`. A `*.shipstation.com` host only needs that line. For any other domain, also add `"*://that.host/*"` to `matches` and `host_permissions` in `manifest.json`.

## Change a box

Edit `src/boxes.js`. `s.mapper.md` is the same list, for reading.

This folder is its own git repo: https://github.com/BrentonWengerd/boxsizes. It is not part of the ship connector repo.
