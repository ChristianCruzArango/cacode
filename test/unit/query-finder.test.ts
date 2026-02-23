import { describe, it, expect } from 'vitest';
import { QueryFinder } from '../../src/analyzer/db/query-finder.js';
import type { ProjectFile } from '../../src/types/index.js';

describe('Query Finder', () => {
  const finder = new QueryFinder();

  it('should find raw SQL queries', () => {
    const files: ProjectFile[] = [{
      path: '/project/db.ts',
      relativePath: 'db.ts',
      content: `
        const result = await db.query("SELECT * FROM users WHERE id = $1", [userId]);
        const count = await db.query("SELECT COUNT(*) FROM posts");
      `,
      language: 'TypeScript',
      size: 200,
    }];

    const queries = finder.findQueries(files);
    expect(queries.length).toBeGreaterThanOrEqual(2);
    expect(queries.some(q => q.type === 'raw')).toBe(true);
  });

  it('should find Prisma ORM queries', () => {
    const files: ProjectFile[] = [{
      path: '/project/service.ts',
      relativePath: 'service.ts',
      content: `
        const users = await prisma.user.findMany();
        const post = await prisma.post.create({ data: { title: 'Hello' } });
        await prisma.user.update({ where: { id: 1 }, data: { name: 'Test' } });
      `,
      language: 'TypeScript',
      size: 200,
    }];

    const queries = finder.findQueries(files);
    expect(queries.length).toBeGreaterThanOrEqual(3);
    expect(queries.some(q => q.type === 'orm' && q.ormMethod === 'Prisma')).toBe(true);
  });

  it('should extract table names from SQL', () => {
    const files: ProjectFile[] = [{
      path: '/project/db.ts',
      relativePath: 'db.ts',
      content: `
        const result = await db.query("SELECT * FROM users JOIN posts ON users.id = posts.author_id");
      `,
      language: 'TypeScript',
      size: 200,
    }];

    const queries = finder.findQueries(files);
    expect(queries.length).toBeGreaterThanOrEqual(1);
    const q = queries.find(q => q.estimatedTables?.includes('users'));
    expect(q).toBeDefined();
  });

  it('should handle files with no queries', () => {
    const files: ProjectFile[] = [{
      path: '/project/utils.ts',
      relativePath: 'utils.ts',
      content: `export function add(a: number, b: number): number { return a + b; }`,
      language: 'TypeScript',
      size: 70,
    }];

    const queries = finder.findQueries(files);
    expect(queries.length).toBe(0);
  });
});
