export type Mode = "single" | "double";
export type Side = "left" | "right";
export type Spread = [left: number | null, right: number | null];

export interface Leaf {
  side: Side;
  front: number | null;
  back: number | null;
  reverse?: boolean;
}

export interface TurnPlan {
  forward: boolean;
  under: Spread;
  leaf: Leaf;
}

export interface PageSize {
  width: number;
  height: number;
}

export function buildSpreads(pageCount: number, mode: Mode): Spread[] {
  if (pageCount <= 0) return [];
  if (mode === "single") return Array.from({ length: pageCount }, (_, index) => [null, index]);
  const spreads: Spread[] = [[null, 0]];
  for (let left = 1; left < pageCount; left += 2) {
    spreads.push([left, left + 1 < pageCount ? left + 1 : null]);
  }
  return spreads;
}

export function spreadOfPage(spreads: Spread[], pageIndex: number): number {
  const found = spreads.findIndex(([left, right]) => left === pageIndex || right === pageIndex);
  return found === -1 ? 0 : found;
}

export function leadingPage(spread: Spread | undefined): number {
  if (!spread) return 0;
  return spread[0] ?? spread[1] ?? 0;
}

export function turnPlan(spreads: Spread[], from: number, to: number, mode: Mode): TurnPlan | null {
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

export function spreadShift(spread: Spread | undefined, mode: Mode): number {
  if (mode === "single" || !spread) return 0;
  if (spread[0] === null && spread[1] !== null) return -0.5;
  if (spread[1] === null && spread[0] !== null) return 0.5;
  return 0;
}

export const MIN_DOUBLE_PAGE_WIDTH = 280;

export function chooseMode(stageWidth: number, stageHeight: number, ratio = Math.SQRT2): Mode {
  return fitPage(stageWidth, stageHeight, "double", ratio).width >= MIN_DOUBLE_PAGE_WIDTH ? "double" : "single";
}

export function fitPage(stageWidth: number, stageHeight: number, mode: Mode, ratio = Math.SQRT2): PageSize {
  const columns = mode === "single" ? 1 : 2;
  const byWidth = stageWidth / columns;
  const byHeight = stageHeight / ratio;
  const width = Math.max(120, Math.floor(Math.min(byWidth, byHeight)));
  return { width, height: Math.round(width * ratio) };
}
