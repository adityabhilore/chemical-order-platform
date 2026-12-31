// Joins CSS class names, skipping empty values:
// cn('a', isOn && 'b', null, 'c')  ->  'a b c'   (or 'a c' when isOn is false)
export function cn(...classes) {
  return classes.flat(Infinity).filter(Boolean).join(' ');
}
