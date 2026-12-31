// Slim bar above the header with the announcement from Admin > Site content.
// Hidden completely when no announcement is set. Phone and email are in the footer only
// (owner's choice, 19-12-2026: the top of the page stays focused on the products).
import { useSite } from '../../site/site-context.js';
import { Container } from './Container.jsx';

export function TopBar() {
  const { settings } = useSite();
  const announcement = settings?.announcement;
  if (!announcement) return null;

  return (
    <aside aria-label="Notice" className="bg-ink-950 text-sm text-neutral-200">
      <Container className="flex min-h-10 items-center justify-center py-2">
        <p className="text-center text-balance">{announcement}</p>
      </Container>
    </aside>
  );
}
