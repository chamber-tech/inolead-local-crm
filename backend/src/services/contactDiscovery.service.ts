export function buildCompanyDecisionBriefs(company: any, b3: any, fit: any) {
  const opportunities = Array.isArray(fit?.opportunities) ? fit.opportunities : [];
  const top = opportunities.slice().sort((a: any, b: any) => Number(b.score || 0) - Number(a.score || 0))[0];
  return {
    opportunityMap: {
      title: `${company.name} opportunity map`,
      summary: top?.title || "Review the company B3 and validate one practical collaboration scope.",
      payload: { opportunities, recommendedId: fit?.recommendedId || top?.id || "" },
      importance: "high"
    },
    contactDiscoveryPlan: {
      title: "Contact discovery plan",
      summary: "Identify one operational owner, one economic buyer, and one executive sponsor before expanding outreach.",
      payload: {
        targetRoles: ["Operational owner", "Economic buyer", "Executive sponsor"],
        validationContext: b3?.businessContext || b3?.snapshot || "",
        rule: "Use public professional evidence only; do not infer private contact details."
      },
      importance: "medium"
    },
    nextBestAction: {
      title: "Company next best action",
      summary: top?.cta || "Validate the highest-scoring company opportunity with a relevant decision-maker.",
      payload: { recommendedOpportunity: top || null },
      importance: "high"
    }
  };
}
