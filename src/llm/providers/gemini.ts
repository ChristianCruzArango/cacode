import { GoogleGenerativeAI } from '@google/generative-ai';
import type { LLMProvider, AnalysisRequest, AnalysisResponse, Issue } from '../../types/index.js';
import { buildAnalysisPrompt } from '../prompt-builder.js';
import { RateLimiter } from '../rate-limiter.js';
import { LLMError } from '../../utils/errors.js';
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
    const prompt = buildAnalysisPrompt(request.category, request.files, request.context);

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

      return this.parseResponse(text, request.category);
    } catch (err) {
      if (err instanceof LLMError) throw err;
      throw new LLMError(`Gemini API error: ${(err as Error).message}`, err as Error);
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
