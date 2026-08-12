export type DigitalTransformationCapabilitySemanticCorrection = {
  key: string;
  relevanceSignals: string[];
  appropriateOutcomes: string[];
  evidenceSensitiveClaims: string[];
};

// Canonical reviewed semantics from Phase 51G-A section 6.2. This structure is
// deliberately limited to the three migration-owned fields approved for repair.
export const DIGITAL_TRANSFORMATION_CAPABILITY_SEMANTIC_CORRECTIONS:
DigitalTransformationCapabilitySemanticCorrection[] = [
  { key:"customer_revenue_operations", relevanceSignals:["High-touch sales","branches","repeat customers","manual follow-up"], appropriateOutcomes:["ownership","visibility"], evidenceSensitiveClaims:["missing-system claims","conversion claims"] },
  { key:"digital_customer_service", relevanceSignals:["Public customer journeys","online service signals","multi-channel operations"], appropriateOutcomes:["clearer service access"], evidenceSensitiveClaims:["current journey gaps"] },
  { key:"operational_workflow_control", relevanceSignals:["Multiple teams/locations","regulated handoffs","spreadsheets/forms"], appropriateOutcomes:["traceability","coordination"], evidenceSensitiveClaims:["pain severity"] },
  { key:"management_intelligence", relevanceSignals:["Multi-unit operations","reporting roles","transformation portfolio"], appropriateOutcomes:["decision visibility"], evidenceSensitiveClaims:["data fragmentation","KPI gaps"] },
  { key:"integration_interoperability", relevanceSignals:["Multiple known systems","integration hiring","import/export processes"], appropriateOutcomes:["continuity","reduced manual transfer"], evidenceSensitiveClaims:["current stack claims"] },
  { key:"document_knowledge_operations", relevanceSignals:["Document-heavy or regulated work","distributed workforce"], appropriateOutcomes:["version control","auditability"], evidenceSensitiveClaims:["compliance gaps"] },
  { key:"workforce_internal_services", relevanceSignals:["Distributed teams","branch staffing","repeated requests"], appropriateOutcomes:["process consistency"], evidenceSensitiveClaims:["workforce pain claims"] },
  { key:"industry_operations", relevanceSignals:["Complex physical operations","role/process evidence"], appropriateOutcomes:["traceability","operational control"], evidenceSensitiveClaims:["all Company-specific gaps"] },
  { key:"geo_multilingual_operations", relevanceSignals:["Multi-country/branch","multilingual public signals"], appropriateOutcomes:["consistent regional service"], evidenceSensitiveClaims:["language and localization need"] },
  { key:"intelligent_automation", relevanceSignals:["Repetitive information work","review bottlenecks"], appropriateOutcomes:["assisted throughput"], evidenceSensitiveClaims:["accuracy","ROI","autonomy claims"] },
  { key:"digital_sovereignty_security", relevanceSignals:["Strategic or sensitive systems","lock-in concerns"], appropriateOutcomes:["control","portability"], evidenceSensitiveClaims:["regulatory claims","security claims"] },
  { key:"focused_transformation_pilot", relevanceSignals:["Uncertain priorities","broad roadmap"], appropriateOutcomes:["learning","proof of operational relevance"], evidenceSensitiveClaims:["timeline claims","cost claims","value claims"] }
].sort((left, right) => left.key.localeCompare(right.key));

export function semanticCorrectionJson(correction: DigitalTransformationCapabilitySemanticCorrection) {
  return {
    relevanceSignalsJson: JSON.stringify(correction.relevanceSignals),
    appropriateOutcomesJson: JSON.stringify(correction.appropriateOutcomes),
    evidenceSensitiveClaimsJson: JSON.stringify(correction.evidenceSensitiveClaims)
  };
}
