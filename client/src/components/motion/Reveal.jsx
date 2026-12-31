// Fades content up when it scrolls into view. Users who ask their OS for reduced
// motion see everything immediately, with no animation.
import { useEffect, useRef, useState } from 'react';
import { cn } from '../../lib/cn.js';

function startsVisible() {
  if (typeof window === 'undefined') return true;
  return (
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !('IntersectionObserver' in window)
  );
}

export function Reveal({ as: Tag = 'div', delay = 0, className, children, ...props }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(startsVisible);

  useEffect(() => {
    if (visible || !ref.current) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.1 },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <Tag
      ref={ref}
      data-visible={visible}
      style={delay ? { '--reveal-delay': `${delay}ms` } : undefined}
      className={cn('reveal', className)}
      {...props}
    >
      {children}
    </Tag>
  );
}
