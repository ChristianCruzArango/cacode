import Anthropic from '@anthropic-ai/sdk';
import type { LLMProvider, AnalysisRequest, AnalysisResponse, Issue, AnalysisCategory } from '../../types/index.js';
import { buildAnalysisPrompt, buildSplitAnalysisPrompt } from '../prompt-builder.js';
import { RateLimiter } from '../rate-limiter.js';
import { LLMError, RateLimitError } from '../../utils/errors.js';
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
    await this.rateLimiter.acquire(1);

    try {
      // Multi-category: use split prompt with cache_control for cost savings.
      // The system prompt (categories, project context, response format) is identical
      // across chunks → cached after the first call. Cache reads cost 10% of normal.
      if (request.allCategories) {
        const { system, user } = buildSplitAnalysisPrompt(
          request.allCategories, request.files, request.context,
        );

        const response = await this.client.messages.create({
          model: this.model,
          max_tokens: this.maxTokens,
          temperature: this.temperature,
          // Automatic caching: caches system prompt across calls
          cache_control: { type: 'ephemeral' },
          system: [
            {
              type: 'text' as const,
              text: system,
              cache_control: { type: 'ephemeral' as const },
            },
          ],
          messages: [
            { role: 'user', content: user },
          ],
        });

        // Log cache performance
        const usage = response.usage as Record<string, number>;
        if (usage.cache_read_input_tokens) {
          logger.debug(`Cache HIT: ${usage.cache_read_input_tokens} tokens read from cache (90% cheaper)`);
        }
        if (usage.cache_creation_input_tokens) {
          logger.debug(`Cache WRITE: ${usage.cache_creation_input_tokens} tokens written to cache`);
        }

        const content = response.content[0];
        if (content.type !== 'text') {
          throw new LLMError('Unexpected response type from Anthropic');
        }
        return this.parseMultiCategoryResponse(content.text, request.allCategories);
      }

      // Single-category: standard call without caching
      const prompt = buildAnalysisPrompt(request.category, request.files, request.context);
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: this.maxTokens,
        temperature: this.temperature,
        messages: [
          { role: 'user', content: prompt },
        ],
      });

      const content = response.content[0];
      if (content.type !== 'text') {
        throw new LLMError('Unexpected response type from Anthropic');
      }

      return this.parseResponse(content.text, request.category);
    } catch (err) {
      if (err instanceof LLMError) throw err;
      const msg = (err as Error).message ?? '';
      if (/rate.?limit|too many requests|overloaded/i.test(msg)) {
        throw new RateLimitError('Anthropic rate limit', err as Error);
      }
      throw new LLMError(`Anthropic API error: ${msg}`, err as Error);
    }
  }

  private parseMultiCategoryResponse(text: string, categories: AnalysisCategory[]): AnalysisResponse {
    try {
      const parsed = this.extractJSON(text);
      if (!parsed) return { issues: [], summary: '', score: 50 };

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

      // Fallback: single-category format
      return this.parseResponse(text, 'best-practices');
    } catch {
      logger.warn('Failed to parse multi-category Anthropic response');
      return { issues: [], summary: '', score: 50 };
    }
  }

  private parseResponse(text: string, category: string): AnalysisResponse {
    try {
      const parsed = this.extractJSON(text);
      if (!parsed) {
        logger.warn(`Could not find JSON in LLM response for ${category}`);
        return { issues: [], summary: 'No issues found', score: 100 };
      }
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

  /**
   * Robust JSON extraction from LLM text responses.
   */
  private extractJSON(text: string): any {
    try { return JSON.parse(text); } catch { /* not pure */ }

    // Strip markdown fences
    const fence = text.match(/```(?:json)?\s*\n?([\s\S]*?)```/);
    if (fence) {
      try { return JSON.parse(fence[1]!.trim()); } catch { /* bad */ }
    }

    // Find balanced JSON starting at {"results" or {"issues" or first {
    for (const key of ['"results"', '"issues"', '']) {
      const needle = key ? `{${key}` : '{';
      const idx = text.indexOf(needle);
      if (idx === -1) continue;
      const candidate = this.extractBalancedJSON(text, idx);
      if (candidate) try { return JSON.parse(candidate); } catch { /* bad */ }
    }

    return null;
  }

  private extractBalancedJSON(text: string, start: number): string | null {
    let depth = 0;
    let inString = false;
    let escape = false;
    for (let i = start; i < text.length; i++) {
      const ch = text[i];
      if (escape) { escape = false; continue; }
      if (ch === '\\' && inString) { escape = true; continue; }
      if (ch === '"' && !escape) { inString = !inString; continue; }
      if (inString) continue;
      if (ch === '{') depth++;
      else if (ch === '}') { depth--; if (depth === 0) return text.slice(start, i + 1); }
    }
    return null;
  }

  async dispose(): Promise<void> {
    // Anthropic SDK doesn't need explicit cleanup
  }
}
