/**
 * Lookup helpers for the live catalog.
 * Names, inches, and hotkeys come from ShipStation. Nothing here is a saved list.
 */

let liveCatalog = [];

export function normalizeName(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/×/g, "x")
    .replace(/\s+/g, "")
    .trim();
}

export function namesMatch(a, b) {
  const left = String(a || "").trim().toLowerCase();
  const right = String(b || "").trim().toLowerCase();
  if (!left || !right) return false;
  if (left === right) return true;
  return normalizeName(left) === normalizeName(right);
}

export function formatSize(box) {
  return `${box.l} × ${box.w} × ${box.h}`;
}

function cleanBox(box) {
  if (!box || typeof box !== "object") return null;
  const name = String(box.name || "").replace(/\s+/g, " ").trim();
  const l = Number(box.l);
  const w = Number(box.w);
  const h = Number(box.h);
  if (!name || !Number.isFinite(l) || !Number.isFinite(w) || !Number.isFinite(h)) return null;
  return {
    name,
    l,
    w,
    h,
    shortcut: String(box.shortcut || "").replace(/\s+/g, " ").trim(),
  };
}

export function sanitizeCatalog(catalog) {
  if (!Array.isArray(catalog)) return [];
  return catalog.map(cleanBox).filter(Boolean);
}

export function setCatalog(catalog) {
  liveCatalog = sanitizeCatalog(catalog);
  return liveCatalog;
}

export function getCatalog() {
  return liveCatalog;
}

export function boxByName(name, catalog = liveCatalog) {
  const list = Array.isArray(catalog) ? catalog : liveCatalog;
  return list.find((item) => namesMatch(item.name, name)) || null;
}

const MODIFIERS = {
  cmd: "meta",
  command: "meta",
  meta: "meta",
  ctrl: "ctrl",
  control: "ctrl",
  alt: "alt",
  option: "alt",
  opt: "alt",
  shift: "shift",
};

// "Cmd + 5" is metaKey + 5. "Ctrl + 5" is ctrlKey + 5. The preset names the modifier.
export function parseHotkey(text) {
  const raw = String(text || "").trim();
  if (!raw) return null;
  const parts = raw.split(/\s*\+\s*/).map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2) return null;
  const parsed = { meta: false, ctrl: false, alt: false, shift: false, key: "" };
  const keyPart = parts[parts.length - 1];
  if (!keyPart || MODIFIERS[keyPart.toLowerCase()]) return null;
  for (const part of parts.slice(0, -1)) {
    const mod = MODIFIERS[part.toLowerCase()];
    if (!mod) return null;
    parsed[mod] = true;
  }
  if (!parsed.meta && !parsed.ctrl && !parsed.alt && !parsed.shift) return null;
  parsed.key = keyPart.length === 1 ? keyPart.toUpperCase() : keyPart;
  return parsed;
}

export function hotkeyMatchesEvent(hotkey, event) {
  if (!event || event.repeat) return false;
  const parsed = typeof hotkey === "string" || hotkey == null ? parseHotkey(hotkey) : hotkey;
  if (!parsed || !parsed.key) return false;
  if (Boolean(event.metaKey) !== Boolean(parsed.meta)) return false;
  if (Boolean(event.ctrlKey) !== Boolean(parsed.ctrl)) return false;
  if (Boolean(event.altKey) !== Boolean(parsed.alt)) return false;
  if (Boolean(event.shiftKey) !== Boolean(parsed.shift)) return false;
  const key = String(event.key || "");
  if (!key || key === "Control" || key === "Meta" || key === "Alt" || key === "Shift") return false;
  return key.toLowerCase() === String(parsed.key).toLowerCase();
}

export function boxByShortcut(event, catalog = liveCatalog) {
  const list = Array.isArray(catalog) ? catalog : liveCatalog;
  if (!event || typeof event !== "object") return null;
  return list.find((item) => item && item.shortcut && hotkeyMatchesEvent(item.shortcut, event)) || null;
}

export function ariaShortcut(text) {
  const parsed = parseHotkey(text);
  if (!parsed) return "";
  const mods = [];
  if (parsed.ctrl) mods.push("Control");
  if (parsed.meta) mods.push("Meta");
  if (parsed.alt) mods.push("Alt");
  if (parsed.shift) mods.push("Shift");
  mods.push(parsed.key.length === 1 ? parsed.key.toUpperCase() : parsed.key);
  return mods.join("+");
}
