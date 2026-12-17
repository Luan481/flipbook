import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, BookOpen, Loader2, Moon, RefreshCw, Sun } from "lucide-react";
import FlipbookViewer from "./flipbook/FlipbookViewer";
import CatalogPage from "./catalog/CatalogPage";
import { buildCatalogPages } from "./catalog/catalogPages";

const PAGE_PARAM = "pagina";
const THEME_KEY = "flipbook-theme";

function pageFromUrl() {
  const value = Number.parseInt(new URLSearchParams(window.location.search).get(PAGE_PARAM) || "1", 10);
  return Number.isFinite(value) && value > 0 ? value - 1 : 0;
}

/** Keeps ?pagina=N in the address so "Link" shares the exact page. */
function writePage(page) {
  const url = new URL(window.location.href);
  url.searchParams.set(PAGE_PARAM, String(page + 1));
  window.history.replaceState(window.history.state, "", url);
}

function initialTheme() {
  const saved = window.localStorage.getItem(THEME_KEY);
  if (saved === "dark" || saved === "light") return saved;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

async function fetchCatalog() {
  const response = await fetch("/api/catalog");
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.detail || `Não foi possível carregar o catálogo (HTTP ${response.status}).`);
  }
  return response.json();
}

function PageHeader({ theme, onToggleTheme }) {
  return (
    <header className="page-header">
      <div className="page-header__main">
        <span className="page-header__icon"><BookOpen size={26} aria-hidden="true" /></span>
        <div>
          <span className="page-header__eyebrow">Recursos</span>
          <h1>Catálogo digital</h1>
          <p>Folheie o catálogo como um livro: os itens vêm de um banco Postgres por meio da API.</p>
        </div>
      </div>
      <button type="button" className="theme-toggle" onClick={onToggleTheme} aria-label={theme === "dark" ? "Usar tema claro" : "Usar tema escuro"}>
        {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
      </button>
    </header>
  );
}

function App() {
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState("");
  const [startPage, setStartPage] = useState(pageFromUrl);
  const [maximized, setMaximized] = useState(false);
  const [theme, setTheme] = useState(initialTheme);
  const toggleMaximized = useCallback(() => setMaximized((value) => !value), []);

  useEffect(() => {
    document.documentElement.classList.toggle("theme-dark", theme === "dark");
    window.localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  // No page scroll behind the maximized window.
  useEffect(() => {
    document.body.classList.toggle("has-maximized", maximized);
  }, [maximized]);

  const load = useCallback(async () => {
    setError("");
    try {
      setCatalog(await fetchCatalog());
    } catch (reason) {
      setError(reason.message);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const { pages, search } = useMemo(() => buildCatalogPages(catalog), [catalog]);
  const renderPage = useCallback((page, index, { goToPage }) => <CatalogPage page={page} index={index} goToPage={goToPage} />, []);
  const onPageChange = useCallback((page) => { writePage(page); setStartPage(page); }, []);

  const header = <PageHeader theme={theme} onToggleTheme={() => setTheme((value) => (value === "dark" ? "light" : "dark"))} />;

  if (!catalog) {
    return (
      <main className="page-shell">
        {header}
        <div className="page-state">
          {error
            ? <><AlertTriangle size={20} />{error}<button type="button" onClick={load}><RefreshCw size={15} />Tentar de novo</button></>
            : <><Loader2 size={20} className="spin" />Carregando catálogo…</>}
        </div>
      </main>
    );
  }

  return (
    <main className="page-shell">
      {header}
      <div className="fb-window">
        <FlipbookViewer
          key={catalog.updated_at || "catalog"}
          title={catalog.title}
          pages={pages}
          renderPage={renderPage}
          search={search}
          initialPage={Math.min(startPage, pages.length - 1)}
          onPageChange={onPageChange}
          maximized={maximized}
          onToggleMaximize={toggleMaximized}
        />
      </div>
    </main>
  );
}

export default App;
