// Loads the public site settings once for the whole app. The admin "Site content" page
// calls refresh() after saving so the header, footer and titles update straight away.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FALLBACK_SITE_NAME, FALLBACK_WHATSAPP, buildWhatsappLink } from '../config/site.js';
import { api } from '../lib/apiClient.js';
import { SiteContext } from './site-context.js';

export function SiteProvider({ children }) {
  const [state, setState] = useState({ settings: null, pages: [], loading: true, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    api.get('/site').then(
      (data) => current && setState({ ...data, loading: false, error: null }),
      // The site still works with the fallback name; the error is kept for pages that need it
      (error) => current && setState((previous) => ({ ...previous, loading: false, error })),
    );
    return () => {
      current = false;
    };
  }, [version]);

  const refresh = useCallback(() => setVersion((count) => count + 1), []);

  const value = useMemo(() => {
    const brandName = state.settings?.brandName || FALLBACK_SITE_NAME;
    const whatsappNumber = state.settings?.whatsappNumber || FALLBACK_WHATSAPP;
    return {
      ...state,
      brandName,
      whatsappNumber,
      whatsappLink: (message) => buildWhatsappLink(whatsappNumber, message),
      refresh,
    };
  }, [state, refresh]);

  return <SiteContext value={value}>{children}</SiteContext>;
}
