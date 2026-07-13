import { Router, type Request, type Response } from "express";
import multer from "multer";
import { v4 as uuidv4 } from "uuid";
import { tmpdir } from "os";
import { join } from "path";
import { uploadQueue } from "../queue.js";
import { cacheStatus, getCachedStatus } from "../jobStatus.js";
import { config } from "../config.js";

const upload = multer({
  dest: join(tmpdir(), "async-uploads"),
  limits: { fileSize: config.upload.maxFileSizeBytes },
  fileFilter(_req, file, cb) {
    if (config.upload.allowedMimeTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported MIME type: ${file.mimetype}`));
    }
  },
});

export const uploadRouter = Router();

/**
 * POST /upload
 * Accepts multipart/form-data with a `file` field.
 * Returns { jobId } immediately; use GET /upload/:jobId or WebSocket for status.
 */
uploadRouter.post("/", upload.single("file"), async (req: Request, res: Response) => {
  if (!req.file) {
    res.status(400).json({ error: "No file provided" });
    return;
  }

  const jobId = uuidv4();

  const job = await uploadQueue.add(
    "process-upload",
    {
      jobId,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      tmpPath: req.file.path,
    },
    { jobId: jobId }, // use our jobId as BullMQ job id for easy lookup
  );

  await cacheStatus({ jobId, status: "queued" });

  res.status(202).json({
    jobId,
    status: "queued",
    statusUrl: `/upload/${jobId}`,
    wsUrl: `/ws?jobId=${jobId}`,
    bullJobId: job.id,
  });
});

/**
 * GET /upload/:jobId
 * Poll-based alternative to WebSocket.
 */
uploadRouter.get("/:jobId", async (req: Request, res: Response) => {
  const { jobId } = req.params;
  const cached = await getCachedStatus(jobId);

  if (!cached) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  res.json(cached);
});

/**
 * Multer error handler
 */
uploadRouter.use((err: Error, _req: Request, res: Response, _next: unknown) => {
  res.status(400).json({ error: err.message });
});
