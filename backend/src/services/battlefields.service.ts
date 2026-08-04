import { db } from "../db";
import { createBattlefieldsCommands } from "./battlefields.commands";

export const battlefieldsService = createBattlefieldsCommands(db);
