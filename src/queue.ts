import { Queue } from "bullmq";
import { config } from "./config.js";

export const UPLOAD_QUEUE = "upload-processing";

export interface UploadJobData {
  jobId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  tmpPath: string; // path on disk where multer stored the file
}

export interface UploadJobResult {
  s3Key: string;
  s3Url: string;
  sizeBytes: number;
}

// BullMQ bundles its own ioredis; pass a URL string to avoid version mismatch
export const uploadQueue = new Queue<UploadJobData, UploadJobResult>(UPLOAD_QUEUE, {
  connection: { url: config.redis.url },
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    removeOnComplete: { count: 500 },
    removeOnFail: { count: 500 },
  },
});
