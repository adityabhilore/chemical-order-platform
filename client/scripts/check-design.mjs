// Design-system guard, run by `npm run lint`.
// Fails if code bypasses the shared tokens (brief: "no one-off styling, no inline
// colours, icons from lucide-react only"). Prints file:line for every problem.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('../src/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

const DEFAULT_PALETTE =
  'slate|gray|zinc|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const COLOR_UTILITIES =
  'bg|text|border|ring|fill|stroke|from|via|to|outline|divide|placeholder|decoration|shadow|accent|caret';

const RULES = [
  {
    name: 'Tailwind default palette colour (removed: use primary/accent/neutral/success/warning/danger)',
    pattern: new RegExp(`\\b(?:${COLOR_UTILITIES})-(?:${DEFAULT_PALETTE})-\\d{2,3}\\b`),
  },
  {
    name: 'Arbitrary colour value (use a design token)',
    pattern: new RegExp(`\\b(?:${COLOR_UTILITIES})-\\[(?:#|rgb|hsl|oklch)`),
  },
  {
    name: 'Hard-coded hex colour in a component',
    pattern: /['"`]#[0-9a-fA-F]{3,8}['"`]/,
  },
  {
    name: 'Inline style colour (use classes and tokens)',
    pattern: /style=\{\{[^}]*\b(?:color|background|backgroundColor|borderColor|fill|stroke)\s*:/,
  },
  {
    name: 'Icon library other than lucide-react',
    pattern:
      /from\s+['"](?:react-icons|@heroicons|@fortawesome|@mui\/icons|@tabler\/icons|phosphor)/,
  },
];

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return /\.(jsx?|tsx?)$/.test(name) ? [path] : [];
  });
}

const problems = [];
for (const file of walk(ROOT)) {
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, index) => {
    if (line.includes('design-check-ignore')) return;
    for (const rule of RULES) {
      if (rule.pattern.test(line)) {
        problems.push(
          `${relative(process.cwd(), file)}:${index + 1}  ${rule.name}\n    ${line.trim()}`,
        );
      }
    }
  });
}

if (problems.length) {
  console.error(`\n❌ Design-system check failed (${problems.length} problem(s)):\n`);
  console.error(problems.join('\n\n'));
  console.error('\nSee docs/DESIGN_SYSTEM.md for the allowed tokens.\n');
  process.exit(1);
}
console.log('✅ Design-system check passed');
