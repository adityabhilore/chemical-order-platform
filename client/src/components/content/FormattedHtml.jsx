import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { cn } from '../../lib/cn.js';

/**
 * Shows formatted text written in the admin's Word-style editor (category descriptions,
 * information pages). The HTML is already cleaned by the server (server/src/lib/richText.js:
 * only the editor's own formatting and safe links survive), so it is safe to show as it is.
 * Links to pages of this site (e.g. /products) open inside the app without reloading it.
 * (Blog posts use RichText.jsx, which reads simple text marks.)
 */
export function FormattedHtml({ html, className }) {
  const navigate = useNavigate();
  const boxRef = useRef(null);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    const onClick = (event) => {
      const link = event.target.closest?.('a[href]');
      if (!link || link.target || event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const href = link.getAttribute('href');
      if (!href.startsWith('/') || href.startsWith('//')) return;
      event.preventDefault();
      navigate(href);
    };
    box.addEventListener('click', onClick);
    return () => box.removeEventListener('click', onClick);
  }, [navigate, html]);

  if (!html) return null;
  return (
    <div
      ref={boxRef}
      className={cn('rich-text', className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
