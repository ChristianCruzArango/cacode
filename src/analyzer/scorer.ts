import type { AnalysisCategory, CategoryScore, Issue } from '../types/index.js';

const CATEGORY_WEIGHTS: Record<AnalysisCategory, number> = {
  'best-practices': 0.15,
  'performance': 0.20,
  'security': 0.25,
  'rendering': 0.10,
  'architecture': 0.15,
  'database': 0.15,
};

const SEVERITY_PENALTIES: Record<string, number> = {
  critical: 15,
  warning: 5,
  info: 1,
};

export function calculateCategoryScore(
  category: AnalysisCategory,
  issues: Issue[],
  llmScore?: number,
): CategoryScore {
  // Base score: use LLM score if available, otherwise start at 100
  const baseScore = (llmScore != null && !Number.isNaN(llmScore)) ? llmScore : 100;

  // Apply penalties for issues found
  const totalPenalty = issues.reduce((sum, issue) => {
    return sum + (SEVERITY_PENALTIES[issue.severity] ?? 0);
  }, 0);

  const adjustedScore = Math.max(0, Math.min(100, baseScore - totalPenalty));

  return {
    category,
    score: adjustedScore,
    weight: CATEGORY_WEIGHTS[category],
    issues,
    summary: `${issues.length} issue(s) found`,
  };
}

export function calculateOverallScore(categories: CategoryScore[]): number {
  let totalWeight = 0;
  let weightedSum = 0;

  for (const cat of categories) {
    weightedSum += cat.score * cat.weight;
    totalWeight += cat.weight;
  }

  if (totalWeight === 0) return 0;
  return Math.round(weightedSum / totalWeight);
}

export function getActiveWeights(
  activeCategories: AnalysisCategory[],
): Record<AnalysisCategory, number> {
  const totalWeight = activeCategories.reduce(
    (sum, cat) => sum + CATEGORY_WEIGHTS[cat],
    0,
  );

  const normalized: Partial<Record<AnalysisCategory, number>> = {};
  for (const cat of activeCategories) {
    normalized[cat] = CATEGORY_WEIGHTS[cat] / totalWeight;
  }

  return normalized as Record<AnalysisCategory, number>;
}
