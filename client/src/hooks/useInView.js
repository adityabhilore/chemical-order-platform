import { useEffect, useRef, useState } from 'react';

/**
 * [ref, inView]: whether the element is on the screen. `inView` is true until the browser
 * has checked, so nothing flashes when the page opens. rootMargin: e.g. '-64px 0px 0px' to
 * leave out the part behind the sticky header.
 */
export function useInView(rootMargin = '0px') {
  const ref = useRef(null);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    if (!ref.current) return undefined;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      rootMargin,
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [rootMargin]);

  return [ref, inView];
}
