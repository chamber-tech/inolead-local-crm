import { db } from "../db";
import { createBattlefieldsCommands } from "./battlefields.commands";
import { createBattlefieldsReviewService } from "./battlefieldsReview.service";

export const battlefieldsService = createBattlefieldsCommands(db);
export const battlefieldsReviewService = createBattlefieldsReviewService(db);
