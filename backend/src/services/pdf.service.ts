import multer from "multer";
import { config } from "../config";
export { extractPdfText } from "../pdf";

export const pdfUpload = multer({
  dest: config.uploadDir,
  limits: { fileSize: 12 * 1024 * 1024 },
  fileFilter(_req, file, callback) {
    const isPdf = file.mimetype === "application/pdf" || file.originalname.toLowerCase().endsWith(".pdf");
    if (!isPdf) return callback(new Error("Only PDF files are accepted."));
    callback(null, true);
  }
});
