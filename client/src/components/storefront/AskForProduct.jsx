// "Ask us for this product": shown when a search finds nothing, so the customer can send
// what they were looking for instead of leaving (decision D-076).
import { useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import { Button, Modal } from '../ui';
import { EnquiryForm } from './EnquiryForm.jsx';

export function AskForProduct({ search }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button leftIcon={MessageSquareText} onClick={() => setOpen(true)}>
        Ask us for this product
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        size="lg"
        title="Ask us for this product"
        description="Tell us what you need. Our team checks if we can supply it and replies by email or phone."
      >
        <EnquiryForm
          idPrefix="ask-product"
          defaultMessage={`I am looking for "${search}". Can you supply it? Please share the available pack sizes and the price.`}
        />
      </Modal>
    </>
  );
}
