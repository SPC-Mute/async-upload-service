import { redisPub } from "./redis.js";

export type JobStatus = "queued" | "processing" | "done" | "failed";

export interface StatusPayload {
  jobId: string;
  status: JobStatus;
  progress?: number;   // 0-100
  result?: { s3Key: string; s3Url: string; sizeBytes: number };
  error?: string;
}

/** Publish a status update on the Redis channel `job:<jobId>` */
export async function publishStatus(payload: StatusPayload): Promise<void> {
  await redisPub.publish(`job:${payload.jobId}`, JSON.stringify(payload));
}

/** Cache the latest status in Redis so late-connecting clients catch up */
const JOB_TTL_SECONDS = 60 * 60 * 24; // 24 h

export async function cacheStatus(payload: StatusPayload): Promise<void> {
  await redisPub.setex(
    `job:status:${payload.jobId}`,
    JOB_TTL_SECONDS,
    JSON.stringify(payload),
  );
}

export async function getCachedStatus(jobId: string): Promise<StatusPayload | null> {
  const raw = await redisPub.get(`job:status:${jobId}`);
  return raw ? (JSON.parse(raw) as StatusPayload) : null;
}
