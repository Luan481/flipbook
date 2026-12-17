import type { Request, Response } from "express";
import { config } from "../config.ts";
import { found } from "../errors.ts";
import { ItemModel } from "../models/item.ts";
import { parseImage } from "../validation/image.ts";
import { itemParams, parse } from "../validation/schemas.ts";

const NOT_FOUND = "Item não encontrado.";

export const imageController = {
  async show(request: Request, response: Response) {
    const { id } = parse(itemParams, request.params);
    const image = found(await ItemModel.findImage(id, config.editable), "Imagem não encontrada.");
    response.set({ "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" });
    response.type(image.type).send(image.content);
  },

  async save(request: Request, response: Response) {
    const { id } = parse(itemParams, request.params);
    found(await ItemModel.saveImage(id, parseImage(request.body)), NOT_FOUND);
    response.status(204).end();
  },

  async remove(request: Request, response: Response) {
    const { id } = parse(itemParams, request.params);
    found(await ItemModel.saveImage(id, null), NOT_FOUND);
    response.status(204).end();
  },
};
