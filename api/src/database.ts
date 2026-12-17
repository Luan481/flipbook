import pg from "pg";
import { config } from "./config.ts";
import { HttpError } from "./errors.ts";

const UNAVAILABLE = /^(08|53|57)/;

const SCHEMA_UPDATES = `
  ALTER TABLE catalog_sections ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
  ALTER TABLE catalog_items
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS image BYTEA,
    ADD COLUMN IF NOT EXISTS image_type TEXT,
    ADD COLUMN IF NOT EXISTS image_version TEXT;
`;

pg.types.setTypeParser(pg.types.builtins.INT8, Number);

const pool = new pg.Pool({ connectionString: config.databaseUrl, connectionTimeoutMillis: 5000 });
pool.on("error", (error) => console.error("Conexão com o banco perdida:", error.message));

export async function query<Row extends pg.QueryResultRow>(sql: string, values: unknown[] = []): Promise<Row[]> {
  try {
    return (await pool.query<Row>(sql, values)).rows;
  } catch (error) {
    if (error instanceof pg.DatabaseError && !UNAVAILABLE.test(error.code ?? "")) throw error;
    throw new HttpError(503, "Banco de dados indisponível", { cause: error });
  }
}

export const updateSchema = () => pool.query(SCHEMA_UPDATES);

export const closeDatabase = () => pool.end();
