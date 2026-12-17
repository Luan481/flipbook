import { randomUUID } from "node:crypto";
import type { Section, SectionInput } from "../../../shared/catalog.ts";
import { query } from "../database.ts";

type Key = Pick<Section, "key">;

export const SectionModel = {
  list: () => query<Section>(
    "SELECT key, label, summary FROM catalog_sections WHERE deleted_at IS NULL ORDER BY position, key",
  ),

  async exists(key: string): Promise<boolean> {
    const rows = await query("SELECT 1 FROM catalog_sections WHERE key = $1 AND deleted_at IS NULL", [key]);
    return rows.length > 0;
  },

  async count(): Promise<number> {
    const [row] = await query<{ total: number }>("SELECT COUNT(*) AS total FROM catalog_sections WHERE deleted_at IS NULL");
    return row?.total ?? 0;
  },

  async create({ label, summary }: SectionInput): Promise<Key | undefined> {
    const [row] = await query<Key>(
      `INSERT INTO catalog_sections (key, label, summary, position)
       SELECT $1, $2, $3, COALESCE(MAX(position), 0) + 1 FROM catalog_sections
       RETURNING key`,
      [`secao-${randomUUID().slice(0, 8)}`, label, summary],
    );
    return row;
  },

  async update(key: string, { label, summary }: SectionInput): Promise<Key | undefined> {
    const [row] = await query<Key>(
      "UPDATE catalog_sections SET label = $2, summary = $3 WHERE key = $1 AND deleted_at IS NULL RETURNING key",
      [key, label, summary],
    );
    return row;
  },

  async remove(key: string): Promise<Key | undefined> {
    const [row] = await query<Key>(
      "UPDATE catalog_sections SET deleted_at = now() WHERE key = $1 AND deleted_at IS NULL RETURNING key",
      [key],
    );
    return row;
  },
};
