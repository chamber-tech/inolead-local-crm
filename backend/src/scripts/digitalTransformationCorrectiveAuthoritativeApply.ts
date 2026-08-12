import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { DIGITAL_TRANSFORMATION_CAPABILITY_SEMANTIC_CORRECTIONS } from "../db/digitalTransformationCapabilitySemanticCorrection";
import {
  DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID,
  DIGITAL_TRANSFORMATION_DATA_FOUNDATION_ORIGINAL_MIGRATION_ID,
  migrateDigitalTransformationDataFoundationCorrective
} from "../db/digitalTransformationDataFoundationCorrectiveMigration";
import { auditDigitalTransformationPostApplication } from "./digitalTransformationPostApplicationAudit";

export const DIGITAL_TRANSFORMATION_R2_CONFIRMATION_TOKEN = "APPLY_51G_BI_R2_TO_AUTHORITATIVE_DB";

type Fingerprint={exists:boolean;size:number;mtimeMs:number;hash:string};
type SourceFingerprint={main:Fingerprint;wal:Fingerprint;shm:Fingerprint};
type Digest={rowCount:number;hash:string};
type FkSnapshot={total:number;byTable:Record<string,number>;identities:Set<string>};
type Baseline={fingerprint:SourceFingerprint;stateHash:string;authorities:Record<string,Digest>;capabilityNonSemantic:Digest;semantics:Array<Record<string,string>>;foreignKeys:FkSnapshot};

export type DigitalTransformationCorrectiveAuthoritativeApplyResult={
  status:"PASS"|"PASS_WITH_PREEXISTING_FK_DEBT"|"ALREADY_APPLIED"|"FAIL";
  applied:boolean;
  authoritativeMutationCount:0|1;
  migration:{id:string;originalMarkerCount:number;correctiveMarkerCount:number};
  confirmation:{required:true;accepted:true};
  recoveryBackup:{created:boolean;outsideRepository:boolean;removed:boolean;retained:boolean;path?:string};
  rehearsal:{passed:boolean;auditStatus:string;authorityDigestsPreserved:boolean;semanticDeltaCount:number;introducedForeignKeyDebt:number};
  postApply:{auditStatus:string;authorityDigestsPreserved:boolean;capabilityNonSemanticPreserved:boolean;semanticDeltaCount:number;integrity:"ok"|"failed";foreignKeyTotal:number;foreignKeysByTable:Record<string,number>;introducedForeignKeyDebt:number};
  sourceProtection:{unchangedDuringPreflight:boolean;shmCoordinationChange:boolean};
  warnings:string[];
};

export type DigitalTransformationCorrectiveAuthoritativeApplyOptions={
  sourceDb:string;
  confirm:string;
  repositoryRoot?:string;
  beforeConcurrentCheckForTesting?:()=>void|Promise<void>;
  afterRehearsalForTesting?:(copy:Database.Database)=>void;
  postApplyAuditFailureForTesting?:boolean;
  /** Disposable-fixture tests only. The CLI never enables this. */
  testOnlyAllowNonAuthoritativeSource?:boolean;
};

export class DigitalTransformationCorrectiveAuthoritativeApplyError extends Error{
  constructor(public readonly code:string,message:string,public readonly recoveryBackupPath?:string){super(message);this.name="DigitalTransformationCorrectiveAuthoritativeApplyError";}
}

const expectedTables=["opportunity_commercial_strategy_versions","opportunity_commercial_strategies","capability_library_versions","capability_definitions","industry_taxonomy","company_industry_classification_versions","company_industry_classifications","industry_playbook_versions","industry_playbook_capabilities","company_transformation_maps","company_transformation_map_versions","transformation_initiatives","transformation_initiative_capabilities","transformation_claims","transformation_claim_evidence","transformation_initiative_opportunity_links","inofit_offer_versions","artifact_version_transformation_provenance","artifact_version_transformation_initiatives","communication_event_transformation_provenance"];
const runtimeOwnedTables=expectedTables.filter((table)=>table!=="capability_library_versions"&&table!=="capability_definitions");
const authorityTables=["leads","companies","opportunities","opportunity_leads","battlefields","communication_events","source_evidence","b3_profiles","inofit_offers","sales_artifacts","artifact_versions","artifact_exports","content_quality_checks","action_requests"];
const capabilityNonSemanticColumns=["id","library_version_id","capability_key","display_name","business_layer","problem_class","outputs_json","verified_capabilities_json","dependencies_json","exclusions_json","provenance_json","created_at"];
const knownFkBaseline={b3_analysis:5,inofit_offers_legacy:5,p3_analysis:5};

export async function applyDigitalTransformationCorrectiveAuthoritative(options:DigitalTransformationCorrectiveAuthoritativeApplyOptions):Promise<DigitalTransformationCorrectiveAuthoritativeApplyResult>{
  if(!String(options.sourceDb||"").trim())throw safe("DT_R2_SOURCE_REQUIRED");
  if(options.confirm!==DIGITAL_TRANSFORMATION_R2_CONFIRMATION_TOKEN)throw safe("DT_R2_CONFIRMATION_REQUIRED");
  const repositoryRoot=path.resolve(options.repositoryRoot||path.resolve(__dirname,"../../.."));
  const source=resolveSource(options.sourceDb);
  const approvedSource=path.resolve(repositoryRoot,"backend","data","inolead.sqlite");
  if(!options.testOnlyAllowNonAuthoritativeSource&&source!==approvedSource)throw safe("DT_R2_SOURCE_NOT_APPROVED");
  const preflight=readBaseline(source);
  const originalCount=markerCountReadonly(source,DIGITAL_TRANSFORMATION_DATA_FOUNDATION_ORIGINAL_MIGRATION_ID);
  const correctiveCount=markerCountReadonly(source,DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID);
  if(correctiveCount===1){
    const audit=auditDigitalTransformationPostApplication({sourceDb:source,repositoryRoot});
    if(!auditPass(audit.status)||audit.marker.count!==1||audit.capabilitySeed.semanticExactMatchCount!==12||!knownDebtMatches(publicFk(preflight.foreignKeys)))throw safe("DT_R2_ALREADY_APPLIED_STATE_INVALID");
    return emptyAlreadyApplied(originalCount,audit.status,preflight.foreignKeys);
  }
  validatePreconditions(source,preflight,originalCount,correctiveCount);

  const tempRoot=fs.mkdtempSync(path.join(os.tmpdir(),"inolead-dt-r2-recovery-"));
  const backup=path.join(tempRoot,"authoritative-recovery.sqlite");
  let authoritativeCommitted=false;
  try{
    await onlineBackup(source,backup);
    const rehearsal=rehearseCopy(backup,repositoryRoot,preflight,options.afterRehearsalForTesting);
    if(!rehearsal.passed)throw safe("DT_R2_REHEARSAL_FAILED");
    await options.beforeConcurrentCheckForTesting?.();
    const concurrent=readBaseline(source);
    const sourceComparison=comparePreflight(preflight,concurrent);
    if(!sourceComparison.accepted)throw safe("DT_R2_SOURCE_CHANGED_DURING_PREFLIGHT");

    const writeDb=new Database(source,{fileMustExist:true});
    try{writeDb.pragma("foreign_keys=ON");migrateDigitalTransformationDataFoundationCorrective(writeDb);authoritativeCommitted=true;}
    finally{writeDb.close();}

    const audit=options.postApplyAuditFailureForTesting?null:auditDigitalTransformationPostApplication({sourceDb:source,repositoryRoot});
    const post=readBaseline(source);const postFk=post.foreignKeys;const integrity=integrityCheck(source);
    const authorityPreserved=authorityTables.every((table)=>digestEqual(preflight.authorities[table],post.authorities[table]));
    const nonSemanticPreserved=digestEqual(preflight.capabilityNonSemantic,post.capabilityNonSemantic);
    const semanticDeltaCount=countAllowedSemanticDeltas(preflight.semantics,post.semantics);
    const introduced=setDifference(postFk.identities,preflight.foreignKeys.identities).size;
    const postOriginalMarkerCount=markerCountReadonly(source,DIGITAL_TRANSFORMATION_DATA_FOUNDATION_ORIGINAL_MIGRATION_ID);
    const postCorrectiveMarkerCount=markerCountReadonly(source,DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID);
    const postPassed=Boolean(audit&&auditPass(audit.status)&&audit.marker.count===1&&postOriginalMarkerCount===1&&postCorrectiveMarkerCount===1&&audit.capabilitySeed.semanticExactMatchCount===12&&authorityPreserved&&nonSemanticPreserved&&semanticDeltaCount===36&&integrity==="ok"&&knownDebtMatches(publicFk(postFk))&&introduced===0);
    if(!postPassed)throw safe("DT_R2_POST_APPLY_VERIFICATION_FAILED",backup);
    removeFileSet(backup);fs.rmSync(tempRoot,{recursive:true,force:true});
    return {status:postFk.total>0?"PASS_WITH_PREEXISTING_FK_DEBT":"PASS",applied:true,authoritativeMutationCount:1,migration:{id:DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID,originalMarkerCount:postOriginalMarkerCount,correctiveMarkerCount:postCorrectiveMarkerCount},confirmation:{required:true,accepted:true},recoveryBackup:{created:true,outsideRepository:!isInside(backup,repositoryRoot),removed:true,retained:false},rehearsal,postApply:{auditStatus:audit!.status,authorityDigestsPreserved:authorityPreserved,capabilityNonSemanticPreserved:nonSemanticPreserved,semanticDeltaCount,integrity,foreignKeyTotal:postFk.total,foreignKeysByTable:postFk.byTable,introducedForeignKeyDebt:introduced},sourceProtection:{unchangedDuringPreflight:true,shmCoordinationChange:sourceComparison.shmCoordinationChange},warnings:["Known historical foreign-key debt remains unchanged."]};
  }catch(error){
    if(authoritativeCommitted){
      if(error instanceof DigitalTransformationCorrectiveAuthoritativeApplyError&&error.recoveryBackupPath)throw error;
      throw safe("DT_R2_POST_APPLY_VERIFICATION_FAILED",backup);
    }
    removeFileSet(backup);fs.rmSync(tempRoot,{recursive:true,force:true});
    if(error instanceof DigitalTransformationCorrectiveAuthoritativeApplyError)throw error;
    throw safe("DT_R2_APPLY_FAILED");
  }
}

function validatePreconditions(source:string,baseline:Baseline,original:number,corrective:number){
  const db=new Database(source,{readonly:true,fileMustExist:true});try{db.pragma("query_only=ON");db.pragma("foreign_keys=ON");
    if(original!==1||corrective!==0)throw safe("DT_R2_MARKER_PRECONDITION_FAILED");
    if(expectedTables.some((table)=>!tableExists(db,table)))throw safe("DT_R2_SCHEMA_PRECONDITION_FAILED");
    const columns=new Set(tableColumns(db,"inofit_offers"));if(!columns.has("current_version_id")||!columns.has("version_row_version"))throw safe("DT_R2_SCHEMA_PRECONDITION_FAILED");
    const keys=(db.prepare("SELECT capability_key FROM capability_definitions ORDER BY capability_key").all() as Array<{capability_key:string}>).map((row)=>row.capability_key);
    const expectedKeys=DIGITAL_TRANSFORMATION_CAPABILITY_SEMANTIC_CORRECTIONS.map((entry)=>entry.key);
    if(scalar(db,"SELECT COUNT(*) FROM capability_library_versions")!==1||scalar(db,"SELECT COUNT(*) FROM capability_library_versions WHERE version_number=1 AND lifecycle='draft'")!==1||scalar(db,"SELECT COUNT(*) FROM capability_library_versions WHERE lifecycle='active'")!==0||JSON.stringify(keys)!==JSON.stringify(expectedKeys))throw safe("DT_R2_CAPABILITY_PRECONDITION_FAILED");
    if(runtimeOwnedTables.some((table)=>scalar(db,`SELECT COUNT(*) FROM ${quote(table)}`)!==0))throw safe("DT_R2_RUNTIME_DATA_REVIEW_REQUIRED");
    if(scalar(db,"SELECT COUNT(*) FROM inofit_offers WHERE current_version_id IS NOT NULL OR version_row_version<>0")!==0)throw safe("DT_R2_INOFIT_PRECONDITION_FAILED");
    if(integrity(db)!=="ok")throw safe("DT_R2_INTEGRITY_FAILED");
    if(!knownDebtMatches(publicFk(baseline.foreignKeys)))throw safe("DT_R2_BASELINE_CHANGED");
  }finally{db.close();}
}

function rehearseCopy(copy:string,repositoryRoot:string,before:Baseline,hook?:((db:Database.Database)=>void)){const db=new Database(copy,{fileMustExist:true});try{db.pragma("foreign_keys=ON");migrateDigitalTransformationDataFoundationCorrective(db);hook?.(db);}finally{db.close();}const audit=auditDigitalTransformationPostApplication({sourceDb:copy,repositoryRoot});const after=readBaseline(copy);const authority=authorityTables.every((table)=>digestEqual(before.authorities[table],after.authorities[table]));const semanticDelta=countAllowedSemanticDeltas(before.semantics,after.semantics);const introduced=setDifference(after.foreignKeys.identities,before.foreignKeys.identities).size;const originalMarkerCount=markerCountReadonly(copy,DIGITAL_TRANSFORMATION_DATA_FOUNDATION_ORIGINAL_MIGRATION_ID);const correctiveMarkerCount=markerCountReadonly(copy,DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID);return{passed:auditPass(audit.status)&&originalMarkerCount===1&&correctiveMarkerCount===1&&audit.capabilitySeed.semanticExactMatchCount===12&&authority&&digestEqual(before.capabilityNonSemantic,after.capabilityNonSemantic)&&semanticDelta===36&&introduced===0&&knownDebtMatches(publicFk(after.foreignKeys))&&integrityCheck(copy)==="ok",auditStatus:audit.status,authorityDigestsPreserved:authority,semanticDeltaCount:semanticDelta,introducedForeignKeyDebt:introduced};}

function readBaseline(source:string):Baseline{const fingerprint=fingerprintSource(source);const db=new Database(source,{readonly:true,fileMustExist:true});try{db.pragma("query_only=ON");db.pragma("foreign_keys=ON");const authorities=Object.fromEntries(authorityTables.map((table)=>[table,digestTable(db,table)]));const capabilityNonSemantic=digestSelected(db,"capability_definitions",capabilityNonSemanticColumns);const semantics=semanticRows(db);const foreignKeys=fkSnapshot(db);const stateHash=createHash("sha256").update(JSON.stringify({markers:db.prepare("SELECT id FROM schema_migrations WHERE id IN (?,?) ORDER BY id").all(DIGITAL_TRANSFORMATION_DATA_FOUNDATION_ORIGINAL_MIGRATION_ID,DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID),schema:db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name").all(),authorities,capabilityNonSemantic,semantics,foreignKeys:publicFk(foreignKeys)})).digest("hex");return{fingerprint,stateHash,authorities,capabilityNonSemantic,semantics,foreignKeys};}finally{db.close();}}
function comparePreflight(before:Baseline,after:Baseline){const main=same(before.fingerprint.main,after.fingerprint.main),wal=same(before.fingerprint.wal,after.fingerprint.wal);const shm=same(before.fingerprint.shm,after.fingerprint.shm);const shmCoordination=!shm&&before.fingerprint.shm.exists&&after.fingerprint.shm.exists&&main&&wal&&before.stateHash===after.stateHash;return{accepted:main&&wal&&before.stateHash===after.stateHash&&(shm||shmCoordination),shmCoordinationChange:shmCoordination};}

async function onlineBackup(source:string,destination:string){const db=new Database(source,{readonly:true,fileMustExist:true});try{db.pragma("query_only=ON");db.pragma("foreign_keys=ON");await db.backup(destination);}finally{db.close();}}
function integrityCheck(source:string):"ok"|"failed"{const db=new Database(source,{readonly:true,fileMustExist:true});try{return integrity(db);}finally{db.close();}}
function integrity(db:Database.Database):"ok"|"failed"{const rows=db.pragma("integrity_check") as Array<Record<string,unknown>>;return rows.length===1&&String(Object.values(rows[0])[0])==="ok"?"ok":"failed";}
function markerCountReadonly(source:string,id:string){const db=new Database(source,{readonly:true,fileMustExist:true});try{db.pragma("query_only=ON");return tableExists(db,"schema_migrations")?scalar(db,"SELECT COUNT(*) FROM schema_migrations WHERE id=?",id):0;}finally{db.close();}}
function fkSnapshot(db:Database.Database):FkSnapshot{const rows=db.pragma("foreign_key_check") as Array<{table:string;rowid:number;parent:string;fkid:number}>;const byTable:Record<string,number>={};const identities=new Set<string>();for(const row of rows){byTable[row.table]=(byTable[row.table]||0)+1;identities.add(`${row.table}|${row.rowid}|${row.parent}|${row.fkid}`);}return{total:rows.length,byTable:Object.fromEntries(Object.entries(byTable).sort()),identities};}
function knownDebtMatches(value:{total:number;byTable:Record<string,number>}){return value.total===15&&JSON.stringify(value.byTable)===JSON.stringify(knownFkBaseline);}
function publicFk(value:FkSnapshot){return{total:value.total,byTable:value.byTable};}
function digestTable(db:Database.Database,table:string){return digestSelected(db,table,(db.prepare(`PRAGMA table_info(${quote(table)})`).all() as Array<{name:string}>).map((row)=>row.name));}
function digestSelected(db:Database.Database,table:string,columns:string[]):Digest{const order=columns.includes("id")?" ORDER BY id":"";const rows=db.prepare(`SELECT ${columns.map(quote).join(",")} FROM ${quote(table)}${order}`).all();return{rowCount:rows.length,hash:createHash("sha256").update(JSON.stringify(rows)).digest("hex")};}
function semanticRows(db:Database.Database){return db.prepare("SELECT capability_key,relevance_signals_json,appropriate_outcomes_json,evidence_sensitive_claims_json FROM capability_definitions ORDER BY capability_key").all() as Array<Record<string,string>>;}
function countAllowedSemanticDeltas(before:Array<Record<string,string>>,after:Array<Record<string,string>>){if(before.length!==after.length)return-1;let count=0;for(let i=0;i<before.length;i++){if(before[i].capability_key!==after[i].capability_key)return-1;for(const key of ["relevance_signals_json","appropriate_outcomes_json","evidence_sensitive_claims_json"]){if(before[i][key]!==after[i][key]){if(!isEmpty(before[i][key])||isEmpty(after[i][key]))return-1;count++;}}}return count;}
function fingerprintSource(source:string):SourceFingerprint{return{main:fingerprint(source),wal:fingerprint(`${source}-wal`),shm:fingerprint(`${source}-shm`)}};function fingerprint(file:string):Fingerprint{if(!fs.existsSync(file))return{exists:false,size:0,mtimeMs:0,hash:""};const stat=fs.statSync(file);return{exists:true,size:stat.size,mtimeMs:stat.mtimeMs,hash:createHash("sha256").update(fs.readFileSync(file)).digest("hex")};}
function resolveSource(value:string){const resolved=path.resolve(value);if(!fs.existsSync(resolved)||!fs.statSync(resolved).isFile())throw safe("DT_R2_SOURCE_NOT_FOUND");return fs.realpathSync(resolved);}
function emptyAlreadyApplied(original:number,auditStatus:string,fk:FkSnapshot):DigitalTransformationCorrectiveAuthoritativeApplyResult{return{status:"ALREADY_APPLIED",applied:false,authoritativeMutationCount:0,migration:{id:DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID,originalMarkerCount:original,correctiveMarkerCount:1},confirmation:{required:true,accepted:true},recoveryBackup:{created:false,outsideRepository:true,removed:false,retained:false},rehearsal:{passed:true,auditStatus,authorityDigestsPreserved:true,semanticDeltaCount:0,introducedForeignKeyDebt:0},postApply:{auditStatus,authorityDigestsPreserved:true,capabilityNonSemanticPreserved:true,semanticDeltaCount:0,integrity:"ok",foreignKeyTotal:fk.total,foreignKeysByTable:fk.byTable,introducedForeignKeyDebt:0},sourceProtection:{unchangedDuringPreflight:true,shmCoordinationChange:false},warnings:["Corrective migration was already applied and validated; no authoritative mutation occurred."]};}
function safe(code:string,recoveryBackupPath?:string){return new DigitalTransformationCorrectiveAuthoritativeApplyError(code,`${code}: authoritative corrective apply stopped safely without exposing source path or record content.`,recoveryBackupPath);}
function auditPass(status:string){return status==="PASS"||status==="PASS_WITH_PREEXISTING_FK_DEBT";}function tableExists(db:Database.Database,table:string){return Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table));}function tableColumns(db:Database.Database,table:string){return(db.prepare(`PRAGMA table_info(${quote(table)})`).all() as Array<{name:string}>).map((row)=>row.name);}function scalar(db:Database.Database,sql:string,...params:unknown[]){const row=db.prepare(sql).get(...params) as Record<string,unknown>;return Number(Object.values(row)[0]);}function quote(value:string){if(!/^[A-Za-z_][A-Za-z0-9_]*$/.test(value))throw safe("DT_R2_UNSAFE_IDENTIFIER");return `"${value}"`;}function digestEqual(a:Digest,b:Digest){return a.rowCount===b.rowCount&&a.hash===b.hash;}function same(a:Fingerprint,b:Fingerprint){return a.exists===b.exists&&a.size===b.size&&a.mtimeMs===b.mtimeMs&&a.hash===b.hash;}function isEmpty(value:string){try{const parsed=JSON.parse(value);return Array.isArray(parsed)&&parsed.length===0;}catch{return false;}}function setDifference(a:Set<string>,b:Set<string>){return new Set([...a].filter((item)=>!b.has(item)));}function isInside(candidate:string,root:string){const relative=path.relative(path.resolve(root),path.resolve(candidate));return relative===""||(!relative.startsWith("..")&&!path.isAbsolute(relative));}function removeFileSet(file:string){for(const suffix of ["","-wal","-shm"])if(fs.existsSync(`${file}${suffix}`))fs.rmSync(`${file}${suffix}`,{force:true});}
