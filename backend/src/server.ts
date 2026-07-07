import fs from "node:fs";
import { app } from "./app";
import { config } from "./config";
import { migrate } from "./db";

migrate();
fs.mkdirSync(config.uploadDir, { recursive: true });

app.listen(config.port, "127.0.0.1", () => {
  console.log(`InoLead backend running on http://127.0.0.1:${config.port}`);
});
