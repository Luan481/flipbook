import { z } from "zod";
import { LIMITS } from "../../../shared/catalog.ts";
import type { ItemInput, SectionInput } from "../../../shared/catalog.ts";
import { countBlocks, textOf } from "../../../shared/formattedText.ts";
import { HttpError } from "../errors.ts";
import { cleanBlocks, cleanInline } from "./richText.ts";

const INVALID = "Dados inválidos.";
const PRICE = "Preço inválido.";
const POSITION = `A ordem deve ser um número inteiro de 0 a ${LIMITS.position}.`;

const text = (label: string, max: number) => z.string(`${label}: envie um texto.`).trim()
  .max(max, `${label}: use até ${max} caracteres.`);
const requiredText = (label: string, max: number) => text(label, max).min(1, `${label}: campo obrigatório.`);

const description = z.string("Descrição: envie um texto.").max(4000, "A descrição é longa demais.")
  .transform(cleanBlocks)
  .refine((html) => textOf(html).length <= LIMITS.description, `A descrição pode ter até ${LIMITS.description} caracteres.`)
  .refine((html) => countBlocks(html) <= LIMITS.descriptionLines, `A descrição pode ter até ${LIMITS.descriptionLines} linhas.`);

const spec = z.string("Especificações: envie uma lista de textos.").max(1000, "A especificação é longa demais.")
  .transform(cleanInline)
  .refine((html) => html !== "", "Há uma especificação vazia.")
  .refine((html) => textOf(html).length <= LIMITS.spec, `Cada especificação pode ter até ${LIMITS.spec} caracteres.`);

const price = z.union([z.string(), z.number()], PRICE)
  .transform((value) => String(value).trim())
  .refine((value) => /^\d{1,10}(\.\d{1,2})?$/.test(value), PRICE);

export const itemSchema: z.ZodType<ItemInput> = z.object({
  section: z.string("Escolha a seção.").trim(),
  position: z.int(POSITION).min(0, POSITION).max(LIMITS.position, POSITION).nullable().default(null),
  name: requiredText("Nome", LIMITS.name),
  code: requiredText("Código", LIMITS.code),
  description: description.default(""),
  specs: z.array(spec, "Especificações: envie uma lista de textos.").max(LIMITS.specs, `Use no máximo ${LIMITS.specs} especificações.`).default([]),
  price: price.nullable().default(null),
  published: z.boolean("Publicado: envie verdadeiro ou falso.").default(true),
}, INVALID);

export const sectionSchema: z.ZodType<SectionInput> = z.object({
  label: requiredText("Nome da seção", LIMITS.sectionLabel),
  summary: text("Resumo", LIMITS.sectionSummary).default(""),
}, INVALID);

export const itemParams = z.object({ id: z.string().regex(/^\d{1,15}$/, "Item inválido.").transform(Number) });
export const sectionParams = z.object({ key: z.string().max(200, "Seção inválida.") });

export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new HttpError(422, result.error.issues[0]?.message ?? INVALID);
  return result.data;
}
