import "dotenv/config";

function required(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required env var: ${key}`);
  return val;
}

export const config = {
  port: parseInt(process.env.PORT ?? "3000", 10),
  redis: {
    url: process.env.REDIS_URL ?? "redis://localhost:6379",
  },
  s3: {
    endpoint: process.env.S3_ENDPOINT,       // undefined = AWS; set for R2
    region: process.env.S3_REGION ?? "auto",
    bucket: required("S3_BUCKET"),
    accessKeyId: required("S3_ACCESS_KEY_ID"),
    secretAccessKey: required("S3_SECRET_ACCESS_KEY"),
  },
  upload: {
    maxFileSizeBytes: parseInt(process.env.MAX_FILE_SIZE_MB ?? "100", 10) * 1024 * 1024,
    allowedMimeTypes: (
      process.env.ALLOWED_MIME_TYPES ??
      "image/jpeg,image/png,image/gif,image/webp,application/pdf,video/mp4"
    ).split(","),
  },
} as const;
