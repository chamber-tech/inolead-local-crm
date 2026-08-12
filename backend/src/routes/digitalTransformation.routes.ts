import { Router } from "express";
import type Database from "better-sqlite3";
import { createDigitalTransformationRuntimeService,DigitalTransformationRuntimeError } from "../services/digitalTransformationRuntime.service";

export function createDigitalTransformationRouter(database:Database.Database){
  const router=Router(),service=createDigitalTransformationRuntimeService(database),wrap=(fn:(req:any)=>unknown)=>(req:any,res:any,next:any)=>{try{res.json(fn(req));}catch(error){next(error);}};
  router.get("/digital-transformation/capability-library/active",wrap(()=>service.activeCapabilityLibrary()));
  router.get("/digital-transformation/capability-library/versions",wrap(req=>service.capabilityLibraryVersions(req.query)));
  router.get("/digital-transformation/capability-library/versions/:versionId",wrap(req=>service.capabilityLibraryVersion(id(req.params.versionId))));
  router.get("/digital-transformation/industries",wrap(req=>service.industries(req.query)));
  router.get("/digital-transformation/industries/:industryId/playbooks",wrap(req=>service.industryPlaybooks(id(req.params.industryId),req.query)));
  router.get("/digital-transformation/playbooks/:versionId",wrap(req=>service.playbook(id(req.params.versionId))));
  router.get("/companies/:companyId/industry-classification",wrap(req=>service.classification(id(req.params.companyId))));
  router.get("/companies/:companyId/transformation-maps",wrap(req=>service.transformationMaps(id(req.params.companyId),req.query)));
  router.get("/companies/:companyId/transformation-maps/:versionId",wrap(req=>service.transformationMap(id(req.params.companyId),id(req.params.versionId))));
  router.get("/opportunities/:opportunityId/commercial-strategy",wrap(req=>service.strategy(id(req.params.opportunityId))));
  router.get("/opportunities/:opportunityId/transformation-planning-context",wrap(req=>service.planningContext(id(req.params.opportunityId))));
  router.get("/battlefields/:battlefieldId/transformation-context",wrap(req=>service.battlefieldContext(id(req.params.battlefieldId))));
  return router;
}
function id(value:unknown){const parsed=Number(value);if(!Number.isInteger(parsed)||parsed<1)throw new DigitalTransformationRuntimeError("INVALID_IDENTIFIER",400,"A positive integer identifier is required.");return parsed;}
