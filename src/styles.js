export const WIDGET_CSS = `
  :host {
    font-family: "Avenir Next", "Segoe UI", sans-serif;
    color: #241c14;
    font-size: 14px;
    line-height: 1.35;
  }
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  button, input { font: inherit; color: inherit; }
  .bs-wrap { display: contents; }
  .bs-launcher {
    position: fixed;
    top: 8px;
    right: 14px;
    z-index: 2;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    border: 0;
    background: #1f6a45;
    color: #fff;
    border-radius: 999px;
    padding: 10px 16px 10px 12px;
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0.01em;
    cursor: pointer;
    pointer-events: auto;
    box-shadow: 0 8px 22px rgba(36, 28, 20, 0.28);
  }
  .bs-launcher:focus-visible,
  .bs-hide:focus-visible,
  .bs-auto:focus-visible,
  .bs-card:focus-visible,
  .bs-search:focus-visible {
    outline: 2px solid #1f6a45;
    outline-offset: 2px;
  }
  .bs-mark {
    width: 18px;
    height: 18px;
    border-radius: 4px;
    background: #fbf7f1;
    box-shadow: inset 0 0 0 2px #1f6a45, inset 0 -6px 0 #d7efe2;
  }
  .bs-dot {
    width: 9px;
    height: 9px;
    border-radius: 99px;
    background: #f0c36a;
  }
  .bs-dot.ready { background: #e9fff3; }
  .bs-panel {
    position: fixed;
    left: 12px;
    top: 68px;
    z-index: 1;
    width: 520px;
    height: 640px;
    pointer-events: auto;
    background: #fbf7f1;
    border: 1px solid #e4d8c6;
    border-radius: 16px;
    box-shadow: 0 18px 44px rgba(36, 28, 20, 0.18);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .bs-header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 12px 8px;
    cursor: grab;
    user-select: none;
    touch-action: none;
  }
  .bs-header:active { cursor: grabbing; }
  .bs-header button,
  .bs-header input { cursor: pointer; touch-action: auto; }
  .bs-title {
    font-weight: 700;
    font-size: 18px;
    margin-right: auto;
  }
  .bs-auto, .bs-hide {
    border: 1px solid #d9cfc0;
    background: #fffdf9;
    color: #5c5146;
    border-radius: 999px;
    padding: 4px 10px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }
  .bs-auto[aria-pressed="true"] {
    background: #1f6a45;
    border-color: #1f6a45;
    color: #fff;
  }
  .bs-search {
    margin: 0 12px 8px;
    border: 1px solid #e0d5c4;
    background: #fff;
    border-radius: 10px;
    padding: 8px 10px;
  }
  .bs-status, .bs-foot {
    margin: 0;
    padding: 0 12px 8px;
    color: #6e6256;
    font-size: 12px;
  }
  .bs-list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
    grid-auto-rows: max-content;
    align-content: start;
    flex: 1;
    min-height: 0;
    gap: 8px;
    overflow: auto;
    padding: 0 12px 12px;
    overscroll-behavior: contain;
  }
  .bs-card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
    text-align: left;
    min-height: 64px;
    padding: 8px;
    border-radius: 12px;
    border: 1px solid #e6dccb;
    background: #fffdf9;
    cursor: pointer;
  }
  .bs-card:hover { border-color: #1f6a45; }
  .bs-card.bs-on {
    border-color: #1f6a45;
    box-shadow: inset 0 0 0 1px #1f6a45;
  }
  .bs-card.bs-warn { background: #fbf1dc; border-color: #e4c48a; }
  .bs-card-top, .bs-name, .bs-dims, .bs-flag {
    display: flex;
    width: 100%;
  }
  .bs-card-top { align-items: flex-start; justify-content: space-between; gap: 6px; }
  .bs-name {
    font-weight: 700;
    font-size: 13px;
    word-break: break-word;
  }
  .bs-dims {
    font-family: ui-monospace, "SF Mono", Menlo, monospace;
    font-size: 12px;
    color: #3d463c;
  }
  .bs-flag {
    color: #8d5b12;
    font-size: 11px;
    font-weight: 600;
  }
  kbd {
    flex: none;
    font-family: ui-monospace, "SF Mono", Menlo, monospace;
    font-size: 10px;
    border: 1px solid #e0d5c4;
    background: #f6f1e8;
    border-radius: 5px;
    padding: 2px 4px;
    color: #5c5146;
  }
  .bs-empty {
    grid-column: 1 / -1;
    margin: 8px 0 16px;
    color: #6e6256;
  }
  .bs-toast {
    position: fixed;
    left: 12px;
    bottom: 16px;
    z-index: 2;
    pointer-events: auto;
    max-width: 420px;
    background: #241c14;
    color: #fbf7f1;
    border-radius: 10px;
    padding: 8px 10px;
    font-size: 13px;
    box-shadow: 0 8px 20px rgba(36, 28, 20, 0.2);
  }
  .bs-toast.bs-toast-warn {
    background: #8a2a12;
    font-weight: 600;
  }
  .bs-foot { padding-bottom: 12px; }
  .bs-resize {
    position: absolute;
    touch-action: none;
    z-index: 3;
  }
  .bs-resize-x {
    top: 0;
    right: 0;
    width: 14px;
    height: 100%;
    cursor: ew-resize;
  }
  .bs-resize-x::after {
    content: "";
    position: absolute;
    top: 50%;
    right: 4px;
    width: 4px;
    height: 36px;
    margin-top: -18px;
    border-radius: 3px;
    background: #c9bba8;
  }
  .bs-resize-y {
    left: 0;
    bottom: 0;
    width: calc(100% - 14px);
    height: 14px;
    cursor: ns-resize;
  }
  .bs-resize-y::after {
    content: "";
    position: absolute;
    left: 50%;
    bottom: 4px;
    width: 36px;
    height: 4px;
    margin-left: -18px;
    border-radius: 3px;
    background: #c9bba8;
  }
  @media (prefers-reduced-motion: reduce) {
    .bs-panel { animation: none; }
  }
`;
