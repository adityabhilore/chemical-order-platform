import { Search } from 'lucide-react';
import { SelectField } from '../ui/SelectField.jsx';
import { TextField } from '../ui/TextField.jsx';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active only' },
  { value: 'inactive', label: 'Inactive only' },
];

/** Search box + filters above an admin list. Extra filters go in `children`. */
export function ListToolbar({ search, onSearchChange, searchPlaceholder, children }) {
  return (
    <div
      role="search"
      className="grid gap-3 rounded-2xl border border-neutral-200/80 bg-white p-4 shadow-xs sm:grid-cols-2 lg:flex lg:items-end"
    >
      <TextField
        label="Search"
        type="search"
        leftIcon={Search}
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
        placeholder={searchPlaceholder}
        className="sm:col-span-2 lg:flex-1"
        autoComplete="off"
      />
      {children}
    </div>
  );
}

/** "All / Active only / Inactive only" filter. */
export function ActiveFilter({ value, onChange, labels }) {
  const options = labels
    ? [
        STATUS_OPTIONS[0],
        { value: 'active', label: `${labels[0]} only` },
        { value: 'inactive', label: `${labels[1]} only` },
      ]
    : STATUS_OPTIONS;
  return (
    <SelectField
      label="Status"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      options={options}
      className="lg:w-44"
    />
  );
}
