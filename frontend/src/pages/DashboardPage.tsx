import { useCallback, useEffect, useMemo, useState } from "react";
import { getDashboardCommandCenter } from "../api/dashboard.api";
import { SalesCommandCenter } from "../components/dashboard";
import { ErrorState, LoadingState } from "../components/product-ui";
import type { DashboardCommandCenter } from "../types/dashboard";
import type { Lang } from "../types/lead";
import type { Copy } from "./legacy-pages";
import { messageOf } from "../utils/errors";

type DashboardAction = { label: string; page: string; entityType?: string; entityId?: number };

export function DashboardPage({ lang, onOpen, onNavigate, onOpenConversation, onOpenCompany }: {
  t: Copy;
  lang: Lang;
  onOpen: (id: number) => void;
  onNavigate: (page: string) => void;
  onOpenConversation?: (leadId: number, intent: "reply" | "followUp" | "viewConversation") => void;
  onOpenCompany?: (id: number) => void;
}) {
  const [data, setData] = useState<DashboardCommandCenter | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      setData(await getDashboardCommandCenter());
    } catch (reason) {
      setError(messageOf(reason));
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const refreshedAt = useMemo(() => {
    const value = data?.operations?.generatedAt;
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleTimeString(lang === "fa" ? "fa-IR" : "en-US", { hour: "2-digit", minute: "2-digit" });
  }, [data?.operations?.generatedAt, lang]);

  const openAction = useCallback((action: DashboardAction) => {
    if (action.page === "conversations" && action.entityId && onOpenConversation) {
      onOpenConversation(action.entityId, "viewConversation");
      return;
    }
    if (action.page === "profile" && action.entityId) {
      onOpen(action.entityId);
      return;
    }
    if (action.page === "companyProfile" && action.entityId && onOpenCompany) {
      onOpenCompany(action.entityId);
      return;
    }
    onNavigate(action.page);
  }, [onNavigate, onOpen, onOpenCompany, onOpenConversation]);

  if (!data && !error) return <DashboardLoading language={lang} />;
  if (!data && error) return <DashboardError language={lang} message={error} onRetry={load} />;
  if (!data) return null;

  return <SalesCommandCenter data={data} language={lang} refreshedAt={refreshedAt} onRefresh={() => void load()} onAction={openAction} />;
}

function DashboardLoading({ language }: { language: Lang }) {
  const isFa = language === "fa";
  return <div className="dashboardLoadingState"><LoadingState label={isFa ? "در حال مرتب‌سازی تصمیم‌های زنده…" : "Prioritizing live decisions…"} /></div>;
}

function DashboardError({ language, message, onRetry }: { language: Lang; message: string; onRetry: () => void }) {
  const isFa = language === "fa";
  return <div className="dashboardErrorState"><ErrorState title={isFa ? "فضای تصمیم در دسترس نیست" : "Decision workspace is unavailable"} description={message} action={{ label: isFa ? "تلاش دوباره" : "Try again", onClick: onRetry }} /></div>;
}
