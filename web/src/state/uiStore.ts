import { create } from "zustand";

export type Theme = "light" | "dark";

export interface Filters {
  section: string;
  status: "" | "visible" | "hidden";
  query: string;
}

interface UiState {
  theme: Theme;
  page: number;
  managing: boolean;
  filters: Filters;
  toggleTheme: () => void;
  setPage: (page: number) => void;
  openManager: () => void;
  closeManager: () => void;
  setFilters: (filters: Partial<Filters>) => void;
  clearFilters: () => void;
}

const PAGE_PARAM = "pagina";
const THEME_KEY = "flipbook-theme";
const NO_FILTERS: Filters = { section: "", status: "", query: "" };

function pageFromUrl(): number {
  const value = Number.parseInt(new URLSearchParams(window.location.search).get(PAGE_PARAM) || "1", 10);
  return Number.isFinite(value) && value > 0 ? value - 1 : 0;
}

function writePage(page: number) {
  const url = new URL(window.location.href);
  url.searchParams.set(PAGE_PARAM, String(page + 1));
  window.history.replaceState(window.history.state, "", url);
}

function initialTheme(): Theme {
  const saved = window.localStorage.getItem(THEME_KEY);
  if (saved === "dark" || saved === "light") return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle("theme-dark", theme === "dark");
  window.localStorage.setItem(THEME_KEY, theme);
}

export const useUiStore = create<UiState>()((set, get) => ({
  theme: initialTheme(),
  page: pageFromUrl(),
  managing: false,
  filters: NO_FILTERS,
  toggleTheme: () => {
    const theme = get().theme === "dark" ? "light" : "dark";
    applyTheme(theme);
    set({ theme });
  },
  setPage: (page) => {
    writePage(page);
    set({ page });
  },
  openManager: () => set({ managing: true }),
  closeManager: () => set({ managing: false }),
  setFilters: (filters) => set((state) => ({ filters: { ...state.filters, ...filters } })),
  clearFilters: () => set({ filters: NO_FILTERS }),
}));

applyTheme(useUiStore.getState().theme);
