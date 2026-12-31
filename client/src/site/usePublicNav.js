import { PUBLIC_NAV } from '../config/navigation.js';
import { useSite } from './site-context.js';

/**
 * Main website links: Home, Products, Blog, About us (only when published), Contact.
 * Policies are in the footer only (D-075).
 */
export function usePublicNav() {
  const { pages } = useSite();
  const about = pages.find((page) => page.key === 'ABOUT');
  if (!about) return PUBLIC_NAV;
  const contactIndex = PUBLIC_NAV.findIndex((item) => item.to === '/contact');
  return [
    ...PUBLIC_NAV.slice(0, contactIndex),
    { label: 'About us', to: `/${about.slug}` },
    ...PUBLIC_NAV.slice(contactIndex),
  ];
}
