import type { AnalysisCategory } from '../../types/index.js';
import type { StaticRule } from './best-practices.js';

export const CATEGORY: AnalysisCategory = 'performance';

export const DESCRIPTION = 'Analyzes code for performance bottlenecks, memory leaks, and optimization opportunities.';

export const STATIC_RULES: StaticRule[] = [
  // ─── JavaScript / TypeScript ───
  {
    id: 'perf-sync-fs',
    pattern: /(?:readFileSync|writeFileSync|appendFileSync|mkdirSync|rmdirSync|unlinkSync|existsSync)\(/,
    title: 'Synchronous filesystem operation',
    description: 'Synchronous file operations block the event loop. Use async alternatives.',
    suggestion: 'Use async versions: fs.promises.readFile(), fs.promises.writeFile(), etc.',
    severity: 'warning',
    languages: ['TypeScript', 'JavaScript'],
  },
  {
    id: 'perf-nested-loop',
    pattern: /for\s*\([^)]*\)\s*\{[^}]*for\s*\([^)]*\)/,
    title: 'Nested loop detected',
    description: 'Nested loops may indicate O(n^2) complexity. Consider using a Map or Set for lookups.',
    suggestion: 'Use a Map/Set/dict for lookups to reduce O(n^2) to O(n): const lookup = new Map(items.map(i => [i.id, i])).',
    severity: 'info',
    languages: ['TypeScript', 'JavaScript', 'Python', 'Go', 'Java'],
  },
  {
    id: 'perf-select-star',
    pattern: /SELECT\s+\*/i,
    title: 'SELECT * query',
    description: 'SELECT * fetches all columns. Select only the columns you need to reduce data transfer.',
    suggestion: 'Specify only needed columns: SELECT id, name, email FROM users instead of SELECT *.',
    severity: 'warning',
    languages: ['SQL', 'TypeScript', 'JavaScript', 'Python'],
  },
  {
    id: 'perf-no-index-hint',
    pattern: /\.find\(\s*\{[^}]*\}\s*\)(?!.*\.lean\(\))/,
    title: 'MongoDB find without lean()',
    description: 'Using lean() for read-only queries significantly improves MongoDB performance.',
    suggestion: 'Add .lean() for read-only queries: Model.find({}).lean().',
    severity: 'info',
    languages: ['TypeScript', 'JavaScript'],
  },
  {
    id: 'perf-string-concat-loop',
    pattern: /for\s*\([^)]*\)\s*\{[^}]*\+=/,
    title: 'String concatenation in loop',
    description: 'Repeated string concatenation in loops is inefficient. Use Array.join() or template literals.',
    suggestion: 'Collect strings in an array, then join: parts.push(str); result = parts.join("").',
    severity: 'info',
    languages: ['TypeScript', 'JavaScript'],
  },
  // ─── Python ───
  {
    id: 'perf-python-list-comprehension',
    pattern: /for\s+\w+\s+in\s+.*:\s*\n\s+\w+\.append\(/,
    title: 'Loop with append instead of list comprehension',
    description: 'Using a for loop with .append() is slower than a list comprehension in Python.',
    suggestion: 'Use list comprehension: result = [transform(x) for x in items] instead of loop + append.',
    severity: 'info',
    languages: ['Python'],
  },
  {
    id: 'perf-python-plus-concat',
    pattern: /(?:["'].*["']\s*\+\s*){3,}/,
    title: 'Excessive string concatenation with +',
    description: 'Multiple string concatenations with + create intermediate strings. Use f-strings or join().',
    suggestion: 'Use f-strings: f"Hello {name}, welcome to {place}" or "".join(parts).',
    severity: 'info',
    languages: ['Python'],
  },
  {
    id: 'perf-python-time-sleep',
    pattern: /time\.sleep\s*\(\s*\d+\s*\)/,
    title: 'Blocking time.sleep() call',
    description: 'time.sleep() blocks the thread. In async code, use asyncio.sleep() instead.',
    suggestion: 'In async contexts, replace with: await asyncio.sleep(seconds).',
    severity: 'warning',
    languages: ['Python'],
  },
  // ─── Django ───
  {
    id: 'perf-django-no-select-related',
    pattern: /\.objects\.(?:all|filter|get)\s*\([^)]*\)(?!.*(?:select_related|prefetch_related))/,
    title: 'QuerySet without select_related/prefetch_related',
    description: 'Accessing related objects without select_related/prefetch_related causes N+1 queries.',
    suggestion: 'Add .select_related("fk_field") for ForeignKey or .prefetch_related("m2m_field") for ManyToMany.',
    severity: 'warning',
    languages: ['Python'],
  },
  {
    id: 'perf-django-count-vs-len',
    pattern: /len\s*\(\s*\w+\.objects/,
    title: 'Using len() on QuerySet instead of .count()',
    description: 'len() fetches all rows into memory. Use .count() which runs a SQL COUNT query.',
    suggestion: 'Replace len(Model.objects.filter(...)) with Model.objects.filter(...).count().',
    severity: 'warning',
    languages: ['Python'],
  },
  {
    id: 'perf-django-all-in-template',
    pattern: /\.objects\.all\s*\(\s*\)/,
    title: 'Unfiltered .all() query',
    description: 'Using .all() without limits or pagination can load the entire table into memory.',
    suggestion: 'Add pagination or limits: Model.objects.all()[:100] or use Django Paginator.',
    severity: 'info',
    languages: ['Python'],
  },
];
