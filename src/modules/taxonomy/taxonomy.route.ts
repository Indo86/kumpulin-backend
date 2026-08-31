import { Router } from "express";
import { listCategoriesController, listTagsController } from "./taxonomy.controller.js";

// Public, read-only reference data — categories/tags are a shared taxonomy,
// not organizer-private data, so no authMiddleware here. Two small routers
// (not one shared "taxonomy" resource) so each mounts at its own natural
// path (/categories, /tags) like every other resource in app.ts.
const categoryRouter = Router();
categoryRouter.get("/", listCategoriesController);

const tagRouter = Router();
tagRouter.get("/", listTagsController);

export { categoryRouter, tagRouter };
