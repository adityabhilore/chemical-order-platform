// File storage on Cloudinary: product images, category images, brand logos and
// SDS/TDS/COA PDFs (decision D-037).
//
// Everything goes through this one object so that:
// - the rest of the code never talks to Cloudinary directly,
// - tests can replace upload/remove with fakes (no real uploads in tests),
// - the app still runs when Cloudinary keys are not set yet (uploads answer 503).
import { randomUUID } from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

if (env.isFileStorageConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

// Images are stored as Cloudinary "image" (resizable on delivery).
// PDFs are stored as "raw" files: delivered exactly as uploaded, and not blocked by
// Cloudinary's default "no PDF delivery" setting on new accounts.
const RESOURCE_TYPE = { image: 'image', document: 'raw' };

function uploadStream(buffer, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) =>
      error ? reject(error) : resolve(result),
    );
    stream.end(buffer);
  });
}

export const fileStorage = {
  isConfigured() {
    return env.isFileStorageConfigured;
  },

  /**
   * @param {Buffer} buffer  the checked file content
   * @param {{ kind: 'image'|'document', folder: string }} options  folder e.g. 'products'
   * @returns {Promise<{ url: string, publicId: string, width: number|null, height: number|null, bytes: number }>}
   */
  async upload(buffer, { kind, folder }) {
    const result = await uploadStream(buffer, {
      folder: `${env.CLOUDINARY_FOLDER}/${folder}`,
      resource_type: RESOURCE_TYPE[kind],
      // PDFs keep a .pdf ending so browsers open them as PDFs
      ...(kind === 'document' && { public_id: `${randomUUID()}.pdf` }),
      overwrite: false,
    });
    return {
      url: result.secure_url,
      publicId: result.public_id,
      width: result.width ?? null,
      height: result.height ?? null,
      bytes: result.bytes ?? buffer.length,
    };
  },

  /** Deletes a stored file. */
  async remove(publicId, kind) {
    await cloudinary.uploader.destroy(publicId, {
      resource_type: RESOURCE_TYPE[kind],
      invalidate: true,
    });
  },
};

/** Stops early with a clear message when Cloudinary keys are not set. */
export function assertFileStorageReady() {
  if (!fileStorage.isConfigured()) {
    throw new AppError(503, 'File uploads are not available: file storage is not set up yet.', {
      code: 'FILE_STORAGE_NOT_CONFIGURED',
    });
  }
}

/** Uploads a file, turning any Cloudinary failure into a clear 502 error. */
export async function storeFile(buffer, options) {
  assertFileStorageReady();
  try {
    return await fileStorage.upload(buffer, options);
  } catch (error) {
    console.error(`[${new Date().toISOString()}] File upload to Cloudinary failed:`, error);
    throw new AppError(502, 'The file could not be uploaded. Please try again.', {
      code: 'FILE_STORAGE_ERROR',
    });
  }
}

/**
 * Deletes files AFTER the database change succeeded. A failure here must never undo
 * the user's action, so it is only logged (the file becomes an unused leftover).
 * @param {{ publicId: string|null|undefined, kind: 'image'|'document' }[]} files
 */
export async function removeFilesQuietly(files) {
  const targets = files.filter((file) => file.publicId);
  if (targets.length === 0 || !fileStorage.isConfigured()) return;
  await Promise.all(
    targets.map(async ({ publicId, kind }) => {
      try {
        await fileStorage.remove(publicId, kind);
      } catch (error) {
        console.error(
          `[${new Date().toISOString()}] Could not delete file ${publicId} from Cloudinary:`,
          error?.message ?? error,
        );
      }
    }),
  );
}
