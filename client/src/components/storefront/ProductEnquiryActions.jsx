// "Ask about this product" (enquiry dialog) and WhatsApp, under the product price box.
import { useState } from 'react';
import { MessageCircle, MessageSquareText } from 'lucide-react';
import { useSite } from '../../site/site-context.js';
import { Button, Modal, buttonStyles } from '../ui';
import { EnquiryForm } from './EnquiryForm.jsx';

export function ProductEnquiryActions({ product }) {
  const { whatsappLink } = useSite();
  const [open, setOpen] = useState(false);
  const whatsapp = whatsappLink(
    `Hello, I would like to know more about ${product.name}${product.casNumber ? ` (CAS ${product.casNumber})` : ''}.`,
  );

  return (
    <>
      <div className="mt-4 flex flex-col gap-2 border-t border-neutral-200 pt-4 sm:flex-row">
        <Button variant="secondary" leftIcon={MessageSquareText} onClick={() => setOpen(true)}>
          Ask about this product
        </Button>
        {whatsapp && (
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonStyles({ variant: 'ghost' })}
          >
            <MessageCircle className="size-4 text-primary-600" aria-hidden="true" />
            Ask on WhatsApp
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        )}
      </div>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        size="lg"
        title="Ask about this product"
        description="Ask about grades, bulk quantities, documents or delivery. Our team replies by email or phone."
      >
        {open && (
          <EnquiryForm
            product={product}
            idPrefix="product-enquiry"
            defaultMessage={`I would like to know more about ${product.name}.`}
          />
        )}
      </Modal>
    </>
  );
}
