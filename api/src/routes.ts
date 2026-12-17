import express, { Router } from "express";
import { LIMITS } from "../../shared/catalog.ts";
import { catalogController } from "./controllers/catalogController.ts";
import { imageController } from "./controllers/imageController.ts";
import { itemController } from "./controllers/itemController.ts";
import { sectionController } from "./controllers/sectionController.ts";
import { requireEditable } from "./middlewares.ts";

const json = express.json();
const image = express.raw({ type: () => true, limit: LIMITS.imageBytes, inflate: false });

export const routes = Router();

routes.get("/health", catalogController.health);
routes.get("/catalog", catalogController.show);
routes.get("/items/:id/image", imageController.show);

routes.use(requireEditable);

routes.get("/items", itemController.list);
routes.post("/items", json, itemController.create);
routes.put("/items/:id", json, itemController.update);
routes.delete("/items/:id", itemController.remove);

routes.put("/items/:id/image", image, imageController.save);
routes.delete("/items/:id/image", imageController.remove);

routes.post("/sections", json, sectionController.create);
routes.put("/sections/:key", json, sectionController.update);
routes.delete("/sections/:key", sectionController.remove);
