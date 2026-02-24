import { GoogleGenerativeAI } from '@google/generative-ai';
import type { LLMProvider, AnalysisRequest, AnalysisResponse, Issue, AnalysisCategory } from '../../types/index.js';
import { buildAnalysisPrompt, buildFullAnalysisPrompt } from '../prompt-builder.js';
import { RateLimiter } from '../rate-limiter.js';
import { LLMError, RateLimitError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';

export class GeminiProvider implements LLMProvider {
  name = 'gemini';
  private genAI: GoogleGenerativeAI;
  private model: string;
  private temperature: number;
  private maxTokens: number;
  private rateLimiter: RateLimiter;

  constructor(config: { apiKey?: string; model: string; maxTokens: number; temperature: number }) {
    if (!config.apiKey) {
      throw new LLMError('Gemini API key is required. Set GEMINI_API_KEY in your environment.');
    }
    this.genAI = new GoogleGenerativeAI(config.apiKey);
    this.model = config.model || 'gemini-pro';
    this.temperature = config.temperature;
    this.maxTokens = config.maxTokens;
    this.rateLimiter = new RateLimiter(30000);
  }

  async analyze(request: AnalysisRequest): Promise<AnalysisResponse> {
    const prompt = request.allCategories
      ? buildFullAnalysisPrompt(request.allCategories, request.files, request.context)
      : buildAnalysisPrompt(request.category, request.files, request.context);

    await this.rateLimiter.acquire(1);

    try {
      const model = this.genAI.getGenerativeModel({
        model: this.model,
        generationConfig: {
          temperature: this.temperature,
          maxOutputTokens: this.maxTokens,
        },
      });

      const result = await model.generateContent(prompt);
      const response = result.response;
      const text = response.text();

      if (!text) {
        throw new LLMError('Empty response from Gemini');
      }

      return request.allCategories
        ? this.parseMultiCategoryResponse(text, request.allCategories)
        : this.parseResponse(text, request.category);
    } catch (err) {
      if (err instanceof LLMError) throw err;
      const msg = (err as Error).message ?? '';
      if (/rate.?limit|too many requests|429|quota/i.test(msg)) {
        throw new RateLimitError('Gemini rate limit', err as Error);
      }
      throw new LLMError(`Gemini API error: ${msg}`, err as Error);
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
      logger.warn('Failed to parse multi-category Gemini response');
      return { issues: [], summary: '', score: 50 };
    }
  }

  private parseResponse(text: string, category: string): AnalysisResponse {
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        logger.warn(`Could not find JSON in Gemini response for ${category}`);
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
      logger.warn(`Failed to parse Gemini response for ${category}`);
      return { issues: [], summary: 'Analysis completed but response could not be parsed', score: 50 };
    }
  }

  async dispose(): Promise<void> {
    // Gemini SDK doesn't need explicit cleanup
  }
}
