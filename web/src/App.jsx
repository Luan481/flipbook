import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2, Moon, RefreshCw, Sun } from "lucide-react";
import FlipbookViewer from "./flipbook/FlipbookViewer";
import ViewerButton from "./flipbook/ViewerButton";
import CatalogManager from "./catalog/CatalogManager";
import CatalogPage from "./catalog/CatalogPage";
import { catalogApi } from "./catalog/api";
import { Button } from "./catalog/controls";
import { buildCatalogPages } from "./catalog/catalogPages";

const PAGE_PARAM = "pagina";
const THEME_KEY = "flipbook-theme";

function pageFromUrl() {
  const value = Number.parseInt(new URLSearchParams(window.location.search).get(PAGE_PARAM) || "1", 10);
  return Number.isFinite(value) && value > 0 ? value - 1 : 0;
}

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

function App() {
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState("");
  const [startPage, setStartPage] = useState(pageFromUrl);
  const [theme, setTheme] = useState(initialTheme);
  const [managing, setManaging] = useState(false);
  const dark = theme === "dark";

  useEffect(() => {
    document.documentElement.classList.toggle("theme-dark", theme === "dark");
    window.localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const load = useCallback(async () => {
    setError("");
    try {
      setCatalog(await catalogApi.catalog());
    } catch (reason) {
      setError(reason.message);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const { pages, search } = useMemo(() => buildCatalogPages(catalog), [catalog]);
  const renderPage = useCallback((page, index, { goToPage }) => <CatalogPage page={page} index={index} goToPage={goToPage} />, []);
  const onPageChange = useCallback((page) => { writePage(page); setStartPage(page); }, []);

  const closeManager = useCallback(() => {
    setCatalog(null);
    setManaging(false);
    load();
  }, [load]);

  if (managing) return <CatalogManager onBack={closeManager} />;

  if (!catalog) {
    return (
      <main className="h-dvh">
        <div className="grid h-full place-items-center content-center gap-2.5 p-4 text-center text-[13px] text-muted">
          {error
            ? <><AlertTriangle size={20} />{error}<Button onClick={load}><RefreshCw size={15} />Tentar de novo</Button></>
            : <><Loader2 size={20} className="animate-spin motion-reduce:animate-none" />Carregando catálogo…</>}
        </div>
      </main>
    );
  }

  return (
    <main className="h-dvh">
      <FlipbookViewer
        title={catalog.title}
        pages={pages}
        renderPage={renderPage}
        search={search}
        initialPage={Math.min(startPage, pages.length - 1)}
        onPageChange={onPageChange}
        onEdit={catalog.editable ? () => setManaging(true) : null}
        editLabel="Gerenciar"
        controls={(
          <ViewerButton onClick={() => setTheme(dark ? "light" : "dark")} aria-label={dark ? "Usar tema claro" : "Usar tema escuro"}>
            {dark ? <Sun size={17} /> : <Moon size={17} />}
          </ViewerButton>
        )}
      />
    </main>
  );
}

export default App;
