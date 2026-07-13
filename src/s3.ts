import { S3Client } from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { createReadStream } from "fs";
import { config } from "./config.js";

export const s3 = new S3Client({
  region: config.s3.region,
  ...(config.s3.endpoint ? { endpoint: config.s3.endpoint } : {}),
  credentials: {
    accessKeyId: config.s3.accessKeyId,
    secretAccessKey: config.s3.secretAccessKey,
  },
  // R2 requires path-style addressing
  forcePathStyle: !!config.s3.endpoint,
});

export async function uploadToS3(
  key: string,
  filePath: string,
  contentType: string,
): Promise<string> {
  const upload = new Upload({
    client: s3,
    params: {
      Bucket: config.s3.bucket,
      Key: key,
      Body: createReadStream(filePath),
      ContentType: contentType,
    },
  });

  await upload.done();

  // Return a public-style URL (presigned URLs are generated on-demand elsewhere)
  const base = config.s3.endpoint
    ? `${config.s3.endpoint}/${config.s3.bucket}`
    : `https://${config.s3.bucket}.s3.${config.s3.region}.amazonaws.com`;

  return `${base}/${key}`;
}
