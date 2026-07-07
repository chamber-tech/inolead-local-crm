import dotenv from "dotenv";
import path from "node:path";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../.env.local"), override: true });
dotenv.config();

export const config = {
  port: Number(process.env.PORT || 4100),
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:5173",
  databasePath: process.env.DATABASE_PATH || "./data/inolead.sqlite",
  uploadDir: process.env.UPLOAD_DIR || "./uploads",
  pdfImportDirs: (process.env.PDF_IMPORT_DIRS || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean),
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    redirectUri:
      process.env.GOOGLE_REDIRECT_URI ||
      "http://localhost:4100/api/google/oauth-callback"
  },
  genai: {
    useVertex: process.env.GOOGLE_GENAI_USE_VERTEXAI !== "false",
    project: process.env.GOOGLE_CLOUD_PROJECT || "",
    location: process.env.GOOGLE_CLOUD_LOCATION || "global",
    apiKey: process.env.GEMINI_API_KEY || ""
  }
};
