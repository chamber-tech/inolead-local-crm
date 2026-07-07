import { api } from "./client";
import type { DashboardCommandCenter } from "../types/dashboard";

const emptyCommandCenter: DashboardCommandCenter = {
  critical_actions: [],
  decision_briefs: [],
  upcoming_important_events: [],
  strategic_company_watch: [],
  message_improvement_queue: [],
  meeting_prep_queue: [],
  relationship_risks: [],
  quiet_state: { show: true, title: "No critical action today.", next_focus: "Review the highest-priority unsent lead." },
  daily_brief: null,
  generation_mode: "deterministic_cached"
};

export async function getDashboardCommandCenter() {
  const response = await api<Partial<DashboardCommandCenter>>("/dashboard/command-center");
  return {
    ...emptyCommandCenter,
    ...response,
    critical_actions: array(response.critical_actions),
    decision_briefs: array(response.decision_briefs),
    upcoming_important_events: array(response.upcoming_important_events),
    strategic_company_watch: array(response.strategic_company_watch),
    message_improvement_queue: array(response.message_improvement_queue),
    meeting_prep_queue: array(response.meeting_prep_queue),
    relationship_risks: array(response.relationship_risks),
    quiet_state: { ...emptyCommandCenter.quiet_state, ...(response.quiet_state || {}) }
  } satisfies DashboardCommandCenter;
}

function array<T>(value: T[] | undefined): T[] {
  return Array.isArray(value) ? value : [];
}
