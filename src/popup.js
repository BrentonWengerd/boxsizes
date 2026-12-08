import { BOXES } from "./src/boxes.js";
import { SITES } from "./src/sites.js";

document.querySelector("#count").textContent = String(BOXES.length);
const sites = document.querySelector("#sites");
for (const site of SITES) {
  const item = document.createElement("li");
  item.textContent = site;
  sites.append(item);
}
