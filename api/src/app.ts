import express from "express";
import { handleError, routeNotFound } from "./middlewares.ts";
import { routes } from "./routes.ts";

export const app = express();

app.disable("x-powered-by");
app.use("/api", routes);
app.use(routeNotFound);
app.use(handleError);
