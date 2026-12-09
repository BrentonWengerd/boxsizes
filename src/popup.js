import { SITES } from "./sites.js";

const sites = document.querySelector("#sites");
for (const site of SITES) {
  const item = document.createElement("li");
  item.textContent = site;
  sites.append(item);
}
