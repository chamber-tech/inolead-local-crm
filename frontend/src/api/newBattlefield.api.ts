import { api } from "./client";
import type { IntakeOptions, IntakePreview, NewBattlefieldInput, NewBattlefieldResult } from "../types/newBattlefield";

export const newBattlefieldApi={
 options:(input:{search?:string;leadId?:number;companyId?:number}={})=>{const query=new URLSearchParams();if(input.search)query.set("search",input.search);if(input.leadId)query.set("leadId",String(input.leadId));if(input.companyId)query.set("companyId",String(input.companyId));return api<IntakeOptions>(`/new-battlefield/options?${query}`);},
 preview:(input:NewBattlefieldInput)=>api<IntakePreview>("/new-battlefield/preview",{method:"POST",body:input}),
 commit:(input:NewBattlefieldInput,idempotencyKey:string)=>api<NewBattlefieldResult>("/new-battlefield/commit",{method:"POST",body:{...input,idempotencyKey,confirmation:{confirmed:true,method:"strong_local_confirmation"}}})
};
