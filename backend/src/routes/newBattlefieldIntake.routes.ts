import { Router } from "express";
import { db } from "../db";
import { parseBody } from "../schemas";
import { newBattlefieldCommitSchema, newBattlefieldIntakeInputSchema } from "../schemas/newBattlefieldIntake.schema";
import { createNewBattlefieldIntakeService } from "../services/newBattlefieldIntake.service";
import { BattleFieldCommandError } from "../services/battlefields.commands";

export const newBattlefieldIntakeRouter = Router();
const service = createNewBattlefieldIntakeService(db);

newBattlefieldIntakeRouter.get("/new-battlefield/options", (req,res) => {
  res.json(service.listOptions({ search: text(req.query.search), leadId: positive(req.query.leadId), companyId: positive(req.query.companyId) }));
});
newBattlefieldIntakeRouter.post("/new-battlefield/preview", (req,res) => res.json(service.preview(parseBody(newBattlefieldIntakeInputSchema,req.body))));
newBattlefieldIntakeRouter.post("/new-battlefield/commit", (req,res) => {
  try { const result=service.commit(parseBody(newBattlefieldCommitSchema,req.body)); res.status(result.created?201:200).json(result); }
  catch(error){ if(error instanceof BattleFieldCommandError && (error as any).candidates){ res.status(error.status).json({error:{code:error.code,message:error.message,candidates:(error as any).candidates}}); return; } throw error; }
});

function text(value:unknown){return value===undefined?undefined:String(value).trim().slice(0,200);}
function positive(value:unknown){const number=Number(value||0);if(!Number.isInteger(number)||number<=0)return undefined;return number;}
