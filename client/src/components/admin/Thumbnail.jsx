import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { cn } from '../../lib/cn.js';
import { imageUrl } from '../../lib/cloudinary.js';

/**
 * Image in a fixed-ratio box (no layout jump), lazy-loaded, with a neutral
 * placeholder when there is no image or it fails to load.
 */
export function Thumbnail({ src, alt = '', width = 160, className, ratio = 'aspect-square' }) {
  const [failed, setFailed] = useState(false);
  const showImage = src && !failed;
  return (
    <div
      className={cn(
        'overflow-hidden rounded-lg border border-neutral-200 bg-neutral-100',
        ratio,
        className,
      )}
    >
      {showImage ? (
        <img
          src={imageUrl(src, { width: width * 2 })}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="size-full object-contain"
        />
      ) : (
        <div className="grid size-full place-items-center text-neutral-400">
          <ImageOff className="size-1/3 max-h-8 max-w-8" aria-hidden="true" />
          {alt && <span className="sr-only">{alt} (no image)</span>}
        </div>
      )}
    </div>
  );
}
