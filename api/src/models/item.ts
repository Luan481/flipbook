import { randomUUID } from "node:crypto";
import type { CatalogItem, ItemInput } from "../../../shared/catalog.ts";
import { query } from "../database.ts";

export interface ItemRow extends Omit<CatalogItem, "updated_at" | "image_url"> {
  updated_at: Date;
  image_version: string | null;
}

export interface Image {
  content: Buffer;
  type: string;
}

type Id = Pick<CatalogItem, "id">;

const columns = (item: ItemInput) => [
  item.section, item.position, item.name, item.code, item.description, JSON.stringify(item.specs), item.price, item.published,
];

export const ItemModel = {
  list: () => query<ItemRow>(
    `SELECT item.id, item.section, item.position, item.name, item.code, item.description, item.specs,
            item.price::text AS price, item.published, item.updated_at, item.image_version
       FROM catalog_items AS item
       JOIN catalog_sections AS section ON section.key = item.section
      WHERE item.deleted_at IS NULL AND section.deleted_at IS NULL
      ORDER BY section.position, section.key, item.position, item.id`,
  ),

  async create(item: ItemInput): Promise<Id | undefined> {
    const [row] = await query<Id>(
      `INSERT INTO catalog_items (section, position, name, code, description, specs, price, published)
       VALUES ($1, COALESCE($2::integer, (SELECT COALESCE(MAX(position), 0) + 1 FROM catalog_items
                                           WHERE section = $1 AND deleted_at IS NULL)), $3, $4, $5, $6, $7, $8)
       RETURNING id`,
      columns(item),
    );
    return row;
  },

  async update(id: number, item: ItemInput): Promise<Id | undefined> {
    const [row] = await query<Id>(
      `UPDATE catalog_items
          SET section = $1,
              position = COALESCE($2::integer, (SELECT COALESCE(MAX(position), 0) + 1 FROM catalog_items
                                                 WHERE section = $1 AND deleted_at IS NULL AND id <> $9)),
              name = $3, code = $4, description = $5, specs = $6, price = $7, published = $8, updated_at = now()
        WHERE id = $9 AND deleted_at IS NULL
       RETURNING id`,
      [...columns(item), id],
    );
    return row;
  },

  async remove(id: number): Promise<Id | undefined> {
    const [row] = await query<Id>(
      "UPDATE catalog_items SET deleted_at = now(), updated_at = now() WHERE id = $1 AND deleted_at IS NULL RETURNING id",
      [id],
    );
    return row;
  },

  async findImage(id: number, includeHidden: boolean): Promise<Image | undefined> {
    const [row] = await query<Image>(
      `SELECT image AS content, image_type AS type FROM catalog_items
        WHERE id = $1 AND deleted_at IS NULL AND image IS NOT NULL AND (published OR $2)`,
      [id, includeHidden],
    );
    return row;
  },

  async saveImage(id: number, image: Image | null): Promise<Id | undefined> {
    const [row] = await query<Id>(
      `UPDATE catalog_items SET image = $2, image_type = $3, image_version = $4, updated_at = now()
        WHERE id = $1 AND deleted_at IS NULL RETURNING id`,
      [id, image?.content ?? null, image?.type ?? null, image && randomUUID().slice(0, 8)],
    );
    return row;
  },
};
