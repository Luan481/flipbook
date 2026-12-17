async function request(path, failure, { method = "GET", json, file } = {}) {
  const headers = {};
  if (json) headers["Content-Type"] = "application/json";
  if (file) headers["Content-Type"] = file.type || "application/octet-stream";
  let response;
  try {
    response = await fetch(`/api${path}`, { method, headers, body: json ? JSON.stringify(json) : file });
  } catch {
    throw new Error(`${failure} (sem conexão com a API).`);
  }
  if (response.status === 204) return null;
  const body = await response.json().catch(() => null);
  if (response.ok && body) return body;
  throw new Error(typeof body?.detail === "string" ? body.detail : `${failure} (HTTP ${response.status}).`);
}

const SAVE_ITEM = "Não foi possível salvar o item";
const SAVE_PHOTO = "Os dados foram salvos, mas não a foto";
const SAVE_SECTION = "Não foi possível salvar a seção";

export const catalogApi = {
  catalog: () => request("/catalog", "Não foi possível carregar o catálogo"),
  items: () => request("/items", "Não foi possível carregar os itens"),
  createItem: (json) => request("/items", SAVE_ITEM, { method: "POST", json }),
  updateItem: (id, json) => request(`/items/${id}`, SAVE_ITEM, { method: "PUT", json }),
  deleteItem: (id) => request(`/items/${id}`, "Não foi possível excluir o item", { method: "DELETE" }),
  uploadImage: (id, file) => request(`/items/${id}/image`, SAVE_PHOTO, { method: "PUT", file }),
  removeImage: (id) => request(`/items/${id}/image`, SAVE_PHOTO, { method: "DELETE" }),
  createSection: (json) => request("/sections", SAVE_SECTION, { method: "POST", json }),
  updateSection: (key, json) => request(`/sections/${key}`, SAVE_SECTION, { method: "PUT", json }),
  deleteSection: (key) => request(`/sections/${key}`, "Não foi possível excluir a seção", { method: "DELETE" }),
};
