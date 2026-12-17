import { HttpError } from "../errors.ts";
import type { Image } from "../models/item.ts";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff]);

const startsWith = (content: Buffer, signature: Buffer) => content.subarray(0, signature.length).equals(signature);

function typeOf(content: Buffer): string | null {
  if (startsWith(content, PNG)) return "image/png";
  if (startsWith(content, JPEG)) return "image/jpeg";
  if (content.toString("latin1", 0, 4) === "RIFF" && content.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
}

export function parseImage(body: unknown): Image {
  const type = Buffer.isBuffer(body) ? typeOf(body) : null;
  if (!Buffer.isBuffer(body) || !type) throw new HttpError(422, "Envie uma imagem PNG, JPEG ou WebP.");
  return { content: body, type };
}
