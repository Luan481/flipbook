import type { Request, Response } from "express";
import { LIMITS } from "../../../shared/catalog.ts";
import { found, HttpError } from "../errors.ts";
import { SectionModel } from "../models/section.ts";
import { parse, sectionParams, sectionSchema } from "../validation/schemas.ts";

const NOT_FOUND = "Seção não encontrada.";

export const sectionController = {
  async create(request: Request, response: Response) {
    const section = parse(sectionSchema, request.body);
    if (await SectionModel.count() >= LIMITS.sections) {
      throw new HttpError(422, `O sumário comporta no máximo ${LIMITS.sections} seções.`);
    }
    response.status(201).json(await SectionModel.create(section));
  },

  async update(request: Request, response: Response) {
    const { key } = parse(sectionParams, request.params);
    response.json(found(await SectionModel.update(key, parse(sectionSchema, request.body)), NOT_FOUND));
  },

  async remove(request: Request, response: Response) {
    const { key } = parse(sectionParams, request.params);
    found(await SectionModel.remove(key), NOT_FOUND);
    response.status(204).end();
  },
};
