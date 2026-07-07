import { Router } from "express";
import { globalSearch, searchSuggestions } from "../services/globalSearch.service";

export const searchRouter = Router();

searchRouter.get("/search/global", (req, res) => {
  const query = String(req.query.q || "").trim().slice(0, 160);
  if (query.length < 2) return res.json({ query, groups: [], total: 0, generatedAt: new Date().toISOString() });
  res.json(globalSearch(query));
});

searchRouter.get("/search/suggestions", (_req, res) => {
  res.json({ suggestions: searchSuggestions() });
});
