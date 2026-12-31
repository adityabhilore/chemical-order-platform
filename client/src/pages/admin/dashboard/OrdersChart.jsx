// Order requests per day, last 30 days (one series: one brand colour, no legend).
// Hover shows the exact number; screen readers get the same numbers as a table.
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDateLong } from '../../../lib/format.js';

const shortDay = (day) =>
  new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  );

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const { day, count } = payload[0].payload;
  return (
    <div className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm shadow-md">
      <p className="text-neutral-600">{formatDateLong(`${day}T00:00:00+05:30`)}</p>
      <p className="font-semibold text-neutral-900 tabular-nums">
        {count} request{count === 1 ? '' : 's'}
      </p>
    </div>
  );
}

export function OrdersChart({ data }) {
  const total = data.reduce((sum, row) => sum + row.count, 0);
  return (
    <figure>
      <div className="h-56 sm:h-64" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 4, bottom: 0, left: -20 }}
            accessibilityLayer={false}
          >
            <CartesianGrid vertical={false} stroke="var(--color-neutral-200)" />
            <XAxis
              dataKey="day"
              tickFormatter={shortDay}
              tickLine={false}
              axisLine={{ stroke: 'var(--color-neutral-300)' }}
              tick={{ fill: 'var(--color-neutral-600)', fontSize: 12 }}
              interval="preserveStartEnd"
              minTickGap={24}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--color-neutral-600)', fontSize: 12 }}
            />
            <Tooltip
              content={<ChartTooltip />}
              cursor={{ fill: 'var(--color-primary-50)' }}
              isAnimationActive={false}
            />
            <Bar
              dataKey="count"
              fill="var(--color-primary-600)"
              radius={[4, 4, 0, 0]}
              maxBarSize={28}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="sr-only">
        Order requests per day for the last 30 days, {total} in total.
      </figcaption>
      <table className="sr-only">
        <caption>Order requests per day</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Requests</th>
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr key={row.day}>
              <td>{formatDateLong(`${row.day}T00:00:00+05:30`)}</td>
              <td>{row.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
