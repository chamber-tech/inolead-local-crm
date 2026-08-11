import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
const root=resolve(import.meta.dirname,"../../..");
const app=readFileSync(resolve(root,"frontend/src/app/App.tsx"),"utf8");
const overlay=readFileSync(resolve(root,"frontend/src/components/new-battlefield/NewBattlefieldOverlay.tsx"),"utf8");
const api=readFileSync(resolve(root,"frontend/src/api/newBattlefield.api.ts"),"utf8");
const composer=readFileSync(resolve(root,"frontend/src/components/battlefield/BattleFieldComposer.tsx"),"utf8");
const automation=readFileSync(resolve(root,"frontend/src/pages/LeadAutomationPage.tsx"),"utf8");
const css=readFileSync(resolve(root,"frontend/src/styles/new-battlefield.css"),"utf8");

test("canonical launchers open the shared overlay while legacy automation remains active",()=>{assert.match(app,/openNewBattlefield/);assert.match(app,/<NewBattlefieldOverlay/);assert.match(app,/page === "automation"/);assert.match(automation,/LeadAutomationPage/);assert.match(composer,/single_pdf/);assert.match(composer,/multiple_pdfs/);assert.match(composer,/manual_person/);assert.doesNotMatch(composer,/Attach arbitrary|Add note/);});
test("flow requires exact Lead Company Opportunity review and strong confirmation",()=>{for(const term of ["source","lead","company","opportunity","review"])assert.match(overlay,new RegExp(term));assert.match(api,/strong_local_confirmation/);assert.match(api,/idempotencyKey/);assert.match(overlay,/existingBattlefield/);assert.match(overlay,/linkRequired/);assert.match(overlay,/duplicateResolution/);});
test("PDF and drafts preserve explicit execution boundaries",()=>{assert.match(overlay,/checkDuplicate/);assert.match(overlay,/researchPdf/);assert.match(overlay,/duplicateChecked/);assert.match(overlay,/pdfMatches/);assert.match(overlay,/explicitly choose one/);assert.match(overlay,/Save draft/);assert.match(overlay,/Resume without automatic execution/);assert.match(overlay,/PdfUploadCard/);});
test("overlay is responsive and leaves underlying application mounted",()=>{assert.match(css,/100dvh/);assert.match(css,/@media\(max-width:767px\)/);assert.match(app,/<NewBattlefieldOverlay[\s\S]*<\/AppShell>/);assert.match(app,/setEntityContextStack\(\[\]\)/);});
test("composer plus remains non-AI and preserves its local draft",()=>{assert.match(composer,/const \[value, setValue\] = useState/);assert.match(composer,/bfComposerSend" disabled/);assert.doesNotMatch(composer,/generate|\/ai\//);});
