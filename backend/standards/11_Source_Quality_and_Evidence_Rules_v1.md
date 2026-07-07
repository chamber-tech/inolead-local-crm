# Source Quality and Evidence Rules v1

## Purpose

This file defines the evidence-quality rules for InoLead Intelligence outputs.
It is designed to reduce hallucination risk, improve source quality, and prevent weak personalization in outreach messages.

---

## 1. Preferred Source Hierarchy

Use sources in this priority order:

1. Official company website
2. Official executive/team profile page
3. Official annual report / investor report / strategy report
4. Official press release or newsroom article
5. Verified LinkedIn profile or company page
6. Public interview, podcast, event page, conference bio
7. Reputable business/news publication
8. Professional directories only as secondary support
9. Lead databases only as low-confidence fallback

---

## 2. Weak Sources

Treat the following as weak/secondary sources unless verified elsewhere:

- LeadIQ
- Apollo
- RocketReach
- SignalHire
- ZoomInfo
- The Org
- Scraped company databases
- Unverified contact databases
- Random profile mirrors
- Generic AI-generated company summaries

Do not base important claims only on these sources.
If used, mark the claim as low-confidence.

---

## 3. Claims That Require Strong Evidence

Do not include these unless directly supported by a strong source:

- Exact job title
- Current company
- Career history
- Awards and recognitions
- Employee count
- Revenue or financial performance
- Recent projects or initiatives
- Technology stack
- Public event participation
- Strategic priorities
- Product/platform names
- Partnerships

If the evidence is not strong, write:

> Public evidence is limited. This is a hypothesis, not a confirmed need.

---

## 4. Fact / Inference / Hypothesis Labeling

Use labels when the distinction matters:

- Fact: directly verifiable from a cited public source.
- Evidence-based inference: a reasonable conclusion from observed facts.
- Hypothesis: a useful assumption for outreach or discovery, not confirmed.

Do not over-label every sentence. Use labels for important or uncertain points.

---

## 5. Outreach Evidence Rule

Never reference a post, award, product, initiative, system, number, event, milestone, employee count, or public statement in an outreach message unless it was actually verified.

If unsure, use a safer anchor:

> Your role at [Company] sits close to [business area].

Or:

> Given [Company]’s public focus on [broad area], one relevant angle may be worth exploring.

---

## 6. InoFit Confidence Calibration

High confidence:
- Multiple strong public sources support both role/context and business need.
- The person/company has directly mentioned the pain point or initiative.

Medium confidence:
- Role, business context, and industry signals support the need hypothesis.
- The need is plausible but not directly confirmed.

Low confidence:
- Data is thin.
- Company/role is ambiguous.
- The need is mostly a market-level hypothesis.
- Main sources are weak/secondary sources.

---

## 7. Safe Wording Library

Use:

- “A likely need may be…”
- “One possible bottleneck is…”
- “A relevant angle could be…”
- “Based on public signals…”
- “This should be treated as a hypothesis…”
- “The first conversation should validate whether…”

Avoid:

- “They need…”
- “They definitely have this problem…”
- “This person wants…”
- “The company is struggling with…”
- “They are looking for…” unless directly sourced.

---

## 8. Sensitive Information Rule

Never infer or mention sensitive/private traits such as religion, ethnicity, political views, health, family status, sexuality, psychological diagnosis, private financial details, criminal history, or private location.

P3 is about public persona and communication fit, not real/private identity.
B3 is about business context and possible organizational needs, not private internal secrets.
