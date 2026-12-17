import type { Request, Response } from "express";
import type { ItemInput } from "../../../shared/catalog.ts";
import { found, HttpError } from "../errors.ts";
import { ItemModel } from "../models/item.ts";
import { SectionModel } from "../models/section.ts";
import { itemParams, itemSchema, parse } from "../validation/schemas.ts";
import { itemListView } from "../views/catalog.ts";

const NOT_FOUND = "Item não encontrado.";

async function readItem(request: Request): Promise<ItemInput> {
  const item = parse(itemSchema, request.body);
  if (!await SectionModel.exists(item.section)) throw new HttpError(422, "Seção não encontrada.");
  return item;
}

export const itemController = {
  async list(_request: Request, response: Response) {
    const [sections, items] = await Promise.all([SectionModel.list(), ItemModel.list()]);
    response.json(itemListView(sections, items));
  },

  async create(request: Request, response: Response) {
    response.status(201).json(await ItemModel.create(await readItem(request)));
  },

  async update(request: Request, response: Response) {
    const { id } = parse(itemParams, request.params);
    response.json(found(await ItemModel.update(id, await readItem(request)), NOT_FOUND));
  },

  async remove(request: Request, response: Response) {
    const { id } = parse(itemParams, request.params);
    found(await ItemModel.remove(id), NOT_FOUND);
    response.status(204).end();
  },
};
