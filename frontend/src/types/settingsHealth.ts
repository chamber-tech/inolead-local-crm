export type HealthStatus = "healthy" | "warning" | "error" | "disconnected" | "unavailable" | "unknown";

export type HealthCategory = {
  key: string;
  label: string;
  status: HealthStatus;
  issues: number;
  lastCheckedAt: string;
};

export type HealthLog = {
  id: number;
  service: string;
  action: string;
  status: string;
  message: string;
  likelyAction?: string;
  retryAvailable: boolean;
  createdAt: string;
};

export type AutomationRunHealth = {
  id: number;
  leadId?: number | null;
  companyId?: number | null;
  leadName?: string;
  companyName?: string;
  runType: string;
  status: string;
  stages: Array<{ stage: string; status: string; reason: string; warnings: string[] }>;
  warnings: string[];
  errorMessage: string;
  startedAt: string;
  completedAt?: string;
};

export type ExportLogHealth = {
  id: number;
  artifactId: number;
  artifactType: string;
  title: string;
  exportType: string;
  status: string;
  leadId?: number | null;
  companyId?: number | null;
  leadName?: string;
  companyName?: string;
  externalUrl?: string;
  filename?: string;
  createdAt: string;
};

export type SettingsHealthSummary = {
  generatedAt: string;
  app: { name: string; version: string; mode: string; uptimeSeconds: number; apiBase: string; build: string };
  settings: Record<string, unknown>;
  backend: { status: HealthStatus; message: string; lastCheckedAt: string };
  database: Record<string, unknown> & { status: HealthStatus; counts: Record<string, number>; migrations: Array<{ id: string; appliedAt: string }> };
  google: Record<string, any>;
  ai: Record<string, any>;
  syncLogs: HealthLog[];
  recentErrors: HealthLog[];
  automationRuns: AutomationRunHealth[];
  exportLogs: ExportLogHealth[];
  security: Array<{ label: string; status: HealthStatus; message: string }>;
  categories: HealthCategory[];
  summary: Record<string, unknown>;
};
