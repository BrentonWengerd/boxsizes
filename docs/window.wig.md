Own window opens the box list by itself. It does not move the ShipStation tab.

The gear stores `windowMode` in `chrome.storage.local`. "On this page" (`page`) keeps the panel on the order. "Own window" (`popup`) hides that panel and opens `panel.html` in a new popup window, about 520 by 640. The Boxes button stays on the order and focuses that window if it is already open.

`windows.create` gets the extension page URL, `type: "popup"`, and the size. It does not get the ShipStation `tabId`. Firefox still shows its slim read-only URL bar on popup windows.

A click, shortcut, or Auto in that window messages the background. The background forwards it to the ShipStation tab that asked for the window, or the active ship4.shipstation.com tab, and that tab runs the usual fill.
