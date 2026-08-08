export type AppPage = "dashboard" | "add" | "automation" | "leads" | "companies" | "companyProfile" | "battlefields" | "battlefieldWorkspace" | "archived" | "meetings" | "conversations" | "proposals" | "emails" | "settings" | "logs" | "audit" | "profile";

export const persistedPage = (page: string) => page === "profile" ? "leads" : page === "companyProfile" ? "companies" : page === "battlefieldWorkspace" ? "battlefields" : page;
