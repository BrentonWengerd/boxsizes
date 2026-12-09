/* Built from src/popup.js. Run npm run build after editing src. */
(() => {
  // src/sites.js
  var SITES = [
    "ship4.shipstation.com"
  ];

  // src/popup.js
  var sites = document.querySelector("#sites");
  for (const site of SITES) {
    const item = document.createElement("li");
    item.textContent = site;
    sites.append(item);
  }
})();
