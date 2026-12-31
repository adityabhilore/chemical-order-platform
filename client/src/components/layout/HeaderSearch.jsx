import { useEffect, useRef } from 'react';
import { ProductSearch } from '../catalogue/ProductSearch.jsx';
import { Container } from './Container.jsx';

/** Search row under the header, opened with the search button. Esc closes it. */
export function HeaderSearch({ id, onClose }) {
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    // Esc works from the box and the button inside this row
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      id={id}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose();
      }}
      className="border-t border-neutral-200 bg-white py-3"
    >
      <Container>
        <ProductSearch id="header-search" inputRef={inputRef} className="mx-auto max-w-2xl" />
      </Container>
    </div>
  );
}
