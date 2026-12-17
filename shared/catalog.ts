export const LIMITS = {
  name: 45,
  code: 20,
  description: 160,
  descriptionLines: 4,
  specs: 5,
  spec: 50,
  position: 99_999,
  sections: 10,
  sectionLabel: 30,
  sectionSummary: 100,
  imageBytes: 8 * 1024 * 1024,
} as const;

export interface SectionInput {
  label: string;
  summary: string;
}

export interface Section extends SectionInput {
  key: string;
}

export interface ItemInput {
  section: string;
  position: number | null;
  name: string;
  code: string;
  description: string;
  specs: string[];
  price: string | null;
  published: boolean;
}

export interface CatalogItem extends ItemInput {
  id: number;
  position: number;
  updated_at: string;
  image_url: string | null;
}

export interface CatalogSection extends Section {
  items: CatalogItem[];
}

export interface Catalog {
  title: string;
  editable: boolean;
  updated_at: string | null;
  sections: CatalogSection[];
}

export interface ItemList {
  sections: Section[];
  items: CatalogItem[];
}
