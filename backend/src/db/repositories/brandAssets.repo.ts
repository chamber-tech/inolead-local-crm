import { db } from "../../db";

export type BrandAssetInput = {
  scopeType: "global" | "company" | "artifact";
  scopeId?: number | null;
  logoOriginalName?: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  backgroundPreference?: string;
  fontPreference?: string;
  tone?: string;
  templateStyle?: string;
  footerText?: string;
  metadata?: Record<string, unknown>;
};

const select = `SELECT id, scope_type AS scopeType, scope_id AS scopeId,
  logo_original_name AS logoOriginalName, primary_color AS primaryColor,
  secondary_color AS secondaryColor, accent_color AS accentColor,
  background_preference AS backgroundPreference, font_preference AS fontPreference,
  tone, template_style AS templateStyle, footer_text AS footerText,
  metadata_json AS metadataJson, created_at AS createdAt, updated_at AS updatedAt
  FROM brand_assets`;

export const brandAssetsRepo = {
  list() {
    return db.prepare(`${select} ORDER BY updated_at DESC, id DESC`).all().map(hydrate);
  },
  get(id: number) {
    const row = db.prepare(`${select} WHERE id=?`).get(id);
    return row ? hydrate(row) : null;
  },
  create(input: BrandAssetInput) {
    const result = db.prepare(`INSERT INTO brand_assets (
      scope_type, scope_id, logo_original_name, primary_color, secondary_color, accent_color,
      background_preference, font_preference, tone, template_style, footer_text, metadata_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(input.scopeType, input.scopeId || null, input.logoOriginalName || "", input.primaryColor || "",
        input.secondaryColor || "", input.accentColor || "", input.backgroundPreference || "",
        input.fontPreference || "", input.tone || "", input.templateStyle || "", input.footerText || "",
        JSON.stringify(input.metadata || {}));
    return this.get(Number(result.lastInsertRowid));
  },
  update(id: number, input: Partial<BrandAssetInput>) {
    const current = this.get(id) as any;
    if (!current) throw new Error("Brand asset not found.");
    const merged = { ...current, ...input };
    db.prepare(`UPDATE brand_assets SET scope_type=?, scope_id=?, logo_original_name=?,
      primary_color=?, secondary_color=?, accent_color=?, background_preference=?,
      font_preference=?, tone=?, template_style=?, footer_text=?, metadata_json=?,
      updated_at=CURRENT_TIMESTAMP WHERE id=?`)
      .run(merged.scopeType, merged.scopeId || null, merged.logoOriginalName || "",
        merged.primaryColor || "", merged.secondaryColor || "", merged.accentColor || "",
        merged.backgroundPreference || "", merged.fontPreference || "", merged.tone || "",
        merged.templateStyle || "", merged.footerText || "", JSON.stringify(merged.metadata || {}), id);
    return this.get(id);
  }
};

function hydrate(row: any) {
  return { ...row, metadata: parseJson(row.metadataJson, {}) };
}

function parseJson(value: string, fallback: any) {
  try { return JSON.parse(value || ""); } catch { return fallback; }
}
