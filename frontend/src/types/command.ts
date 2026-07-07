export type CommandAction = {
  type: "open_page" | "open_entity" | "copy_summary";
  label: string;
  page?: string;
  entityType?: string;
  entityId?: number;
  summary?: string;
};

export type GlobalSearchResult = {
  id: string;
  type: string;
  title: string;
  subtitle: string;
  preview: string;
  priority?: string;
  freshness?: string;
  score: number;
  actions: CommandAction[];
};

export type GlobalSearchGroup = {
  key: string;
  label: string;
  results: GlobalSearchResult[];
  total: number;
};

export type GlobalSearchResponse = {
  query: string;
  groups: GlobalSearchGroup[];
  total: number;
  generatedAt: string;
};

export type AskMode = "deterministic" | "ai_synthesis";

export type AskEntity = {
  type: string;
  id: number | string;
  title: string;
  subtitle?: string;
  page?: string;
};

export type AskAnswer = {
  answer: string;
  mode_used: AskMode;
  ai_used: boolean;
  entities: AskEntity[];
  counts: Record<string, number>;
  recommendations: string[];
  source_summary: string;
  limitations: string[];
  actions: CommandAction[];
};

export type CommandNotification = {
  key: string;
  category: string;
  title: string;
  entity: string;
  reason: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  freshness: string;
  recommendedAction: string;
  primaryAction: CommandAction;
  source: string;
  status: "active" | "read" | "dismissed" | "snoozed" | "resolved" | "expired";
};

export type NotificationGroup = {
  category: string;
  count: number;
  items: CommandNotification[];
};

export type NotificationsResponse = {
  generatedAt: string;
  total: number;
  unread: number;
  groups: NotificationGroup[];
};
