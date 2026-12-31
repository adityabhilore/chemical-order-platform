// Receives ONE uploaded file (form field "file") into memory and checks it before
// anything is stored (decision D-038):
// - size limit per kind (images 5 MB, PDFs 10 MB),
// - the REAL file type, read from the first bytes of the file. The file name and the
//   type the browser claims are ignored, because both are easy to fake.
import multer from 'multer';
import { UPLOAD_LIMITS } from '@bhilore/shared/constants/catalogue';
import { AppError } from '../utils/AppError.js';

const parser = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: Math.max(UPLOAD_LIMITS.imageMaxBytes, UPLOAD_LIMITS.documentMaxBytes),
    files: 1,
    fields: 10,
    fieldSize: 16 * 1024,
  },
});

const startsWith = (buffer, bytes, offset = 0) =>
  buffer.length >= offset + bytes.length &&
  bytes.every((byte, index) => buffer[offset + index] === byte);

/** Detects the file type from its content ("magic bytes"). */
export function detectFileType(buffer) {
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (
    startsWith(buffer, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(buffer, [0x57, 0x45, 0x42, 0x50], 8)
  )
    return 'image/webp';
  if (startsWith(buffer, [0x25, 0x50, 0x44, 0x46, 0x2d])) return 'application/pdf'; // "%PDF-"
  return null;
}

const RULES = {
  image: {
    types: UPLOAD_LIMITS.imageMimeTypes,
    maxBytes: UPLOAD_LIMITS.imageMaxBytes,
    wrongType: 'Upload a JPG, PNG or WebP image.',
    tooLarge: 'The image is larger than 5 MB. Please upload a smaller image.',
  },
  document: {
    types: UPLOAD_LIMITS.documentMimeTypes,
    maxBytes: UPLOAD_LIMITS.documentMaxBytes,
    wrongType: 'Upload a PDF file.',
    tooLarge: 'The PDF is larger than 10 MB. Please upload a smaller file.',
  },
};

const fileError = (status, message, code) =>
  new AppError(status, message, { code, details: [{ field: 'file', message }] });

function toAppError(error, rule) {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') return fileError(413, rule.tooLarge, 'FILE_TOO_LARGE');
    return fileError(400, 'Send exactly one file in the "file" field.', 'INVALID_UPLOAD');
  }
  return fileError(
    400,
    'The upload was not received completely. Please try again.',
    'INVALID_UPLOAD',
  );
}

/**
 * @param {'image'|'document'} kind
 * After it runs: req.file = { buffer, originalname, size, detectedType }, and the other
 * form fields are in req.body (as text).
 */
export function uploadSingleFile(kind) {
  const rule = RULES[kind];
  const handle = parser.single('file');

  return (req, res, next) => {
    handle(req, res, (error) => {
      if (error) return next(toAppError(error, rule));
      if (!req.file) {
        return next(fileError(400, 'Choose a file to upload.', 'FILE_REQUIRED'));
      }
      if (req.file.size > rule.maxBytes) {
        return next(fileError(413, rule.tooLarge, 'FILE_TOO_LARGE'));
      }
      const detectedType = detectFileType(req.file.buffer);
      if (!rule.types.includes(detectedType)) {
        return next(fileError(415, rule.wrongType, 'UNSUPPORTED_FILE_TYPE'));
      }
      req.file.detectedType = detectedType;
      req.body ??= {};
      return next();
    });
  };
}
