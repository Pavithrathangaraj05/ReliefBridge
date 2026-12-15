const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const env = require('./env');
const ApiError = require('../utils/ApiError');

const UPLOAD_DIR = path.resolve(__dirname, '../../uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function isCloudinaryConfigured() {
  return Boolean(
    env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret
  );
}

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
  });
}

/**
 * Validates file magic bytes so spoofed extensions/MIME types are rejected.
 */
function hasValidMagicBytes(buffer, mimeType) {
  if (!buffer || buffer.length < 4) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP'
    );
  }
  if (mimeType === 'application/pdf') {
    return buffer.toString('ascii', 0, 4) === '%PDF';
  }
  return false;
}

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 5,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(
        new ApiError(
          400,
          'Unsupported file type. Allowed types: JPEG, PNG, WebP, PDF.'
        )
      );
    }
    cb(null, true);
  },
});

const EXT_MAP = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

async function saveEvidenceFile(file) {
  if (!hasValidMagicBytes(file.buffer, file.mimetype)) {
    throw new ApiError(
      400,
      `File "${file.originalname}" failed content signature verification.`
    );
  }

  const ext = EXT_MAP[file.mimetype] || '';
  const uniqueName = `${Date.now()}-${crypto.randomBytes(10).toString('hex')}${ext}`;

  if (isCloudinaryConfigured()) {
    const dataUri = `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
    const result = await cloudinary.uploader.upload(dataUri, {
      folder: 'reliefbridge/evidence',
      public_id: uniqueName.replace(ext, ''),
      resource_type: file.mimetype === 'application/pdf' ? 'raw' : 'image',
      type: 'authenticated',
    });
    return {
      url: result.secure_url,
      fileType: file.mimetype,
      originalName: file.originalname,
      size: file.size,
      storageProvider: 'cloudinary',
      uploadedAt: new Date(),
    };
  }

  const targetPath = path.join(UPLOAD_DIR, uniqueName);
  await fs.promises.writeFile(targetPath, file.buffer);
  return {
    url: `/api/v1/evidence/${uniqueName}`,
    fileType: file.mimetype,
    originalName: file.originalname,
    size: file.size,
    storageProvider: 'local',
    uploadedAt: new Date(),
  };
}

module.exports = {
  UPLOAD_DIR,
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  uploadMiddleware,
  saveEvidenceFile,
  hasValidMagicBytes,
  isCloudinaryConfigured,
};
