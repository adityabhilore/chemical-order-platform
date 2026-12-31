import { createContext, useContext } from 'react';

export const SiteContext = createContext(null);

/**
 * Brand, contact details and home page text from Admin > Site content (decision D-062).
 * const { settings, pages, brandName, whatsappLink, loading, refresh } = useSite();
 * - settings: null until loaded (the layout shows the fallback brand name meanwhile)
 * - pages: published information pages [{ key, slug, title }]
 * - whatsappLink(message): wa.me link, or null when no WhatsApp number is set
 */
export function useSite() {
  const context = useContext(SiteContext);
  if (!context) throw new Error('useSite must be used inside <SiteProvider>');
  return context;
}
