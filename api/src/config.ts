const { env } = process;

export const config = {
  port: 8000,
  databaseUrl: env.DATABASE_URL ?? "postgresql://flipbook:flipbook@localhost:5432/flipbook",
  title: env.CATALOG_TITLE ?? "Catálogo de exemplo",
  editable: ["1", "true", "yes"].includes((env.CATALOG_EDITABLE ?? "true").trim().toLowerCase()),
};
