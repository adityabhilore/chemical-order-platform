/** The words only of formatted HTML text from the admin editor (e.g. for a description tag). */
export function formattedHtmlToPlain(html) {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('p, li, h2, h3').forEach((block) => block.append(' '));
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
}
