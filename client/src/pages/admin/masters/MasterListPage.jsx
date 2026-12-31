import { useState } from 'react';
import { Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { ActiveBadge } from '../../../components/admin/ActiveBadge.jsx';
import { ActiveFilter, ListToolbar } from '../../../components/admin/ListToolbar.jsx';
import { useConfirm } from '../../../components/feedback/confirm-context.js';
import { useToast } from '../../../components/feedback/toast-context.js';
import {
  Alert,
  Button,
  DataTable,
  IconButton,
  PageHeader,
  Pagination,
} from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue.js';
import { api } from '../../../lib/apiClient.js';
import { MASTER_PAGES } from './masterConfigs.jsx';
import { MasterFormModal } from './MasterFormModal.jsx';
import { PageTitle } from '../../../site/PageTitle.jsx';

const PAGE_SIZE = 20;

/** One page for each master: categories, brands, manufacturers, grades, suppliers, sellers. */
export default function MasterListPage({ kind }) {
  const config = MASTER_PAGES[kind];
  const toast = useToast();
  const confirm = useConfirm();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const query = useDebouncedValue(search.trim());

  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE), status });
  if (query) params.set('q', query);
  const list = useApiQuery(`${config.apiPath}?${params}`);
  const options = useApiQuery(config.needsOptions ? '/admin/options' : null);

  const [dialog, setDialog] = useState({ open: false, item: null });
  const openAdd = () => setDialog({ open: true, item: null });
  const openEdit = (item) => setDialog({ open: true, item });
  const closeDialog = () => setDialog((current) => ({ ...current, open: false }));

  function handleSaved(item, isNew) {
    toast.success(isNew ? `${capitalise(config.singular)} added` : 'Changes saved');
    closeDialog();
    list.reload();
    if (config.needsOptions) options.reload();
  }

  async function handleDelete(item) {
    const deleted = await confirm({
      title: `Delete ${config.singular}?`,
      description: `"${item.name}" will be deleted permanently. If it is still used somewhere, you will be asked to deactivate it instead.`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: () => api.delete(`${config.apiPath}/${item.id}`),
    });
    if (deleted) {
      toast.success(`${capitalise(config.singular)} deleted`);
      list.reload();
      if (config.needsOptions) options.reload();
    }
  }

  const columns = [
    ...config.columns,
    {
      key: 'status',
      header: 'Status',
      cell: (row) => <ActiveBadge active={row.isActive} labels={config.statusLabels} />,
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (row) => (
        <div className="flex justify-end gap-1">
          <IconButton
            icon={Pencil}
            size="sm"
            label={`Edit ${row.name}`}
            onClick={() => openEdit(row)}
          />
          <IconButton
            icon={Trash2}
            size="sm"
            variant="danger"
            label={`Delete ${row.name}`}
            onClick={() => handleDelete(row)}
          />
        </div>
      ),
    },
  ];

  const data = list.data;
  const filtered = Boolean(query) || status !== 'all';

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={`${config.title} · Admin`} />
      <PageHeader
        title={config.title}
        description={config.description}
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: config.title }]}
        actions={
          <Button leftIcon={Plus} onClick={openAdd}>
            Add {config.singular}
          </Button>
        }
      />

      {config.privateNote && (
        <Alert tone="warning" title="Private information">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="size-3.5" aria-hidden="true" />
            {config.privateNote}
          </span>
        </Alert>
      )}

      <ListToolbar
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder={config.searchPlaceholder}
      >
        <ActiveFilter
          labels={config.statusLabels}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
      </ListToolbar>

      <DataTable
        caption={config.title}
        columns={columns}
        rows={data?.items ?? []}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        empty={
          filtered
            ? {
                title: `No ${config.title.toLowerCase()} match`,
                description: 'Try another search or change the status filter.',
              }
            : {
                title: `No ${config.title.toLowerCase()} yet`,
                description: `Add the first ${config.singular} to get started.`,
                action: (
                  <Button leftIcon={Plus} onClick={openAdd}>
                    Add {config.singular}
                  </Button>
                ),
              }
        }
      />

      {data && (
        <Pagination
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          onPageChange={setPage}
          disabled={list.loading}
        />
      )}

      <MasterFormModal
        config={config}
        open={dialog.open}
        item={dialog.item}
        options={options.data}
        onClose={closeDialog}
        onSaved={handleSaved}
        onImageChanged={list.reload}
      />
    </div>
  );
}

function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
