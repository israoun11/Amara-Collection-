import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { env } from './env';

export const cloudinaryConfigured = !!(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);

if (cloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export function uploadBuffer(buffer: Buffer, folder = env.CLOUDINARY_FOLDER): Promise<UploadApiResponse> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder, resource_type: 'image' }, (err, result) =>
      err || !result ? reject(err ?? new Error('Upload failed')) : resolve(result),
    );
    stream.end(buffer);
  });
}

export const destroyImage = (publicId: string) => cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
