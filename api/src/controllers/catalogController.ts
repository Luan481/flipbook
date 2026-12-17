import type { Request, Response } from "express";
import { config } from "../config.ts";
import { query } from "../database.ts";
import { ItemModel } from "../models/item.ts";
import { SectionModel } from "../models/section.ts";
import { catalogView } from "../views/catalog.ts";

export const catalogController = {
  async show(_request: Request, response: Response) {
    const [sections, items] = await Promise.all([SectionModel.list(), ItemModel.list()]);
    response.json(catalogView(config, sections, items));
  },

  async health(_request: Request, response: Response) {
    await query("SELECT 1");
    response.json({ status: "ok" });
  },
};
