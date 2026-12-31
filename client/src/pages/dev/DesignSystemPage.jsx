// DEVELOPMENT ONLY (/dev/ui): a living catalogue of the design system, used to review
// every component in one place. Not included in production builds, so the example
// content below never reaches customers.
import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { FlaskConical, Plus, Save, Search, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Price } from '../../components/catalogue/Price.jsx';
import { useConfirm } from '../../components/feedback/confirm-context.js';
import { useToast } from '../../components/feedback/toast-context.js';
import { Container } from '../../components/layout/Container.jsx';
import {
  AvailabilityBadge,
  OrderStatusBadge,
  ProductStatusBadge,
} from '../../components/status/StatusBadges.jsx';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  CheckboxField,
  DataTable,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingRegion,
  Modal,
  PageHeader,
  Pagination,
  SelectField,
  Skeleton,
  SkeletonText,
  TextAreaField,
  TextField,
} from '../../components/ui';
import {
  formatDate,
  formatDateLong,
  formatDateTime,
  formatINR,
  formatPack,
} from '../../lib/format.js';

const NOW = new Date(); // fixed when the page module loads

// Full class names are listed so Tailwind generates them.
const SWATCHES = [
  {
    name: 'Primary (navy)',
    shades: [
      ['50', 'bg-primary-50'],
      ['100', 'bg-primary-100'],
      ['200', 'bg-primary-200'],
      ['300', 'bg-primary-300'],
      ['400', 'bg-primary-400'],
      ['500', 'bg-primary-500'],
      ['600', 'bg-primary-600'],
      ['700', 'bg-primary-700'],
      ['800', 'bg-primary-800'],
      ['900', 'bg-primary-900'],
      ['950', 'bg-primary-950'],
    ],
  },
  {
    name: 'Accent (teal)',
    shades: [
      ['50', 'bg-accent-50'],
      ['100', 'bg-accent-100'],
      ['200', 'bg-accent-200'],
      ['300', 'bg-accent-300'],
      ['400', 'bg-accent-400'],
      ['500', 'bg-accent-500'],
      ['600', 'bg-accent-600'],
      ['700', 'bg-accent-700'],
      ['800', 'bg-accent-800'],
      ['900', 'bg-accent-900'],
      ['950', 'bg-accent-950'],
    ],
  },
  {
    name: 'Neutral',
    shades: [
      ['25', 'bg-neutral-25'],
      ['50', 'bg-neutral-50'],
      ['100', 'bg-neutral-100'],
      ['200', 'bg-neutral-200'],
      ['300', 'bg-neutral-300'],
      ['400', 'bg-neutral-400'],
      ['450', 'bg-neutral-450'],
      ['500', 'bg-neutral-500'],
      ['600', 'bg-neutral-600'],
      ['700', 'bg-neutral-700'],
      ['800', 'bg-neutral-800'],
      ['900', 'bg-neutral-900'],
    ],
  },
  {
    name: 'Status',
    shades: [
      ['success 600', 'bg-success-600'],
      ['success 800', 'bg-success-800'],
      ['warning 500', 'bg-warning-500'],
      ['warning 800', 'bg-warning-800'],
      ['danger 600', 'bg-danger-600'],
      ['danger 800', 'bg-danger-800'],
    ],
  },
];

const EXAMPLE_ROWS = [
  {
    id: 1,
    name: 'Example product A',
    sku: 'EX-A-25KG',
    pack: ['25', 'KG', 'HDPE Bag'],
    priceStatus: 'CONFIRMED',
    price: '1250.5',
    availability: 'IN_STOCK',
  },
  {
    id: 2,
    name: 'Example product B',
    sku: 'EX-B-200L',
    pack: ['200', 'L', 'MS Drum'],
    priceStatus: 'ON_REQUEST',
    price: null,
    availability: 'ON_REQUEST',
  },
  {
    id: 3,
    name: 'Example product C',
    sku: 'EX-C-500G',
    pack: ['500', 'G', 'Bottle'],
    priceStatus: 'CONFIRMED',
    price: '845',
    availability: 'OUT_OF_STOCK',
  },
];

const TABLE_COLUMNS = [
  {
    key: 'name',
    header: 'Product',
    cell: (row) => <span className="font-medium text-neutral-900">{row.name}</span>,
  },
  {
    key: 'sku',
    header: 'SKU',
    cell: (row) => <span className="font-mono text-xs">{row.sku}</span>,
  },
  { key: 'pack', header: 'Pack', cell: (row) => formatPack(...row.pack) },
  {
    key: 'availability',
    header: 'Availability',
    cell: (row) => <AvailabilityBadge availability={row.availability} />,
  },
  {
    key: 'price',
    header: 'Price',
    align: 'right',
    cell: (row) => <Price priceStatus={row.priceStatus} price={row.price} showUnit={false} />,
  },
];

const demoSchema = z.object({
  companyName: z.string().trim().min(2, 'Enter your company name'),
  email: z.email('Enter a valid email address'),
  grade: z.string().min(1, 'Choose a grade'),
  quantity: z.coerce.number().int('Whole packs only').min(4, 'Minimum order is 4 packs'),
  note: z.string().max(500, 'Keep it under 500 characters').optional(),
  terms: z.literal(true, { error: 'Please accept to continue' }),
});

function Section({ title, description, children }) {
  return (
    <section className="border-t border-neutral-200 py-10">
      <h2 className="text-lg font-semibold text-neutral-900">{title}</h2>
      {description && <p className="mt-1 text-sm text-neutral-600">{description}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function DemoForm() {
  const toast = useToast();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(demoSchema), defaultValues: { quantity: 4 } });

  async function onSubmit() {
    await new Promise((resolve) => setTimeout(resolve, 1200)); // pretend API call
    toast.success('The form passed validation.', { title: 'Saved (demo)' });
    reset();
  }

  return (
    <Card as="form" noValidate onSubmit={handleSubmit(onSubmit)} className="max-w-2xl">
      <CardHeader
        title="Example form"
        description="React Hook Form + Zod. Submit it empty to see inline errors."
      />
      <CardBody className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="Company name"
          required
          autoComplete="organization"
          error={errors.companyName?.message}
          {...register('companyName')}
        />
        <TextField
          label="Work email"
          type="email"
          required
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <SelectField
          label="Grade"
          required
          placeholder="Select a grade"
          options={[
            { value: 'ar', label: 'AR' },
            { value: 'lr', label: 'LR' },
            { value: 'tech', label: 'Technical' },
          ]}
          error={errors.grade?.message}
          {...register('grade')}
        />
        <TextField
          label="Quantity (packs)"
          type="number"
          inputMode="numeric"
          required
          hint="Minimum 4 packs"
          error={errors.quantity?.message}
          {...register('quantity')}
        />
        <TextAreaField
          label="Note"
          optional
          className="sm:col-span-2"
          error={errors.note?.message}
          {...register('note')}
        />
        <CheckboxField
          label="I confirm the details are correct"
          className="sm:col-span-2"
          error={errors.terms?.message}
          {...register('terms')}
        />
        <TextField label="Disabled field" disabled defaultValue="Cannot edit" />
        <TextField
          label="Search"
          leftIcon={Search}
          placeholder="Name or CAS number"
          type="search"
        />
      </CardBody>
      <CardFooter>
        <Button variant="secondary" onClick={() => reset()} disabled={isSubmitting}>
          Reset
        </Button>
        <Button type="submit" leftIcon={Save} loading={isSubmitting}>
          {isSubmitting ? 'Saving…' : 'Save'}
        </Button>
      </CardFooter>
    </Card>
  );
}

export default function DesignSystemPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const [modalOpen, setModalOpen] = useState(false);
  const [tableState, setTableState] = useState('data');
  const [page, setPage] = useState(2);

  async function deleteDemo() {
    const done = await confirm({
      title: 'Delete example product?',
      description: 'This removes it from the catalogue. This cannot be undone.',
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: () => new Promise((resolve) => setTimeout(resolve, 1000)),
    });
    if (done) toast.success('Example product deleted.');
  }

  async function failingDemo() {
    await confirm({
      title: 'Try a failing action?',
      description: 'The action below fails on purpose, to show how errors appear in the dialog.',
      confirmLabel: 'Run',
      onConfirm: () =>
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Server said no (demo error).')), 800),
        ),
    });
  }

  return (
    <Container className="py-10">
      <title>Design system (dev)</title>
      <PageHeader
        title="Design system"
        description="Every shared component and token. Developer page only, not part of the production build."
        breadcrumbs={[{ label: 'Dev', to: '/dev/ui' }, { label: 'Design system' }]}
      />

      <Section
        title="Colours"
        description="Tailwind's default palette is removed; only these tokens exist."
      >
        <div className="space-y-6">
          {SWATCHES.map((group) => (
            <div key={group.name}>
              <h3 className="text-sm font-medium text-neutral-700">{group.name}</h3>
              <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12">
                {group.shades.map(([label, cls]) => (
                  <div key={cls}>
                    <div className={`h-12 rounded-lg border border-neutral-200 ${cls}`} />
                    <p className="mt-1 text-xs text-neutral-600">{label}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Typography" description="Inter Variable, bundled with the site.">
        <div className="space-y-3">
          <p className="text-4xl font-semibold tracking-tight">Heading 1 · 36/40</p>
          <p className="text-3xl font-semibold tracking-tight">Heading 2 · 30/36</p>
          <p className="text-2xl font-semibold tracking-tight">Heading 3 · 24/32</p>
          <p className="text-lg font-semibold">Heading 4 · 18/28</p>
          <p className="text-base">
            Body text · 16/24. Sodium hydroxide, CAS 1310-73-2, 25 kg HDPE bag.
          </p>
          <p className="text-sm text-neutral-600">Small / muted · 14/20</p>
          <p className="font-mono text-sm">Mono · SKU EX-A-25KG · ORQ-2026-000123</p>
        </div>
      </Section>

      <Section title="Indian formats" description="All money and dates go through lib/format.js.">
        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {[
            ['formatINR(1250000.5)', formatINR(1250000.5)],
            ['formatDate(today)', formatDate(NOW)],
            ['formatDateLong(today)', formatDateLong(NOW)],
            ['formatDateTime(now)', formatDateTime(NOW)],
            ["formatPack(25, 'KG', 'HDPE Bag')", formatPack(25, 'KG', 'HDPE Bag')],
            ["formatPack(0.5, 'L')", formatPack(0.5, 'L')],
          ].map(([code, value]) => (
            <div key={code} className="rounded-lg border border-neutral-200 bg-white p-3">
              <dt className="font-mono text-xs text-neutral-600">{code}</dt>
              <dd className="mt-1 font-medium text-neutral-900">{value}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="accent">Accent</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger" leftIcon={Trash2}>
            Danger
          </Button>
          <Button variant="link">Link</Button>
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button size="sm" leftIcon={Plus}>
            Small
          </Button>
          <Button size="md" leftIcon={Plus}>
            Medium
          </Button>
          <Button size="lg" leftIcon={Plus}>
            Large
          </Button>
          <IconButton icon={Trash2} label="Delete (example)" variant="danger" />
          <IconButton icon={Search} label="Search (example)" variant="secondary" />
        </div>
        <div className="mt-4 flex flex-wrap gap-3 rounded-xl bg-linear-to-r from-primary-700 to-primary-600 p-4">
          <Button variant="inverse">Inverse</Button>
          <Button variant="outline-inverse">Outline inverse</Button>
        </div>
      </Section>

      <Section
        title="Form fields"
        description="Labels, required markers, hints, inline errors, loading submit and a success toast."
      >
        <DemoForm />
      </Section>

      <Section
        title="Badges and statuses"
        description="Status colours come from one file (StatusBadges.jsx), so they match on every screen."
      >
        <div className="flex flex-wrap gap-2">
          {['neutral', 'primary', 'accent', 'success', 'warning', 'danger'].map((tone) => (
            <Badge key={tone} tone={tone}>
              {tone}
            </Badge>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((s) => (
            <OrderStatusBadge key={s} status={s} />
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {['IN_STOCK', 'ON_REQUEST', 'OUT_OF_STOCK'].map((a) => (
            <AvailabilityBadge key={a} availability={a} />
          ))}
          {['DRAFT', 'PUBLISHED', 'ARCHIVED'].map((s) => (
            <ProductStatusBadge key={s} status={s} />
          ))}
        </div>
      </Section>

      <Section
        title="Price"
        description="A confirmed price, or 'Request a Quote' (business rule 4)."
      >
        <div className="flex flex-wrap items-center gap-8">
          <Price priceStatus="CONFIRMED" price="1250.5" size="lg" />
          <Price priceStatus="CONFIRMED" price="845" />
          <Price priceStatus="ON_REQUEST" size="lg" />
        </div>
      </Section>

      <Section title="Alerts">
        <div className="grid gap-3 lg:grid-cols-2">
          <Alert tone="info" title="Information">
            Prices are confirmed by our team before an order is final.
          </Alert>
          <Alert tone="success" title="Success">
            Your order request was submitted.
          </Alert>
          <Alert tone="warning" title="Warning">
            Some items in your request need a quote.
          </Alert>
          <Alert tone="danger" title="Error">
            We could not submit your request. Please try again.
          </Alert>
        </div>
      </Section>

      <Section
        title="Data table"
        description="Switch states: every list has loading, empty and error states."
      >
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Table state">
          {['data', 'loading', 'empty', 'error'].map((s) => (
            <Button
              key={s}
              size="sm"
              variant={tableState === s ? 'primary' : 'secondary'}
              aria-pressed={tableState === s}
              onClick={() => setTableState(s)}
            >
              {s}
            </Button>
          ))}
        </div>
        <DataTable
          caption="Example products"
          columns={TABLE_COLUMNS}
          rows={tableState === 'data' ? EXAMPLE_ROWS : []}
          loading={tableState === 'loading'}
          error={tableState === 'error' ? new Error('The server did not respond (demo).') : null}
          onRetry={() => setTableState('data')}
          empty={{
            icon: FlaskConical,
            title: 'No products yet',
            description: 'Products you add will appear here.',
            action: <Button leftIcon={Plus}>Add product</Button>,
          }}
        />
        <div className="mt-4">
          <Pagination page={page} pageSize={20} total={134} onPageChange={setPage} />
        </div>
      </Section>

      <Section title="Loading, empty and error states">
        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardBody>
              <LoadingRegion label="Loading example">
                <Skeleton className="aspect-4/3 w-full rounded-lg" />
                <SkeletonText className="mt-4" lines={3} />
              </LoadingRegion>
            </CardBody>
          </Card>
          <Card>
            <EmptyState
              title="No order requests yet"
              description="New requests from customers appear here."
            />
          </Card>
          <Card>
            <ErrorState onRetry={() => toast.info('Retry clicked (demo).')} />
          </Card>
        </div>
      </Section>

      <Section
        title="Dialogs and toasts"
        description="Destructive actions always ask first. Focus starts on Cancel."
      >
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setModalOpen(true)}>
            Open modal
          </Button>
          <Button variant="danger" leftIcon={Trash2} onClick={deleteDemo}>
            Delete with confirmation
          </Button>
          <Button variant="secondary" onClick={failingDemo}>
            Confirmation that fails
          </Button>
          <Button variant="secondary" onClick={() => toast.success('Brand saved.')}>
            Success toast
          </Button>
          <Button
            variant="secondary"
            onClick={() => toast.error('Could not save brand.', { title: 'Error' })}
          >
            Error toast
          </Button>
          <Button variant="secondary" onClick={() => toast.info('Prices exclude taxes.')}>
            Info toast
          </Button>
        </div>
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Example modal"
          description="Press Esc, click outside or use the buttons to close."
          footer={
            <>
              <Button variant="secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={() => setModalOpen(false)}>Done</Button>
            </>
          }
        >
          <TextField label="Example input inside a modal" />
        </Modal>
      </Section>
    </Container>
  );
}
