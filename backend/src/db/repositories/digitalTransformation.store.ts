import type Database from "better-sqlite3";

type Row=Record<string,any>;
export function createDigitalTransformationStore(database:Database.Database){
  const one=(sql:string,...params:unknown[])=>database.prepare(sql).get(...params) as Row|undefined;
  const all=(sql:string,...params:unknown[])=>database.prepare(sql).all(...params) as Row[];
  const exists=(table:string,id:number)=>Boolean(one(`SELECT 1 FROM ${quote(table)} WHERE id=?`,id));
  return{
    company:(id:number)=>one("SELECT id,industry FROM companies WHERE id=?",id)||null,
    opportunity:(id:number)=>one("SELECT id,company_id companyId FROM opportunities WHERE id=?",id)||null,
    battlefield:(id:number)=>one(`SELECT b.id,b.lead_id leadId,b.company_id companyId,b.opportunity_id opportunityId,
      CASE WHEN l.id IS NOT NULL AND c.id IS NOT NULL AND o.id IS NOT NULL AND o.company_id=b.company_id
        AND EXISTS(SELECT 1 FROM opportunity_leads ol WHERE ol.opportunity_id=b.opportunity_id AND ol.lead_id=b.lead_id)
        THEN 1 ELSE 0 END identityValid
      FROM battlefields b LEFT JOIN leads l ON l.id=b.lead_id LEFT JOIN companies c ON c.id=b.company_id
      LEFT JOIN opportunities o ON o.id=b.opportunity_id WHERE b.id=?`,id)||null,
    capabilityVersionExists:(id:number)=>exists("capability_library_versions",id),
    capabilityVersion:(id:number)=>one("SELECT * FROM capability_library_versions WHERE id=?",id)||null,
    activeCapabilityVersion:()=>one("SELECT * FROM capability_library_versions WHERE lifecycle='active' ORDER BY id")||null,
    capabilityVersions:(page:number,size:number)=>({total:Number(one("SELECT COUNT(*) total FROM capability_library_versions")!.total),rows:all("SELECT * FROM capability_library_versions ORDER BY version_number DESC,id DESC LIMIT ? OFFSET ?",size,(page-1)*size)}),
    capabilityDefinitions:(versionId:number)=>all("SELECT * FROM capability_definitions WHERE library_version_id=? ORDER BY capability_key,id",versionId),
    capabilityDefinitionsByIds:(ids:number[])=>ids.length?all(`SELECT * FROM capability_definitions WHERE id IN (${ids.map(()=>"?").join(",")}) ORDER BY capability_key,id`,...ids):[],
    industries:(page:number,size:number)=>({total:Number(one("SELECT COUNT(*) total FROM industry_taxonomy")!.total),rows:all("SELECT * FROM industry_taxonomy ORDER BY display_label,id LIMIT ? OFFSET ?",size,(page-1)*size)}),
    industry:(id:number)=>one("SELECT * FROM industry_taxonomy WHERE id=?",id)||null,
    playbooks:(industryId:number,page:number,size:number)=>({total:Number(one("SELECT COUNT(*) total FROM industry_playbook_versions WHERE industry_id=?",industryId)!.total),rows:all("SELECT * FROM industry_playbook_versions WHERE industry_id=? ORDER BY version_number DESC,id DESC LIMIT ? OFFSET ?",industryId,size,(page-1)*size)}),
    playbook:(id:number)=>one("SELECT * FROM industry_playbook_versions WHERE id=?",id)||null,
    playbookCapabilityIds:(id:number)=>all("SELECT capability_definition_id id FROM industry_playbook_capabilities WHERE playbook_version_id=? ORDER BY capability_definition_id",id).map(r=>Number(r.id)),
    currentClassification:(companyId:number)=>one(`SELECT a.company_id authorityCompanyId,a.current_reviewed_version_id currentVersionId,v.*,
      i.id industryId,i.industry_key industryKey,i.display_label industryDisplayLabel,
      i.description industryDescription,i.lifecycle industryLifecycle
      FROM company_industry_classifications a LEFT JOIN company_industry_classification_versions v ON v.id=a.current_reviewed_version_id
      LEFT JOIN industry_taxonomy i ON i.id=v.industry_id WHERE a.company_id=?`,companyId)||null,
    currentStrategy:(opportunityId:number)=>one(`SELECT a.opportunity_id authorityOpportunityId,a.current_version_id currentVersionId,v.* FROM opportunity_commercial_strategies a
      LEFT JOIN opportunity_commercial_strategy_versions v ON v.id=a.current_version_id WHERE a.opportunity_id=?`,opportunityId)||null,
    strategyVersion:(id:number)=>one("SELECT id,opportunity_id opportunityId FROM opportunity_commercial_strategy_versions WHERE id=?",id)||null,
    mapAggregates:(companyId:number,page:number,size:number)=>({total:Number(one("SELECT COUNT(*) total FROM company_transformation_maps WHERE company_id=?",companyId)!.total),rows:all(`SELECT m.*,v.version_number currentVersionNumber,v.lifecycle currentStatus FROM company_transformation_maps m
      LEFT JOIN company_transformation_map_versions v ON v.id=m.current_reviewed_version_id WHERE m.company_id=? ORDER BY m.id DESC LIMIT ? OFFSET ?`,companyId,size,(page-1)*size)}),
    currentMapVersion:(companyId:number)=>one(`SELECT m.id authorityMapId,m.company_id authorityCompanyId,m.current_reviewed_version_id currentVersionId,v.* FROM company_transformation_maps m LEFT JOIN company_transformation_map_versions v ON v.id=m.current_reviewed_version_id WHERE m.company_id=? AND m.current_reviewed_version_id IS NOT NULL`,companyId)||null,
    mapVersion:(companyId:number,id:number)=>one("SELECT * FROM company_transformation_map_versions WHERE company_id=? AND id=?",companyId,id)||null,
    mapVersionExists:(id:number)=>exists("company_transformation_map_versions",id),
    initiatives:(mapVersionId:number)=>all("SELECT * FROM transformation_initiatives WHERE map_version_id=? ORDER BY initiative_key,id",mapVersionId),
    initiative:(id:number)=>one("SELECT * FROM transformation_initiatives WHERE id=?",id)||null,
    initiativeCapabilityIds:(id:number)=>all("SELECT capability_definition_id id FROM transformation_initiative_capabilities WHERE initiative_id=? ORDER BY capability_definition_id",id).map(r=>Number(r.id)),
    claims:(mapVersionId:number)=>all("SELECT * FROM transformation_claims WHERE map_version_id=? ORDER BY claim_key,id",mapVersionId),
    evidence:(claimId:number)=>all("SELECT * FROM transformation_claim_evidence WHERE claim_id=? ORDER BY id",claimId),
    currentOpportunityInofit:(opportunityId:number)=>one(`SELECT p.id parentId,p.opportunity_id parentOpportunityId,p.offer parentOffer,p.confidence parentConfidence,p.current_version_id currentVersionId,p.version_row_version parentVersionRowVersion,v.* FROM inofit_offers p LEFT JOIN inofit_offer_versions v ON v.id=p.current_version_id
      WHERE p.scope_type='opportunity' AND p.opportunity_id=?`,opportunityId)||null,
    currentLeadEntryInofit:(leadId:number,companyId:number)=>one(`SELECT p.id parentId,p.scope_type parentScopeType,p.lead_id parentLeadId,
      p.company_id parentCompanyId,p.opportunity_id parentOpportunityId,p.offer parentOffer,p.confidence parentConfidence,
      p.status parentStatus,p.current_version_id currentVersionId,p.version_row_version parentVersionRowVersion,v.*
      FROM inofit_offers p LEFT JOIN inofit_offer_versions v ON v.id=p.current_version_id
      WHERE p.scope_type='lead_entry' AND p.lead_id=? AND p.company_id=?`,leadId,companyId)||null,
    inofitVersion:(id:number)=>one("SELECT * FROM inofit_offer_versions WHERE id=?",id)||null,
    inofitParent:(id:number)=>one(`SELECT id,scope_type scopeType,lead_id leadId,company_id companyId,opportunity_id opportunityId
      FROM inofit_offers WHERE id=?`,id)||null,
    inofitVersionCount:(parentId:number)=>Number(one("SELECT COUNT(*) value FROM inofit_offer_versions WHERE inofit_offer_id=?",parentId)!.value),
    exactProposal:(opportunityId:number,inofitVersionId:number|null)=>{
      if(!inofitVersionId)return null;
      const rows=all(`SELECT p.artifact_id artifactId,p.artifact_version_id versionId FROM artifact_version_transformation_provenance p
        JOIN sales_artifacts a ON a.id=p.artifact_id AND a.current_version_id=p.artifact_version_id
        WHERE p.opportunity_id=? AND p.opportunity_inofit_version_id=? ORDER BY p.artifact_version_id`,opportunityId,inofitVersionId);
      return rows.length===1?rows[0]:rows.length>1?{ambiguous:true}:null;
    }
  };
}
function quote(value:string){if(!/^[A-Za-z_][A-Za-z0-9_]*$/.test(value))throw new Error("Unsafe table identifier");return `"${value}"`;}
