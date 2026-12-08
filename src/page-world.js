import { boxByName, formatSize, namesMatch } from "./boxes.js";
import { hostAllowed } from "./sites.js";
import {
  CMD_ATTR,
  RES_ATTR,
  applyBox,
  dimensionsMatch,
  fillDimensions,
  findSizeInputs,
  readPackageName,
} from "./fill.js";

const previousCleanup = globalThis.__BOXSIZES_CLEANUP__;
if (typeof previousCleanup === "function") previousCleanup();

if (!hostAllowed(location.hostname)) {
  globalThis.__BOXSIZES_CLEANUP__ = function cleanupSkipped() {};
} else {
  boot();
}

function debug(...args) {
  try {
    if (globalThis.localStorage?.getItem("boxsizesDebug") === "1") {
      console.log("[boxsizes]", ...args);
    }
  } catch (error) {
    // Storage can be blocked. Debugging is optional.
  }
}

function boot() {
  if (!document.documentElement) {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
    return;
  }
  let auto = false;
  let configured = false;
  let paused = false;
  let lastName = "";
  let armedName = "";
  let pendingTimer = 0;
  let retryTimer = 0;
  let chain = Promise.resolve();

  function reply(payload) {
    document.documentElement.setAttribute(RES_ATTR, JSON.stringify({ ...payload, t: Date.now() }));
  }

  function rememberPackage() {
    lastName = readPackageName(document);
    armedName = lastName;
  }

  async function runCommand(data) {
    if (!data || typeof data !== "object") return;
    if (data.type === "config") {
      auto = Boolean(data.autoFill);
      configured = true;
      debug("auto", auto);
      return;
    }
    if (data.type !== "apply") return;
    paused = true;
    window.clearTimeout(pendingTimer);
    try {
      const result = await applyBox(document, data.box, { focus: true });
      rememberPackage();
      debug("apply", data.box && data.box.name, result);
      reply({ type: "result", id: data.id, result });
    } catch (error) {
      debug(error);
      reply({ type: "result", id: data.id, result: { packageSet: false, dimsSet: false } });
    } finally {
      window.setTimeout(() => {
        paused = false;
      }, 700);
    }
  }

  function onCommand() {
    const raw = document.documentElement.getAttribute(CMD_ATTR);
    if (!raw) return;
    document.documentElement.removeAttribute(CMD_ATTR);
    let data;
    try {
      data = JSON.parse(raw);
    } catch (error) {
      return;
    }
    chain = chain.then(() => runCommand(data)).catch((error) => debug(error));
  }

  function applySeen(name) {
    if (paused || !auto) {
      armedName = "";
      return;
    }
    if (!namesMatch(readPackageName(document), name)) {
      armedName = "";
      return;
    }
    const box = boxByName(name);
    if (!box) {
      lastName = name;
      armedName = name;
      return;
    }
    if (dimensionsMatch(document, box)) {
      lastName = name;
      armedName = name;
      return;
    }
    const size = findSizeInputs(document);
    if (!size.L || !size.W || !size.H) {
      armedName = "";
      return;
    }
    const wrote = fillDimensions(document, box, { focus: false });
    if (!wrote) {
      armedName = "";
      return;
    }
    lastName = name;
    armedName = name;
    reply({ type: "auto", name: box.name, size: formatSize(box), mismatch: Boolean(box.mismatch) });
    reinforce(name, box);
  }

  function reinforce(name, box) {
    window.clearTimeout(retryTimer);
    let passes = 2;
    const again = () => {
      if (passes <= 0) return;
      passes -= 1;
      retryTimer = window.setTimeout(() => {
        if (!paused && auto && namesMatch(readPackageName(document), name) && !dimensionsMatch(document, box)) {
          fillDimensions(document, box, { focus: false });
        }
        again();
      }, 450);
    };
    again();
  }

  function tick() {
    if (!configured || !auto || paused) return;
    const name = readPackageName(document);
    if (!name || namesMatch(name, lastName) || namesMatch(name, armedName)) return;
    armedName = name;
    window.clearTimeout(pendingTimer);
    pendingTimer = window.setTimeout(() => applySeen(name), 250);
  }

  const observer = new MutationObserver(onCommand);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: [CMD_ATTR] });
  const interval = window.setInterval(tick, 500);
  document.documentElement.setAttribute("data-boxsizes-page", "1");
  onCommand();

  globalThis.__BOXSIZES_CLEANUP__ = function cleanupBoxSizes() {
    observer.disconnect();
    window.clearInterval(interval);
    window.clearTimeout(pendingTimer);
    window.clearTimeout(retryTimer);
    document.documentElement.removeAttribute("data-boxsizes-page");
  };
}
