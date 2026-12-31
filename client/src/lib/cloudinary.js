// Asks Cloudinary for a right-sized, modern-format copy of an image (smaller downloads).
// "https://res.cloudinary.com/x/image/upload/v1/a.png" + { width: 160 }
//   -> "https://res.cloudinary.com/x/image/upload/f_auto,q_auto,w_160,c_limit/v1/a.png"
// Other URLs are returned unchanged.
export function imageUrl(url, { width, height } = {}) {
  if (!url || !url.includes('/image/upload/')) return url;
  const options = [
    'f_auto',
    'q_auto',
    width && `w_${width}`,
    height && `h_${height}`,
    (width || height) && 'c_limit',
  ]
    .filter(Boolean)
    .join(',');
  return url.replace('/image/upload/', `/image/upload/${options}/`);
}

/** 1536000 -> "1.5 MB" */
export function formatFileSize(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
