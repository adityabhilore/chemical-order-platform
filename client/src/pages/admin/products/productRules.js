// Product rules the admin screens show before the server is asked.

/** Same rules as the server (products.service publishProblems). */
export function publishProblems(product) {
  const problems = [];
  if (!product.variants.some((variant) => variant.isActive)) {
    problems.push('Add at least one active variant (grade + pack size).');
  }
  if (!product.category.isActive) {
    problems.push('The category is inactive. Activate it or choose another category.');
  }
  return problems;
}
