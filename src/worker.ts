import "dotenv/config";
import { Worker, type Job } from "bullmq";
import { unlink } from "fs/promises";
import { v4 as uuidv4 } from "uuid";
import { config } from "./config.js";
import { UPLOAD_QUEUE, type UploadJobData, type UploadJobResult } from "./queue.js";
import { uploadToS3 } from "./s3.js";
import { publishStatus, cacheStatus } from "./jobStatus.js";

async function processUpload(job: Job<UploadJobData, UploadJobResult>): Promise<UploadJobResult> {
  const { jobId, originalName, mimeType, sizeBytes, tmpPath } = job.data;

  await Promise.all([
    publishStatus({ jobId, status: "processing", progress: 0 }),
    cacheStatus({ jobId, status: "processing", progress: 0 }),
  ]);

  // Build a unique S3 key: <date>/<uuid>-<sanitised-filename>
  const date = new Date().toISOString().slice(0, 10);
  const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const s3Key = `${date}/${uuidv4()}-${safeName}`;

  await job.updateProgress(10);
  await publishStatus({ jobId, status: "processing", progress: 10 });

  const s3Url = await uploadToS3(s3Key, tmpPath, mimeType);

  await job.updateProgress(90);
  await publishStatus({ jobId, status: "processing", progress: 90 });

  // Clean up tmp file
  await unlink(tmpPath).catch(() => undefined);

  const result: UploadJobResult = { s3Key, s3Url, sizeBytes };

  await Promise.all([
    publishStatus({ jobId, status: "done", progress: 100, result }),
    cacheStatus({ jobId, status: "done", progress: 100, result }),
  ]);

  return result;
}

const worker = new Worker<UploadJobData, UploadJobResult>(UPLOAD_QUEUE, processUpload, {
  connection: { url: config.redis.url },
  concurrency: 5,
});

worker.on("failed", async (job, err) => {
  if (!job) return;
  const { jobId } = job.data;
  console.error(`[Worker] job ${jobId} failed:`, err.message);
  await Promise.all([
    publishStatus({ jobId, status: "failed", error: err.message }),
    cacheStatus({ jobId, status: "failed", error: err.message }),
  ]);
});

worker.on("completed", (job) => {
  console.log(`[Worker] job ${job.data.jobId} completed → ${job.returnvalue.s3Key}`);
});

console.log("[Worker] listening on queue:", UPLOAD_QUEUE);
