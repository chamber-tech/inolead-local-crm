import { Router } from "express";
import type Database from "better-sqlite3";
import { parseBody } from "../schemas";
import { opportunityInoFitAdoptionCommandSchema } from "../schemas/digitalTransformationInoFitAdoption.schemas";
import { createDigitalTransformationInoFitAdoptionCommands, DigitalTransformationInoFitAdoptionError } from "../services/digitalTransformationInoFitAdoption.commands";

export function createDigitalTransformationInoFitAdoptionRouter(database:Database.Database){
  const router=Router(),commands=createDigitalTransformationInoFitAdoptionCommands(database);
  router.post("/digital-transformation/opportunities/:opportunityId/inofit/adopt",(req,res,next)=>{
    try{res.json(commands.adopt(identifier(req.params.opportunityId),parseBody(opportunityInoFitAdoptionCommandSchema,req.body)));}catch(error){next(error);}
  });
  return router;
}
function identifier(value:unknown){const parsed=Number(value);if(!Number.isInteger(parsed)||parsed<1)throw new DigitalTransformationInoFitAdoptionError("INVALID_IDENTIFIER",400,"A positive integer identifier is required.");return parsed;}
