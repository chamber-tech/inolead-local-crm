import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root=resolve(import.meta.dirname,"../../..");
const component=readFileSync(resolve(root,"frontend/src/components/entity-context/EntityContext.tsx"),"utf8");
const app=readFileSync(resolve(root,"frontend/src/app/App.tsx"),"utf8");
const workspace=readFileSync(resolve(root,"frontend/src/pages/BattleFieldWorkspacePage.tsx"),"utf8");
const composer=readFileSync(resolve(root,"frontend/src/components/battlefield/BattleFieldComposer.tsx"),"utf8");
const api=readFileSync(resolve(root,"frontend/src/api/entityContext.api.ts"),"utf8");
const styles=readFileSync(resolve(root,"frontend/src/styles/entity-context.css"),"utf8");

test("shared typed Context supports drawer, expanded, full-page, and mobile-fullscreen modes",()=>{
  assert.match(api,/entity-context\/person/);assert.match(api,/entity-context\/company/);
  assert.match(component,/EntityContextHost/);assert.match(component,/EntityContextPage/);
  assert.match(component,/entityContextExpanded/);assert.match(component,/entityContextDrawer/);
  assert.match(styles,/@media \(max-width:767px\)/);assert.match(styles,/100dvh/);
});

test("Directory and BattleField open contextual entities while compatibility profile keys remain",()=>{
  assert.match(app,/onOpenPerson=\{openPersonContext\}/);assert.match(app,/onOpenCompany=\{openCompanyContext\}/);
  assert.match(app,/page === "profile"/);assert.match(app,/page === "companyProfile"/);assert.match(app,/EntityContextPage/);
  assert.match(workspace,/onLead=\{\(\) => onOpenLead/);assert.match(workspace,/onCompany=\{\(\) => onOpenCompany/);
});

test("overlay leaves underlying pages mounted and preserves exact BattleField and local Composer state",()=>{
  assert.match(app,/<EntityContextHost/);assert.match(app,/setEntityContextStack\(\[\]\)/);
  assert.match(app,/const openPersonContext = \(id: number\) => setEntityContextStack/);assert.match(app,/const openCompanyContext = \(id: number\) => setEntityContextStack/);
  assert.match(composer,/const \[value, setValue\] = useState\(""\)/);assert.match(composer,/disabled/);
  assert.doesNotMatch(component,/setSelectedBattlefieldId|sessionStorage\.removeItem|localStorage\.removeItem/);
});

test("Context requires explicit exact BattleField selection and has no engagement execution controls",()=>{
  assert.match(component,/Choose an exact BattleField explicitly/);assert.match(component,/onOpen\(item\.id\)/);
  assert.match(component,/zero remains zero/);assert.match(component,/onTarget\(\{ kind:"company"/);assert.match(component,/onTarget\(\{kind:"person"/);
  assert.doesNotMatch(component,/Send Email|Generate Outreach|Schedule Meeting|Generate Proposal|Review & Send|Confirm & Send/);
});

test("progressive disclosure, exact Review handoff, and source semantics are visible",()=>{
  assert.match(component,/<details/);assert.match(component,/communication_events projection, not a second Timeline/);
  assert.match(component,/Legacy CRM free text · not reviewed classification/);assert.match(component,/onOpen\(item\)/);
  assert.doesNotMatch(component,/JSON\.parse|dangerouslySetInnerHTML|\[object Object\]/);
});
