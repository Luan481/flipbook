import type { CatalogItem, Section } from "../../../shared/catalog";
import { TONES } from "./tones";

export interface PageItem extends Pick<CatalogItem, "name" | "code" | "description" | "specs" | "price" | "image_url"> {
  id: number | "new";
}

export interface PageSection extends Section {
  items: PageItem[];
}

export interface SummaryEntry extends Section {
  page: number;
  count: number;
  tone: number;
}

export type CatalogPageData = { key: string } & (
  | { kind: "cover" | "back"; title: string }
  | { kind: "summary"; sections: SummaryEntry[] }
  | { kind: "section"; section: PageSection; tone: number }
  | { kind: "item"; section: PageSection; item: PageItem; tone: number; number: number }
);

export interface SearchEntry {
  page: number;
  label: string;
  detail: string;
}

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatMoney(value: string | null): string {
  if (!value) return "";
  const number = Number(value);
  return Number.isFinite(number) ? currency.format(number) : "";
}

export function buildCatalogPages(catalog?: { title: string; sections: PageSection[] }): { pages: CatalogPageData[]; search: SearchEntry[] } {
  const title = catalog?.title ?? "";
  const summary: SummaryEntry[] = [];
  const search: SearchEntry[] = [];
  const pages: CatalogPageData[] = [{ key: "cover", kind: "cover", title }, { key: "summary", kind: "summary", sections: summary }];
  catalog?.sections.forEach((section, sectionIndex) => {
    const tone = sectionIndex % TONES.length;
    summary.push({ key: section.key, label: section.label, summary: section.summary, page: pages.length, count: section.items.length, tone });
    pages.push({ key: `section-${section.key}`, kind: "section", section, tone });
    section.items.forEach((item, index) => {
      search.push({ page: pages.length, label: item.name, detail: `${item.code} · ${section.label}` });
      pages.push({ key: `item-${item.id}`, kind: "item", section, item, tone, number: index + 1 });
    });
  });
  pages.push({ key: "back", kind: "back", title });
  return { pages, search };
}
