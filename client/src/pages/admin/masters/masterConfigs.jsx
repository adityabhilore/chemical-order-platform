// What each "master" screen shows: list columns, form fields and rules.
// The rules themselves come from the shared schemas (same as the server).
import {
  brandSchema,
  categorySchema,
  gradeSchema,
  manufacturerSchema,
  sellerSchema,
  supplierSchema,
} from '@bhilore/shared/schemas/catalogue';
import { formatNumber, formatPhone } from '../../../lib/format.js';
import { categoryOptions, selectOptions } from '../../../lib/forms.js';
import { Thumbnail } from '../../../components/admin/Thumbnail.jsx';

const SLUG_HINT = 'Used in the web address. Leave empty to make it from the name.';

const count = (value, noun, nounPlural = `${noun}s`) =>
  `${formatNumber(value)} ${value === 1 ? noun : nounPlural}`;

const nameCell = (row, extra) => (
  <div className="min-w-0">
    <p className="font-medium text-neutral-900">{row.name}</p>
    {extra && <p className="truncate text-xs text-neutral-600">{extra}</p>}
  </div>
);

const addressFields = [
  { name: 'line1', label: 'Address line 1', span: 2 },
  { name: 'line2', label: 'Address line 2', span: 2 },
  { name: 'city', label: 'City' },
  { name: 'state', label: 'State' },
  { name: 'pincode', label: 'PIN code' },
  { name: 'country', label: 'Country', placeholder: 'India' },
];

const addressDefaults = { line1: '', line2: '', city: '', state: '', pincode: '', country: '' };

const activeField = (description) => ({
  name: 'isActive',
  label: 'Active',
  type: 'checkbox',
  span: 2,
  description,
});

export const MASTER_PAGES = {
  categories: {
    title: 'Categories',
    singular: 'category',
    description:
      'Group products so customers can browse them. Two levels: category and sub-category.',
    apiPath: '/admin/categories',
    schema: categorySchema,
    needsOptions: true,
    searchPlaceholder: 'Search by name',
    statusLabels: ['Published', 'Unpublished'],
    // No image and no sort order (owner's choice, 19-12-2026): listed A–Z. The web address
    // is made from the name and kept when the name changes, so links keep working.
    defaults: { name: '', description: '', parentId: '', isActive: 'true', showOnHome: true },
    fields: [
      { name: 'name', label: 'Category name', required: true, span: 2 },
      {
        name: 'description',
        label: 'Category description',
        type: 'richtext',
        span: 2,
        hint: 'Shown at the top of the category page on the website.',
      },
      {
        name: 'parentId',
        label: 'Parent category',
        type: 'select',
        emptyOption: 'None (top-level category)',
        hint: 'Choose a parent to make this a sub-category.',
        choices: (options, item) =>
          categoryOptions(options?.categories, item?.parentId, {
            topLevelOnly: true,
            excludeId: item?.id,
          }),
      },
      {
        name: 'isActive',
        label: 'Publication status',
        type: 'select',
        required: true,
        emptyOption: null,
        options: [
          { value: 'true', label: 'Published' },
          { value: 'false', label: 'Unpublished' },
        ],
        hint: 'Unpublished categories are hidden on the website and cannot be chosen for products.',
      },
      {
        name: 'showOnHome',
        label: 'Show on home page',
        type: 'checkbox',
        span: 2,
        description:
          'Shows this category as a tile in "Browse by category" on the home page (main categories with products only; up to 8, A–Z).',
      },
    ],
    columns: [
      {
        key: 'name',
        header: 'Category',
        cell: (row) => nameCell(row, `/products?category=${row.slug}`),
      },
      { key: 'parent', header: 'Parent', cell: (row) => row.parent?.name ?? 'Top level' },
      { key: 'products', header: 'Used by', cell: (row) => count(row._count.products, 'product') },
      {
        key: 'home',
        header: 'Home page',
        cell: (row) => (row.parentId ? '—' : row.showOnHome ? 'Shown' : 'Hidden'),
      },
    ],
  },

  brands: {
    title: 'Brands',
    singular: 'brand',
    description: 'Brand names printed on products. Shown to customers.',
    apiPath: '/admin/brands',
    schema: brandSchema,
    needsOptions: true,
    searchPlaceholder: 'Search by name',
    media: { route: 'logo', urlField: 'logoUrl', label: 'Brand logo' },
    defaults: { name: '', slug: '', manufacturerId: '', description: '', isActive: true },
    fields: [
      { name: 'name', label: 'Name', required: true },
      { name: 'slug', label: 'Web address (slug)', hint: SLUG_HINT },
      {
        name: 'manufacturerId',
        label: 'Manufacturer',
        type: 'select',
        span: 2,
        hint: 'The company that owns this brand, if known.',
        choices: (options, item) => selectOptions(options?.manufacturers, item?.manufacturerId),
      },
      { name: 'description', label: 'Description', type: 'textarea', span: 2 },
      activeField('Inactive brands cannot be chosen for products.'),
    ],
    columns: [
      {
        key: 'name',
        header: 'Brand',
        cell: (row) => (
          <div className="flex items-center gap-3">
            <Thumbnail src={row.logoUrl} width={40} className="size-10 shrink-0" />
            {nameCell(row, `/${row.slug}`)}
          </div>
        ),
      },
      { key: 'manufacturer', header: 'Manufacturer', cell: (row) => row.manufacturer?.name ?? '—' },
      { key: 'products', header: 'Used by', cell: (row) => count(row._count.products, 'product') },
    ],
  },

  manufacturers: {
    title: 'Manufacturers',
    singular: 'manufacturer',
    description:
      'Companies that actually make the chemicals. Name and country can be shown to customers.',
    apiPath: '/admin/manufacturers',
    schema: manufacturerSchema,
    searchPlaceholder: 'Search by name or country',
    defaults: { name: '', slug: '', country: '', website: '', isActive: true },
    fields: [
      { name: 'name', label: 'Name', required: true },
      { name: 'slug', label: 'Web address (slug)', hint: SLUG_HINT },
      { name: 'country', label: 'Country' },
      { name: 'website', label: 'Website', type: 'url', placeholder: 'https://' },
      activeField('Inactive manufacturers cannot be chosen for products or brands.'),
    ],
    columns: [
      { key: 'name', header: 'Manufacturer', cell: (row) => nameCell(row, row.website) },
      { key: 'country', header: 'Country', cell: (row) => row.country ?? '—' },
      {
        key: 'usage',
        header: 'Used by',
        cell: (row) =>
          `${count(row._count.products, 'product')}, ${count(row._count.brands, 'brand')}`,
      },
    ],
  },

  grades: {
    title: 'Grades',
    singular: 'grade',
    description: 'Purity or quality grades used in product variants, e.g. LR, AR, Technical.',
    apiPath: '/admin/grades',
    schema: gradeSchema,
    searchPlaceholder: 'Search by name',
    defaults: { name: '', slug: '', description: '', sortOrder: '0', isActive: true },
    fields: [
      { name: 'name', label: 'Name', required: true, placeholder: 'e.g. AR' },
      { name: 'slug', label: 'Web address (slug)', hint: SLUG_HINT },
      { name: 'sortOrder', label: 'Sort order', type: 'number', hint: 'Lower numbers come first.' },
      {
        name: 'description',
        label: 'Description',
        type: 'textarea',
        span: 2,
        placeholder: 'e.g. Analytical Reagent',
      },
      activeField('Inactive grades cannot be chosen for new variants.'),
    ],
    columns: [
      { key: 'name', header: 'Grade', cell: (row) => nameCell(row, row.description) },
      { key: 'variants', header: 'Used by', cell: (row) => count(row._count.variants, 'variant') },
      { key: 'sortOrder', header: 'Sort', align: 'right' },
    ],
  },

  suppliers: {
    title: 'Suppliers',
    singular: 'supplier',
    description: 'Where we buy products from.',
    privateNote: 'Private: supplier details, prices and notes are never shown to customers.',
    apiPath: '/admin/suppliers',
    schema: supplierSchema,
    searchPlaceholder: 'Search by name, contact, email, city or GSTIN',
    defaults: {
      name: '',
      contactPerson: '',
      email: '',
      phone: '',
      gstin: '',
      ...addressDefaults,
      notes: '',
      isActive: true,
    },
    fields: [
      { name: 'name', label: 'Supplier name', required: true, span: 2 },
      { name: 'contactPerson', label: 'Contact person' },
      { name: 'phone', label: 'Phone', type: 'tel' },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'gstin', label: 'GSTIN' },
      ...addressFields,
      {
        name: 'notes',
        label: 'Private notes',
        type: 'textarea',
        span: 2,
        hint: 'Terms, agreements. Admin only.',
      },
      activeField('Inactive suppliers cannot be chosen for new offers.'),
    ],
    columns: [
      { key: 'name', header: 'Supplier', cell: (row) => nameCell(row, row.contactPerson) },
      {
        key: 'contact',
        header: 'Contact',
        cell: (row) => (
          <div className="text-sm">
            <p>{formatPhone(row.phone) || '—'}</p>
            {row.email && <p className="text-xs text-neutral-600">{row.email}</p>}
          </div>
        ),
      },
      { key: 'city', header: 'City', cell: (row) => row.city ?? '—' },
      { key: 'offers', header: 'Offers', cell: (row) => count(row._count.offers, 'offer') },
    ],
  },

  sellers: {
    title: 'Sellers',
    singular: 'seller',
    description: 'Companies that fulfil and invoice orders: our company or a partner.',
    privateNote: 'Private: seller details are not shown to customers.',
    apiPath: '/admin/sellers',
    schema: sellerSchema,
    searchPlaceholder: 'Search by name, email, city or GSTIN',
    defaults: {
      name: '',
      legalName: '',
      gstin: '',
      email: '',
      phone: '',
      ...addressDefaults,
      notes: '',
      isActive: true,
    },
    fields: [
      { name: 'name', label: 'Seller name', required: true },
      { name: 'legalName', label: 'Legal name' },
      { name: 'gstin', label: 'GSTIN' },
      { name: 'phone', label: 'Phone', type: 'tel' },
      { name: 'email', label: 'Email', type: 'email', span: 2 },
      ...addressFields,
      { name: 'notes', label: 'Private notes', type: 'textarea', span: 2 },
      activeField('Inactive sellers cannot be chosen for products.'),
    ],
    columns: [
      { key: 'name', header: 'Seller', cell: (row) => nameCell(row, row.legalName) },
      {
        key: 'gstin',
        header: 'GSTIN',
        cell: (row) => <span className="font-mono text-xs">{row.gstin ?? '—'}</span>,
      },
      { key: 'city', header: 'City', cell: (row) => row.city ?? '—' },
      { key: 'products', header: 'Used by', cell: (row) => count(row._count.products, 'product') },
    ],
  },
};
