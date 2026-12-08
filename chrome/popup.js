/* Built from src/popup.js. Run npm run build after editing src. */
(() => {
  // src/boxes.js
  function box(name, l, w, h, shortcut, mismatch = false) {
    return { name, l, w, h, shortcut, mismatch };
  }
  var BOXES = [
    box("#0 Mailer", 6, 10, 1, "Ctrl+1"),
    box("#2 Mailer", 8.5, 12, 2, "Ctrl+2"),
    box("#5 Mailer", 10.5, 16, 3, "Ctrl+3"),
    box("10x7x5", 10, 7, 5, "Ctrl+4"),
    box("12x12x6", 12, 12, 6, "Ctrl+5"),
    box("12x12x12", 12, 12, 12, "Ctrl+6"),
    box("12x17x12", 22, 17, 12, "Ctrl+7", true),
    box("15x15x15", 15, 15, 15, "Ctrl+8"),
    box("15x15x21", 15, 15, 21, "Ctrl+9"),
    box("20x20x20", 20, 20, 20, "Ctrl+0"),
    box("24x6x6", 24, 6, 6, "Ctrl+A"),
    box("24x12x6", 24, 12, 6, "Ctrl+B"),
    box("26x12x10", 26, 12, 10, "Ctrl+C"),
    box("28x12x10", 28, 12, 10, "Ctrl+D"),
    box("28x19x7", 28, 19, 7, "Ctrl+E"),
    box("28x20x10", 28, 20, 10, "Ctrl+F"),
    box("38x8x8", 38, 8, 8, "Ctrl+G"),
    box("42x16x8", 42, 16, 8, "Ctrl+H"),
    box("48x8x3", 48, 8, 3, "Ctrl+I"),
    box("49x8x8", 49, 8, 8, "Ctrl+J"),
    box("49x12x12", 49, 12, 12, "Ctrl+K"),
    box("49x16x8", 49, 16, 8, "Ctrl+L"),
    box("60x4x4", 61, 4.15, 4.15, "Ctrl+M", true),
    box("60x8x3", 60, 8, 3, "Ctrl+N"),
    box("60x10x5", 60, 10, 5, "Ctrl+O"),
    box("60x10x10", 60, 10, 10, "Ctrl+Q"),
    box("Earth Mat Box", 95, 12, 12, "Ctrl+R"),
    box("Row Cover Hoop Box", 34, 30, 4, "Ctrl+S")
  ];

  // src/sites.js
  var SITES = [
    "ship4.shipstation.com"
  ];

  // src/popup.js
  document.querySelector("#count").textContent = String(BOXES.length);
  var sites = document.querySelector("#sites");
  for (const site of SITES) {
    const item = document.createElement("li");
    item.textContent = site;
    sites.append(item);
  }
})();
