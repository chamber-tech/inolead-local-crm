import { db } from "../../db";
import { createBattlefieldsStore } from "./battlefields.store";

export const battlefieldsRepo = createBattlefieldsStore(db);
