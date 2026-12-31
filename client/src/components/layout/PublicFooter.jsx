// Website footer. Everything comes from Admin > Site content (decision D-062): brand,
// tagline, address, phone, WhatsApp, email, opening hours, social links and the published
// information pages. Empty settings are simply left out (no placeholder text).
import { Clock, ExternalLink, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '../../auth/auth-context.js';
import { ACCOUNT_NAV } from '../../config/navigation.js';
import { formatPhone } from '../../lib/format.js';
import { useSite } from '../../site/site-context.js';
import { addressText, socialLinks, telHref } from '../../site/socialLinks.js';
import { usePublicNav } from '../../site/usePublicNav.js';
import { CONTENT_PAGES } from '@bhilore/shared/constants/content';
import { Logo } from '../brand/Logo.jsx';
import { Container } from './Container.jsx';

// Evaluated once when the site loads (not on every render)
const CURRENT_YEAR = new Date().getFullYear();

const linkClass = 'rounded text-sm text-neutral-300 transition-colors hover:text-white';
const headingClass = 'text-xs font-semibold tracking-widest text-accent-300 uppercase';

function LinkList({ label, title, items }) {
  if (!items.length) return null;
  return (
    <nav aria-label={label}>
      <h2 className={headingClass}>{title}</h2>
      <ul className="mt-5 space-y-3">
        {items.map((item) => (
          <li key={item.to}>
            <Link to={item.to} className={linkClass}>
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function ContactList({ settings, whatsapp }) {
  const address = addressText(settings);
  const rows = [
    address && { icon: MapPin, content: address, href: settings.mapUrl, label: 'Address' },
    settings?.phone && {
      icon: Phone,
      content: formatPhone(settings.phone),
      href: telHref(settings.phone),
      label: 'Phone',
    },
    whatsapp && {
      icon: MessageCircle,
      content: 'Chat on WhatsApp',
      href: whatsapp,
      label: 'WhatsApp',
    },
    settings?.email && {
      icon: Mail,
      content: settings.email,
      href: `mailto:${settings.email}`,
      label: 'Email',
    },
    settings?.openingHours && {
      icon: Clock,
      content: settings.openingHours,
      label: 'Opening hours',
    },
  ].filter(Boolean);
  if (!rows.length) return null;

  return (
    <div>
      <h2 className={headingClass}>Contact</h2>
      <ul className="mt-5 space-y-3.5 text-sm">
        {rows.map(({ icon: Icon, content, href, label }) => (
          <li key={label} className="flex gap-3">
            <Icon className="mt-0.5 size-4 shrink-0 text-accent-300" aria-hidden="true" />
            <span className="sr-only">{label}: </span>
            {href ? (
              <a
                href={href}
                {...(href.startsWith('http') && { target: '_blank', rel: 'noopener noreferrer' })}
                className="rounded wrap-anywhere whitespace-pre-line text-neutral-300 hover:text-white"
              >
                {content}
              </a>
            ) : (
              <span className="whitespace-pre-line text-neutral-300">{content}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PublicFooter() {
  const { user } = useAuth();
  const { settings, pages, brandName, whatsappLink } = useSite();
  // Policies are listed under "Information" (only once published), not twice.
  const policyPaths = new Set(CONTENT_PAGES.filter((p) => p.inMainMenu).map((p) => `/${p.slug}`));
  const navItems = usePublicNav().filter((item) => !policyPaths.has(item.to));
  const socials = socialLinks(settings);
  const whatsapp = whatsappLink(`Hello ${brandName}, I have a question.`);
  const accountLinks = user
    ? [{ label: 'My account', to: '/account' }]
    : Object.values(ACCOUNT_NAV);
  const infoLinks = pages
    .filter((page) => page.key !== 'ABOUT')
    .map((page) => ({ label: page.title, to: `/${page.slug}` }));

  return (
    <footer className="bg-ink-950 text-neutral-300">
      <Container className="grid gap-12 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr] lg:py-18">
        <div>
          <Logo tone="light" />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-neutral-400">
            {settings?.tagline ||
              'Browse grades and pack sizes, send an order request, and our team confirms price, availability and delivery with you.'}
          </p>
          {socials.length > 0 && (
            <ul aria-label="Social media" className="mt-6 flex flex-wrap gap-2">
              {socials.map((social) => (
                <li key={social.label}>
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs font-medium text-neutral-200 transition-colors hover:border-accent-300 hover:text-white"
                  >
                    {social.label}
                    <ExternalLink className="size-3" aria-hidden="true" />
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <LinkList label="Footer: site" title="Explore" items={navItems} />

        <div className="flex flex-col gap-10">
          <LinkList label="Footer: account" title="Account" items={accountLinks} />
          <LinkList label="Footer: information" title="Information" items={infoLinks} />
        </div>

        <ContactList settings={settings} whatsapp={whatsapp} />
      </Container>
      <div className="border-t border-white/10">
        <Container className="flex flex-col gap-2 py-6 text-sm text-neutral-400 sm:flex-row sm:justify-between">
          <p>
            © {CURRENT_YEAR} {brandName}. All rights reserved.
            {settings?.gstin && <span className="ml-2">GSTIN {settings.gstin}</span>}
          </p>
          <p>Prices in ₹ (INR). Order requests are confirmed by our team.</p>
        </Container>
      </div>
    </footer>
  );
}
