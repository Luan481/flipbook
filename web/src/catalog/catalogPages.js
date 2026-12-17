/**
 * Turns the catalog that comes from the API into flipbook pages: cover,
 * summary, then for each section a divider followed by one page per item,
 * and the back cover. Also builds the search index the viewer uses.
 */
export const TONES = 3;

const currency =new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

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
    // Each section gets one of the page colors in CatalogPage.css, in turn.
    const tone = sectionIndex % TONES;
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
