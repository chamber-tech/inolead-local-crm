import { api } from "./client";
import type { TodayPresentation } from "../types/today";

export const todayApi = { get: () => api<TodayPresentation>("/today") };
