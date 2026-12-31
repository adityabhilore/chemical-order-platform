import { cn } from '../../lib/cn.js';
import { formatNumber } from '../../lib/format.js';

/**
 * Catalogue filters as radio groups (one choice per group, keyboard friendly).
 * `filters` = GET /catalogue/filters, `values` = current choices from the URL,
 * `onChange(key, value)` with '' meaning "any". `idPrefix` keeps radio groups
 * separate when the panel exists twice (desktop side panel + phone drawer).
 */
export function CatalogueFilters({ filters, values, onChange, idPrefix }) {
  const categoryOptions = [
    { value: '', label: 'All categories' },
    ...filters.categories.flatMap((top) => [
      { value: top.slug, label: top.name, count: top.productCount },
      ...top.children.map((child) => ({
        value: child.slug,
        label: child.name,
        count: child.productCount,
        indent: true,
      })),
    ]),
  ];

  return (
    <div className="flex flex-col gap-6">
      <RadioGroup
        legend="Category"
        name={`${idPrefix}-category`}
        options={categoryOptions}
        value={values.category}
        onChange={(value) => onChange('category', value)}
      />
      <RadioGroup
        legend="Price"
        name={`${idPrefix}-price`}
        options={[
          { value: '', label: 'Any' },
          { value: 'shown', label: 'Price shown' },
          { value: 'quote', label: 'Request a Quote' },
        ]}
        value={values.price}
        onChange={(value) => onChange('price', value)}
      />
      <RadioGroup
        legend="Availability"
        name={`${idPrefix}-availability`}
        options={[
          { value: '', label: 'Any' },
          { value: 'IN_STOCK', label: 'In stock' },
        ]}
        value={values.availability}
        onChange={(value) => onChange('availability', value)}
      />
      {filters.grades.length > 0 && (
        <RadioGroup
          legend="Grade"
          name={`${idPrefix}-grade`}
          options={[
            { value: '', label: 'Any grade' },
            ...filters.grades.map((grade) => ({ value: grade.slug, label: grade.name })),
          ]}
          value={values.grade}
          onChange={(value) => onChange('grade', value)}
        />
      )}
      {filters.brands.length > 0 && (
        <RadioGroup
          legend="Brand"
          name={`${idPrefix}-brand`}
          options={[
            { value: '', label: 'Any brand' },
            ...filters.brands.map((brand) => ({
              value: brand.slug,
              label: brand.name,
              count: brand.productCount,
            })),
          ]}
          value={values.brand}
          onChange={(value) => onChange('brand', value)}
          scroll
        />
      )}
    </div>
  );
}

function RadioGroup({ legend, name, options, value, onChange, scroll = false }) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-neutral-900">{legend}</legend>
      <div className={cn('mt-2 flex flex-col gap-0.5', scroll && 'max-h-64 overflow-y-auto pr-1')}>
        {options.map((option) => {
          const id = `${name}-${option.value || 'any'}`;
          return (
            <label
              key={id}
              htmlFor={id}
              className={cn(
                'flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm text-neutral-700 hover:bg-neutral-100',
                option.indent && 'pl-7',
                value === option.value && 'font-medium text-neutral-950',
              )}
            >
              <input
                id={id}
                type="radio"
                name={name}
                value={option.value}
                checked={value === option.value}
                onChange={() => onChange(option.value)}
                className="size-4 shrink-0 accent-primary-600"
              />
              <span className="flex-1">{option.label}</span>
              {option.count !== undefined && (
                <span className="text-xs text-neutral-500 tabular-nums">
                  {formatNumber(option.count)}
                </span>
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
