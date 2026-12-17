/**
 * Page layout of a flipbook.
 *
 * In "double" mode the cover sits alone on the right, like a closed book, and
 * every following pair of pages forms a spread. In "single" mode each page is
 * its own spread. A spread is always [left, right]; a missing side is null.
 */
export function buildSpreads(pageCount, mode) {
  if (pageCount <= 0) return [];
  if (mode === "single") return Array.from({ length: pageCount }, (_, index) => [null, index]);
  const spreads = [[null, 0]];
  for (let left = 1; left < pageCount; left += 2) {
    spreads.push([left, left + 1 < pageCount ? left + 1 : null]);
  }
  return spreads;
}

export function spreadOfPage(spreads, pageIndex) {
  const found = spreads.findIndex(([left, right]) => left === pageIndex || right === pageIndex);
  return found === -1 ? 0 : found;
}

/** The page a reader is "on" for a spread: the left page when there is one. */
export function leadingPage(spread) {
  if (!spread) return 0;
  return spread[0] ?? spread[1] ?? 0;
}

/**
 * What to draw while turning from spread `from` to spread `to`.
 *
 * `under` is what stays still underneath (the destination already revealed on
 * the side the leaf uncovers), and `leaf` is the sheet that rotates: its front
 * is the page leaving, its back is the page arriving.
 */
export function turnPlan(spreads, from, to, mode) {
  const current = spreads[from];
  const target = spreads[to];
  if (!current || !target || from === to) return null;
  const forward = to > from;
  if (mode === "single") {
    return forward
      ? { forward, under: [null, target[1]], leaf: { side: "right", front: current[1], back: null } }
      : { forward, under: [null, current[1]], leaf: { side: "right", front: target[1], back: null, reverse: true } };
  }
  return forward
    ? { forward, under: [current[0], target[1]], leaf: { side: "right", front: current[1], back: target[0] } }
    : { forward, under: [target[0], current[1]], leaf: { side: "left", front: current[0], back: target[1] } };
}

/** Horizontal offset (in page widths) that centres a half-empty spread. */
export function spreadShift(spread, mode) {
  if (mode === "single" || !spread) return 0;
  if (spread[0] === null && spread[1] !== null) return -0.5;
  if (spread[1] === null && spread[0] !== null) return 0.5;
  return 0;
}

/** Below this page width (phones, narrow windows) two pages would be unreadable. */
export const MIN_DOUBLE_PAGE_WIDTH = 280;

/**
 * An open book always shows two pages side by side; only on narrow screens,
 * where each page would get too small, it falls back to one page at a time.
 */
export function chooseMode(stageWidth, stageHeight, ratio = Math.SQRT2) {
  return fitPage(stageWidth, stageHeight, "double", ratio).width >= MIN_DOUBLE_PAGE_WIDTH ? "double" : "single";
}

/** Largest page size whose spread fits the stage, keeping the paper ratio. */
export function fitPage(stageWidth, stageHeight, mode, ratio = Math.SQRT2) {
  const columns = mode === "single" ? 1 : 2;
  const byWidth = stageWidth / columns;
  const byHeight = stageHeight / ratio;
  const width = Math.max(120, Math.floor(Math.min(byWidth, byHeight)));
  return { width, height: Math.round(width * ratio) };
}
