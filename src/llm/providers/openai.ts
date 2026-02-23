import OpenAI from 'openai';
import type { LLMProvider, AnalysisRequest, AnalysisResponse, Issue } from '../../types/index.js';
import { buildAnalysisPrompt } from '../prompt-builder.js';
import { RateLimiter } from '../rate-limiter.js';
import { LLMError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';

export class OpenAIProvider implements LLMProvider {
  name = 'openai';
  private client: OpenAI;
  private model: string;
  private maxTokens: number;
  private temperature: number;
  private rateLimiter: RateLimiter;

  constructor(config: { apiKey?: string; model: string; maxTokens: number; temperature: number; baseUrl?: string }) {
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseUrl,
    });
    this.model = config.model || 'gpt-4o';
    this.maxTokens = config.maxTokens;
    this.temperature = config.temperature;
    this.rateLimiter = new RateLimiter(30000);
  }

  async analyze(request: AnalysisRequest): Promise<AnalysisResponse> {
    const prompt = buildAnalysisPrompt(request.category, request.files, request.context);

    await this.rateLimiter.acquire(1);

    try {
      const response = await this.client.chat.completions.create({
        model: this.model,
        max_tokens: this.maxTokens,
        temperature: this.temperature,
        messages: [
          {
            role: 'system',
            content: 'You are a senior code reviewer. Always respond with valid JSON only.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new LLMError('Empty response from OpenAI');
      }

      return this.parseResponse(content, request.category);
    } catch (err) {
      if (err instanceof LLMError) throw err;
      throw new LLMError(`OpenAI API error: ${(err as Error).message}`, err as Error);
    }
  }

  private parseResponse(text: string, category: string): AnalysisResponse {
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        logger.warn(`Could not find JSON in OpenAI response for ${category}`);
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
      logger.warn(`Failed to parse OpenAI response for ${category}`);
      return { issues: [], summary: 'Analysis completed but response could not be parsed', score: 50 };
    }
  }

  async dispose(): Promise<void> {
    // OpenAI SDK doesn't need explicit cleanup
  }
}
