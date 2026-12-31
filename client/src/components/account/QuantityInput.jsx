import { useId } from 'react';
import { Minus, Plus } from 'lucide-react';
import { cn } from '../../lib/cn.js';
import { CONTROL_CLASSES, controlBorder } from '../ui/field-utils.js';
import { IconButton } from '../ui/IconButton.jsx';

// The shared control style is full-width; this box has a fixed width instead
// (both classes together would leave the width to CSS order).
const BOX_CLASSES = CONTROL_CLASSES.replace('w-full', 'w-16 shrink-0');

/**
 * Number of packs with − / + buttons that follow the minimum order and step.
 * <QuantityInput label="Packs of 2.5 L" value={qty} onChange={setQty} min={2} step={2} />
 * `value` is a number, or '' while the customer is typing. size: sm (tables) or md.
 */
export function QuantityInput({
  label,
  value,
  onChange,
  min = 1,
  step = 1,
  max = 100000,
  disabled = false,
  invalid = false,
  describedBy,
  size = 'sm',
  className,
}) {
  const id = useId();
  const current = Number(value) || 0;
  const down = Math.max(min, Math.ceil((current - step) / step) * step);
  const up = Math.min(max, current < min ? min : Math.floor((current + step) / step) * step);

  return (
    <div className={cn('inline-flex shrink-0 items-center gap-1', className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <IconButton
        icon={Minus}
        size={size}
        variant="secondary"
        label={`One step fewer (${step})`}
        disabled={disabled || current <= min}
        onClick={() => onChange(down)}
      />
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(event) => {
          const text = event.target.value;
          onChange(text === '' ? '' : Math.trunc(Number(text)));
        }}
        className={cn(
          BOX_CLASSES,
          controlBorder(invalid),
          size === 'md' ? 'h-10' : 'h-8',
          'px-2 text-center tabular-nums',
        )}
      />
      <IconButton
        icon={Plus}
        size={size}
        variant="secondary"
        label={`One step more (${step})`}
        disabled={disabled || current >= max}
        onClick={() => onChange(up)}
      />
    </div>
  );
}
