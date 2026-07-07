import { db, logSync } from "../../db";

export { logSync };
export const listSyncLogs = () => db.prepare("SELECT * FROM sync_logs ORDER BY created_at DESC LIMIT 200").all();
