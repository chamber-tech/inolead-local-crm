import { api } from "./client";
import type { DirectoryMode, DirectoryPresentation } from "../types/directory";

export type DirectoryFilters = { mode: DirectoryMode; q: string; page: number; pageSize: number; quality: string; battlefields: string; recordState: string };
export const directoryApi = { list: (filters: DirectoryFilters) => api<DirectoryPresentation>(`/directory?${new URLSearchParams(Object.entries(filters).map(([key,value]) => [key, String(value)])).toString()}`) };
