// Address book (decision D-050): add, edit, make default, delete. Checkout lets the
// customer choose one of these; each order request keeps its own copy.
import { useState } from 'react';
import { ACCOUNT_LIMITS } from '@bhilore/shared/constants/account';
import { MapPin, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { AddressLines, AddressTitle } from '../../components/account/AddressCard.jsx';
import { AddressFormModal } from '../../components/account/AddressFormModal.jsx';
import { useConfirm } from '../../components/feedback/confirm-context.js';
import { useToast } from '../../components/feedback/toast-context.js';
import { Container } from '../../components/layout/Container.jsx';
import { Button, EmptyState, ErrorState, LoadingRegion, Skeleton } from '../../components/ui';
import { useApiQuery } from '../../hooks/useApiQuery.js';
import { api } from '../../lib/apiClient.js';
import { PageTitle } from '../../site/PageTitle.jsx';

export default function AddressesPage() {
  const query = useApiQuery('/account/addresses');
  const toast = useToast();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(null); // null = closed, {} = new, address = edit
  const [busyId, setBusyId] = useState(null);
  const items = query.data?.items;
  const full = items && items.length >= ACCOUNT_LIMITS.maxAddresses;

  async function save(values) {
    if (editing?.id) {
      await api.patch(`/account/addresses/${editing.id}`, values);
      toast.success('Address saved');
    } else {
      await api.post('/account/addresses', values);
      toast.success('Address added');
    }
    setEditing(null);
    query.reload(); // the default may have moved to another address
  }

  async function makeDefault(address) {
    setBusyId(address.id);
    try {
      await api.post(`/account/addresses/${address.id}/default`);
      toast.success('Default address changed');
      query.reload();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusyId(null);
    }
  }

  async function remove(address) {
    const deleted = await confirm({
      title: 'Delete this address?',
      description:
        'Order requests you already sent keep their copy of the address, so nothing changes there.',
      confirmLabel: 'Delete address',
      tone: 'danger',
      onConfirm: () => api.delete(`/account/addresses/${address.id}`),
    });
    if (deleted) {
      toast.success('Address deleted');
      query.reload();
    }
  }

  const addButton = (
    <Button leftIcon={Plus} onClick={() => setEditing({})} disabled={full}>
      Add an address
    </Button>
  );

  return (
    <Container className="py-10">
      <PageTitle title={'Addresses'} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">Addresses</h1>
          <p className="mt-1 text-sm text-neutral-600">
            Delivery addresses you can choose at checkout. Up to {ACCOUNT_LIMITS.maxAddresses}.
          </p>
        </div>
        {items?.length > 0 && addButton}
      </div>

      <div className="mt-6">
        {query.error && !items ? (
          <div className="rounded-2xl border border-neutral-200">
            <ErrorState titleAs="h2" message={query.error.message} onRetry={query.reload} />
          </div>
        ) : !items ? (
          <LoadingRegion
            label="Loading addresses…"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-44 rounded-2xl" />
            ))}
          </LoadingRegion>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200">
            <EmptyState
              icon={MapPin}
              titleAs="h2"
              title="No saved addresses yet"
              description="Add the address where your goods should be delivered. You can also add one at checkout."
              action={addButton}
            />
          </div>
        ) : (
          <ul
            className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${query.loading ? 'opacity-60' : ''}`}
          >
            {items.map((address) => (
              <li
                key={address.id}
                className="flex flex-col rounded-2xl border border-neutral-200 bg-white p-5"
              >
                <h2 className="text-sm">
                  <AddressTitle address={address} />
                </h2>
                <AddressLines address={address} className="mt-2 text-sm" />
                <div className="mt-auto flex flex-wrap gap-1 border-t border-neutral-100 pt-3">
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={Pencil}
                    onClick={() => setEditing(address)}
                    aria-label={`Edit ${address.label || 'address'}, ${address.line1}`}
                  >
                    Edit
                  </Button>
                  {!address.isDefault && (
                    <Button
                      size="sm"
                      variant="ghost"
                      leftIcon={Star}
                      loading={busyId === address.id}
                      onClick={() => makeDefault(address)}
                      aria-label={`Make default: ${address.label || 'address'}, ${address.line1}`}
                    >
                      Make default
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="danger-ghost"
                    leftIcon={Trash2}
                    onClick={() => remove(address)}
                    aria-label={`Delete ${address.label || 'address'}, ${address.line1}`}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <AddressFormModal
        open={editing !== null}
        onClose={() => setEditing(null)}
        address={editing?.id ? editing : null}
        onSave={save}
      />
    </Container>
  );
}
