export type Importance = "critical" | "high" | "medium" | "low" | "hidden";

export type BriefViewModel = {
  id: string | number;
  title: string;
  summary?: string;
  briefType?: string;
  priority?: string;
  severity?: string;
  nextAction?: string;
  bestAngle?: string;
  sayThis?: string;
  avoidThis?: string;
  risk?: string;
};

export type LeadDeckItem = {
  id: string | number;
  name: string;
  role?: string;
  company?: string;
  status?: string;
  priority?: string;
  score?: number;
  nextAction?: string;
};

export type CompanyDeckItem = {
  id: string | number;
  name: string;
  industry?: string;
  knownLeads?: number;
  risk?: string;
  nextAction?: string;
};
