import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import {
  BookOpen, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, LayoutGrid, Link2, Maximize, Maximize2, Minimize, Minimize2,
  Pencil, Rows3, Search, X, ZoomIn, ZoomOut,
} from "lucide-react";
import { buildSpreads, chooseMode, fitPage, leadingPage, spreadOfPage, spreadShift, turnPlan } from "./spreads";
import "./Flipbook.css";

const ZOOM_LEVELS = [1, 1.25, 1.5, 2];
const MAX_SEARCH_RESULTS = 8;
const WHEEL_THRESHOLD = 60;
const WHEEL_COOLDOWN_MS = 450;
const SWIPE_DISTANCE = 50;
const PAN_THRESHOLD = 4;
const NO_SEARCH = [];

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

function useStageSize(ref) {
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

function normalize(text) {
  return (text || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * Generic flipbook: it knows nothing about what a page shows. `renderPage`
 * draws one page (inside a .fb-sheet size container) and `ratio` is the
 * page height / width (Math.SQRT2 for A4 portrait, 9 / 16 for slides).
 */
function FlipbookViewer({
  title, badge = "", pages, renderPage, ratio = Math.SQRT2, search = NO_SEARCH, initialPage = 0, onPageChange = null,
  onClose = null, onEdit = null, editLabel = "Editar", controls = null, maximized = false, onToggleMaximize = null,
  searchPlaceholder = "Buscar no catálogo…",
}) {
  const rootRef = useRef(null);
  const stageRef = useRef(null);
  const scrollRef = useRef(null);
  const wheel = useRef({ total: 0, last: 0 });
  const pointer = useRef(null);
  const pan = useRef(null);
  const suppressClick = useRef(false);
  const stage = useStageSize(stageRef);

  const [readMode, setReadMode] = useState("flip");
  const [currentPage, setCurrentPage] = useState(Math.min(Math.max(initialPage, 0), Math.max(pages.length - 1, 0)));
  const [turn, setTurn] = useState(null);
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

  const turnRef = useRef(null);
  const setActiveTurn = useCallback((next) => {
    turnRef.current = next;
    setTurn(next);
  }, []);

  const finishTurn = useCallback(() => {
    const active = turnRef.current;
    if (!active) return;
    setCurrentPage(leadingPage(spreads[active.to]));
    setActiveTurn(null);
  }, [setActiveTurn, spreads]);

  const goToSpread = useCallback((target) => {
    const to = Math.min(Math.max(target, 0), spreads.length - 1);
    // A request while a sheet is still moving lands that turn at once and
    // starts the next one from where it was heading.
    const active = turnRef.current;
    const from = active ? active.to : spreadIndex;
    if (to === from) return;
    if (prefersReducedMotion()) {
      setCurrentPage(leadingPage(spreads[to]));
      setActiveTurn(null);
      return;
    }
    if (active) setCurrentPage(leadingPage(spreads[active.to]));
    setActiveTurn({ from, to, plan: turnPlan(spreads, from, to, layoutMode), key: Date.now() });
  }, [layoutMode, setActiveTurn, spreadIndex, spreads]);

  const scrollToPage = useCallback((index, smooth = true) => {
    const target = scrollRef.current?.querySelector(`[data-page="${index}"]`);
    target?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  }, []);

  const goToPage = useCallback((index) => {
    const page = Math.min(Math.max(index, 0), pages.length - 1);
    if (readMode === "scroll") {
      setCurrentPage(page);
      scrollToPage(page);
    } else {
      goToSpread(spreadOfPage(spreads, page));
    }
  }, [goToSpread, pages.length, readMode, scrollToPage, spreads]);

  const step = useCallback((direction) => {
    if (readMode === "scroll") goToPage(currentPage + direction);
    else goToSpread((turnRef.current ? turnRef.current.to : spreadIndex) + direction);
  }, [currentPage, goToPage, goToSpread, readMode, spreadIndex]);

  // Keyboard navigation for the whole viewer.
  useEffect(() => {
    function onKey(event) {
      if (event.target.closest?.("input, textarea, select")) return;
      const actions = {
        ArrowRight: () => step(1), PageDown: () => step(1), ArrowLeft: () => step(-1), PageUp: () => step(-1),
        Home: () => goToPage(0), End: () => goToPage(pages.length - 1),
      };
      // In scroll mode PageUp/PageDown keep their native scrolling.
      if (readMode === "scroll" && (event.key === "PageUp" || event.key === "PageDown")) return;
      const action = actions[event.key];
      if (action) { event.preventDefault(); action(); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goToPage, pages.length, readMode, step]);

  // Mouse wheel / trackpad turns pages in flip mode (when not zoomed in).
  useEffect(() => {
    const element = stageRef.current;
    if (!element || readMode !== "flip") return undefined;
    function onWheel(event) {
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

  // In scroll mode the page most in view becomes the current page.
  useEffect(() => {
    if (readMode !== "scroll" || !scrollRef.current) return undefined;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setCurrentPage(Number(visible.target.dataset.page));
    }, { root: scrollRef.current, threshold: [0.35, 0.6] });
    scrollRef.current.querySelectorAll("[data-page]").forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [readMode, pages.length, zoom]);

  useEffect(() => {
    if (readMode === "scroll") requestAnimationFrame(() => scrollToPage(currentPage, false));
    // Only when switching into scroll mode.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readMode]);

  // Escape leaves the maximized window (browser fullscreen handles its own).
  useEffect(() => {
    if (!maximized || !onToggleMaximize) return undefined;
    function onKey(event) {
      if (event.key !== "Escape" || document.fullscreenElement || event.target.closest?.("input, textarea, select")) return;
      onToggleMaximize();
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
    if (document.fullscreenElement) document.exitFullscreen?.();
    else rootRef.current?.requestFullscreen?.();
  }

  function changeZoom(direction) {
    const index = ZOOM_LEVELS.indexOf(zoom);
    setZoom(ZOOM_LEVELS[Math.min(Math.max(index + direction, 0), ZOOM_LEVELS.length - 1)]);
  }

  // Zoomed in: hold the mouse button and drag to move around the page.
  function startPan(event) {
    if (zoom <= 1 || event.pointerType !== "mouse" || event.button !== 0) return;
    event.preventDefault(); // no text selection or native image drag
    const element = event.currentTarget;
    pan.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left: element.scrollLeft, top: element.scrollTop, moved: false };
  }

  function movePan(event) {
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

  function endPan(event) {
    const state = pan.current;
    if (!state || state.id !== event.pointerId) return;
    pan.current = null;
    if (!state.moved) return;
    suppressClick.current = true; // the drag must not also turn the page
    setTimeout(() => { suppressClick.current = false; }, 0);
    setPanning(false);
  }

  function swallowClickAfterPan(event) {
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
  const panClass = `${zoom > 1 ? " is-pannable" : ""}${panning ? " is-panning" : ""}`;

  // The edge strips lie over the page; a link or button drawn there must
  // still win, so the click goes to it instead of turning the page.
  function clickEdge(event, direction) {
    const edge = event.currentTarget;
    const below = document.elementsFromPoint(event.clientX, event.clientY)
      .find((element) => element !== edge && element.closest(".fb-sheet") && element.closest("a, button, [role='button']"));
    if (below) below.closest("a, button, [role='button']").click();
    else step(direction);
  }

  function onPointerDown(event) {
    startPan(event);
    if (zoom > 1 || event.button !== 0) return;
    pointer.current = { x: event.clientX, y: event.clientY };
  }

  function onPointerUp(event) {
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
    } catch { /* clipboard unavailable: nothing to do */ }
  }

  function submitPage(event) {
    event.preventDefault();
    const number = Number.parseInt(pageInput, 10);
    if (Number.isFinite(number)) goToPage(number - 1);
    setPageInput("");
  }

  const sheet = (index) => (index === null || index === undefined || !pages[index]
    ? <div className="fb-sheet is-blank" aria-hidden="true" />
    : <div className="fb-sheet">{renderPage(pages[index], index, { goToPage })}</div>);

  const results = useMemo(() => {
    const term = normalize(query.trim());
    if (term.length < 2) return [];
    return search.filter((entry) => normalize(`${entry.label} ${entry.detail || ""}`).includes(term)).slice(0, MAX_SEARCH_RESULTS);
  }, [query, search]);

  function chooseResult(entry) {
    setQuery("");
    goToPage(entry.page);
  }

  const shownSpread = turn ? turn.plan.under : spread;
  const shift = spreadShift(turn ? spreads[turn.to] : spread, layoutMode);
  const visible = readMode === "scroll" || !spread ? [currentPage] : spread.filter((index) => index !== null);
  const indicator = visible.length > 1 ? `${visible[0] + 1}–${visible[1] + 1}` : `${visible[0] + 1}`;
  const atStart = readMode === "scroll" ? currentPage === 0 : (turn ? turn.to : spreadIndex) === 0;
  const atEnd = readMode === "scroll" ? currentPage >= pages.length - 1 : (turn ? turn.to : spreadIndex) >= spreads.length - 1;

  return (
    <section className={`fb-viewer${fullscreen ? " is-fullscreen" : ""}${maximized ? " is-maximized" : ""}`} ref={rootRef} aria-label={`Flipbook ${title}`} style={{ "--fb-ratio": ratio }}>
      <header className="fb-viewer__top">
        <div className="fb-viewer__title">
          <BookOpen size={18} aria-hidden="true" />
          <div><strong>{title}</strong>{badge && <span className="fb-badge">{badge}</span>}</div>
        </div>
        {search.length > 0 && (
          <div className="fb-search">
            <Search size={15} aria-hidden="true" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={searchPlaceholder} aria-label="Buscar no flipbook"
              onKeyDown={(event) => { if (event.key === "Enter" && results[0]) chooseResult(results[0]); if (event.key === "Escape") setQuery(""); }} />
            {query.trim().length >= 2 && (
              <ul className="fb-search__results">
                {results.length === 0 ? <li className="empty">Nada encontrado</li> : results.map((entry) => (
                  <li key={entry.page}><button type="button" onClick={() => chooseResult(entry)}><b>{entry.label}</b><small>{entry.detail}</small><span>pág. {entry.page + 1}</span></button></li>
                ))}
              </ul>
            )}
          </div>
        )}
        <div className="fb-viewer__actions">
          <button type="button" onClick={copyLink} title="Copiar link desta página"><Link2 size={16} />{copied ? "Copiado" : "Link"}</button>
          {onEdit && <button type="button" onClick={onEdit}><Pencil size={16} />{editLabel}</button>}
          {onToggleMaximize && (
            <button type="button" onClick={onToggleMaximize} aria-pressed={maximized} title={maximized ? "Restaurar janela (Esc)" : "Maximizar janela"}>
              {maximized ? <Minimize2 size={16} /> : <Maximize2 size={16} />}{maximized ? "Restaurar" : "Maximizar"}
            </button>
          )}
          {onClose && <button type="button" className="icon" onClick={onClose} aria-label="Fechar"><X size={18} /></button>}
        </div>
      </header>

      <div className="fb-area" ref={stageRef}>
      {readMode === "flip" ? (
        <div className={`fb-stage${zoom > 1 ? " is-zoomed" : ""}${panClass}`} onPointerDown={onPointerDown} onPointerUp={onPointerUp} {...panHandlers}>
          {pages.length === 0 ? <p className="fb-empty">Este flipbook ainda não tem páginas.</p> : (
            <div
              className={`fb-book mode-${layoutMode}`}
              style={{
                width: bookWidth,
                height: pageHeight,
                // Centred on whole pixels: with margin: auto an odd free space puts the
                // book on a half pixel, and the turning leaf (a 3D layer) and the page
                // that replaces it snap that half pixel differently, so text jumps.
                margin: `${Math.max(Math.floor((availableHeight - pageHeight) / 2), 0)}px 0 0 ${Math.max(Math.floor((availableWidth - bookWidth) / 2), 0)}px`,
                "--fb-shift": `${Math.round(shift * pageWidth)}px`,
              }}
            >
              {layoutMode === "double" && <div className="fb-half left">{shownSpread[0] !== null && sheet(shownSpread[0])}</div>}
              <div className="fb-half right">{shownSpread[1] !== null && sheet(shownSpread[1])}</div>
              {turn && (
                <div
                  key={turn.key}
                  className={`fb-leaf side-${turn.plan.leaf.side}${turn.plan.leaf.reverse ? " reverse" : ""}`}
                  onAnimationEnd={(event) => { if (event.target === event.currentTarget) finishTurn(); }}
                >
                  {/* Each face is drawn as the page it stands for (left or right), with the same
                      spine shading as a resting page. A face only casts a shadow over an empty
                      side: where a page lies under it, that page's shadow is already there, and
                      a second one would darken the edges when the turn starts and lands. */}
                  {[["front", turn.plan.leaf.side], ["back", turn.plan.leaf.side === "right" ? "left" : "right"]].map(([face, side]) => (
                    <div key={face} className={`fb-leaf__face ${face} page-${side}${turn.plan.under[side === "left" ? 0 : 1] === null ? " casts-shadow" : ""}`}>
                      {sheet(turn.plan.leaf[face])}
                    </div>
                  ))}
                </div>
              )}
              {!atStart && <button type="button" className="fb-edge prev" onClick={(event) => clickEdge(event, -1)} tabIndex={-1} aria-hidden="true" />}
              {!atEnd && <button type="button" className="fb-edge next" onClick={(event) => clickEdge(event, 1)} tabIndex={-1} aria-hidden="true" />}
            </div>
          )}
        </div>
      ) : (
        <div className={`fb-scroll${panClass}`} ref={scrollRef} onPointerDown={startPan} onPointerUp={endPan} {...panHandlers}>
          {pages.map((page, index) => (
            <div className="fb-scroll__page" data-page={index} key={page.key} style={{ width: Math.min(stage.width - 32, ratio < 1 ? 1100 : 820) * zoom }}>
              {sheet(index)}
            </div>
          ))}
        </div>
      )}
      </div>

      {thumbs && (
        <nav className="fb-thumbs" aria-label="Miniaturas das páginas">
          {pages.map((page, index) => (
            <button type="button" key={page.key} className={visible.includes(index) ? "active" : ""} onClick={() => goToPage(index)} aria-label={`Ir para a página ${index + 1}`}>
              <span className="fb-thumbs__paper">{sheet(index)}</span>
              <small>{index + 1}</small>
            </button>
          ))}
        </nav>
      )}

      <footer className="fb-controls">
        <div className="fb-controls__group">
          <button type="button" onClick={() => goToPage(0)} disabled={atStart} aria-label="Primeira página"><ChevronFirst size={18} /></button>
          <button type="button" onClick={() => step(-1)} disabled={atStart} aria-label="Página anterior"><ChevronLeft size={18} /></button>
          <form onSubmit={submitPage} className="fb-controls__page">
            <input value={pageInput} onChange={(event) => setPageInput(event.target.value.replace(/\D/g, ""))} placeholder={indicator} inputMode="numeric" aria-label="Ir para a página" />
            <span>/ {pages.length}</span>
          </form>
          <button type="button" onClick={() => step(1)} disabled={atEnd} aria-label="Próxima página"><ChevronRight size={18} /></button>
          <button type="button" onClick={() => goToPage(pages.length - 1)} disabled={atEnd} aria-label="Última página"><ChevronLast size={18} /></button>
        </div>
        <input
          className="fb-controls__scrubber" type="range" min={1} max={Math.max(pages.length, 1)} value={currentPage + 1}
          onChange={(event) => goToPage(Number(event.target.value) - 1)} aria-label="Navegar pelas páginas"
          style={{ "--fb-progress": `${pages.length > 1 ? (currentPage / (pages.length - 1)) * 100 : 100}%` }}
        />
        <div className="fb-controls__group">
          <button type="button" onClick={() => changeZoom(-1)} disabled={zoom === ZOOM_LEVELS[0]} aria-label="Diminuir zoom"><ZoomOut size={17} /></button>
          <span className="fb-controls__zoom">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => changeZoom(1)} disabled={zoom === ZOOM_LEVELS.at(-1)} aria-label="Aumentar zoom"><ZoomIn size={17} /></button>
          <span className="fb-controls__divider" />
          {controls}
          <button type="button" className={thumbs ? "active" : ""} onClick={() => setThumbs((value) => !value)} aria-pressed={thumbs} aria-label="Miniaturas"><LayoutGrid size={17} /></button>
          <button type="button" className={readMode === "scroll" ? "active" : ""} onClick={() => { finishTurn(); setReadMode((mode) => (mode === "flip" ? "scroll" : "flip")); }} aria-pressed={readMode === "scroll"} title={readMode === "flip" ? "Ler com rolagem" : "Folhear"}>
            {readMode === "flip" ? <Rows3 size={17} /> : <BookOpen size={17} />}
          </button>
          <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? "Sair da tela cheia" : "Tela cheia"}>{fullscreen ? <Minimize size={17} /> : <Maximize size={17} />}</button>
        </div>
      </footer>
    </section>
  );
}

FlipbookViewer.propTypes = {
  title: PropTypes.string.isRequired,
  badge: PropTypes.string,
  pages: PropTypes.arrayOf(PropTypes.shape({ key: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired })).isRequired,
  renderPage: PropTypes.func.isRequired,
  ratio: PropTypes.number,
  search: PropTypes.arrayOf(PropTypes.shape({ page: PropTypes.number, label: PropTypes.string, detail: PropTypes.string })),
  editLabel: PropTypes.string,
  initialPage: PropTypes.number,
  onPageChange: PropTypes.func,
  onClose: PropTypes.func,
  onEdit: PropTypes.func,
  /** Extra buttons for the bottom bar, next to the view options. */
  controls: PropTypes.node,
  /** Viewer shown as a window inside the page: the host keeps the state and grows it to fill the screen. */
  maximized: PropTypes.bool,
  onToggleMaximize: PropTypes.func,
  searchPlaceholder: PropTypes.string,
};

export default FlipbookViewer;
