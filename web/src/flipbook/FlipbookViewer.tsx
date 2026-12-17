import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode, RefObject } from "react";
import {
  BookOpen, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, LayoutGrid, Link2, Maximize, Maximize2, Minimize, Minimize2,
  Pencil, Rows3, Search, X, ZoomIn, ZoomOut,
} from "lucide-react";
import { buildSpreads, chooseMode, fitPage, leadingPage, spreadOfPage, spreadShift, turnPlan } from "./spreads";
import type { Leaf, PageSize, Side, TurnPlan } from "./spreads";
import Sheet from "./Sheet";
import ViewerButton from "./ViewerButton";

const ZOOM_LEVELS = [1, 1.25, 1.5, 2];
const MAX_SEARCH_RESULTS = 8;
const WHEEL_THRESHOLD = 60;
const WHEEL_COOLDOWN_MS = 450;
const SWIPE_DISTANCE = 50;
const PAN_THRESHOLD = 4;
const NO_SEARCH: FlipbookSearchEntry[] = [];
const CLICKABLE = "a, button, [role='button']";

export interface FlipbookPage {
  key: string | number;
}

export interface FlipbookSearchEntry {
  page: number;
  label: string;
  detail?: string;
}

export type RenderPage<Page extends FlipbookPage> = (page: Page, index: number, actions: { goToPage: (index: number) => void }) => ReactNode;

interface FlipbookViewerProps<Page extends FlipbookPage> {
  title: string;
  pages: Page[];
  renderPage: RenderPage<Page>;
  badge?: string;
  ratio?: number;
  search?: FlipbookSearchEntry[];
  initialPage?: number;
  onPageChange?: (page: number) => void;
  onClose?: () => void;
  onEdit?: () => void;
  editLabel?: string;
  controls?: ReactNode;
  maximized?: boolean;
  onToggleMaximize?: () => void;
  searchPlaceholder?: string;
}

interface Turn {
  to: number;
  plan: TurnPlan;
  key: number;
}

interface Pan {
  id: number;
  x: number;
  y: number;
  left: number;
  top: number;
  moved: boolean;
}

const isTyping = (event: KeyboardEvent) => event.target instanceof Element && event.target.closest("input, textarea, select") !== null;

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function useStageSize(ref: RefObject<HTMLElement | null>): PageSize {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const update = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function FlipbookViewer<Page extends FlipbookPage>({
  title, badge = "", pages, renderPage, ratio = Math.SQRT2, search = NO_SEARCH, initialPage = 0, onPageChange,
  onClose, onEdit, editLabel = "Editar", controls, maximized = false, onToggleMaximize,
  searchPlaceholder = "Buscar no catálogo…",
}: FlipbookViewerProps<Page>) {
  const rootRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const wheel = useRef({ total: 0, last: 0 });
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const pan = useRef<Pan | null>(null);
  const suppressClick = useRef(false);
  const stage = useStageSize(stageRef);

  const [readMode, setReadMode] = useState<"flip" | "scroll">("flip");
  const [chosenPage, setCurrentPage] = useState(Math.max(initialPage, 0));
  const currentPage = Math.min(chosenPage, Math.max(pages.length - 1, 0));
  const [turn, setTurn] = useState<Turn | null>(null);
  const [zoom, setZoom] = useState(1);
  const [thumbs, setThumbs] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [pageInput, setPageInput] = useState("");
  const [copied, setCopied] = useState(false);
  const [query, setQuery] = useState("");
  const [panning, setPanning] = useState(false);

  const availableWidth = Math.max(stage.width - 48, 200);
  const availableHeight = Math.max(stage.height - 32, 160);
  const layoutMode = chooseMode(availableWidth, availableHeight, ratio);
  const spreads = useMemo(() => buildSpreads(pages.length, layoutMode), [pages.length, layoutMode]);
  const spreadIndex = spreadOfPage(spreads, currentPage);
  const spread = spreads[spreadIndex];
  const pageSize = fitPage(availableWidth, availableHeight, layoutMode, ratio);
  const pageWidth = Math.round(pageSize.width * zoom);
  const pageHeight = Math.round(pageSize.height * zoom);
  const bookWidth = pageWidth * (layoutMode === "double" ? 2 : 1);

  useEffect(() => { onPageChange?.(currentPage); }, [currentPage, onPageChange]);

  const turnRef = useRef<Turn | null>(null);
  const setActiveTurn = useCallback((next: Turn | null) => {
    turnRef.current = next;
    setTurn(next);
  }, []);

  const finishTurn = useCallback(() => {
    const active = turnRef.current;
    if (!active) return;
    setCurrentPage(leadingPage(spreads[Math.min(active.to, spreads.length - 1)]));
    setActiveTurn(null);
  }, [setActiveTurn, spreads]);

  const goToSpread = useCallback((target: number) => {
    const to = Math.min(Math.max(target, 0), spreads.length - 1);
    const active = turnRef.current;
    const from = active ? active.to : spreadIndex;
    if (to === from) return;
    if (prefersReducedMotion()) {
      setCurrentPage(leadingPage(spreads[to]));
      setActiveTurn(null);
      return;
    }
    if (active) setCurrentPage(leadingPage(spreads[active.to]));
    const plan = turnPlan(spreads, from, to, layoutMode);
    setActiveTurn(plan && { to, plan, key: Date.now() });
  }, [layoutMode, setActiveTurn, spreadIndex, spreads]);

  const scrollToPage = useCallback((index: number, smooth = true) => {
    const target = scrollRef.current?.querySelector(`[data-page="${index}"]`);
    target?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  }, []);

  const goToPage = useCallback((index: number) => {
    const page = Math.min(Math.max(index, 0), pages.length - 1);
    if (readMode === "scroll") {
      setCurrentPage(page);
      scrollToPage(page);
    } else {
      goToSpread(spreadOfPage(spreads, page));
    }
  }, [goToSpread, pages.length, readMode, scrollToPage, spreads]);

  const step = useCallback((direction: 1 | -1) => {
    if (readMode === "scroll") goToPage(currentPage + direction);
    else goToSpread((turnRef.current ? turnRef.current.to : spreadIndex) + direction);
  }, [currentPage, goToPage, goToSpread, readMode, spreadIndex]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (isTyping(event)) return;
      const actions: Record<string, (() => void) | undefined> = {
        ArrowRight: () => step(1), PageDown: () => step(1), ArrowLeft: () => step(-1), PageUp: () => step(-1),
        Home: () => goToPage(0), End: () => goToPage(pages.length - 1),
      };
      if (readMode === "scroll" && (event.key === "PageUp" || event.key === "PageDown")) return;
      const action = actions[event.key];
      if (action) { event.preventDefault(); action(); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goToPage, pages.length, readMode, step]);

  useEffect(() => {
    const element = stageRef.current;
    if (!element || readMode !== "flip") return undefined;
    function onWheel(event: WheelEvent) {
      if (zoom > 1 || event.ctrlKey) return;
      event.preventDefault();
      const now = Date.now();
      if (now - wheel.current.last < WHEEL_COOLDOWN_MS) return;
      wheel.current.total += Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      if (Math.abs(wheel.current.total) >= WHEEL_THRESHOLD) {
        step(wheel.current.total > 0 ? 1 : -1);
        wheel.current = { total: 0, last: now };
      }
    }
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [readMode, step, zoom]);

  useEffect(() => {
    if (readMode !== "scroll" || !scrollRef.current) return undefined;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setCurrentPage(Number((visible.target as HTMLElement).dataset.page));
    }, { root: scrollRef.current, threshold: [0.35, 0.6] });
    scrollRef.current.querySelectorAll("[data-page]").forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [readMode, pages.length, zoom]);

  useEffect(() => {
    if (readMode === "scroll") requestAnimationFrame(() => scrollToPage(currentPage, false));
  }, [readMode]);

  useEffect(() => {
    if (!maximized || !onToggleMaximize) return undefined;
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || document.fullscreenElement || isTyping(event)) return;
      onToggleMaximize?.();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [maximized, onToggleMaximize]);

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void rootRef.current?.requestFullscreen?.();
  }

  function changeZoom(direction: 1 | -1) {
    const index = ZOOM_LEVELS.indexOf(zoom);
    setZoom(ZOOM_LEVELS[Math.min(Math.max(index + direction, 0), ZOOM_LEVELS.length - 1)]);
  }

  function startPan(event: ReactPointerEvent<HTMLElement>) {
    if (zoom <= 1 || event.pointerType !== "mouse" || event.button !== 0) return;
    event.preventDefault();
    const element = event.currentTarget;
    pan.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left: element.scrollLeft, top: element.scrollTop, moved: false };
  }

  function movePan(event: ReactPointerEvent<HTMLElement>) {
    const state = pan.current;
    if (!state || state.id !== event.pointerId) return;
    const dx = event.clientX - state.x;
    const dy = event.clientY - state.y;
    const element = event.currentTarget;
    if (!state.moved) {
      if (Math.hypot(dx, dy) < PAN_THRESHOLD) return;
      state.moved = true;
      element.setPointerCapture(event.pointerId);
      setPanning(true);
    }
    element.scrollLeft = state.left - dx;
    element.scrollTop = state.top - dy;
  }

  function endPan(event: ReactPointerEvent<HTMLElement>) {
    const state = pan.current;
    if (!state || state.id !== event.pointerId) return;
    pan.current = null;
    if (!state.moved) return;
    suppressClick.current = true;
    setTimeout(() => { suppressClick.current = false; }, 0);
    setPanning(false);
  }

  function swallowClickAfterPan(event: ReactMouseEvent) {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  const panHandlers = {
    onPointerMove: movePan,
    onPointerCancel: endPan,
    onLostPointerCapture: endPan,
    onClickCapture: swallowClickAfterPan,
  };
  const panClass = panning ? "cursor-grabbing select-none [&_*]:cursor-grabbing!" : zoom > 1 ? "cursor-grab" : "";

  function clickEdge(event: ReactMouseEvent<HTMLElement>, direction: 1 | -1) {
    const edge = event.currentTarget;
    const below = document.elementsFromPoint(event.clientX, event.clientY)
      .find((element) => element !== edge && element.closest("[data-sheet]") && element.closest(CLICKABLE))
      ?.closest<HTMLElement>(CLICKABLE);
    if (below) below.click();
    else step(direction);
  }

  function onPointerDown(event: ReactPointerEvent<HTMLElement>) {
    startPan(event);
    if (zoom > 1 || event.button !== 0) return;
    pointer.current = { x: event.clientX, y: event.clientY };
  }

  function onPointerUp(event: ReactPointerEvent<HTMLElement>) {
    endPan(event);
    const start = pointer.current;
    pointer.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function submitPage(event: FormEvent) {
    event.preventDefault();
    const number = Number.parseInt(pageInput, 10);
    if (Number.isFinite(number)) goToPage(number - 1);
    setPageInput("");
  }

  const sheet = (index: number | null, side?: Side, shadow = false) => {
    const page = index === null ? undefined : pages[index];
    return <Sheet side={side} shadow={shadow} blank={!page}>{page && index !== null && renderPage(page, index, { goToPage })}</Sheet>;
  };

  const results = useMemo(() => {
    const term = normalize(query.trim());
    if (term.length < 2) return [];
    return search.filter((entry) => normalize(`${entry.label} ${entry.detail || ""}`).includes(term)).slice(0, MAX_SEARCH_RESULTS);
  }, [query, search]);

  function chooseResult(entry: FlipbookSearchEntry) {
    setQuery("");
    goToPage(entry.page);
  }

  const [underLeft, underRight] = turn?.plan.under ?? spread ?? [null, null];
  const shift = spreadShift(turn ? spreads[turn.to] : spread, layoutMode);
  const visible = readMode === "scroll" || !spread ? [currentPage] : spread.filter((index) => index !== null);
  const indicator = visible.length > 1 ? `${visible[0] + 1}–${visible[1] + 1}` : `${visible[0] + 1}`;
  const atStart = readMode === "scroll" ? currentPage === 0 : (turn ? turn.to : spreadIndex) === 0;
  const atEnd = readMode === "scroll" ? currentPage >= pages.length - 1 : (turn ? turn.to : spreadIndex) >= spreads.length - 1;

  const double = layoutMode === "double";
  const sideOf = (side: Side) => (double ? side : undefined);
  const leafMotion = ({ side, reverse }: Leaf) => {
    if (!double) return `left-0 w-full origin-left ${reverse ? "animate-turn-forward-reverse" : "animate-turn-forward"}`;
    return side === "right" ? "left-1/2 w-1/2 origin-left animate-turn-forward" : "left-0 w-1/2 origin-right animate-turn-back";
  };
  const frame = maximized && !fullscreen ? "fixed inset-0 z-2000 h-dvh" : "h-full";

  return (
    <section
      className={`flex flex-col bg-[radial-gradient(circle_at_50%_35%,var(--color-fb-from),var(--color-fb-to)_70%)] text-ink ${frame}`}
      ref={rootRef} aria-label={`Flipbook ${title}`} style={{ "--fb-ratio": ratio }}
    >
      <header className="flex items-center justify-between gap-3 px-4 py-2.5 max-[760px]:flex-wrap">
        <div className="flex min-w-0 items-center gap-2.5">
          <BookOpen size={18} aria-hidden="true" />
          <div className="flex min-w-0 items-center gap-2">
            <strong className="truncate text-[14px]">{title}</strong>
            {badge && <span className="rounded-full bg-[#f0bd88] px-[7px] py-[3px] text-[10px] font-extrabold text-[#4a2c07]">{badge}</span>}
          </div>
        </div>
        {search.length > 0 && (
          <div className="relative flex h-[34px] flex-[0_1_360px] items-center gap-2 rounded-lg border border-fb-line bg-fb-sunken px-[11px] text-fb-muted max-[760px]:order-3 max-[760px]:basis-full">
            <Search size={15} aria-hidden="true" />
            <input
              className="min-w-0 flex-1 rounded-xs bg-transparent px-0.5 text-[12px] text-ink outline-offset-2 outline-accent placeholder:text-fb-faint focus-visible:outline-2"
              value={query} onChange={(event) => setQuery(event.target.value)} placeholder={searchPlaceholder} aria-label="Buscar no flipbook"
              onKeyDown={(event) => { if (event.key === "Enter" && results[0]) chooseResult(results[0]); if (event.key === "Escape") setQuery(""); }}
            />
            {query.trim().length >= 2 && (
              <ul className="absolute inset-x-0 top-[calc(100%+6px)] z-20 grid gap-0.5 rounded-[10px] border border-fb-line bg-surface p-[5px] shadow-[0_18px_40px_rgb(0_0_0/25%)]">
                {results.length === 0 ? <li className="p-2.5 text-[12px]">Nada encontrado</li> : results.map((entry) => (
                  <li key={entry.page}>
                    <button
                      type="button" onClick={() => chooseResult(entry)}
                      className="grid w-full cursor-pointer grid-cols-[1fr_auto] justify-items-start gap-x-2.5 gap-y-px rounded-lg px-[9px] py-[7px] text-left text-[12px] font-bold outline-offset-2 outline-accent hover:bg-fb-hover focus-visible:outline-2"
                    >
                      <b>{entry.label}</b>
                      <small className="col-start-1 max-w-full truncate text-[11px]">{entry.detail}</small>
                      <span className="col-start-2 row-span-2 row-start-1 self-center text-[11px] font-extrabold text-accent">pág. {entry.page + 1}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <div className="flex gap-1.5">
          <ViewerButton className="max-[760px]:px-[9px]" onClick={copyLink} title="Copiar link desta página"><Link2 size={16} />{copied ? "Copiado" : "Link"}</ViewerButton>
          {onEdit && <ViewerButton className="max-[760px]:px-[9px]" onClick={onEdit}><Pencil size={16} />{editLabel}</ViewerButton>}
          {onToggleMaximize && (
            <ViewerButton className="max-[760px]:px-[9px]" onClick={onToggleMaximize} aria-pressed={maximized} title={maximized ? "Restaurar janela (Esc)" : "Maximizar janela"}>
              {maximized ? <Minimize2 size={16} /> : <Maximize2 size={16} />}{maximized ? "Restaurar" : "Maximizar"}
            </ViewerButton>
          )}
          {onClose && <ViewerButton onClick={onClose} aria-label="Fechar"><X size={18} /></ViewerButton>}
        </div>
      </header>

      <div className="relative min-h-0 flex-1" ref={stageRef}>
        {readMode === "flip" ? (
          <div
            className={`absolute inset-0 flex px-6 py-4 select-none ${zoom > 1 ? "touch-auto overflow-auto" : "touch-pan-y overflow-hidden"} ${panClass}`}
            onPointerDown={onPointerDown} onPointerUp={onPointerUp} {...panHandlers}
          >
            {pages.length === 0 ? <p className="m-auto text-fb-muted">Este flipbook ainda não tem páginas.</p> : (
              <div
                className="relative flex flex-none [transform:translateX(var(--fb-shift,0))] transition-transform duration-650 ease-[cubic-bezier(.3,.1,.3,1)] perspective-[2600px] motion-reduce:transition-none"
                style={{
                  width: bookWidth,
                  height: pageHeight,
                  margin: `${Math.max(Math.floor((availableHeight - pageHeight) / 2), 0)}px 0 0 ${Math.max(Math.floor((availableWidth - bookWidth) / 2), 0)}px`,
                  "--fb-shift": `${Math.round(shift * pageWidth)}px`,
                }}
              >
                {double && <div className="relative h-full w-1/2">{underLeft !== null && sheet(underLeft, "left", true)}</div>}
                <div className={`relative h-full ${double ? "w-1/2" : "w-full"}`}>{underRight !== null && sheet(underRight, sideOf("right"), true)}</div>
                {turn && (
                  <div
                    key={turn.key}
                    className={`absolute top-0 z-3 h-full transform-3d will-change-transform ${leafMotion(turn.plan.leaf)}`}
                    onAnimationEnd={(event) => { if (event.target === event.currentTarget) finishTurn(); }}
                  >
                    {([["front", turn.plan.leaf.side], ["back", turn.plan.leaf.side === "right" ? "left" : "right"]] as const).map(([face, side]) => (
                      <div key={face} className={`absolute inset-0 backface-hidden ${face === "back" ? "rotate-y-180" : ""}`}>
                        {sheet(turn.plan.leaf[face], sideOf(side), turn.plan.under[side === "left" ? 0 : 1] === null)}
                      </div>
                    ))}
                  </div>
                )}
                {!atStart && (
                  <button
                    type="button" onClick={(event) => clickEdge(event, -1)} tabIndex={-1} aria-hidden="true"
                    className={`absolute inset-y-0 left-0 z-4 w-[9%] min-w-7 hover:bg-[linear-gradient(to_left,transparent,var(--color-fb-hover))] ${zoom > 1 ? "cursor-grab" : "cursor-pointer"}`}
                  />
                )}
                {!atEnd && (
                  <button
                    type="button" onClick={(event) => clickEdge(event, 1)} tabIndex={-1} aria-hidden="true"
                    className={`absolute inset-y-0 right-0 z-4 w-[9%] min-w-7 hover:bg-[linear-gradient(to_right,transparent,rgb(0_0_0/10%))] ${zoom > 1 ? "cursor-grab" : "cursor-pointer"}`}
                  />
                )}
              </div>
            )}
          </div>
        ) : (
          <div
            className={`absolute inset-0 flex flex-col items-center gap-[22px] overflow-auto px-4 pt-[18px] pb-10 ${panning ? "" : "scroll-smooth motion-reduce:scroll-auto"} ${panClass}`}
            ref={scrollRef} onPointerDown={startPan} onPointerUp={endPan} {...panHandlers}
          >
            {pages.map((page, index) => (
              <div className="aspect-[1/var(--fb-ratio)] flex-none scroll-mt-4" data-page={index} key={page.key} style={{ width: Math.min(stage.width - 32, ratio < 1 ? 1100 : 820) * zoom }}>
                {sheet(index, undefined, true)}
              </div>
            ))}
          </div>
        )}
      </div>

      {thumbs && (
        <nav className="flex gap-2.5 overflow-x-auto border-t border-fb-line bg-fb-sunken px-4 py-2.5" aria-label="Miniaturas das páginas">
          {pages.map((page, index) => (
            <button
              type="button" key={page.key} onClick={() => goToPage(index)} aria-label={`Ir para a página ${index + 1}`}
              className={`grid flex-none cursor-pointer justify-items-center gap-1 rounded-lg border p-1 font-bold outline-offset-2 outline-accent hover:bg-fb-hover focus-visible:outline-2 ${visible.includes(index) ? "border-accent" : "border-transparent"}`}
            >
              <span className="pointer-events-none block aspect-[1/var(--fb-ratio)] h-[88px] overflow-hidden">{sheet(index)}</span>
              <small className="text-[10px] text-fb-muted">{index + 1}</small>
            </button>
          ))}
        </nav>
      )}

      <footer className="flex items-center justify-between gap-3.5 px-4 pt-2.5 pb-3.5 max-[760px]:flex-wrap max-[760px]:justify-center">
        <div className="flex items-center gap-[5px]">
          <ViewerButton onClick={() => goToPage(0)} disabled={atStart} aria-label="Primeira página"><ChevronFirst size={18} /></ViewerButton>
          <ViewerButton onClick={() => step(-1)} disabled={atStart} aria-label="Página anterior"><ChevronLeft size={18} /></ViewerButton>
          <form onSubmit={submitPage} className="mx-1 flex items-center gap-1.5 text-[12px]">
            <input
              className="h-8 w-16 rounded-[7px] border border-fb-line bg-fb-sunken px-1.5 text-center outline-offset-2 outline-accent placeholder:text-ink placeholder:opacity-95 focus-visible:outline-2"
              value={pageInput} onChange={(event) => setPageInput(event.target.value.replace(/\D/g, ""))} placeholder={indicator} inputMode="numeric" aria-label="Ir para a página"
            />
            <span className="whitespace-nowrap text-fb-muted">/ {pages.length}</span>
          </form>
          <ViewerButton onClick={() => step(1)} disabled={atEnd} aria-label="Próxima página"><ChevronRight size={18} /></ViewerButton>
          <ViewerButton onClick={() => goToPage(pages.length - 1)} disabled={atEnd} aria-label="Última página"><ChevronLast size={18} /></ViewerButton>
        </div>
        <input
          className="m-0.5 h-1 max-w-[520px] flex-1 cursor-pointer appearance-none rounded-full bg-[linear-gradient(to_right,var(--color-accent)_var(--fb-progress),var(--color-fb-track)_var(--fb-progress))] outline-offset-2 outline-accent focus-visible:outline-2 max-[760px]:order-first max-[760px]:max-w-none max-[760px]:basis-full [&::-moz-range-thumb]:size-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-white [&::-webkit-slider-thumb]:size-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-[0_1px_4px_rgb(0_0_0/40%),0_0_0_1px_var(--color-fb-line)]"
          type="range" min={1} max={Math.max(pages.length, 1)} value={currentPage + 1}
          onChange={(event) => goToPage(Number(event.target.value) - 1)} aria-label="Navegar pelas páginas"
          style={{ "--fb-progress": `${pages.length > 1 ? (currentPage / (pages.length - 1)) * 100 : 100}%` }}
        />
        <div className="flex items-center gap-[5px]">
          <ViewerButton onClick={() => changeZoom(-1)} disabled={zoom === ZOOM_LEVELS[0]} aria-label="Diminuir zoom"><ZoomOut size={17} /></ViewerButton>
          <span className="min-w-[42px] text-center text-[11px] text-fb-muted max-[760px]:hidden">{Math.round(zoom * 100)}%</span>
          <ViewerButton onClick={() => changeZoom(1)} disabled={zoom === ZOOM_LEVELS.at(-1)} aria-label="Aumentar zoom"><ZoomIn size={17} /></ViewerButton>
          <span className="mx-1 h-[22px] w-px bg-fb-line max-[760px]:hidden" />
          {controls}
          <ViewerButton active={thumbs} onClick={() => setThumbs((value) => !value)} aria-pressed={thumbs} aria-label="Miniaturas"><LayoutGrid size={17} /></ViewerButton>
          <ViewerButton active={readMode === "scroll"} onClick={() => { finishTurn(); setReadMode((mode) => (mode === "flip" ? "scroll" : "flip")); }} aria-pressed={readMode === "scroll"} title={readMode === "flip" ? "Ler com rolagem" : "Folhear"}>
            {readMode === "flip" ? <Rows3 size={17} /> : <BookOpen size={17} />}
          </ViewerButton>
          <ViewerButton onClick={toggleFullscreen} aria-label={fullscreen ? "Sair da tela cheia" : "Tela cheia"}>{fullscreen ? <Minimize size={17} /> : <Maximize size={17} />}</ViewerButton>
        </div>
      </footer>
    </section>
  );
}

export default FlipbookViewer;
