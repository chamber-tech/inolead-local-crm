import type Database from "better-sqlite3";
import { createDigitalTransformationStore } from "../db/repositories/digitalTransformation.store";
import type { BattleFieldTransformationContext,CapabilityDefinition,CapabilityLibraryVersion,CompanyIndustryPresentation,CompanyTransformationMapVersion,IndustryDefinition,IndustryPlaybookVersion,OpportunityStrategyPresentation,Page,TransformationClaim,TransformationInitiative,TransformationPlanningContext } from "../domain/digitalTransformationRuntime.models";

type Row=Record<string,any>;
export class DigitalTransformationRuntimeError extends Error{
  constructor(public readonly code:string,public readonly status:400|404|500,message:string){super(message);this.name="DigitalTransformationRuntimeError";}
}
export function createDigitalTransformationRuntimeService(database:Database.Database){
  const store=createDigitalTransformationStore(database);
  const page=(value:unknown)=>Math.max(1,integer(value)||1);
  const pageSize=(value:unknown)=>Math.max(1,Math.min(50,integer(value)||20));

  function capabilities(versionId:number){return store.capabilityDefinitions(versionId).map(capability);}
  function capability(row:Row):CapabilityDefinition{return{id:Number(row.id),capabilityKey:String(row.capability_key),displayName:String(row.display_name),businessLayer:String(row.business_layer),problemClass:String(row.problem_class),outputs:strings(row.outputs_json,"Capability outputs"),verifiedCapabilities:strings(row.verified_capabilities_json,"verified capabilities"),dependencies:strings(row.dependencies_json,"Capability dependencies"),exclusions:strings(row.exclusions_json,"Capability exclusions"),relevanceSignals:strings(row.relevance_signals_json,"Capability relevance signals"),appropriateOutcomes:strings(row.appropriate_outcomes_json,"Capability outcomes"),evidenceSensitiveClaims:strings(row.evidence_sensitive_claims_json,"Capability evidence-sensitive claims")};}
  function library(row:Row):CapabilityLibraryVersion{return{id:Number(row.id),versionNumber:Number(row.version_number),label:String(row.label),status:row.lifecycle,createdAt:String(row.created_at),publishedAt:text(row.published_at),capabilities:capabilities(Number(row.id))};}
  function industry(row:Row):IndustryDefinition{return{id:Number(row.id),industryKey:String(row.industry_key),displayLabel:String(row.display_label),description:String(row.description||""),status:row.lifecycle||row.industryLifecycle};}
  function playbook(row:Row):IndustryPlaybookVersion{
    const industryRow=store.industry(Number(row.industry_id));if(!industryRow)contract("Playbook Industry scope is invalid.");
    const refs=store.capabilityDefinitionsByIds(store.playbookCapabilityIds(Number(row.id))).map(capability);
    return{id:Number(row.id),versionNumber:Number(row.version_number),label:String(row.label),industry:industry(industryRow!),status:row.lifecycle,capabilityLibraryVersionId:Number(row.capability_library_version_id),capabilityRefs:refs,operatingModel:strings(row.operating_model_json,"Playbook operating model"),transformationLayers:strings(row.transformation_layers_json,"Playbook transformation layers"),processAreas:strings(row.process_areas_json,"Playbook process areas"),bottleneckHypotheses:strings(row.bottleneck_hypotheses_json,"Playbook bottleneck hypotheses"),maturitySignals:strings(row.maturity_signals_json,"Playbook maturity signals"),opportunityPatterns:strings(row.opportunity_patterns_json,"Playbook opportunity patterns"),systemLayers:strings(row.system_layers_json,"Playbook system layers"),dependencies:strings(row.dependencies_json,"Playbook dependencies"),exclusions:strings(row.exclusions_json,"Playbook exclusions"),evidenceRequirements:strings(row.evidence_requirements_json,"Playbook evidence requirements"),validationQuestions:strings(row.validation_questions_json,"Playbook validation questions"),sequencing:strings(row.sequencing_json,"Playbook sequencing"),examples:strings(row.examples_json,"Playbook examples")};
  }
  function classification(companyId:number):CompanyIndustryPresentation{
    const company=store.company(companyId);if(!company)missing("COMPANY_NOT_FOUND","Company was not found.");const row=store.currentClassification(companyId);
    if(!row)return{companyId,legacyIndustryText:String(company!.industry||""),currentReviewed:null,compatibilitySignals:[],requiresReview:true};
    if(Number(row.company_id)!==companyId||Number(row.authorityCompanyId)!==companyId||Number(row.id)!==Number(row.currentVersionId)||row.review_state!=="reviewed")contract("Current reviewed Industry Classification scope is invalid.");
    if(row.industry_id!==null&&(row.industryId===null||Number(row.industryId)!==Number(row.industry_id)))contract("Reviewed Industry taxonomy scope is invalid.");
    const currentIndustry=row.industry_id===null?null:{id:Number(row.industryId),industryKey:String(row.industryKey),displayLabel:String(row.industryDisplayLabel),description:String(row.industryDescription||""),status:row.industryLifecycle};
    return{companyId,legacyIndustryText:String(company!.industry||""),currentReviewed:{versionId:Number(row.id),versionNumber:Number(row.version_number),reviewState:"reviewed",industry:currentIndustry,confidenceContext:String(row.confidence_context||""),source:String(row.source||""),reviewedAt:text(row.reviewed_at)},compatibilitySignals:[],requiresReview:false};
  }
  function strategy(opportunityId:number):OpportunityStrategyPresentation{
    if(!store.opportunity(opportunityId))missing("OPPORTUNITY_NOT_FOUND","Opportunity was not found.");const row=store.currentStrategy(opportunityId);
    if(!row)return{opportunityId,currentAuthority:null,authorityState:"not_reviewed",currentVersionId:null,compatibilitySignals:[],suggestedStrategy:null,requiresReview:true,reason:null,source:null,reviewedAt:null};
    if(Number(row.opportunity_id)!==opportunityId||Number(row.authorityOpportunityId)!==opportunityId||Number(row.id)!==Number(row.currentVersionId)||row.review_state!=="reviewed")contract("Current Commercial Strategy scope is invalid.");
    return{opportunityId,currentAuthority:row.strategy,authorityState:"reviewed",currentVersionId:Number(row.id),compatibilitySignals:[],suggestedStrategy:null,requiresReview:false,reason:String(row.reason||""),source:String(row.source||""),reviewedAt:text(row.reviewed_at)};
  }
  function claims(mapVersionId:number){const rows=store.claims(mapVersionId);return rows.map(row=>claim(row));}
  function claim(row:Row):TransformationClaim{return{id:Number(row.id),claimKey:String(row.claim_key),claimType:row.claim_type,statement:String(row.statement),confidenceContext:String(row.confidence_context||""),evidence:store.evidence(Number(row.id)).map(e=>({sourceEvidenceId:e.source_evidence_id===null?null:Number(e.source_evidence_id),sourceType:String(e.source_type_snapshot),title:String(e.title_snapshot||""),excerpt:String(e.excerpt_snapshot).slice(0,1000),observedAt:text(e.observed_at_snapshot),confidenceContext:text(e.confidence_snapshot)}))};}
  function initiative(row:Row,allClaims:TransformationClaim[]):TransformationInitiative{
    const refs=store.capabilityDefinitionsByIds(store.initiativeCapabilityIds(Number(row.id))).map(capability);
    return{id:Number(row.id),initiativeKey:String(row.initiative_key),title:String(row.title),transformationTheme:String(row.transformation_theme||""),businessProblemOrHypothesis:String(row.business_problem_or_hypothesis||""),rationale:String(row.rationale),proposedSystemOrProcessLayer:String(row.proposed_system_or_process_layer||""),expectedBusinessOutcome:String(row.expected_business_outcome||""),priority:row.priority,priorityRationale:String(row.priority_rationale||""),planningStatus:row.status,dependencies:strings(row.dependencies_json,"Initiative dependencies"),unknowns:strings(row.unknowns_json,"Initiative unknowns"),exclusions:strings(row.exclusions_json,"Initiative exclusions"),possibleFirstScope:text(row.possible_first_scope),capabilityRefs:refs,claims:allClaims.filter(c=>Number(store.claims(Number(row.map_version_id)).find(x=>Number(x.id)===c.id)?.initiative_id)===Number(row.id))};
  }
  function mapDetail(companyId:number,versionId:number):CompanyTransformationMapVersion{
    if(!store.company(companyId))missing("COMPANY_NOT_FOUND","Company was not found.");const row=store.mapVersion(companyId,versionId);
    if(!row){if(store.mapVersionExists(versionId))missing("TRANSFORMATION_MAP_NOT_FOUND","Transformation Map Version was not found for this Company.");missing("TRANSFORMATION_MAP_NOT_FOUND","Transformation Map Version was not found.");}
    const rawClaims=store.claims(versionId);const parsedClaims=rawClaims.map(claim);
    const initiatives=store.initiatives(versionId).map(item=>initiativeWithRows(item,parsedClaims,rawClaims));
    return{id:Number(row!.id),versionNumber:Number(row!.version_number),companyId:Number(row!.company_id),mapId:Number(row!.map_id),parentVersionId:row!.parent_version_id===null?null:Number(row!.parent_version_id),status:row!.lifecycle,industryClassificationVersionId:Number(row!.industry_classification_version_id),playbookVersionId:Number(row!.playbook_version_id),capabilityLibraryVersionId:Number(row!.capability_library_version_id),overallConfidence:confidence(row!.overall_confidence_json,"Map confidence"),unknowns:strings(row!.unknowns_json,"Map unknowns"),exclusions:strings(row!.exclusions_json,"Map exclusions"),evidenceSnapshots:evidenceSnapshots(row!.evidence_snapshot_json),createdAt:String(row!.created_at),reviewedAt:text(row!.reviewed_at),initiatives,claims:parsedClaims.filter((_,index)=>rawClaims[index].initiative_id===null)};
  }
  function initiativeWithRows(row:Row,parsed:TransformationClaim[],raw:Row[]){const base=initiative(row,[]);return{...base,claims:parsed.filter((_,index)=>Number(raw[index].initiative_id)===Number(row.id))};}
  function planning(opportunityId:number):TransformationPlanningContext{
    const opportunity=store.opportunity(opportunityId);if(!opportunity)missing("OPPORTUNITY_NOT_FOUND","Opportunity was not found.");const companyId=Number(opportunity!.companyId);
    const mapRow=store.currentMapVersion(companyId);let map:CompanyTransformationMapVersion|null=null;
    if(mapRow){if(Number(mapRow.company_id)!==companyId||Number(mapRow.authorityCompanyId)!==companyId||Number(mapRow.id)!==Number(mapRow.currentVersionId)||Number(mapRow.map_id)!==Number(mapRow.authorityMapId)||mapRow.lifecycle!=="reviewed")contract("Current reviewed Transformation Map scope is invalid.");}
    const current=store.currentOpportunityInofit(opportunityId);let selectedInitiative:TransformationInitiative|null=null;let opportunityInoFitVersion:null|{id:number;versionNumber:number}=null;
    if(current&&((current.currentVersionId===null&&Number(current.parentVersionRowVersion)!==0)||(current.currentVersionId!==null&&Number(current.parentVersionRowVersion)<1)))contract("Current Opportunity InoFit pointer state is invalid.");
    if(current&&current.currentVersionId!==null){
      if(Number(current.id)!==Number(current.currentVersionId)||Number(current.inofit_offer_id)!==Number(current.parentId)||Number(current.opportunity_id)!==opportunityId||Number(current.parentOpportunityId)!==opportunityId||current.map_version_id===null||current.initiative_id===null||current.strategy_version_id===null||current.capability_library_version_id===null||current.playbook_version_id===null||current.source_opportunity_inofit_version_id!==null||String(current.parentOffer||"")!==String(current.offer||"")||String(current.parentConfidence||"")!==String(current.confidence||""))contract("Current Opportunity InoFit scope is invalid.");
      const inofitMap=store.mapVersion(companyId,Number(current.map_version_id));
      const inofitStrategy=store.strategyVersion(Number(current.strategy_version_id)),inofitPlaybook=store.playbook(Number(current.playbook_version_id));
      if(!inofitMap||!["reviewed","superseded"].includes(String(inofitMap.lifecycle))||Number(inofitMap.capability_library_version_id)!==Number(current.capability_library_version_id)||Number(inofitMap.playbook_version_id)!==Number(current.playbook_version_id)||!inofitPlaybook||Number(inofitPlaybook.capability_library_version_id)!==Number(current.capability_library_version_id)||!inofitStrategy||Number(inofitStrategy.opportunityId)!==opportunityId)contract("Current Opportunity InoFit Map scope is invalid.");
      map=mapDetail(companyId,Number(current.map_version_id));opportunityInoFitVersion={id:Number(current.id),versionNumber:Number(current.version_number)};
      if(current.initiative_id!==null){const found=map.initiatives.find(i=>i.id===Number(current.initiative_id));if(!found)contract("Current Opportunity InoFit Initiative scope is invalid.");selectedInitiative=found;}
    }else if(mapRow)map=mapDetail(companyId,Number(mapRow.id));
    const proposal=store.exactProposal(opportunityId,opportunityInoFitVersion?.id||null);
    if(proposal?.ambiguous)contract("Current Transformation Proposal authority is ambiguous.");
    return{opportunityId,companyId,strategy:strategy(opportunityId),industry:classification(companyId),map,selectedInitiative,opportunityInoFitVersion,proposalVersion:proposal?{artifactId:Number(proposal.artifactId),versionId:Number(proposal.versionId)}:null};
  }
  function leadEntryForBattlefield(leadId:number,companyId:number,opportunityId:number){
    const current=store.currentLeadEntryInofit(leadId,companyId);if(!current)return null;
    if(current.parentScopeType!=="lead_entry"||Number(current.parentLeadId)!==leadId||Number(current.parentCompanyId)!==companyId||
      current.parentOpportunityId!==null||current.parentStatus!=="active")contract("Current Lead Entry InoFit parent scope is invalid.");
    if(current.currentVersionId===null){if(Number(current.parentVersionRowVersion)!==0||store.inofitVersionCount(Number(current.parentId))!==0)contract("Current Lead Entry InoFit pointer state is invalid.");return null;}
    if(Number(current.parentVersionRowVersion)<1||Number(current.id)!==Number(current.currentVersionId)||
      Number(current.inofit_offer_id)!==Number(current.parentId)||current.opportunity_id===null||
      current.source_opportunity_inofit_version_id===null||current.map_version_id===null||current.initiative_id===null||
      current.strategy_version_id===null||current.capability_library_version_id===null||current.playbook_version_id===null||
      current.parentOffer!==current.offer||current.parentConfidence!==current.confidence)contract("Current Lead Entry InoFit scope is invalid.");
    const source=store.inofitVersion(Number(current.source_opportunity_inofit_version_id));
    const sourceParent=source?store.inofitParent(Number(source.inofit_offer_id)):null;
    const map=store.mapVersion(companyId,Number(current.map_version_id));
    const initiative=store.initiative(Number(current.initiative_id));
    const strategyVersion=store.strategyVersion(Number(current.strategy_version_id));
    const playbook=store.playbook(Number(current.playbook_version_id));
    if(!source||!sourceParent||sourceParent.scopeType!=="opportunity"||Number(sourceParent.companyId)!==companyId||
      Number(sourceParent.opportunityId)!==Number(current.opportunity_id)||Number(source.opportunity_id)!==Number(current.opportunity_id)||
      Number(source.map_version_id)!==Number(current.map_version_id)||Number(source.initiative_id)!==Number(current.initiative_id)||
      Number(source.strategy_version_id)!==Number(current.strategy_version_id)||
      Number(source.capability_library_version_id)!==Number(current.capability_library_version_id)||
      Number(source.playbook_version_id)!==Number(current.playbook_version_id)||source.source_opportunity_inofit_version_id!==null||
      !map||!["reviewed","superseded"].includes(String(map.lifecycle))||!initiative||
      Number(initiative.map_version_id)!==Number(map.id)||initiative.status!=="candidate"||!strategyVersion||
      Number(strategyVersion.opportunityId)!==Number(current.opportunity_id)||
      Number(map.capability_library_version_id)!==Number(current.capability_library_version_id)||
      Number(map.playbook_version_id)!==Number(current.playbook_version_id)||!playbook||
      Number(playbook.capability_library_version_id)!==Number(current.capability_library_version_id))contract("Current Lead Entry InoFit provenance is invalid.");
    if(Number(current.opportunity_id)!==opportunityId)return null;
    return{id:Number(current.id),versionNumber:Number(current.version_number)};
  }
  function battlefieldContext(id:number):BattleFieldTransformationContext{const battlefield=store.battlefield(id);if(!battlefield)missing("BATTLEFIELD_NOT_FOUND","BattleField was not found.");if(!battlefield!.identityValid)contract("BattleField identity is invalid.");const opportunityId=Number(battlefield!.opportunityId),leadId=Number(battlefield!.leadId),context=planning(opportunityId);return{battlefieldId:id,leadId,...context,leadEntryInoFitVersion:leadEntryForBattlefield(leadId,context.companyId,opportunityId)};}
  return{
    activeCapabilityLibrary:()=>({active:(row=>row?library(row):null)(store.activeCapabilityVersion())}),
    capabilityLibraryVersions:(input:{page?:unknown;pageSize?:unknown}={})=>{const p=page(input.page),s=pageSize(input.pageSize),result=store.capabilityVersions(p,s);return paged(p,s,result.total,result.rows.map(library));},
    capabilityLibraryVersion:(id:number)=>{const row=store.capabilityVersion(id);if(!row)missing("CAPABILITY_VERSION_NOT_FOUND","Capability Library Version was not found.");return library(row!);},
    industries:(input:{page?:unknown;pageSize?:unknown}={})=>{const p=page(input.page),s=pageSize(input.pageSize),result=store.industries(p,s);return paged(p,s,result.total,result.rows.map(industry));},
    industryPlaybooks:(industryId:number,input:{page?:unknown;pageSize?:unknown}={})=>{if(!store.industry(industryId))missing("INDUSTRY_NOT_FOUND","Industry was not found.");const p=page(input.page),s=pageSize(input.pageSize),result=store.playbooks(industryId,p,s);return paged(p,s,result.total,result.rows.map(playbook));},
    playbook:(id:number)=>{const row=store.playbook(id);if(!row)missing("PLAYBOOK_NOT_FOUND","Playbook Version was not found.");return playbook(row!);},classification,strategy,
    transformationMaps:(companyId:number,input:{page?:unknown;pageSize?:unknown}={})=>{if(!store.company(companyId))missing("COMPANY_NOT_FOUND","Company was not found.");const p=page(input.page),s=pageSize(input.pageSize),result=store.mapAggregates(companyId,p,s);return paged(p,s,result.total,result.rows.map(row=>({id:Number(row.id),companyId:Number(row.company_id),currentReviewedVersionId:row.current_reviewed_version_id===null?null:Number(row.current_reviewed_version_id),currentVersionNumber:row.currentVersionNumber===null?null:Number(row.currentVersionNumber),currentStatus:row.currentStatus||null,updatedAt:String(row.updated_at)})));},
    transformationMap:mapDetail,planningContext:planning,battlefieldContext
  };
}
function integer(value:unknown){const parsed=Number(value);return Number.isInteger(parsed)&&parsed>0?parsed:0;}
function paged<T>(page:number,pageSize:number,total:number,items:T[]):Page<T>{return{page,pageSize,total,items};}
function parse(value:unknown,label:string){try{return JSON.parse(String(value));}catch{contract(`${label} is malformed.`);}}
function strings(value:unknown,label:string){const parsed=parse(value,label);if(!Array.isArray(parsed)||parsed.some(item=>typeof item!=="string"))contract(`${label} does not match its typed contract.`);return parsed as string[];}
function array(value:unknown,label:string){const parsed=parse(value,label);if(!Array.isArray(parsed))contract(`${label} does not match its typed contract.`);return parsed as unknown[];}
function object(value:unknown,label:string){const parsed=parse(value,label);if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))contract(`${label} does not match its typed contract.`);return parsed as Record<string,unknown>;}
function confidence(value:unknown,label:string){const parsed=object(value,label),factors=parsed.factors===undefined?[]:parsed.factors;if(!Array.isArray(factors)||factors.some(item=>!item||typeof item!=="object"||Array.isArray(item)||typeof (item as any).name!=="string"||typeof (item as any).assessment!=="string"))contract(`${label} does not match its typed contract.`);return{label:typeof parsed.label==="string"?parsed.label:"",factors:factors.map(item=>({name:String((item as any).name),assessment:String((item as any).assessment)}))};}
function evidenceSnapshots(value:unknown){const parsed=array(value,"Map evidence snapshots");return parsed.map(item=>{if(!item||typeof item!=="object"||Array.isArray(item))contract("Map evidence snapshots do not match their typed contract.");const row=item as Record<string,unknown>;return{sourceEvidenceId:row.sourceEvidenceId===null||row.sourceEvidenceId===undefined?null:Number(row.sourceEvidenceId),sourceType:String(row.sourceType||""),title:String(row.title||"").slice(0,300),excerpt:String(row.excerpt||"").slice(0,1000),observedAt:text(row.observedAt),confidenceContext:text(row.confidenceContext)};});}
function text(value:unknown){const result=String(value??"").trim();return result||null;}
function missing(code:string,message:string):never{throw new DigitalTransformationRuntimeError(code,404,message);}
function contract(message:string):never{throw new DigitalTransformationRuntimeError("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION",500,message);}
