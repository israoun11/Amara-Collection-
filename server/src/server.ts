import { createApp } from './app';
import { connectDb } from './config/db';
import { env } from './config/env';
import { cloudinaryConfigured } from './config/cloudinary';

async function main() {
  await connectDb();
  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`AMARA API listening on port ${env.PORT} (${env.NODE_ENV})`);
    if (!cloudinaryConfigured) console.warn('Cloudinary is not configured: image uploads are disabled until credentials are set.');
  });
}

main().catch((err) => {
  console.error('Failed to start server', err);
  process.exit(1);
});
