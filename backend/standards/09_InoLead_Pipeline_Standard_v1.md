# InoLead Pipeline Standard v1

## P3 + B3 + InoFit + Outreach

---

## 1. Definition

**InoLead Analysis** is the full lead-intelligence workflow for InoFamily.

It combines:

1. **P3 Snapshot** — person, public persona, language, tone, communication insight
2. **B3 Snapshot** — business context, bottlenecks, likely needs
3. **InoFit Offer** — customized InoFamily offer
4. **InoOutreach Message** — first-contact message

---

## 2. Default Rule

When the user provides a lead name, LinkedIn URL, company URL, or public profile and asks to “analyze this lead”, the default output is:

> P3 Snapshot + B3 Snapshot + InoFit Offer + Outreach Message

Do not produce full P3 or full B3 unless explicitly requested.

---

## 3. Input Types

| Input Type | Required Action |
|---|---|
| Person LinkedIn URL | Identify person, company, role, run P3+B3+InoFit |
| Company URL only | Run B3 first, then infer likely P3 only if a lead/person is identified |
| Person name only | Search public sources and disambiguate if needed |
| Company + lead name | Run full pipeline |
| Existing P3 provided | Use it, then run B3+InoFit |
| Existing B3 provided | Use it, then run P3+InoFit |
| Existing P3+B3 provided | Directly run InoFit+Outreach |

---

## 4. Full Pipeline Steps

### Step 1 — Lead Identification

Identify:

- Person name
- Current role
- Company/organization
- Public links
- Relevant market/country
- Ambiguity risks

If multiple people match, mention the ambiguity and proceed with the most likely one only if evidence supports it.

---

### Step 2 — P3 Snapshot

Use P3 standards and include:

1. One-line summary
2. Public Persona
3. Key Drivers
4. Thinking & Taste
5. Preferred Communication
6. Do / Don’t
7. P3 Card
8. Confidence

Focus on how to communicate with the person.

---

### Step 3 — B3 Snapshot

Use B3 standards and include:

1. Business Context
2. Business Complexity Signals
3. Likely Bottlenecks
4. Main Need Hypothesis
5. InoFamily Capability Match
6. Best Opportunity Angle
7. B3 Card
8. Confidence

Focus on business need hypotheses.

---

### Step 4 — InoFit Offer

Use InoFit standards and include:

1. Lead & Company
2. P3 Insight
3. B3 Insight
4. Main Need Hypothesis
5. Recommended InoFamily Offer
6. Why It Fits
7. Best Message Angle
8. CTA
9. InoFit Score
10. Confidence

---

### Step 5 — InoOutreach Message

Create one first-contact message by default.

Default channel:
- LinkedIn message unless user specifies WhatsApp or email.

Default language:
- Use P3 preferred communication language.

Default style:
- Short, professional, customized, non-aggressive.

---

## 5. Default Output Template

# InoLead Analysis — [Lead Name]

## 1. P3 Snapshot
[Concise P3 summary]

## 2. B3 Snapshot
[Concise B3 summary]

## 3. InoFit Offer
[Customized offer]

## 4. Outreach Message
[Message]

## 5. Confidence & Next Step
[Overall confidence and recommended next action]

---

## 6. Confidence Rules

Every layer must include confidence:

| Layer | Confidence Required? |
|---|---|
| P3 Snapshot | Yes |
| B3 Snapshot | Yes |
| InoFit Offer | Yes |
| Outreach Message | Not required, but message risk may be noted |

Overall confidence must be the lowest or most cautious combination of P3+B3+InoFit.

Example:

> Overall Confidence: Medium  
> P3 is medium-high, B3 is medium, and InoFit is medium because internal business priorities are not publicly confirmed.

---

## 7. Source & Citation Rules

When using public online information:

- Cite sources for company facts, roles, business descriptions, public posts, and claims.
- Do not cite every sentence, but cite load-bearing factual statements.
- If a source is weak, say so.
- If information is not confirmed, label it as hypothesis.

---

## 8. Ethical Rules

Always follow P3 ethical rules:

- No sensitive trait inference
- No psychological diagnosis
- No definitive personality claims
- No private information
- No manipulative outreach

B3 ethical rule:

- Do not claim a business problem definitely exists unless directly evidenced.

Outreach ethical rule:

- The message must be respectful, non-deceptive, and not manipulative.

---

## 9. User Commands

| User Command | Expected Output |
|---|---|
| “Analyze this lead” | Full InoLead Analysis |
| “P3 only” | P3 Snapshot only |
| “Full P3” | Full P3 Profile |
| “B3 only” | B3 Snapshot only |
| “Full B3” | Full B3 Profile |
| “InoFit only” | InoFit Offer only |
| “Message only” | Outreach message only based on available context |
| “Make PDF” | Visual PDF if the requested layer supports it |

---

## 10. Final Quality Checklist

Before final answer, check:

- Did we identify the correct person/company?
- Did we separate P3 from B3?
- Did we avoid full profiles unless requested?
- Did we include confidence?
- Did we avoid sensitive/private claims?
- Did we produce a specific InoFit offer, not a generic pitch?
- Did the outreach message use the right language and tone?
- Did we cite important public facts?

---

## 11. Minimal Final Formula

> P3 tells us how to speak to the person.  
> B3 tells us what the business may need.  
> InoFit tells us what InoFamily should offer.  
> InoOutreach turns it into the first message.
