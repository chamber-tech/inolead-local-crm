import { companyMatchingService } from "./companyMatching.service";

export function syncLeadPrimaryCompany(
  leadId: number,
  companyName?: string,
  roleTitle?: string,
  source = "application",
  context: { email?: string; website?: string; companyLinkedinUrl?: string; country?: string; city?: string; industry?: string; manualCompanyId?: number } = {}
) {
  return companyMatchingService.applyToLead(leadId, {
    leadId,
    companyName,
    roleTitle,
    source,
    ...context
  });
}
