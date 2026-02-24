import type { LLMProvider, AnalysisRequest, AnalysisResponse, Issue, AnalysisCategory } from '../../types/index.js';
import { buildAnalysisPrompt, buildFullAnalysisPrompt } from '../prompt-builder.js';
import { LLMError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';

interface OllamaResponse {
  model: string;
  response: string;
  done: boolean;
}

export class OllamaProvider implements LLMProvider {
  name = 'ollama';
  private baseUrl: string;
  private model: string;
  private temperature: number;

  constructor(config: { model: string; maxTokens: number; temperature: number; baseUrl?: string }) {
    this.baseUrl = config.baseUrl ?? 'http://localhost:11434';
    this.model = config.model || 'llama3';
    this.temperature = config.temperature;
  }

  async analyze(request: AnalysisRequest): Promise<AnalysisResponse> {
    const prompt = request.allCategories
      ? buildFullAnalysisPrompt(request.allCategories, request.files, request.context)
      : buildAnalysisPrompt(request.category, request.files, request.context);

    try {
      const response = await fetch(`${this.baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          prompt,
          stream: false,
          options: {
            temperature: this.temperature,
          },
        }),
      });

      if (!response.ok) {
        throw new LLMError(`Ollama HTTP error: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as OllamaResponse;
      return request.allCategories
        ? this.parseMultiCategoryResponse(data.response, request.allCategories)
        : this.parseResponse(data.response, request.category);
    } catch (err) {
      if (err instanceof LLMError) throw err;
      throw new LLMError(
        `Ollama error (is Ollama running at ${this.baseUrl}?): ${(err as Error).message}`,
        err as Error,
      );
    }
  }

  private parseMultiCategoryResponse(text: string, categories: AnalysisCategory[]): AnalysisResponse {
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return { issues: [], summary: '', score: 50 };

      const parsed = JSON.parse(jsonMatch[0]);

      if (Array.isArray(parsed.results)) {
        const allIssues: Issue[] = [];
        let totalScore = 0;
        let scoreCount = 0;

        for (const r of parsed.results) {
          const cat = r.category as AnalysisCategory;
          totalScore += Number(r.score) || 50;
          scoreCount++;

          for (const issue of r.issues ?? []) {
            allIssues.push({
              id: issue.id ?? `llm-${cat}-${allIssues.length}`,
              category: categories.includes(cat) ? cat : 'best-practices',
              severity: issue.severity ?? 'info',
              title: issue.title ?? 'Issue',
              description: issue.description ?? '',
              suggestion: issue.suggestion ?? '',
              filePath: issue.filePath ?? '',
              startLine: issue.startLine,
              endLine: issue.endLine,
              codeSnippet: issue.codeSnippet,
              source: 'llm',
            });
          }
        }

        return {
          issues: allIssues,
          summary: `Analyzed ${scoreCount} categories`,
          score: scoreCount > 0 ? Math.round(totalScore / scoreCount) : 50,
        };
      }

      return this.parseResponse(text, 'best-practices');
    } catch {
      logger.warn('Failed to parse multi-category Ollama response');
      return { issues: [], summary: '', score: 50 };
    }
  }

  private parseResponse(text: string, category: string): AnalysisResponse {
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        logger.warn(`Could not find JSON in Ollama response for ${category}`);
        return { issues: [], summary: 'No issues found', score: 100 };
      }

      const parsed = JSON.parse(jsonMatch[0]);
      const issues: Issue[] = (parsed.issues ?? []).map((issue: Record<string, unknown>, idx: number) => ({
        id: (issue.id as string) ?? `${category}-${idx}`,
        category: category,
        severity: issue.severity ?? 'info',
        title: issue.title ?? 'Unknown issue',
        description: issue.description ?? '',
        suggestion: issue.suggestion ?? '',
        filePath: issue.filePath ?? '',
        startLine: issue.startLine as number | undefined,
        endLine: issue.endLine as number | undefined,
        codeSnippet: issue.codeSnippet as string | undefined,
        source: 'llm' as const,
        tableName: issue.tableName as string | undefined,
        queryText: issue.queryText as string | undefined,
      }));

      return {
        issues,
        summary: (parsed.summary as string) ?? '',
        score: Math.max(0, Math.min(100, Number(parsed.score) || 50)),
      };
    } catch {
      logger.warn(`Failed to parse Ollama response for ${category}`);
      return { issues: [], summary: 'Analysis completed but response could not be parsed', score: 50 };
    }
  }

  async dispose(): Promise<void> {
    // No cleanup needed for HTTP-based Ollama
  }
}
