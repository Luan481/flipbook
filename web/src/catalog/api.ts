import type { Catalog, CatalogItem, ItemInput, ItemList, Section, SectionInput } from "../../../shared/catalog";

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  json?: ItemInput | SectionInput;
  file?: File;
}

async function send(path: string, failure: string, { method = "GET", json, file }: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = {};
  if (json) headers["Content-Type"] = "application/json";
  if (file) headers["Content-Type"] = file.type || "application/octet-stream";
  let response: Response;
  try {
    response = await fetch(`/api${path}`, { method, headers, body: json ? JSON.stringify(json) : file });
  } catch {
    throw new Error(`${failure} (sem conexão com a API).`);
  }
  if (response.ok) return response;
  const body: { detail?: unknown } | null = await response.json().catch(() => null);
  throw new Error(typeof body?.detail === "string" ? body.detail : `${failure} (HTTP ${response.status}).`);
}

async function request<T>(path: string, failure: string, options: RequestOptions = {}): Promise<T> {
  const response = await send(path, failure, options);
  try {
    return await response.json() as T;
  } catch {
    throw new Error(`${failure} (resposta inválida da API).`);
  }
}

async function command(path: string, failure: string, options: RequestOptions): Promise<void> {
  await send(path, failure, options);
}

const SAVE_ITEM = "Não foi possível salvar o item";
const SAVE_PHOTO = "Os dados foram salvos, mas não a foto";
const SAVE_SECTION = "Não foi possível salvar a seção";

type ItemId = Pick<CatalogItem, "id">;
type SectionKey = Pick<Section, "key">;

export const catalogApi = {
  catalog: () => request<Catalog>("/catalog", "Não foi possível carregar o catálogo"),
  items: () => request<ItemList>("/items", "Não foi possível carregar os itens"),
  createItem: (json: ItemInput) => request<ItemId>("/items", SAVE_ITEM, { method: "POST", json }),
  updateItem: (id: number, json: ItemInput) => request<ItemId>(`/items/${id}`, SAVE_ITEM, { method: "PUT", json }),
  deleteItem: (id: number) => command(`/items/${id}`, "Não foi possível excluir o item", { method: "DELETE" }),
  uploadImage: (id: number, file: File) => command(`/items/${id}/image`, SAVE_PHOTO, { method: "PUT", file }),
  removeImage: (id: number) => command(`/items/${id}/image`, SAVE_PHOTO, { method: "DELETE" }),
  createSection: (json: SectionInput) => request<SectionKey>("/sections", SAVE_SECTION, { method: "POST", json }),
  updateSection: (key: string, json: SectionInput) => request<SectionKey>(`/sections/${key}`, SAVE_SECTION, { method: "PUT", json }),
  deleteSection: (key: string) => command(`/sections/${key}`, "Não foi possível excluir a seção", { method: "DELETE" }),
};
