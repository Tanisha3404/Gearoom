import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';

// Image upload is optional: without the three keys the admin can still paste image links
export const cloudinaryReady = Boolean(env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret);

if (cloudinaryReady) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
    secure: true,
  });
}

// Sends one image to Cloudinary and resolves with its https URL
export function uploadImage(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'gearoom/products',
        resource_type: 'image',
        transformation: [{ width: 1000, height: 1000, crop: 'pad', background: 'white', quality: 'auto', fetch_format: 'auto' }],
      },
      (err, result) => (err ? reject(err) : resolve(result.secure_url))
    );
    stream.end(buffer);
  });
}