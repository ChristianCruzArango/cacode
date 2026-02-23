import { describe, it, expect } from 'vitest';
import { calculateCategoryScore, calculateOverallScore } from '../../src/analyzer/scorer.js';
import type { Issue, CategoryScore } from '../../src/types/index.js';

describe('Scorer', () => {
  it('should calculate category score with penalties', () => {
    const issues: Issue[] = [
      {
        id: '1',
        category: 'security',
        severity: 'critical',
        title: 'Test',
        description: 'Test issue',
        suggestion: 'Fix it',
        filePath: 'test.ts',
        source: 'llm',
      },
      {
        id: '2',
        category: 'security',
        severity: 'warning',
        title: 'Test 2',
        description: 'Another issue',
        suggestion: 'Fix it',
        filePath: 'test.ts',
        source: 'rule',
      },
    ];

    const result = calculateCategoryScore('security', issues, 80);
    // 80 - 15 (critical) - 5 (warning) = 60
    expect(result.score).toBe(60);
    expect(result.issues.length).toBe(2);
    expect(result.category).toBe('security');
  });

  it('should not go below 0', () => {
    const issues: Issue[] = Array.from({ length: 10 }, (_, i) => ({
      id: String(i),
      category: 'security' as const,
      severity: 'critical' as const,
      title: `Issue ${i}`,
      description: '',
      suggestion: '',
      filePath: 'test.ts',
      source: 'llm' as const,
    }));

    const result = calculateCategoryScore('security', issues, 50);
    expect(result.score).toBe(0);
  });

  it('should calculate weighted overall score', () => {
    const categories: CategoryScore[] = [
      { category: 'security', score: 80, weight: 0.25, issues: [], summary: '' },
      { category: 'performance', score: 60, weight: 0.20, issues: [], summary: '' },
      { category: 'best-practices', score: 90, weight: 0.15, issues: [], summary: '' },
    ];

    const overall = calculateOverallScore(categories);
    // (80*0.25 + 60*0.20 + 90*0.15) / (0.25 + 0.20 + 0.15) = (20+12+13.5)/0.6 = 75.83
    expect(overall).toBeGreaterThan(70);
    expect(overall).toBeLessThan(85);
  });
});
