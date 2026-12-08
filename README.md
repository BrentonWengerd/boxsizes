# Box Sizes

Chrome extension that fills ShipStation package dimensions from Berlin Seeds' saved box list.

On [ship4.shipstation.com](https://ship4.shipstation.com/), a **Boxes** button opens cards for each saved box. Click a card, or press its Control shortcut, and length, width, and height are filled with the saved size. With Auto on, choosing a package whose name matches a saved box fills that size too.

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
