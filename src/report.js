import { formatSize } from "./boxes.js";
import { shortService } from "./ship-rules.js";

export function withService(base, svc) {
  if (!svc || base.startsWith("⚠")) return base;
  if (svc.needsWeight) return `⚠ ${base}. Enter the weight, then pick the box again.`;
  if (!svc.wanted) return base;
  if (!svc.set) return `⚠ ${base}, but couldn't set ${shortService(svc.wanted)}. Pick it in Service.`;
  return `${base} · ${shortService(svc.wanted)}`;
}

export function describeFill(box, result) {
  const size = formatSize(box);
  if (!result || (!result.dimsSet && !result.packageSet)) {
    return "Couldn't find the package size fields. Open an order, then try again.";
  }
  if (result.verified === false && !result.stale) {
    const got = result.got || {};
    const shown = [got.L, got.W, got.H].map((v) => (v === null || v === undefined ? "?" : v)).join(" × ");
    const pkg = result.packageName || "not set";
    return `⚠ Check this order: package is “${pkg}”, size is ${shown}. Expected ${box.name} at ${size}.`;
  }
  let base = `Set package to ${box.name}`;
  if (result.dimsSet && result.packageSet) base = `Applied ${box.name}`;
  else if (result.dimsSet) base = `Filled size ${size}`;
  return withService(base, result.service);
}
