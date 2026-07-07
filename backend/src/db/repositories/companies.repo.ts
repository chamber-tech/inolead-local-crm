import { db } from "../../db";

export type CompanyRecord = {
  id: number;
  name: string;
  normalizedName: string;
  website: string;
  domain: string;
  linkedinUrl: string;
  country: string;
  city: string;
  industry: string;
  status: string;
  aliasesJson?: string;
};

const selectCompany = `SELECT id, name, normalized_name AS normalizedName, website, domain,
  linkedin_url AS linkedinUrl, country, city, industry, status, aliases_json AS aliasesJson,
  created_at AS createdAt, updated_at AS updatedAt
  FROM companies`;

export const companiesRepo = {
  list(): CompanyRecord[] {
    return db.prepare(`${selectCompany} ORDER BY name`).all() as CompanyRecord[];
  },
  get(id: number): CompanyRecord | undefined {
    return db.prepare(`${selectCompany} WHERE id = ?`).get(id) as CompanyRecord | undefined;
  },
  findByNormalizedName(normalizedName: string): CompanyRecord | undefined {
    return db.prepare(`${selectCompany} WHERE normalized_name = ?`).get(normalizedName) as CompanyRecord | undefined;
  },
  create(name: string, normalizedName: string, details: Partial<CompanyRecord> & { aliases?: string[] } = {}): CompanyRecord {
    db.prepare(`INSERT INTO companies (name, normalized_name) VALUES (?, ?)
      ON CONFLICT(normalized_name) DO UPDATE SET updated_at = CURRENT_TIMESTAMP`).run(name, normalizedName);
    if (Object.keys(details).length) {
      db.prepare(`UPDATE companies SET website=?, domain=?, linkedin_url=?, country=?, city=?, industry=?, aliases_json=?, updated_at=CURRENT_TIMESTAMP
        WHERE normalized_name=?`).run(
        details.website || "", details.domain || "", details.linkedinUrl || "",
        details.country || "", details.city || "", details.industry || "",
        details.aliases ? JSON.stringify(details.aliases) : "[]", normalizedName
      );
    }
    return this.findByNormalizedName(normalizedName)!;
  },
  linkLead(leadId: number, companyId: number, roleTitle = "", source = "application") {
    db.prepare("UPDATE lead_company_roles SET is_primary = 0, updated_at = CURRENT_TIMESTAMP WHERE lead_id = ?")
      .run(leadId);
    db.prepare(`INSERT INTO lead_company_roles (lead_id, company_id, role_title, is_primary, confidence, source)
      VALUES (?, ?, ?, 1, 'high', ?)
      ON CONFLICT(lead_id, company_id, role_title) DO UPDATE SET is_primary = 1, updated_at = CURRENT_TIMESTAMP`)
      .run(leadId, companyId, roleTitle, source);
    db.prepare("UPDATE leads SET primary_company_id = ? WHERE id = ?").run(companyId, leadId);
  },
  update(id: number, input: Partial<CompanyRecord> & { aliases?: string[] }) {
    const current = this.get(id);
    if (!current) return undefined;
    db.prepare(`UPDATE companies SET name=?, normalized_name=?, website=?, domain=?, linkedin_url=?,
      country=?, city=?, industry=?, status=?, aliases_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`).run(
        input.name ?? current.name,
        input.normalizedName ?? current.normalizedName,
        input.website ?? current.website,
        input.domain ?? current.domain,
        input.linkedinUrl ?? current.linkedinUrl,
        input.country ?? current.country,
        input.city ?? current.city,
        input.industry ?? current.industry,
        input.status ?? current.status,
        input.aliases ? JSON.stringify(input.aliases) : current.aliasesJson || "[]",
        id
      );
    return this.get(id);
  }
};
