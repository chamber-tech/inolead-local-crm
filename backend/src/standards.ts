import fs from "node:fs";
import path from "node:path";

const standardsDir = path.resolve(__dirname, "..", "standards");

const standardFiles = [
  "00_Project_Instructions.txt",
  "01_P3_Profile_Standard_v1.md",
  "02_P3_Snapshot_Standard_v1.md",
  "04_P3_Card_Template_v1.md",
  "05_P3_Ethical_Rules_v1.md",
  "06_B3_Profile_Standard_v1.md",
  "07_B3_Snapshot_Standard_v1.md",
  "08_InoFit_Offer_Standard_v2.md",
  "09_InoLead_Pipeline_Standard_v1.md",
  "15_InoLead_Priority_Scoring_Ranking_Guide_v1.md",
  "10_InoOutreach_Message_Standard_v3.md",
  "11_Source_Quality_and_Evidence_Rules_v1.md",
  "12_Salutation_and_Word_Choice_Rules_v1.md",
  "13_InoFamily_Capability_Positioning_v1.md",
  "14_InoFamily_Website_Review_Protocol_v1.md"
];

export function loadOperatingStandards() {
  const parts = standardFiles.map((file) => {
    const fullPath = path.join(standardsDir, file);
    if (!fs.existsSync(fullPath)) return "";
    return `\n\n===== ${file} =====\n${fs.readFileSync(fullPath, "utf8")}`;
  });
  return parts.join("").slice(0, 110000);
}
