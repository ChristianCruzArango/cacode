import Anthropic from '@anthropic-ai/sdk';
import type { LLMProvider, AnalysisRequest, AnalysisResponse, Issue } from '../../types/index.js';
import { buildAnalysisPrompt } from '../prompt-builder.js';
import { RateLimiter } from '../rate-limiter.js';
import { LLMError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';

export class AnthropicProvider implements LLMProvider {
  name = 'anthropic';
  private client: Anthropic;
  private model: string;
  private maxTokens: number;
  private temperature: number;
  private rateLimiter: RateLimiter;

  constructor(config: { apiKey?: string; model: string; maxTokens: number; temperature: number }) {
    this.client = new Anthropic({
      apiKey: config.apiKey,
    });
    this.model = config.model;
    this.maxTokens = config.maxTokens;
    this.temperature = config.temperature;
    this.rateLimiter = new RateLimiter(40000); // ~40k tokens/min for Claude
  }

  async analyze(request: AnalysisRequest): Promise<AnalysisResponse> {
    const prompt = buildAnalysisPrompt(request.category, request.files, request.context);

    await this.rateLimiter.acquire(1);

    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: this.maxTokens,
        temperature: this.temperature,
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
      });

      const content = response.content[0];
      if (content.type !== 'text') {
        throw new LLMError('Unexpected response type from Anthropic');
      }

      return this.parseResponse(content.text, request.category);
    } catch (err) {
      if (err instanceof LLMError) throw err;
      throw new LLMError(`Anthropic API error: ${(err as Error).message}`, err as Error);
    }
  }

  private parseResponse(text: string, category: string): AnalysisResponse {
    try {
      // Try to extract JSON from the response
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        logger.warn(`Could not find JSON in LLM response for ${category}`);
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
      logger.warn(`Failed to parse LLM response for ${category}`);
      return { issues: [], summary: 'Analysis completed but response could not be parsed', score: 50 };
    }
  }

  async dispose(): Promise<void> {
    // Anthropic SDK doesn't need explicit cleanup
  }
}
