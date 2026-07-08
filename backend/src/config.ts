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
  },
  aiProviders: {
    mode: process.env.AI_PROVIDER_MODE || "google_only",
    azure: {
      endpoint: process.env.AZURE_OPENAI_ENDPOINT || "",
      apiKey: process.env.AZURE_OPENAI_API_KEY || "",
      apiVersion: process.env.AZURE_OPENAI_API_VERSION || "",
      deployments: {
        fast: process.env.AZURE_OPENAI_DEPLOYMENT_FAST || "",
        structured: process.env.AZURE_OPENAI_DEPLOYMENT_STRUCTURED || "",
        strong: process.env.AZURE_OPENAI_DEPLOYMENT_STRONG || "",
        cheap: process.env.AZURE_OPENAI_DEPLOYMENT_CHEAP || ""
      }
    },
    aws: {
      region: process.env.AWS_REGION || "",
      profile: process.env.AWS_PROFILE || "",
      models: {
        fast: process.env.AWS_BEDROCK_MODEL_FAST || "",
        strong: process.env.AWS_BEDROCK_MODEL_STRONG || "",
        reviewer: process.env.AWS_BEDROCK_MODEL_REVIEWER || ""
      }
    }
  }
};
