import { CONTENT_PAGES } from '@bhilore/shared/constants/content';
import { PUBLIC_NAV } from '../config/navigation.js';
import { useSite } from './site-context.js';

/** Policies that are always in the main menu (Privacy Policy, Return & Refund Policy). */
const MENU_POLICIES = CONTENT_PAGES.filter((page) => page.inMainMenu).map((page) => ({
  label: page.title,
  to: `/${page.slug}`,
}));

/**
 * Main website links: Home, Products, Blog, About us (only when published), Contact, then the
 * menu policies. A policy that is not published yet opens a polite "not available yet" page.
 */
export function usePublicNav() {
  const { pages } = useSite();
  const about = pages.find((page) => page.key === 'ABOUT');
  const contactIndex = PUBLIC_NAV.findIndex((item) => item.to === '/contact');
  return [
    ...PUBLIC_NAV.slice(0, contactIndex),
    ...(about ? [{ label: 'About us', to: `/${about.slug}` }] : []),
    ...PUBLIC_NAV.slice(contactIndex),
    ...MENU_POLICIES,
  ];
}
