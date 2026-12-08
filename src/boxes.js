/**
 * Saved box sizes for the widget.
 * Keep this list in sync with s.mapper.md.
 * l, w, and h are the saved inches. Two names do not match those inches.
 */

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

function box(name, l, w, h, shortcut, mismatch = false) {
  return { name, l, w, h, shortcut, mismatch };
}

export const BOXES = [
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
  box("Row Cover Hoop Box", 34, 30, 4, "Ctrl+S"),
];

export function boxByShortcut(shortcut) {
  return BOXES.find((item) => item.shortcut === shortcut) || null;
}

export function boxByName(name) {
  return BOXES.find((item) => namesMatch(item.name, name)) || null;
}

export function shortcutFromEvent(event) {
  if (!event || event.repeat) return "";
  if (!event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return "";
  const key = event.key;
  if (!key || key === "Control" || key.length !== 1) return "";
  return `Ctrl+${key.toUpperCase()}`;
}
