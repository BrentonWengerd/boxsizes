/**
 * Which service a box gets, from labels bought in 2025 and 2026.
 * Light mail stays USPS. Mid-weight parcels go SurePost. Heavy shipments go UPS Ground.
 *
 * Best Way and US Mail are changed. US Mail arrives as Priority Mail, then
 * follows the box. First Class, Media, Next Day, 2nd Day, pickup, and 3rd party stay.
 */
import { namesMatch } from "./boxes.js";

export const UPS_ACCOUNT = "UPS . 01";

export const SERVICE = {
  ground: "UPS® Ground",
  saver: "UPS Ground Saver® 1 lb or Greater",
};

export const KEEP_SERVICE = ["#0 Mailer", "#2 Mailer", "#5 Mailer"];

// SurePost at or under this weight. UPS Ground above it.
export const WEIGHT_SPLIT = {
  "15x15x15": 14,
  "24x12x6": 9,
};

const SUREPOST_MAX_LB = 9;
const GROUND_MIN_LB = 16;

function sides(box) {
  return [Number(box.l), Number(box.w), Number(box.h)].sort((a, b) => b - a);
}

export function fitsInCube(box, edge = 12) {
  return sides(box).every((side) => Number.isFinite(side) && side <= edge + 1e-9);
}

const CHANGE_REQUESTED = ["Best Way", "US Mail"];

export function requestedAllowed(requested) {
  const text = String(requested || "").trim();
  return CHANGE_REQUESTED.some((name) => namesMatch(name, text));
}

function round(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Decide the service for a box.
 * { service, reason } when a service should be selected.
 * { service: "", reason } when the current service should stay.
 * needsWeight is set when the weight is blank and a choice depends on it.
 */
export function serviceForBox(box, { weightLb = null, requested = "" } = {}) {
  if (!box) return { service: "", reason: "no box" };
  if (!requestedAllowed(requested)) {
    const text = String(requested || "").trim();
    return {
      service: "",
      reason: text ? `requested “${text}” keeps its service` : "requested ship via not found",
    };
  }
  if (KEEP_SERVICE.some((name) => namesMatch(name, box.name))) {
    return { service: "", reason: "mailer stays USPS" };
  }
  const weight = typeof weightLb === "number" && Number.isFinite(weightLb) ? weightLb : null;
  if (weight === null || weight <= 0) {
    return { service: "", needsWeight: true, reason: "enter the weight, then pick the box again" };
  }
  if (weight < 1) {
    return { service: "", reason: "under 1 lb stays USPS" };
  }
  if (weight >= GROUND_MIN_LB) {
    return { service: SERVICE.ground, reason: `${round(weight)} lb goes UPS Ground` };
  }
  const split = Object.entries(WEIGHT_SPLIT).find(([name]) => namesMatch(name, box.name));
  if (split) {
    const limit = split[1];
    return weight <= limit
      ? { service: SERVICE.saver, reason: `${box.name} at ${round(weight)} lb (SurePost up to ${limit} lb)` }
      : { service: SERVICE.ground, reason: `${box.name} at ${round(weight)} lb (over ${limit} lb)` };
  }
  if (fitsInCube(box)) {
    return weight <= SUREPOST_MAX_LB
      ? { service: SERVICE.saver, reason: "fits in 12 × 12 × 12, 1–9 lb" }
      : { service: SERVICE.ground, reason: "fits in 12 × 12 × 12, over 9 lb" };
  }
  return { service: SERVICE.ground, reason: "larger than 12 × 12 × 12" };
}

export function shortService(name) {
  if (namesMatch(name, SERVICE.ground)) return "UPS Ground";
  if (namesMatch(name, SERVICE.saver)) return "SurePost";
  return name;
}
