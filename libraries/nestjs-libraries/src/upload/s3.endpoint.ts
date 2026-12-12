// The cloud storage speaks the S3 API. It defaults to Cloudflare R2, and
// CLOUDFLARE_ENDPOINT points it at any other S3-compatible object storage.
export function s3Endpoint(accountID?: string) {
  return (
    process.env.CLOUDFLARE_ENDPOINT ||
    `https://${accountID}.r2.cloudflarestorage.com`
  );
}
