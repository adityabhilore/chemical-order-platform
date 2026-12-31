import { cn } from '../../lib/cn.js';
import { ProductCard } from './ProductCard.jsx';

const GRIDS = {
  list: 'sm:grid-cols-2 xl:grid-cols-3', // product list, beside the filters
  row: 'sm:grid-cols-2 lg:grid-cols-4', // full-width rows: featured, related
};
const ROW_OF_THREE = 'sm:grid-cols-2 lg:grid-cols-3';

/**
 * Product cards that always fill the row: with only 1 or 2 products the cards are wide
 * (photo beside the text), with more they go back to the normal grid.
 * layout: `list` or `row`.
 */
export function ProductGrid({ products, layout = 'row', headingLevel, className, ...props }) {
  const count = products.length;
  const wide = count <= 2;
  let grid = GRIDS[layout];
  if (wide) grid = layout === 'row' && count === 2 ? 'lg:grid-cols-2' : null;
  else if (layout === 'row' && count === 3) grid = ROW_OF_THREE;

  return (
    <ul className={cn('grid gap-5', grid, className)} {...props}>
      {products.map((product) => (
        <li key={product.id} className="min-w-0">
          <ProductCard product={product} headingLevel={headingLevel} wide={wide} />
        </li>
      ))}
    </ul>
  );
}
