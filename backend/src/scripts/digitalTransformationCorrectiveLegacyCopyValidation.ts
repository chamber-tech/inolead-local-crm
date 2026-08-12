import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import {
  DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID,
  migrateDigitalTransformationDataFoundationCorrective
} from "../db/digitalTransformationDataFoundationCorrectiveMigration";
import { auditDigitalTransformationPostApplication } from "./digitalTransformationPostApplicationAudit";

type Fingerprint={exists:boolean;size:number;mtimeMs:number;hash:string};
type SourceFingerprint={main:Fingerprint;wal:Fingerprint;shm:Fingerprint};
type ForeignKeySnapshot={total:number;byTable:Record<string,number>;identities:Set<string>};
type Digest={rowCount:number;hash:string};

export type DigitalTransformationCorrectiveLegacyCopyValidationResult={
  status:"PASS"|"PASS_WITH_PREEXISTING_FK_DEBT"|"FAIL";
  migration:{id:string;firstMarkerCount:number;secondMarkerCount:number;idempotent:boolean};
  audits:{first:string;second:string};
  sourceIntegrity:{unchanged:boolean|"inconclusive";mainHashUnchanged:boolean;mainSizeUnchanged:boolean;mainTimestampUnchanged:boolean;walUnchanged:boolean|"not_present";shmUnchanged:boolean|"not_present"|"coordination_state_changed";newWalAppeared:boolean;newShmAppeared:boolean};
  copy:{method:"sqlite_online_backup";outsideRepository:boolean;removed:boolean};
  authorityDigests:{matched:boolean;mismatches:string[]};
  capability:{nonSemanticMatched:boolean;allowedSemanticDeltaCount:number;semanticExactMatchCount:number};
  foreignKeys:{before:{total:number;byTable:Record<string,number>};afterFirst:{total:number;byTable:Record<string,number>};afterSecond:{total:number;byTable:Record<string,number>};introducedAfterFirst:number;introducedAfterSecond:number};
  integrity:{afterFirst:"ok"|"failed";afterSecond:"ok"|"failed"};
  checks:{zeroBackfill:boolean;inofitLegacyCompatible:boolean;sourceUnchanged:boolean;copyRemoved:boolean};
  warnings:string[];
};

export type CorrectiveLegacyCopyValidationOptions={sourceDb:string;repositoryRoot?:string;beforeFinalSourceFingerprint?:()=>void|Promise<void>};
export class DigitalTransformationCorrectiveLegacyCopyValidationError extends Error { constructor(public readonly code:string,message:string){super(message);this.name="DigitalTransformationCorrectiveLegacyCopyValidationError";} }

const authorityTables=["leads","companies","opportunities","opportunity_leads","battlefields","communication_events","source_evidence","b3_profiles","inofit_offers","sales_artifacts","artifact_versions","artifact_exports","content_quality_checks","action_requests"];
const zeroTables=["opportunity_commercial_strategy_versions","opportunity_commercial_strategies","industry_taxonomy","company_industry_classification_versions","company_industry_classifications","industry_playbook_versions","industry_playbook_capabilities","company_transformation_maps","company_transformation_map_versions","transformation_initiatives","transformation_initiative_capabilities","transformation_claims","transformation_claim_evidence","transformation_initiative_opportunity_links","inofit_offer_versions","artifact_version_transformation_provenance","artifact_version_transformation_initiatives","communication_event_transformation_provenance"];

export async function runDigitalTransformationCorrectiveLegacyCopyValidation(options:CorrectiveLegacyCopyValidationOptions){
  const repositoryRoot=path.resolve(options.repositoryRoot||path.resolve(__dirname,"../../.."));
  const source=resolveSource(options.sourceDb);if(!isInside(source,path.join(repositoryRoot,"backend","data"))&&isInside(source,repositoryRoot)) throw safe("SOURCE_IN_TRACKED_LOCATION");
  const tempRoot=fs.mkdtempSync(path.join(os.tmpdir(),"inolead-dt-corrective-validation-"));const copy=path.join(tempRoot,"copy.sqlite");
  let result:DigitalTransformationCorrectiveLegacyCopyValidationResult|undefined;
  try {
    const beforeSource=fingerprintSource(source);await onlineBackup(source,copy);
    const db=new Database(copy,{fileMustExist:true});db.pragma("foreign_keys=ON");
    const authorityBefore=Object.fromEntries(authorityTables.map((table)=>[table,digestTable(db,table)]));
    const capabilityNonSemanticBefore=digestSelected(db,"capability_definitions",["id","library_version_id","capability_key","display_name","business_layer","problem_class","outputs_json","verified_capabilities_json","dependencies_json","exclusions_json","provenance_json","created_at"]);
    const semanticBefore=semanticRows(db);const fkBefore=fkSnapshot(db);
    migrateDigitalTransformationDataFoundationCorrective(db);
    const auditFirst=auditDigitalTransformationPostApplication({sourceDb:copy,repositoryRoot});const fkFirst=fkSnapshot(db);const integrityFirst=integrity(db);
    const firstState=correctionState(db);const firstMarker=markerCount(db);
    migrateDigitalTransformationDataFoundationCorrective(db);
    const auditSecond=auditDigitalTransformationPostApplication({sourceDb:copy,repositoryRoot});const fkSecond=fkSnapshot(db);const integritySecond=integrity(db);
    const secondState=correctionState(db);const secondMarker=markerCount(db);
    const authorityMismatches=authorityTables.filter((table)=>!digestEqual(authorityBefore[table],digestTable(db,table)));
    const nonSemanticMatched=digestEqual(capabilityNonSemanticBefore,digestSelected(db,"capability_definitions",["id","library_version_id","capability_key","display_name","business_layer","problem_class","outputs_json","verified_capabilities_json","dependencies_json","exclusions_json","provenance_json","created_at"]));
    const allowedSemanticDeltaCount=countAllowedSemanticDeltas(semanticBefore,semanticRows(db));
    const zeroBackfill=zeroTables.every((table)=>scalar(db,`SELECT COUNT(*) FROM ${quote(table)}`)===0);
    const inofitLegacyCompatible=scalar(db,"SELECT COUNT(*) FROM inofit_offers WHERE current_version_id IS NOT NULL OR version_row_version<>0")===0;
    const introducedFirst=setDifference(fkFirst.identities,fkBefore.identities).size;const introducedSecond=setDifference(fkSecond.identities,fkBefore.identities).size;
    const copyPass=[auditFirst.status,auditSecond.status].every((status)=>status==="PASS"||status==="PASS_WITH_PREEXISTING_FK_DEBT")&&firstMarker===1&&secondMarker===1&&firstState===secondState&&authorityMismatches.length===0&&nonSemanticMatched&&allowedSemanticDeltaCount===36&&auditSecond.capabilitySeed.semanticExactMatchCount===12&&zeroBackfill&&inofitLegacyCompatible&&introducedFirst===0&&introducedSecond===0&&integrityFirst==="ok"&&integritySecond==="ok";
    db.close();
    await options.beforeFinalSourceFingerprint?.();const afterSource=fingerprintSource(source);const sourceIntegrity=classifySourceIntegrity(beforeSource,afterSource);
    removeFileSet(copy);fs.rmSync(tempRoot,{recursive:true,force:true});
    const pass=copyPass&&sourceIntegrity.unchanged===true;
    result={status:pass?(fkSecond.total>0?"PASS_WITH_PREEXISTING_FK_DEBT":"PASS"):"FAIL",migration:{id:DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID,firstMarkerCount:firstMarker,secondMarkerCount:secondMarker,idempotent:firstState===secondState},audits:{first:auditFirst.status,second:auditSecond.status},sourceIntegrity,copy:{method:"sqlite_online_backup",outsideRepository:!isInside(copy,repositoryRoot),removed:true},authorityDigests:{matched:authorityMismatches.length===0,mismatches:authorityMismatches},capability:{nonSemanticMatched,allowedSemanticDeltaCount,semanticExactMatchCount:auditSecond.capabilitySeed.semanticExactMatchCount},foreignKeys:{before:publicFk(fkBefore),afterFirst:publicFk(fkFirst),afterSecond:publicFk(fkSecond),introducedAfterFirst:introducedFirst,introducedAfterSecond:introducedSecond},integrity:{afterFirst:integrityFirst,afterSecond:integritySecond},checks:{zeroBackfill,inofitLegacyCompatible,sourceUnchanged:sourceIntegrity.unchanged===true,copyRemoved:true},warnings:[...(fkSecond.total>0?["Pre-existing foreign-key debt remained structurally unchanged; no new debt was introduced."]:[]),...(sourceIntegrity.shmUnchanged==="coordination_state_changed"?["An existing SHM coordination sidecar changed while main and WAL remained unchanged."]:[])]};
    return result;
  } catch(error){removeFileSet(copy);fs.rmSync(tempRoot,{recursive:true,force:true});if(error instanceof DigitalTransformationCorrectiveLegacyCopyValidationError)throw error;throw safe("VALIDATION_FAILED");}
}

function resolveSource(value:string){if(!String(value||"").trim())throw safe("SOURCE_REQUIRED");const resolved=path.resolve(value);if(!fs.existsSync(resolved)||!fs.statSync(resolved).isFile())throw safe("SOURCE_DB_NOT_FOUND");return fs.realpathSync(resolved);}
async function onlineBackup(source:string,destination:string){const db=new Database(source,{readonly:true,fileMustExist:true});try{db.pragma("query_only=ON");db.pragma("foreign_keys=ON");await db.backup(destination);}finally{db.close();}}
function fingerprintSource(source:string):SourceFingerprint{return{main:fingerprint(source),wal:fingerprint(`${source}-wal`),shm:fingerprint(`${source}-shm`)}};
function fingerprint(file:string):Fingerprint{if(!fs.existsSync(file))return{exists:false,size:0,mtimeMs:0,hash:""};const stat=fs.statSync(file);return{exists:true,size:stat.size,mtimeMs:stat.mtimeMs,hash:createHash("sha256").update(fs.readFileSync(file)).digest("hex")};}
export function classifySourceIntegrity(before:SourceFingerprint,after:SourceFingerprint):DigitalTransformationCorrectiveLegacyCopyValidationResult["sourceIntegrity"]{const mainHash=before.main.hash===after.main.hash,mainSize=before.main.size===after.main.size,mainTime=before.main.mtimeMs===after.main.mtimeMs;const newWal=!before.wal.exists&&after.wal.exists,newShm=!before.shm.exists&&after.shm.exists;const wal=!before.wal.exists&&!after.wal.exists?"not_present":same(before.wal,after.wal);let shm:boolean|"not_present"|"coordination_state_changed"=!before.shm.exists&&!after.shm.exists?"not_present":same(before.shm,after.shm);if(before.shm.exists&&after.shm.exists&&shm===false&&mainHash&&mainSize&&mainTime&&(wal===true||wal==="not_present"))shm="coordination_state_changed";const unchanged=mainHash&&mainSize&&mainTime&&(wal===true||wal==="not_present")&&(shm===true||shm==="not_present"||shm==="coordination_state_changed")&&!newWal&&!newShm;return{unchanged:unchanged?true:"inconclusive",mainHashUnchanged:mainHash,mainSizeUnchanged:mainSize,mainTimestampUnchanged:mainTime,walUnchanged:wal,shmUnchanged:shm,newWalAppeared:newWal,newShmAppeared:newShm};}
function fkSnapshot(db:Database.Database):ForeignKeySnapshot{const rows=db.pragma("foreign_key_check") as Array<{table:string;rowid:number;parent:string;fkid:number}>;const byTable:Record<string,number>={};const identities=new Set<string>();for(const row of rows){byTable[row.table]=(byTable[row.table]||0)+1;identities.add(`${row.table}|${row.rowid}|${row.parent}|${row.fkid}`);}return{total:rows.length,byTable:Object.fromEntries(Object.entries(byTable).sort()),identities};}
function publicFk(value:ForeignKeySnapshot){return{total:value.total,byTable:value.byTable};}
function integrity(db:Database.Database):"ok"|"failed"{const rows=db.pragma("integrity_check") as Array<Record<string,unknown>>;return rows.length===1&&String(Object.values(rows[0])[0])==="ok"?"ok":"failed";}
function digestTable(db:Database.Database,table:string){const columns=(db.prepare(`PRAGMA table_info(${quote(table)})`).all() as Array<{name:string;pk:number}>);return digestSelected(db,table,columns.map((row)=>row.name));}
function digestSelected(db:Database.Database,table:string,columns:string[]):Digest{const order=columns.includes("id")?" ORDER BY id":"";const rows=db.prepare(`SELECT ${columns.map(quote).join(",")} FROM ${quote(table)}${order}`).all();return{rowCount:rows.length,hash:createHash("sha256").update(JSON.stringify(rows)).digest("hex")};}
function semanticRows(db:Database.Database){return db.prepare("SELECT capability_key,relevance_signals_json,appropriate_outcomes_json,evidence_sensitive_claims_json FROM capability_definitions ORDER BY capability_key").all() as Array<Record<string,string>>;}
function countAllowedSemanticDeltas(before:Array<Record<string,string>>,after:Array<Record<string,string>>){let count=0;for(let i=0;i<before.length;i++)for(const key of ["relevance_signals_json","appropriate_outcomes_json","evidence_sensitive_claims_json"])if(before[i][key]!==after[i][key]&&isEmpty(before[i][key])&&!isEmpty(after[i][key]))count++;return count;}
function correctionState(db:Database.Database){return createHash("sha256").update(JSON.stringify({marker:markerCount(db),triggers:db.prepare("SELECT name,sql FROM sqlite_master WHERE type='trigger' ORDER BY name").all(),semantics:semanticRows(db)})).digest("hex");}
function markerCount(db:Database.Database){return scalar(db,"SELECT COUNT(*) FROM schema_migrations WHERE id=?",DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID);}
function scalar(db:Database.Database,sql:string,...params:unknown[]){const row=db.prepare(sql).get(...params) as Record<string,unknown>;return Number(Object.values(row)[0]);}
function digestEqual(a:Digest,b:Digest){return a.rowCount===b.rowCount&&a.hash===b.hash;}function same(a:Fingerprint,b:Fingerprint){return a.exists===b.exists&&a.hash===b.hash&&a.size===b.size&&a.mtimeMs===b.mtimeMs;}function isEmpty(value:string){try{const parsed=JSON.parse(value);return Array.isArray(parsed)&&parsed.length===0;}catch{return false;}}function setDifference(a:Set<string>,b:Set<string>){return new Set([...a].filter((item)=>!b.has(item)));}
function quote(value:string){if(!/^[A-Za-z_][A-Za-z0-9_]*$/.test(value))throw safe("UNSAFE_IDENTIFIER");return `"${value}"`;}function isInside(candidate:string,root:string){const relative=path.relative(path.resolve(root),path.resolve(candidate));return relative===""||(!relative.startsWith("..")&&!path.isAbsolute(relative));}function removeFileSet(file:string){for(const suffix of ["","-wal","-shm"])if(fs.existsSync(`${file}${suffix}`))fs.rmSync(`${file}${suffix}`,{force:true});}function safe(code:string){return new DigitalTransformationCorrectiveLegacyCopyValidationError(code,`${code}: corrective legacy-copy validation stopped safely without exposing source path or record content.`);}
