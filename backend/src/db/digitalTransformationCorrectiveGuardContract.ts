export const DIGITAL_TRANSFORMATION_CORRECTIVE_TRIGGER_NAMES = {
  strategyVersionInsert: "trg_dt_corrective_strategy_version_insert_guard",
  strategyAuthorityInsert: "trg_dt_corrective_strategy_authority_insert_guard",
  strategyAuthorityUpdate: "trg_dt_corrective_strategy_authority_update_guard",
  promotionInsert: "trg_dt_corrective_promotion_insert_guard",
  promotionUpdate: "trg_dt_corrective_promotion_update_guard",
  initiativeCapabilityInsert: "trg_dt_corrective_initiative_capability_insert_guard",
  initiativeCapabilityUpdate: "trg_dt_corrective_initiative_capability_update_guard",
  inofitVersionInsert: "trg_dt_corrective_inofit_version_insert_guard",
  inofitVersionUpdate: "trg_dt_corrective_inofit_version_update_guard",
  artifactProvenanceInsert: "trg_dt_corrective_artifact_provenance_insert_guard",
  artifactProvenanceUpdate: "trg_dt_corrective_artifact_provenance_update_guard",
  eventProvenanceInsert: "trg_dt_corrective_event_provenance_insert_guard",
  eventProvenanceUpdate: "trg_dt_corrective_event_provenance_update_guard"
} as const;

export type DigitalTransformationEnforcementMode = "native_fk" | "corrective_trigger" | "missing";
