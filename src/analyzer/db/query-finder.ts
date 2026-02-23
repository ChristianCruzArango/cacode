import type { ProjectFile, QueryInstance } from '../../types/index.js';

// Patterns for finding database queries in code
const RAW_SQL_PATTERNS: RegExp[] = [
  /\.query\s*\(\s*[`"']/,
  /\.execute\s*\(\s*[`"']/,
  /\.raw\s*\(\s*[`"']/,
  /\$queryRaw\s*`/,
  /\$executeRaw\s*`/,
  /\bSELECT\b.*\bFROM\b/i,
  /\bINSERT\b.*\bINTO\b/i,
  /\bUPDATE\b.*\bSET\b/i,
  /\bDELETE\b.*\bFROM\b/i,
  /\bCREATE\s+TABLE\b/i,
  /\bALTER\s+TABLE\b/i,
  /\bDROP\s+TABLE\b/i,
];

const ORM_PATTERNS: { pattern: RegExp; orm: string }[] = [
  // Prisma
  { pattern: /prisma\.\w+\.(findMany|findUnique|findFirst|create|update|delete|upsert|count|aggregate|groupBy)\s*\(/, orm: 'Prisma' },
  { pattern: /\$queryRaw/, orm: 'Prisma' },
  { pattern: /\$executeRaw/, orm: 'Prisma' },
  // TypeORM
  { pattern: /getRepository\s*\([^)]*\)\.(find|findOne|save|remove|delete|update|count)\s*\(/, orm: 'TypeORM' },
  { pattern: /\.createQueryBuilder\s*\(/, orm: 'TypeORM' },
  // Sequelize
  { pattern: /\w+\.(findAll|findOne|findByPk|create|update|destroy|bulkCreate|count)\s*\(/, orm: 'Sequelize' },
  // Knex
  { pattern: /knex\s*\(\s*['"`]\w+['"`]\s*\)/, orm: 'Knex' },
  { pattern: /\.select\s*\(.*\)\s*\.from\s*\(/, orm: 'Knex' },
  // Drizzle
  { pattern: /db\.(select|insert|update|delete)\s*\(/, orm: 'Drizzle' },
  // Mongoose / MongoDB
  { pattern: /\.(find|findOne|findById|aggregate|insertMany|updateOne|updateMany|deleteOne|deleteMany)\s*\(/, orm: 'Mongoose' },
  // Django / SQLAlchemy (Python)
  { pattern: /\.objects\.(filter|get|all|create|update|delete|exclude|annotate)\s*\(/, orm: 'Django' },
  { pattern: /session\.(query|add|delete|commit|execute)\s*\(/, orm: 'SQLAlchemy' },
];

function extractTableFromSQL(query: string): string[] {
  const tables: string[] = [];
  const fromMatch = query.match(/\bFROM\s+["'`]?(\w+)["'`]?/i);
  if (fromMatch?.[1]) tables.push(fromMatch[1]);

  const joinMatches = query.matchAll(/\bJOIN\s+["'`]?(\w+)["'`]?/gi);
  for (const match of joinMatches) {
    if (match[1]) tables.push(match[1]);
  }

  const intoMatch = query.match(/\bINTO\s+["'`]?(\w+)["'`]?/i);
  if (intoMatch?.[1]) tables.push(intoMatch[1]);

  const updateMatch = query.match(/\bUPDATE\s+["'`]?(\w+)["'`]?/i);
  if (updateMatch?.[1]) tables.push(updateMatch[1]);

  return [...new Set(tables)];
}

function extractTableFromORM(line: string): string[] {
  // Prisma: prisma.user.findMany()
  const prismaMatch = line.match(/prisma\.(\w+)\./);
  if (prismaMatch?.[1]) return [prismaMatch[1]];

  // TypeORM: getRepository(User)
  const repoMatch = line.match(/getRepository\s*\(\s*['"`]?(\w+)['"`]?\s*\)/);
  if (repoMatch?.[1]) return [repoMatch[1]];

  // Knex: knex('users')
  const knexMatch = line.match(/knex\s*\(\s*['"`](\w+)['"`]\s*\)/);
  if (knexMatch?.[1]) return [knexMatch[1]];

  return [];
}

export class QueryFinder {
  findQueries(files: ProjectFile[]): QueryInstance[] {
    const queries: QueryInstance[] = [];

    for (const file of files) {
      const lines = file.content.split('\n');

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]!;

        // Check raw SQL patterns
        for (const pattern of RAW_SQL_PATTERNS) {
          if (pattern.test(line)) {
            // Extract full query (may span multiple lines)
            const queryText = this.extractMultilineQuery(lines, i);
            queries.push({
              query: queryText,
              filePath: file.relativePath,
              line: i + 1,
              type: 'raw',
              estimatedTables: extractTableFromSQL(queryText),
            });
            break; // Only match first pattern per line
          }
        }

        // Check ORM patterns
        for (const { pattern, orm } of ORM_PATTERNS) {
          if (pattern.test(line)) {
            queries.push({
              query: line.trim(),
              filePath: file.relativePath,
              line: i + 1,
              type: 'orm',
              ormMethod: orm,
              estimatedTables: extractTableFromORM(line),
            });
            break;
          }
        }
      }
    }

    return queries;
  }

  private extractMultilineQuery(lines: string[], startLine: number): string {
    let query = lines[startLine]!.trim();
    let depth = 0;
    let inString = false;
    let stringChar = '';

    for (let i = 0; i < query.length; i++) {
      const char = query[i]!;
      if (!inString && (char === '"' || char === "'" || char === '`')) {
        inString = true;
        stringChar = char;
      } else if (inString && char === stringChar && query[i - 1] !== '\\') {
        inString = false;
      }
      if (!inString) {
        if (char === '(') depth++;
        else if (char === ')') depth--;
      }
    }

    // If parentheses aren't balanced, include next lines
    let lineIdx = startLine + 1;
    while (depth > 0 && lineIdx < lines.length && lineIdx < startLine + 10) {
      const nextLine = lines[lineIdx]!.trim();
      query += ' ' + nextLine;
      for (const char of nextLine) {
        if (char === '(') depth++;
        else if (char === ')') depth--;
      }
      lineIdx++;
    }

    return query;
  }
}
