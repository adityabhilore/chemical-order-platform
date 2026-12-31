import { useSite } from './site-context.js';

/** Browser-tab title: <PageTitle title="Products" /> → "Products · {brand name}". */
export function PageTitle({ title }) {
  const { brandName } = useSite();
  return <title>{title ? `${title} · ${brandName}` : brandName}</title>;
}
