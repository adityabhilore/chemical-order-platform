import { useState } from 'react';
import { Search } from 'lucide-react';
import { useNavigate } from 'react-router';
import { cn } from '../../lib/cn.js';
import { Button } from '../ui/Button.jsx';

/**
 * Search box that opens the product list with the results. Used in the home page hero and
 * in the header. `id` must be unique on the page; `inputRef` lets the header focus the box.
 */
export function ProductSearch({ id, inputRef, className }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    const q = query.trim();
    navigate(q ? `/products?q=${encodeURIComponent(q)}` : '/products');
  }

  return (
    <form
      role="search"
      aria-label="Search the catalogue"
      onSubmit={handleSubmit}
      className={cn(
        'flex items-center gap-2 rounded-2xl border border-neutral-200 bg-white p-2 focus-within:border-primary-600 focus-within:ring-2 focus-within:ring-primary-500',
        className,
      )}
    >
      <label htmlFor={id} className="sr-only">
        Search the catalogue
      </label>
      <Search
        className="ml-2 hidden size-5 shrink-0 text-neutral-500 sm:block"
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        id={id}
        type="search"
        placeholder="Name or CAS number"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        autoComplete="off"
        enterKeyHint="search"
        className="h-11 min-w-0 flex-1 bg-transparent px-2 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus-visible:outline-none"
      />
      <Button type="submit" className="shrink-0">
        Search
      </Button>
    </form>
  );
}
