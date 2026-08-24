import cors from "cors";
import express from "express";
import { apiErrorHandler } from "./utils/errors";
import { automationRouter } from "./routes/automation.routes";
import { auditRouter } from "./routes/audit.routes";
import { briefsRouter } from "./routes/briefs.routes";
import { dashboardRouter } from "./routes/dashboard.routes";
import { companiesRouter } from "./routes/companies.routes";
import { companyMatchRouter } from "./routes/companyMatch.routes";
import { followupsRouter } from "./routes/followups.routes";
import { googleRouter } from "./routes/google.routes";
import { healthRouter } from "./routes/health.routes";
import { leadsRouter } from "./routes/leads.routes";
import { meetingsRouter } from "./routes/meetings.routes";
import { pdfRouter } from "./routes/pdf.routes";
import { settingsRouter } from "./routes/settings.routes";
import { syncRouter } from "./routes/sync.routes";
import { communicationRouter } from "./routes/communication.routes";
import { contentQualityRouter } from "./routes/contentQuality.routes";
import { salesArtifactsRouter } from "./routes/salesArtifacts.routes";
import { systemHealthRouter } from "./routes/systemHealth.routes";
import { searchRouter } from "./routes/search.routes";
import { askRouter } from "./routes/ask.routes";
import { notificationsRouter } from "./routes/notifications.routes";
import { aiProvidersRouter } from "./routes/aiProviders.routes";
import { battlefieldsRouter } from "./routes/battlefields.routes";
import { directoryRouter } from "./routes/directory.routes";
import { entityContextRouter } from "./routes/entityContext.routes";
import { newBattlefieldIntakeRouter } from "./routes/newBattlefieldIntake.routes";
import { createDigitalTransformationRouter } from "./routes/digitalTransformation.routes";
import { createDigitalTransformationGovernanceRouter } from "./routes/digitalTransformationGovernance.routes";
import { createDigitalTransformationPromotionRouter } from "./routes/digitalTransformationPromotion.routes";
import { createDigitalTransformationInoFitAdoptionRouter } from "./routes/digitalTransformationInoFitAdoption.routes";
import { createDigitalTransformationProposalAdoptionRouter } from "./routes/digitalTransformationProposalAdoption.routes";
import { createDigitalTransformationLeadEntryInoFitAdoptionRouter } from "./routes/digitalTransformationLeadEntryInoFitAdoption.routes";
import { db } from "./db";

export function createApp() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));
  app.use(cors({
    origin(origin, callback) {
      if (!origin || origin.startsWith("http://localhost:") || origin.startsWith("http://127.0.0.1:")) callback(null, true);
      else callback(new Error("CORS blocked"));
    }
  }));

  app.use("/api", healthRouter);
  app.use("/api", dashboardRouter);
  app.use("/api", companiesRouter);
  app.use("/api", companyMatchRouter);
  app.use("/api", settingsRouter);
  app.use("/api", leadsRouter);
  app.use("/api", followupsRouter);
  app.use("/api", pdfRouter);
  app.use("/api", automationRouter);
  app.use("/api", auditRouter);
  app.use("/api", briefsRouter);
  app.use("/api", googleRouter);
  app.use("/api", meetingsRouter);
  app.use("/api", syncRouter);
  app.use("/api", communicationRouter);
  app.use("/api", contentQualityRouter);
  app.use("/api", salesArtifactsRouter);
  app.use("/api", systemHealthRouter);
  app.use("/api", searchRouter);
  app.use("/api", askRouter);
  app.use("/api", notificationsRouter);
  app.use("/api", aiProvidersRouter);
  app.use("/api", battlefieldsRouter);
  app.use("/api", directoryRouter);
  app.use("/api", entityContextRouter);
  app.use("/api", newBattlefieldIntakeRouter);
  app.use("/api", createDigitalTransformationRouter(db));
  app.use("/api", createDigitalTransformationGovernanceRouter(db));
  app.use("/api", createDigitalTransformationPromotionRouter(db));
  app.use("/api", createDigitalTransformationInoFitAdoptionRouter(db));
  app.use("/api", createDigitalTransformationProposalAdoptionRouter(db));
  app.use("/api", createDigitalTransformationLeadEntryInoFitAdoptionRouter(db));
  app.use(apiErrorHandler);
  return app;
}

export const app = createApp();
