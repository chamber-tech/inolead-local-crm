import type Database from "better-sqlite3";

export const DIGITAL_TRANSFORMATION_DATA_FOUNDATION_MIGRATION_ID =
  "2026-08-08-digital-transformation-data-foundation-v1";

type CapabilitySeed = {
  key: string;
  name: string;
  layer: string;
  problem: string;
  outputs: string[];
  verified: string[];
  dependencies: string[];
  exclusions: string[];
  relevanceSignals: string[];
  appropriateOutcomes: string[];
  evidenceSensitiveClaims: string[];
};

const capabilitySeeds: CapabilitySeed[] = [
  {
    key: "customer_revenue_operations", name: "Customer & Revenue Operations", layer: "customer and revenue",
    problem: "Fragmented lead, customer, follow-up, service, loyalty, or pipeline workflows",
    outputs: ["custom CRM", "sales portal", "customer data workflow"], verified: ["Custom CRM and Sales Operations Portal"],
    dependencies: ["defined customer or revenue process"], exclusions: ["does not imply the Company lacks a CRM"],
    relevanceSignals: ["High-touch sales", "branches", "repeat customers", "manual follow-up"],
    appropriateOutcomes: ["ownership", "visibility"], evidenceSensitiveClaims: ["missing-system claims", "conversion claims"]
  },
  {
    key: "digital_customer_service", name: "Digital Customer Service & Portals", layer: "customer experience",
    problem: "Disconnected booking, ordering, onboarding, self-service, status, or communication journeys",
    outputs: ["customer portals", "dedicated digital service layers"], verified: ["Customer-facing custom platforms"],
    dependencies: ["identifiable customer journey", "known integration context"], exclusions: ["not a generic website redesign"],
    relevanceSignals: ["Public customer journeys", "online service signals", "multi-channel operations"],
    appropriateOutcomes: ["clearer service access"], evidenceSensitiveClaims: ["current journey gaps"]
  },
  {
    key: "operational_workflow_control", name: "Operational Workflow & Control", layer: "operations",
    problem: "Approval-heavy, handoff-heavy, branch, field, or service-delivery processes",
    outputs: ["operations portal", "BPMS", "case and workflow layer"], verified: ["Operations Portal", "Workflow Automation/BPMS"],
    dependencies: ["defined process ownership and rules"], exclusions: ["does not imply current operations are inefficient"],
    relevanceSignals: ["Multiple teams/locations", "regulated handoffs", "spreadsheets/forms"],
    appropriateOutcomes: ["traceability", "coordination"], evidenceSensitiveClaims: ["pain severity"]
  },
  {
    key: "management_intelligence", name: "Management Intelligence & BI", layer: "decision management",
    problem: "Fragmented operational reporting and action visibility",
    outputs: ["KPI cockpit", "control tower", "executive reporting layer"], verified: ["BI and Executive Dashboard"],
    dependencies: ["reliable data sources", "defined metrics"], exclusions: ["not a decorative dashboard"],
    relevanceSignals: ["Multi-unit operations", "reporting roles", "transformation portfolio"],
    appropriateOutcomes: ["decision visibility"], evidenceSensitiveClaims: ["data fragmentation", "KPI gaps"]
  },
  {
    key: "integration_interoperability", name: "Integration & Interoperability", layer: "technology enablement",
    problem: "Disconnected systems and repeated data movement",
    outputs: ["API-first integration layer", "controlled connectors"], verified: ["API-first Integration Layer"],
    dependencies: ["accessible systems and interfaces"], exclusions: ["does not imply replacement or that APIs exist"],
    relevanceSignals: ["Multiple known systems", "integration hiring", "import/export processes"],
    appropriateOutcomes: ["continuity", "reduced manual transfer"], evidenceSensitiveClaims: ["current stack claims"]
  },
  {
    key: "document_knowledge_operations", name: "Document & Knowledge Operations", layer: "information operations",
    problem: "Uncontrolled contracts, approvals, documents, records, knowledge, training, or search",
    outputs: ["DMS", "knowledge and training portal"], verified: ["DMS and dedicated knowledge workflows"],
    dependencies: ["defined document lifecycle and access rules"], exclusions: ["not generic cloud storage"],
    relevanceSignals: ["Document-heavy or regulated work", "distributed workforce"],
    appropriateOutcomes: ["version control", "auditability"], evidenceSensitiveClaims: ["compliance gaps"]
  },
  {
    key: "workforce_internal_services", name: "Workforce & Internal Service Workflows", layer: "workforce",
    problem: "Repeated internal requests, onboarding, scheduling, training, or people-service workflows",
    outputs: ["tailored workforce modules", "internal service portals"], verified: ["Custom internal platform and workflow engineering"],
    dependencies: ["defined workforce processes"], exclusions: ["does not imply HR replacement"],
    relevanceSignals: ["Distributed teams", "branch staffing", "repeated requests"],
    appropriateOutcomes: ["process consistency"], evidenceSensitiveClaims: ["workforce pain claims"]
  },
  {
    key: "industry_operations", name: "Industry Operations Systems", layer: "industry core operations",
    problem: "Domain workflows across inventory, procurement, production, quality, maintenance, assets, field operations, or collections",
    outputs: ["custom industry operations modules"], verified: ["Custom enterprise/ERP/SCM-style modules"],
    dependencies: ["validated domain evidence", "verified delivery competence"], exclusions: ["not approval of a monolithic ERP or every listed module"],
    relevanceSignals: ["Complex physical operations", "role/process evidence"],
    appropriateOutcomes: ["traceability", "operational control"], evidenceSensitiveClaims: ["all Company-specific gaps"]
  },
  {
    key: "geo_multilingual_operations", name: "Geo-aware & Multilingual Operations", layer: "regional enablement",
    problem: "Multiple languages, directions, regions, entities, or branches",
    outputs: ["localized platform behavior"], verified: ["Geo-aware and multilingual platform engineering"],
    dependencies: ["verified regional or multilingual workflow"], exclusions: ["not a standalone transformation thesis without a business workflow"],
    relevanceSignals: ["Multi-country/branch", "multilingual public signals"],
    appropriateOutcomes: ["consistent regional service"], evidenceSensitiveClaims: ["language and localization need"]
  },
  {
    key: "intelligent_automation", name: "AI & Intelligent Automation", layer: "decision and process augmentation",
    problem: "Bounded classification, extraction, assistance, or decision support inside a verified workflow",
    outputs: ["governed assistance", "bounded automation"], verified: ["Hybrid AI + human engineering", "custom automation"],
    dependencies: ["governed data", "defined human decision", "fallback"], exclusions: ["never an autonomous promise or standalone AI slogan"],
    relevanceSignals: ["Repetitive information work", "review bottlenecks"],
    appropriateOutcomes: ["assisted throughput"], evidenceSensitiveClaims: ["accuracy", "ROI", "autonomy claims"]
  },
  {
    key: "digital_sovereignty_security", name: "Digital Sovereignty & Security Alignment", layer: "cross-cutting governance",
    problem: "Ownership, vendor dependency, architecture control, client testing, and security alignment",
    outputs: ["modular client-controlled architecture"], verified: ["Source-code ownership", "modular architecture", "client-controlled hosting and testing"],
    dependencies: ["explicit governance requirements"], exclusions: ["not proof of compliance or security certification", "never guarantees security"],
    relevanceSignals: ["Strategic or sensitive systems", "lock-in concerns"],
    appropriateOutcomes: ["control", "portability"], evidenceSensitiveClaims: ["regulatory claims", "security claims"]
  },
  {
    key: "focused_transformation_pilot", name: "Focused Transformation Pilot", layer: "delivery and validation",
    problem: "Need to validate one coherent business outcome before broad rollout",
    outputs: ["bounded pilot", "focused first module"], verified: ["Focused first-scope delivery method"],
    dependencies: ["feasible reviewed scope"], exclusions: ["not a universal 30-day promise", "not a free-offer requirement"],
    relevanceSignals: ["Uncertain priorities", "broad roadmap"],
    appropriateOutcomes: ["learning", "proof of operational relevance"], evidenceSensitiveClaims: ["timeline claims", "cost claims", "value claims"]
  }
];

export function migrateDigitalTransformationDataFoundation(database: Database.Database) {
  if (database.prepare("SELECT id FROM schema_migrations WHERE id=?")
    .get(DIGITAL_TRANSFORMATION_DATA_FOUNDATION_MIGRATION_ID)) return getStats(database);

  database.transaction(() => {
    createTables(database);
    addInoFitColumns(database);
    createIndexes(database);
    seedCapabilityLibrary(database);
    database.prepare("INSERT INTO schema_migrations (id) VALUES (?)")
      .run(DIGITAL_TRANSFORMATION_DATA_FOUNDATION_MIGRATION_ID);
  })();
  return getStats(database);
}

export function getDigitalTransformationDataFoundationStats(database: Database.Database) {
  return getStats(database);
}

function createTables(database: Database.Database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS opportunity_commercial_strategy_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE RESTRICT,
      version_number INTEGER NOT NULL CHECK (version_number > 0),
      strategy TEXT NOT NULL CHECK (strategy IN ('unknown','direct_customer','partner_reseller','investor','strategic_relationship')),
      review_state TEXT NOT NULL DEFAULT 'proposed' CHECK (review_state IN ('proposed','reviewed','rejected')),
      reason TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT '',
      compatibility_signals_json TEXT NOT NULL DEFAULT '[]', actor_json TEXT NOT NULL DEFAULT '{}',
      reviewed_by TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      reviewed_at TEXT DEFAULT '',
      UNIQUE(opportunity_id, version_number), UNIQUE(id, opportunity_id)
    );
    CREATE TABLE IF NOT EXISTS opportunity_commercial_strategies (
      opportunity_id INTEGER PRIMARY KEY REFERENCES opportunities(id) ON DELETE RESTRICT,
      current_version_id INTEGER NOT NULL UNIQUE,
      row_version INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0),
      updated_by TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (current_version_id, opportunity_id)
        REFERENCES opportunity_commercial_strategy_versions(id, opportunity_id) ON DELETE RESTRICT
    );
    CREATE TABLE IF NOT EXISTS capability_library_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT, version_number INTEGER NOT NULL UNIQUE CHECK (version_number > 0),
      label TEXT NOT NULL, lifecycle TEXT NOT NULL CHECK (lifecycle IN ('draft','active','deprecated','archived')),
      provenance_json TEXT NOT NULL DEFAULT '{}', created_by TEXT NOT NULL DEFAULT '',
      published_by TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      published_at TEXT DEFAULT '', row_version INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0)
    );
    CREATE TABLE IF NOT EXISTS capability_definitions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      library_version_id INTEGER NOT NULL REFERENCES capability_library_versions(id) ON DELETE RESTRICT,
      capability_key TEXT NOT NULL, display_name TEXT NOT NULL, business_layer TEXT NOT NULL,
      problem_class TEXT NOT NULL, outputs_json TEXT NOT NULL DEFAULT '[]',
      verified_capabilities_json TEXT NOT NULL DEFAULT '[]', dependencies_json TEXT NOT NULL DEFAULT '[]',
      exclusions_json TEXT NOT NULL DEFAULT '[]', relevance_signals_json TEXT NOT NULL DEFAULT '[]',
      appropriate_outcomes_json TEXT NOT NULL DEFAULT '[]', evidence_sensitive_claims_json TEXT NOT NULL DEFAULT '[]',
      provenance_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(library_version_id, capability_key), UNIQUE(id, library_version_id)
    );
    CREATE TABLE IF NOT EXISTS industry_taxonomy (
      id INTEGER PRIMARY KEY AUTOINCREMENT, industry_key TEXT NOT NULL UNIQUE, display_label TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '', lifecycle TEXT NOT NULL DEFAULT 'active'
        CHECK (lifecycle IN ('active','deprecated','archived')),
      provenance_json TEXT NOT NULL DEFAULT '{}', created_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      row_version INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0)
    );
    CREATE TABLE IF NOT EXISTS company_industry_classification_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
      version_number INTEGER NOT NULL CHECK (version_number > 0),
      industry_id INTEGER REFERENCES industry_taxonomy(id) ON DELETE RESTRICT,
      review_state TEXT NOT NULL CHECK (review_state IN ('proposed','reviewed','rejected')),
      confidence_context TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT '',
      compatibility_signals_json TEXT NOT NULL DEFAULT '[]', provenance_json TEXT NOT NULL DEFAULT '{}',
      actor_json TEXT NOT NULL DEFAULT '{}', reviewed_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, reviewed_at TEXT DEFAULT '',
      UNIQUE(company_id, version_number), UNIQUE(id, company_id)
    );
    CREATE TABLE IF NOT EXISTS company_industry_classifications (
      company_id INTEGER PRIMARY KEY REFERENCES companies(id) ON DELETE RESTRICT,
      current_reviewed_version_id INTEGER NOT NULL UNIQUE,
      row_version INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0),
      updated_by TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (current_reviewed_version_id, company_id)
        REFERENCES company_industry_classification_versions(id, company_id) ON DELETE RESTRICT
    );
    CREATE TABLE IF NOT EXISTS industry_playbook_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      industry_id INTEGER NOT NULL REFERENCES industry_taxonomy(id) ON DELETE RESTRICT,
      version_number INTEGER NOT NULL CHECK (version_number > 0), label TEXT NOT NULL,
      lifecycle TEXT NOT NULL CHECK (lifecycle IN ('draft','active','deprecated','archived')),
      capability_library_version_id INTEGER NOT NULL REFERENCES capability_library_versions(id) ON DELETE RESTRICT,
      operating_model_json TEXT NOT NULL DEFAULT '[]', transformation_layers_json TEXT NOT NULL DEFAULT '[]',
      process_areas_json TEXT NOT NULL DEFAULT '[]', bottleneck_hypotheses_json TEXT NOT NULL DEFAULT '[]',
      maturity_signals_json TEXT NOT NULL DEFAULT '[]', opportunity_patterns_json TEXT NOT NULL DEFAULT '[]',
      system_layers_json TEXT NOT NULL DEFAULT '[]', dependencies_json TEXT NOT NULL DEFAULT '[]',
      exclusions_json TEXT NOT NULL DEFAULT '[]', evidence_requirements_json TEXT NOT NULL DEFAULT '[]',
      validation_questions_json TEXT NOT NULL DEFAULT '[]', sequencing_json TEXT NOT NULL DEFAULT '[]',
      examples_json TEXT NOT NULL DEFAULT '[]', provenance_json TEXT NOT NULL DEFAULT '{}',
      created_by TEXT NOT NULL DEFAULT '', published_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, published_at TEXT DEFAULT '',
      row_version INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0),
      UNIQUE(industry_id, version_number), UNIQUE(id, capability_library_version_id)
    );
    CREATE TABLE IF NOT EXISTS industry_playbook_capabilities (
      playbook_version_id INTEGER NOT NULL, capability_definition_id INTEGER NOT NULL,
      capability_library_version_id INTEGER NOT NULL,
      PRIMARY KEY(playbook_version_id, capability_definition_id),
      FOREIGN KEY (playbook_version_id, capability_library_version_id)
        REFERENCES industry_playbook_versions(id, capability_library_version_id) ON DELETE RESTRICT,
      FOREIGN KEY (capability_definition_id, capability_library_version_id)
        REFERENCES capability_definitions(id, library_version_id) ON DELETE RESTRICT
    );
    CREATE TABLE IF NOT EXISTS company_transformation_maps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL UNIQUE REFERENCES companies(id) ON DELETE RESTRICT,
      current_reviewed_version_id INTEGER UNIQUE,
      row_version INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0),
      created_by TEXT NOT NULL DEFAULT '', updated_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(id, company_id),
      FOREIGN KEY (current_reviewed_version_id, id)
        REFERENCES company_transformation_map_versions(id, map_id) ON DELETE RESTRICT
    );
    CREATE TABLE IF NOT EXISTS company_transformation_map_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT, map_id INTEGER NOT NULL, company_id INTEGER NOT NULL,
      version_number INTEGER NOT NULL CHECK (version_number > 0),
      parent_version_id INTEGER REFERENCES company_transformation_map_versions(id) ON DELETE SET NULL,
      lifecycle TEXT NOT NULL CHECK (lifecycle IN ('draft','reviewed','superseded','archived')),
      industry_classification_version_id INTEGER NOT NULL,
      playbook_version_id INTEGER NOT NULL REFERENCES industry_playbook_versions(id) ON DELETE RESTRICT,
      capability_library_version_id INTEGER NOT NULL REFERENCES capability_library_versions(id) ON DELETE RESTRICT,
      b3_profile_id INTEGER REFERENCES b3_profiles(id) ON DELETE SET NULL,
      b3_content_hash TEXT NOT NULL DEFAULT '', b3_context_snapshot_json TEXT NOT NULL DEFAULT '{}',
      overall_confidence_json TEXT NOT NULL DEFAULT '{}', unknowns_json TEXT NOT NULL DEFAULT '[]',
      exclusions_json TEXT NOT NULL DEFAULT '[]', evidence_snapshot_json TEXT NOT NULL DEFAULT '[]',
      provenance_json TEXT NOT NULL DEFAULT '{}', created_by TEXT NOT NULL DEFAULT '', reviewed_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, reviewed_at TEXT DEFAULT '',
      row_version INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0),
      UNIQUE(map_id, version_number), UNIQUE(id, map_id), UNIQUE(id, company_id),
      UNIQUE(id, capability_library_version_id),
      FOREIGN KEY (map_id, company_id) REFERENCES company_transformation_maps(id, company_id) ON DELETE RESTRICT,
      FOREIGN KEY (industry_classification_version_id, company_id)
        REFERENCES company_industry_classification_versions(id, company_id) ON DELETE RESTRICT,
      FOREIGN KEY (playbook_version_id, capability_library_version_id)
        REFERENCES industry_playbook_versions(id, capability_library_version_id) ON DELETE RESTRICT
    );
    CREATE TABLE IF NOT EXISTS transformation_initiatives (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      map_version_id INTEGER NOT NULL REFERENCES company_transformation_map_versions(id) ON DELETE RESTRICT,
      initiative_key TEXT NOT NULL, title TEXT NOT NULL, transformation_theme TEXT NOT NULL DEFAULT '',
      business_problem_or_hypothesis TEXT NOT NULL DEFAULT '', rationale TEXT NOT NULL,
      proposed_system_or_process_layer TEXT NOT NULL DEFAULT '', expected_business_outcome TEXT NOT NULL DEFAULT '',
      priority TEXT NOT NULL DEFAULT 'unprioritized' CHECK (priority IN ('high','medium','low','unprioritized')),
      priority_rationale TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'candidate'
        CHECK (status IN ('candidate','excluded')),
      confidence_json TEXT NOT NULL DEFAULT '{}', dependencies_json TEXT NOT NULL DEFAULT '[]',
      unknowns_json TEXT NOT NULL DEFAULT '[]', exclusions_json TEXT NOT NULL DEFAULT '[]',
      possible_first_scope TEXT DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(map_version_id, initiative_key), UNIQUE(id, map_version_id)
    );
    CREATE TABLE IF NOT EXISTS transformation_initiative_capabilities (
      initiative_id INTEGER NOT NULL, map_version_id INTEGER NOT NULL,
      capability_definition_id INTEGER NOT NULL, capability_library_version_id INTEGER NOT NULL,
      PRIMARY KEY(initiative_id, capability_definition_id),
      FOREIGN KEY (initiative_id, map_version_id)
        REFERENCES transformation_initiatives(id, map_version_id) ON DELETE RESTRICT,
      FOREIGN KEY (map_version_id, capability_library_version_id)
        REFERENCES company_transformation_map_versions(id, capability_library_version_id) ON DELETE RESTRICT,
      FOREIGN KEY (capability_definition_id, capability_library_version_id)
        REFERENCES capability_definitions(id, library_version_id) ON DELETE RESTRICT
    );
    CREATE TABLE IF NOT EXISTS transformation_claims (
      id INTEGER PRIMARY KEY AUTOINCREMENT, map_version_id INTEGER NOT NULL,
      initiative_id INTEGER, claim_key TEXT NOT NULL,
      claim_type TEXT NOT NULL CHECK (claim_type IN ('fact','evidence_based_inference','hypothesis','unknown')),
      statement TEXT NOT NULL, confidence_context TEXT NOT NULL DEFAULT '',
      provenance_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(map_version_id, claim_key),
      FOREIGN KEY (map_version_id) REFERENCES company_transformation_map_versions(id) ON DELETE RESTRICT,
      FOREIGN KEY (initiative_id, map_version_id)
        REFERENCES transformation_initiatives(id, map_version_id) ON DELETE RESTRICT
    );
    CREATE TABLE IF NOT EXISTS transformation_claim_evidence (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      claim_id INTEGER NOT NULL REFERENCES transformation_claims(id) ON DELETE RESTRICT,
      source_evidence_id INTEGER REFERENCES source_evidence(id) ON DELETE SET NULL,
      source_type_snapshot TEXT NOT NULL, title_snapshot TEXT NOT NULL DEFAULT '',
      excerpt_snapshot TEXT NOT NULL, observed_at_snapshot TEXT DEFAULT '',
      confidence_snapshot TEXT NOT NULL DEFAULT '', content_hash TEXT NOT NULL DEFAULT '',
      provenance_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(claim_id, source_evidence_id, content_hash)
    );
    CREATE TABLE IF NOT EXISTS transformation_initiative_opportunity_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      initiative_id INTEGER NOT NULL UNIQUE, map_version_id INTEGER NOT NULL,
      company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
      opportunity_id INTEGER NOT NULL,
      strategy_version_id INTEGER NOT NULL,
      link_type TEXT NOT NULL CHECK (link_type IN ('linked_existing','created_existing_opportunity')),
      action_request_id INTEGER REFERENCES action_requests(id) ON DELETE SET NULL,
      actor_json TEXT NOT NULL DEFAULT '{}', action_reason TEXT NOT NULL,
      idempotency_key TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (initiative_id, map_version_id)
        REFERENCES transformation_initiatives(id, map_version_id) ON DELETE RESTRICT,
      FOREIGN KEY (map_version_id, company_id)
        REFERENCES company_transformation_map_versions(id, company_id) ON DELETE RESTRICT,
      FOREIGN KEY (opportunity_id, company_id)
        REFERENCES opportunities(id, company_id) ON DELETE RESTRICT,
      FOREIGN KEY (strategy_version_id, opportunity_id)
        REFERENCES opportunity_commercial_strategy_versions(id, opportunity_id) ON DELETE RESTRICT
    );
    CREATE TABLE IF NOT EXISTS inofit_offer_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inofit_offer_id INTEGER NOT NULL REFERENCES inofit_offers(id) ON DELETE RESTRICT,
      version_number INTEGER NOT NULL CHECK (version_number > 0),
      parent_version_id INTEGER REFERENCES inofit_offer_versions(id) ON DELETE SET NULL,
      offer TEXT NOT NULL DEFAULT '', confidence TEXT NOT NULL DEFAULT '',
      map_version_id INTEGER REFERENCES company_transformation_map_versions(id) ON DELETE RESTRICT,
      initiative_id INTEGER REFERENCES transformation_initiatives(id) ON DELETE RESTRICT,
      strategy_version_id INTEGER REFERENCES opportunity_commercial_strategy_versions(id) ON DELETE RESTRICT,
      capability_library_version_id INTEGER REFERENCES capability_library_versions(id) ON DELETE RESTRICT,
      playbook_version_id INTEGER REFERENCES industry_playbook_versions(id) ON DELETE RESTRICT,
      source_opportunity_inofit_version_id INTEGER REFERENCES inofit_offer_versions(id) ON DELETE RESTRICT,
      opportunity_id INTEGER REFERENCES opportunities(id) ON DELETE RESTRICT,
      evidence_snapshot_json TEXT NOT NULL DEFAULT '[]', provenance_json TEXT NOT NULL DEFAULT '{}',
      created_by TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(inofit_offer_id, version_number), UNIQUE(id, inofit_offer_id),
      FOREIGN KEY (strategy_version_id, opportunity_id)
        REFERENCES opportunity_commercial_strategy_versions(id, opportunity_id) ON DELETE RESTRICT,
      FOREIGN KEY (playbook_version_id, capability_library_version_id)
        REFERENCES industry_playbook_versions(id, capability_library_version_id) ON DELETE RESTRICT,
      FOREIGN KEY (initiative_id, map_version_id)
        REFERENCES transformation_initiatives(id, map_version_id) ON DELETE RESTRICT
    );
    CREATE TABLE IF NOT EXISTS artifact_version_transformation_provenance (
      artifact_version_id INTEGER PRIMARY KEY, artifact_id INTEGER NOT NULL,
      opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE RESTRICT,
      strategy_version_id INTEGER NOT NULL REFERENCES opportunity_commercial_strategy_versions(id) ON DELETE RESTRICT,
      map_version_id INTEGER NOT NULL REFERENCES company_transformation_map_versions(id) ON DELETE RESTRICT,
      opportunity_inofit_version_id INTEGER REFERENCES inofit_offer_versions(id) ON DELETE RESTRICT,
      capability_library_version_id INTEGER NOT NULL REFERENCES capability_library_versions(id) ON DELETE RESTRICT,
      playbook_version_id INTEGER NOT NULL REFERENCES industry_playbook_versions(id) ON DELETE RESTRICT,
      thesis_snapshot TEXT NOT NULL, provenance_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (artifact_version_id, artifact_id) REFERENCES artifact_versions(id, artifact_id) ON DELETE RESTRICT,
      FOREIGN KEY (strategy_version_id, opportunity_id)
        REFERENCES opportunity_commercial_strategy_versions(id, opportunity_id) ON DELETE RESTRICT,
      FOREIGN KEY (playbook_version_id, capability_library_version_id)
        REFERENCES industry_playbook_versions(id, capability_library_version_id) ON DELETE RESTRICT
    );
    CREATE TABLE IF NOT EXISTS artifact_version_transformation_initiatives (
      artifact_version_id INTEGER NOT NULL REFERENCES artifact_version_transformation_provenance(artifact_version_id) ON DELETE RESTRICT,
      initiative_id INTEGER NOT NULL REFERENCES transformation_initiatives(id) ON DELETE RESTRICT,
      PRIMARY KEY(artifact_version_id, initiative_id)
    );
    CREATE TABLE IF NOT EXISTS communication_event_transformation_provenance (
      communication_event_id INTEGER PRIMARY KEY REFERENCES communication_events(id) ON DELETE RESTRICT,
      opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE RESTRICT,
      proposal_artifact_id INTEGER NOT NULL,
      proposal_artifact_version_id INTEGER NOT NULL,
      strategy_version_id INTEGER NOT NULL REFERENCES opportunity_commercial_strategy_versions(id) ON DELETE RESTRICT,
      map_version_id INTEGER NOT NULL REFERENCES company_transformation_map_versions(id) ON DELETE RESTRICT,
      selected_initiative_id INTEGER NOT NULL REFERENCES transformation_initiatives(id) ON DELETE RESTRICT,
      opportunity_inofit_version_id INTEGER REFERENCES inofit_offer_versions(id) ON DELETE RESTRICT,
      lead_entry_inofit_version_id INTEGER REFERENCES inofit_offer_versions(id) ON DELETE RESTRICT,
      capability_library_version_id INTEGER NOT NULL REFERENCES capability_library_versions(id) ON DELETE RESTRICT,
      playbook_version_id INTEGER NOT NULL REFERENCES industry_playbook_versions(id) ON DELETE RESTRICT,
      thesis_snapshot TEXT NOT NULL CHECK (length(trim(thesis_snapshot)) > 0),
      evidence_snapshot_json TEXT NOT NULL DEFAULT '[]', provenance_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (proposal_artifact_version_id, proposal_artifact_id)
        REFERENCES artifact_versions(id, artifact_id) ON DELETE RESTRICT,
      FOREIGN KEY (strategy_version_id, opportunity_id)
        REFERENCES opportunity_commercial_strategy_versions(id, opportunity_id) ON DELETE RESTRICT,
      FOREIGN KEY (playbook_version_id, capability_library_version_id)
        REFERENCES industry_playbook_versions(id, capability_library_version_id) ON DELETE RESTRICT,
      FOREIGN KEY (selected_initiative_id, map_version_id)
        REFERENCES transformation_initiatives(id, map_version_id) ON DELETE RESTRICT
    );
  `);
}

function addInoFitColumns(database: Database.Database) {
  addColumn(database, "inofit_offers", "current_version_id",
    "INTEGER REFERENCES inofit_offer_versions(id) ON DELETE RESTRICT");
  addColumn(database, "inofit_offers", "version_row_version",
    "INTEGER NOT NULL DEFAULT 0 CHECK (version_row_version >= 0)");
}

function createIndexes(database: Database.Database) {
  database.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_capability_library_one_active
      ON capability_library_versions(lifecycle) WHERE lifecycle='active';
    CREATE UNIQUE INDEX IF NOT EXISTS uq_industry_playbook_one_active
      ON industry_playbook_versions(industry_id) WHERE lifecycle='active';
    CREATE UNIQUE INDEX IF NOT EXISTS uq_artifact_versions_id_artifact
      ON artifact_versions(id, artifact_id);
    CREATE UNIQUE INDEX IF NOT EXISTS uq_opportunities_id_company
      ON opportunities(id, company_id);
    CREATE INDEX IF NOT EXISTS idx_strategy_versions_opportunity
      ON opportunity_commercial_strategy_versions(opportunity_id, version_number DESC);
    CREATE INDEX IF NOT EXISTS idx_capability_definitions_key
      ON capability_definitions(capability_key, library_version_id);
    CREATE INDEX IF NOT EXISTS idx_company_classification_versions
      ON company_industry_classification_versions(company_id, review_state, version_number DESC);
    CREATE INDEX IF NOT EXISTS idx_playbooks_industry_status
      ON industry_playbook_versions(industry_id, lifecycle, version_number DESC);
    CREATE INDEX IF NOT EXISTS idx_map_versions_company_status
      ON company_transformation_map_versions(company_id, lifecycle, version_number DESC);
    CREATE INDEX IF NOT EXISTS idx_initiatives_map_key
      ON transformation_initiatives(map_version_id, initiative_key);
    CREATE INDEX IF NOT EXISTS idx_claims_map_initiative_type
      ON transformation_claims(map_version_id, initiative_id, claim_type);
    CREATE INDEX IF NOT EXISTS idx_claim_evidence_source
      ON transformation_claim_evidence(source_evidence_id);
    CREATE INDEX IF NOT EXISTS idx_promotion_opportunity
      ON transformation_initiative_opportunity_links(opportunity_id);
    CREATE INDEX IF NOT EXISTS idx_inofit_versions_parent
      ON inofit_offer_versions(inofit_offer_id, version_number DESC);
    CREATE INDEX IF NOT EXISTS idx_inofit_versions_provenance
      ON inofit_offer_versions(map_version_id, initiative_id, opportunity_id);
    CREATE INDEX IF NOT EXISTS idx_artifact_transformation_opportunity
      ON artifact_version_transformation_provenance(opportunity_id, artifact_version_id);
    CREATE INDEX IF NOT EXISTS idx_event_transformation_opportunity
      ON communication_event_transformation_provenance(opportunity_id, communication_event_id);
    CREATE INDEX IF NOT EXISTS idx_event_transformation_proposal
      ON communication_event_transformation_provenance(proposal_artifact_version_id);
    CREATE INDEX IF NOT EXISTS idx_inofit_current_version
      ON inofit_offers(current_version_id);
  `);
}

function seedCapabilityLibrary(database: Database.Database) {
  database.prepare(`INSERT INTO capability_library_versions
    (version_number,label,lifecycle,provenance_json,created_by)
    VALUES (1,'InoFamily Capability Library v1','draft',?,'phase51gbi_migration')
    ON CONFLICT(version_number) DO NOTHING`)
    .run(JSON.stringify({ source:"Phase 51G-A reviewed capability taxonomy", migrationId:DIGITAL_TRANSFORMATION_DATA_FOUNDATION_MIGRATION_ID }));
  const version = database.prepare("SELECT id,lifecycle FROM capability_library_versions WHERE version_number=1")
    .get() as { id:number; lifecycle:string } | undefined;
  if (!version || version.lifecycle !== "draft") throw new Error("Capability Library version 1 must be the deterministic draft seed.");
  const insert = database.prepare(`INSERT INTO capability_definitions
    (library_version_id,capability_key,display_name,business_layer,problem_class,outputs_json,
     verified_capabilities_json,dependencies_json,exclusions_json,relevance_signals_json,
     appropriate_outcomes_json,evidence_sensitive_claims_json,provenance_json)
    VALUES (@libraryVersionId,@key,@name,@layer,@problem,@outputs,@verified,@dependencies,@exclusions,
      @relevanceSignals,@appropriateOutcomes,@evidenceSensitiveClaims,@provenance)
    ON CONFLICT(library_version_id,capability_key) DO NOTHING`);
  for (const seed of capabilitySeeds) insert.run({ libraryVersionId:version.id, key:seed.key,
    name:seed.name, layer:seed.layer, problem:seed.problem, outputs:JSON.stringify(seed.outputs),
    verified:JSON.stringify(seed.verified), dependencies:JSON.stringify(seed.dependencies),
    exclusions:JSON.stringify(seed.exclusions), relevanceSignals:JSON.stringify(seed.relevanceSignals),
    appropriateOutcomes:JSON.stringify(seed.appropriateOutcomes),
    evidenceSensitiveClaims:JSON.stringify(seed.evidenceSensitiveClaims),
    provenance:JSON.stringify({ source:"Phase 51G-A section 6.2" }) });
}

function addColumn(database: Database.Database, table: string, column: string, definition: string) {
  const columns = database.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name:string }>;
  if (!columns.some((item) => item.name === column)) database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}

function getStats(database: Database.Database) {
  return {
    capabilityLibraryVersions:count(database,"capability_library_versions"),
    activeCapabilityLibraryVersions:Number((database.prepare("SELECT COUNT(*) count FROM capability_library_versions WHERE lifecycle='active'").get() as any).count),
    capabilityDefinitions:count(database,"capability_definitions"),
    industries:count(database,"industry_taxonomy"), playbooks:count(database,"industry_playbook_versions"),
    strategies:count(database,"opportunity_commercial_strategies"), classifications:count(database,"company_industry_classifications"),
    maps:count(database,"company_transformation_maps"), initiatives:count(database,"transformation_initiatives")
  };
}

function count(database: Database.Database, table: string) {
  return Number((database.prepare(`SELECT COUNT(*) count FROM ${table}`).get() as { count:number }).count || 0);
}
