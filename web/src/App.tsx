import { useMemo } from "react";
import { AlertTriangle, Loader2, Moon, RefreshCw, Sun } from "lucide-react";
import FlipbookViewer from "./flipbook/FlipbookViewer";
import type { RenderPage } from "./flipbook/FlipbookViewer";
import ViewerButton from "./flipbook/ViewerButton";
import CatalogManager from "./catalog/CatalogManager";
import CatalogPage from "./catalog/CatalogPage";
import { Button } from "./catalog/controls";
import { buildCatalogPages } from "./catalog/catalogPages";
import type { CatalogPageData } from "./catalog/catalogPages";
import { useCatalog } from "./catalog/queries";
import { useUiStore } from "./state/uiStore";

const renderPage: RenderPage<CatalogPageData> = (page, index, { goToPage }) => <CatalogPage page={page} index={index} goToPage={goToPage} />;

function ThemeButton() {
  const dark = useUiStore((state) => state.theme === "dark");
  const toggleTheme = useUiStore((state) => state.toggleTheme);
  return (
    <ViewerButton onClick={toggleTheme} aria-label={dark ? "Usar tema claro" : "Usar tema escuro"}>
      {dark ? <Sun size={17} /> : <Moon size={17} />}
    </ViewerButton>
  );
}

function Reader() {
  const { data: catalog, error, isFetching, refetch } = useCatalog();
  const setPage = useUiStore((state) => state.setPage);
  const openManager = useUiStore((state) => state.openManager);
  const { pages, search } = useMemo(() => buildCatalogPages(catalog), [catalog]);

  if (!catalog) {
    return (
      <div className="grid h-full place-items-center content-center gap-2.5 p-4 text-center text-[13px] text-muted">
        {error && !isFetching
          ? <><AlertTriangle size={20} />{error.message}<Button onClick={() => refetch()}><RefreshCw size={15} />Tentar de novo</Button></>
          : <><Loader2 size={20} className="animate-spin motion-reduce:animate-none" />Carregando catálogo…</>}
      </div>
    );
  }

  return (
    <FlipbookViewer
      title={catalog.title}
      pages={pages}
      renderPage={renderPage}
      search={search}
      initialPage={useUiStore.getState().page}
      onPageChange={setPage}
      onEdit={catalog.editable ? openManager : undefined}
      editLabel="Gerenciar"
      controls={<ThemeButton />}
    />
  );
}

function App() {
  const managing = useUiStore((state) => state.managing);
  if (managing) return <CatalogManager />;
  return <main className="h-dvh"><Reader /></main>;
}

export default App;
