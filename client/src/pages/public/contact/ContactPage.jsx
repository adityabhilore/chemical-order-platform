// Contact page (decision D-065): enquiry form + the contact details from Admin > Site
// content. Details that are not filled in are left out.
import { Clock, ExternalLink, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { Container } from '../../../components/layout/Container.jsx';
import { EnquiryForm } from '../../../components/storefront/EnquiryForm.jsx';
import { PageBanner } from '../../../components/storefront/PageBanner.jsx';
import { Skeleton } from '../../../components/ui';
import { formatPhone } from '../../../lib/format.js';
import { PageTitle } from '../../../site/PageTitle.jsx';
import { useSite } from '../../../site/site-context.js';
import { addressText, telHref } from '../../../site/socialLinks.js';

function DetailRow({ icon: Icon, title, children }) {
  return (
    <li className="flex gap-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-50 text-primary-700 ring-1 ring-primary-100">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-neutral-900">{title}</h3>
        <div className="mt-1 text-sm leading-relaxed wrap-anywhere text-neutral-600">
          {children}
        </div>
      </div>
    </li>
  );
}

const linkClass = 'rounded font-medium text-primary-700 hover:text-primary-800 hover:underline';

function ContactDetails() {
  const { settings, loading, brandName, whatsappLink } = useSite();
  if (loading) {
    return (
      <div className="space-y-6" aria-hidden="true">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-14 w-full rounded-xl" />
        ))}
      </div>
    );
  }
  const address = addressText(settings);
  const whatsapp = whatsappLink(`Hello ${brandName}, I have a question.`);
  const phone = settings?.phone;
  const hasAny = address || phone || whatsapp || settings?.email || settings?.openingHours;
  if (!hasAny) {
    return (
      <p className="text-sm text-neutral-600">
        Send us a message with the form and our team will reply by email.
      </p>
    );
  }

  return (
    <ul className="space-y-7">
      {address && (
        <DetailRow icon={MapPin} title="Address">
          <p>{address}</p>
          {settings.mapUrl && (
            <a
              href={settings.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`mt-1 inline-flex items-center gap-1 ${linkClass}`}
            >
              Open in maps
              <ExternalLink className="size-3.5" aria-hidden="true" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          )}
        </DetailRow>
      )}
      {phone && (
        <DetailRow icon={Phone} title="Phone">
          <a href={telHref(phone)} className={linkClass}>
            {formatPhone(phone)}
          </a>
        </DetailRow>
      )}
      {whatsapp && (
        <DetailRow icon={MessageCircle} title="WhatsApp">
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={linkClass}>
            Chat with us on WhatsApp
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </DetailRow>
      )}
      {settings?.email && (
        <DetailRow icon={Mail} title="Email">
          <a href={`mailto:${settings.email}`} className={linkClass}>
            {settings.email}
          </a>
        </DetailRow>
      )}
      {settings?.openingHours && (
        <DetailRow icon={Clock} title="Opening hours">
          <p className="whitespace-pre-line">{settings.openingHours}</p>
        </DetailRow>
      )}
    </ul>
  );
}

export default function ContactPage() {
  return (
    <>
      <PageTitle title="Contact us" />
      <PageBanner
        breadcrumbs={[{ label: 'Home', to: '/home' }, { label: 'Contact us' }]}
        eyebrow="Contact"
        title="Let's talk about your requirement"
        text="Ask about a product, a grade, a bulk quantity or a delivery. Our team replies by email or phone."
      />
      <Container className="grid gap-12 py-12 sm:py-16 lg:grid-cols-[1.5fr_1fr] lg:gap-16">
        <section
          aria-labelledby="form-title"
          className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-10"
        >
          <h2 id="form-title" className="font-display text-2xl font-semibold text-neutral-950">
            Send us a message
          </h2>
          <p className="mt-2 mb-8 text-sm text-neutral-600">Fields marked * are required.</p>
          <EnquiryForm idPrefix="contact" />
        </section>
        <section aria-labelledby="details-title">
          <h2 id="details-title" className="font-display text-2xl font-semibold text-neutral-950">
            Contact details
          </h2>
          <div className="mt-8">
            <ContactDetails />
          </div>
        </section>
      </Container>
    </>
  );
}
