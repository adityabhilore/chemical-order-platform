/** First thing keyboard users reach: jumps past the navigation to the page content. */
export function SkipLink() {
  return (
    <a
      href="#main-content"
      className="sr-only rounded-lg bg-white px-4 py-2 text-sm font-medium text-primary-700 shadow-lg focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-70"
    >
      Skip to main content
    </a>
  );
}
