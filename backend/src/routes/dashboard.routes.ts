import { Router } from "express";
import { dashboard } from "../services/leads.service";
import { decisionBriefsRepo } from "../db/repositories/decisionBriefs.repo";
import { refreshCommandCenterBriefs } from "../services/briefs/briefRefresh.service";
import { db } from "../db";
import { getDashboardOperations } from "../services/dashboardOperations.service";
import { createTodayService } from "../services/today.service";

export const dashboardRouter = Router();
const todayService = createTodayService(db);

dashboardRouter.get("/today", (_req, res) => res.json(todayService.getToday()));
dashboardRouter.get("/dashboard", (_req, res) => res.json(dashboard()));
dashboardRouter.get("/dashboard/command-center", (_req, res) => {
  const daily = refreshCommandCenterBriefs();
  const visible = decisionBriefsRepo.list({ visibleOnly: true });
  const byType = (type: string) => visible.filter((brief) => brief.brief_type === type);
  const criticalActions = Array.isArray(daily.payload.critical_actions) ? daily.payload.critical_actions : [];
  const meetings = Array.isArray(daily.payload.meetings_to_prepare) ? daily.payload.meetings_to_prepare : [];
  const auditSignal = db.prepare(`SELECT COUNT(*) AS count FROM intelligence_audit_items i
    WHERE i.status='open' AND i.severity IN ('critical','high')
    AND i.run_id=(SELECT id FROM intelligence_audit_runs WHERE status LIKE 'completed%' ORDER BY id DESC LIMIT 1)`).get() as { count: number };
  res.json({
    critical_actions: criticalActions,
    decision_briefs: visible.filter((brief) => ["lead_decision", "company_entry", "next_best_action"].includes(brief.brief_type)).slice(0, 30),
    upcoming_important_events: meetings,
    strategic_company_watch: byType("company_entry").slice(0, 12),
    message_improvement_queue: byType("message_improvement"),
    meeting_prep_queue: byType("meeting_prep"),
    relationship_risks: byType("relationship_risk"),
    quiet_state: {
      show: daily.payload.quiet_state_message === "No critical action today.",
      title: daily.payload.quiet_state_message || "",
      next_focus: daily.payload.next_focus || ""
    },
    daily_brief: daily,
    generation_mode: "deterministic_cached"
    ,operations: getDashboardOperations()
    ,intelligence_audit_signal: auditSignal.count ? {
      type: "intelligence_audit_needed", label: "Intelligence Audit Needed", count: auditSignal.count, severity: "high"
    } : null
  });
});
