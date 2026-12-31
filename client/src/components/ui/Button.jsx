import { Link } from 'react-router';
import { buttonStyles } from './button-styles.js';
import { Spinner } from './Spinner.jsx';

function ButtonContent({ loading, leftIcon: LeftIcon, rightIcon: RightIcon, children }) {
  return (
    <>
      {loading ? (
        <Spinner />
      ) : (
        LeftIcon && <LeftIcon className="size-4 shrink-0" aria-hidden="true" />
      )}
      {children}
      {RightIcon && !loading && <RightIcon className="size-4 shrink-0" aria-hidden="true" />}
    </>
  );
}

/**
 * <Button variant="primary|accent|secondary|ghost|danger|danger-ghost|inverse|outline-inverse|link"
 *         size="sm|md|lg" loading leftIcon={Save}>Save</Button>
 * While `loading`, the button is disabled and shows a spinner (no double submits).
 */
export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  type = 'button',
  className,
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonStyles({ variant, size, fullWidth, className })}
      {...props}
    >
      <ButtonContent loading={loading} leftIcon={leftIcon} rightIcon={rightIcon}>
        {children}
      </ButtonContent>
    </button>
  );
}

/** A router link that looks like a button: <ButtonLink to="/products">Browse</ButtonLink> */
export function ButtonLink({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  leftIcon,
  rightIcon,
  className,
  children,
  ...props
}) {
  return (
    <Link className={buttonStyles({ variant, size, fullWidth, className })} {...props}>
      <ButtonContent leftIcon={leftIcon} rightIcon={rightIcon}>
        {children}
      </ButtonContent>
    </Link>
  );
}
