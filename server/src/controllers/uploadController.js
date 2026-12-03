import multer from 'multer';
import { cloudinaryReady, uploadImage } from '../config/cloudinary.js';
import { asyncHandler, HttpError } from '../utils/asyncHandler.js';

const MAX_FILES = 8;
const MAX_MB = 5;

// Files are kept in memory just long enough to forward them to Cloudinary (nothing is written to disk).
const parser = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_MB * 1024 * 1024, files: MAX_FILES },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) return cb(null, true);
    return cb(new HttpError(400, 'Only JPG, PNG or WebP images are allowed'));
  },
}).array('images', MAX_FILES);

const parse = (req, res) =>
  new Promise((resolve, reject) => {
    parser(req, res, (err) => {
      if (!err) return resolve();
      if (err instanceof multer.MulterError) {
        const msg = {
          LIMIT_FILE_SIZE: `Each image must be ${MAX_MB} MB or smaller`,
          LIMIT_FILE_COUNT: `You can upload at most ${MAX_FILES} images at a time`,
          LIMIT_UNEXPECTED_FILE: 'Unexpected file field',
        }[err.code] || 'Upload failed';
        return reject(new HttpError(400, msg));
      }
      return reject(err);
    });
  });

// POST /api/admin/uploads   (multipart form, field "images")  ->  { urls: [...] }
export const uploadImages = asyncHandler(async (req, res) => {
  if (!cloudinaryReady) {
    throw new HttpError(503, 'Image upload is not set up yet. Add the CLOUDINARY_ keys to the server .env, or paste image links instead.');
  }
  await parse(req, res);
  if (!req.files?.length) throw new HttpError(400, 'Choose at least one image');
  let urls;
  try {
    urls = await Promise.all(req.files.map((f) => uploadImage(f.buffer)));
  } catch (err) {
    console.error('Cloudinary upload failed:', err.message || err);
    throw new HttpError(502, 'The image service did not accept the upload. Please try again.');
  }
  res.status(201).json({ urls });
});