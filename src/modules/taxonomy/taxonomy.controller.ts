import type { Request, Response } from "express";
import { listCategories, listTags } from "./taxonomy.service.js";

export async function listCategoriesController(_req: Request, res: Response) {
  const categories = await listCategories();

  return res.status(200).json({ success: true, data: categories });
}

export async function listTagsController(_req: Request, res: Response) {
  const tags = await listTags();

  return res.status(200).json({ success: true, data: tags });
}
