import { app } from "./app.ts";
import { config } from "./config.ts";
import { closeDatabase, updateSchema } from "./database.ts";

await updateSchema();

const server = app.listen(config.port, "0.0.0.0", (error) => {
  if (error) throw error;
  console.log(`API no ar na porta ${config.port}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    server.close(() => { void closeDatabase(); });
    server.closeIdleConnections();
  });
}
