import { api } from "./client";
import type { CompanyContextPresentation, PersonContextPresentation } from "../types/entityContext";

export const entityContextApi = {
  person: (id: number) => api<PersonContextPresentation>(`/entity-context/person/${id}`),
  company: (id: number) => api<CompanyContextPresentation>(`/entity-context/company/${id}`)
};
