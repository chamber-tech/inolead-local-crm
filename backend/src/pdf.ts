import fs from "node:fs/promises";
import pdfParse from "pdf-parse";

export async function extractPdfText(filePath: string) {
  const buffer = await fs.readFile(filePath);
  const parsed = await pdfParse(buffer);
  const text = parsed.text.trim();
  if (!text || text.length < 40) {
    throw new Error("PDF text extraction failed or produced too little text.");
  }
  return text;
}
