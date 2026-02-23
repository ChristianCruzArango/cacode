import type { AnalysisCategory } from '../../types/index.js';
import type { StaticRule } from './best-practices.js';

export const CATEGORY: AnalysisCategory = 'database';

export const DESCRIPTION = 'Analyzes database schema, queries, and data flow for optimization, security, and correctness.';

export const STATIC_RULES: StaticRule[] = [
  // ─── JavaScript / TypeScript ───
  {
    id: 'db-raw-sql-interpolation',
    pattern: /(?:query|execute|raw)\s*\(\s*`[^`]*\$\{/,
    title: 'SQL query with string interpolation',
    description: 'Building SQL queries with template literals is vulnerable to SQL injection. Use parameterized queries.',
    suggestion: 'Use parameterized queries: db.query("SELECT * FROM users WHERE id = $1", [userId]).',
    severity: 'critical',
    languages: ['TypeScript', 'JavaScript'],
  },
  {
    id: 'db-no-limit',
    pattern: /\.(?:findMany|find|select)\s*\(\s*(?:\{[^}]*\})?\s*\)(?!.*(?:take|limit|top|LIMIT))/,
    title: 'Query without LIMIT',
    description: 'Queries without LIMIT can return unbounded results, causing memory issues.',
    suggestion: 'Add a limit: .findMany({ take: 100 }) or add LIMIT 100 to your SQL query.',
    severity: 'warning',
    languages: ['TypeScript', 'JavaScript', 'Python'],
  },
  {
    id: 'db-select-all',
    pattern: /SELECT\s+\*\s+FROM/i,
    title: 'SELECT * FROM query',
    description: 'SELECT * fetches all columns including potentially large or unnecessary ones. Specify needed columns.',
    suggestion: 'Replace SELECT * with specific columns: SELECT id, name, email FROM users.',
    severity: 'warning',
    languages: ['TypeScript', 'JavaScript', 'Python', 'SQL'],
  },
  {
    id: 'db-hardcoded-credentials',
    pattern: /(?:host|user|password|database)\s*[:=]\s*["'][^"']+["']/,
    title: 'Hardcoded database credentials',
    description: 'Database credentials should never be hardcoded. Use environment variables.',
    suggestion: 'Use environment variables: host = os.environ["DB_HOST"] or process.env.DB_HOST.',
    severity: 'critical',
    languages: ['TypeScript', 'JavaScript', 'Python', 'Go', 'Java'],
  },
  {
    id: 'db-no-transaction',
    pattern: /(?:create|update|delete)\s*\(\s*\{[\s\S]*?\}\s*\)[\s\S]*?(?:create|update|delete)\s*\(/,
    title: 'Multiple DB operations without transaction',
    description: 'Multiple related database operations should be wrapped in a transaction for data consistency.',
    suggestion: 'Wrap in a transaction: await prisma.$transaction([...]) or use django.db.transaction.atomic().',
    severity: 'warning',
    languages: ['TypeScript', 'JavaScript', 'Python'],
  },
  {
    id: 'db-n-plus-one',
    pattern: /(?:for|forEach|map)\s*\([\s\S]*?(?:await\s+)?(?:prisma|db|knex|query|find|get)\s*[\.(]/,
    title: 'Potential N+1 query pattern',
    description: 'Database query inside a loop causes N+1 queries. Use batch queries, includes, or joins instead.',
    suggestion: 'Fetch all data in one query before the loop: const users = await prisma.user.findMany({ where: { id: { in: ids } } }).',
    severity: 'critical',
    languages: ['TypeScript', 'JavaScript', 'Python'],
  },
  // ─── Python / Django ───
  {
    id: 'db-django-raw-sql',
    pattern: /connection\.cursor\(\)[\s\S]*?execute\s*\(/,
    title: 'Raw SQL via Django connection cursor',
    description: 'Using raw SQL cursor bypasses Django ORM safety. Ensure parameters are used, not string formatting.',
    suggestion: 'Use parameterized queries: cursor.execute("SELECT * FROM t WHERE id = %s", [user_id]).',
    severity: 'warning',
    languages: ['Python'],
  },
  {
    id: 'db-django-no-index',
    pattern: /class\s+\w+\s*\(models\.Model\)[\s\S]*?class\s+Meta[\s\S]*?(?!.*indexes)/,
    title: 'Django model without Meta.indexes',
    description: 'Models used in frequent queries should define indexes in Meta.indexes for better performance.',
    suggestion: 'Add indexes in Meta: class Meta: indexes = [models.Index(fields=["field_name"])].',
    severity: 'info',
    languages: ['Python'],
  },
  {
    id: 'db-django-save-loop',
    pattern: /for\s+\w+\s+in\s+.*:\s*\n\s+\w+\.save\s*\(\s*\)/,
    title: 'Model.save() inside a loop',
    description: 'Calling .save() in a loop makes N individual UPDATE queries. Use bulk_update instead.',
    suggestion: 'Use Model.objects.bulk_update(objects, ["field1", "field2"]) for batch updates.',
    severity: 'warning',
    languages: ['Python'],
  },
  {
    id: 'db-django-create-loop',
    pattern: /for\s+\w+\s+in\s+.*:\s*\n\s+\w+\.objects\.create\s*\(/,
    title: 'Model.objects.create() inside a loop',
    description: 'Calling .create() in a loop makes N individual INSERT queries. Use bulk_create instead.',
    suggestion: 'Use Model.objects.bulk_create([Model(field=val) for val in items]) for batch inserts.',
    severity: 'warning',
    languages: ['Python'],
  },
];
