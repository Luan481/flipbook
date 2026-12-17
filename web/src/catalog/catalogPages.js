import { TONES } from "./tones";

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatMoney(value) {
  if (value === null || value === undefined || value === "") return "";
  const number = Number(value);
  return Number.isFinite(number) ? currency.format(number) : "";
}

export function buildCatalogPages(catalog) {
  const pages = [{ key: "cover", kind: "cover", title: catalog?.title || "" }, { key: "summary", kind: "summary" }];
  const search = [];
  const summary = [];
  (catalog?.sections || []).forEach((section, sectionIndex) => {
    const tone = sectionIndex % TONES.length;
    summary.push({ key: section.key, label: section.label, summary: section.summary, page: pages.length, count: section.items.length, tone });
    pages.push({ key: `section-${section.key}`, kind: "section", section, tone });
    section.items.forEach((item, index) => {
      search.push({ page: pages.length, label: item.name, detail: `${item.code} · ${section.label}` });
      pages.push({ key: `item-${item.id}`, kind: "item", section, item, tone, number: index + 1 });
    });
  });
  pages.push({ key: "back", kind: "back", title: catalog?.title || "" });
  pages[1] = { ...pages[1], sections: summary };
  return { pages, search };
}
