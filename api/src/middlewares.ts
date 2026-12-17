import type { NextFunction, Request, Response } from "express";
import { LIMITS } from "../../shared/catalog.ts";
import { config } from "./config.ts";
import { HttpError } from "./errors.ts";

export function requireEditable(_request: Request, _response: Response, next: NextFunction) {
  if (!config.editable) throw new HttpError(403, "Este catálogo é só leitura.");
  next();
}

export function routeNotFound() {
  throw new HttpError(404, "Rota não encontrada.");
}

function toHttpError(error: unknown): HttpError {
  if (error instanceof HttpError) return error;
  const { status, limit } = error as { status?: number; limit?: number };
  if (status === 413) return new HttpError(413, limit === LIMITS.imageBytes ? "A imagem deve ter no máximo 8 MB." : "Dados grandes demais.");
  if (status && status >= 400 && status < 500) return new HttpError(status, "Requisição inválida.");
  return new HttpError(500, "Erro interno da API. Tente de novo.", { cause: error });
}

export function handleError(error: unknown, _request: Request, response: Response, next: NextFunction) {
  if (response.headersSent) {
    next(error);
    return;
  }
  const { status, message, cause } = toHttpError(error);
  if (cause) console.error(cause);
  response.status(status).json({ detail: message });
}
