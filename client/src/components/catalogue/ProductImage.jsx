import { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { cn } from '../../lib/cn.js';
import { imageUrl } from '../../lib/cloudinary.js';

/**
 * Product photo in a fixed-ratio box (no layout jump), lazy-loaded, resized by
 * Cloudinary, with a neutral placeholder when there is no photo or it fails to load.
 */
export function ProductImage({
  image,
  width = 400,
  ratio = 'aspect-[4/3]',
  eager = false,
  className,
}) {
  const [failed, setFailed] = useState(false);
  const show = image?.url && !failed;
  return (
    <div className={cn('overflow-hidden bg-neutral-50', ratio, className)}>
      {show ? (
        <img
          src={imageUrl(image.url, { width: width * 2 })}
          alt={image.altText}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(true)}
          className="size-full object-contain p-3"
        />
      ) : (
        <div className="grid size-full place-items-center text-neutral-300">
          <FlaskConical className="size-10" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
