import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import type { LLMProvider, AnalysisRequest, AnalysisResponse, Issue, AnalysisCategory } from '../../types/index.js';
import { buildAnalysisPrompt, buildCompactAnalysisPrompt } from '../prompt-builder.js';
import { LLMError, RateLimitError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';

const execAsync = promisify(exec);

const MAX_PROMPT_SIZE = 30_000;
const PROCESS_TIMEOUT = 180_000; // 3 min — cold start + large prompt needs headroom on Windows

const RATE_LIMIT_PATTERNS = [
  /you've hit your limit/i,
  /rate limit/i,
  /too many requests/i,
  /usage limit/i,
  /overloaded/i,
  /capacity/i,
];

function isRateLimitText(text: string): boolean {
  return RATE_LIMIT_PATTERNS.some(p => p.test(text));
}

export async function isClaudeCodeAvailable(): Promise<boolean> {
  try {
    const { stdout } = await execAsync('claude --version', { timeout: 5_000 });
    const hasVersion = /\d+\.\d+/.test(stdout);
    if (hasVersion) logger.debug(`Claude Code detected: ${stdout.trim()}`);
    return hasVersion;
  } catch {
    return false;
  }
}

export class ClaudeCodeProvider implements LLMProvider {
  name = 'claude-code';
  private model: string;

  constructor(config: { model?: string } = {}) {
    this.model = config.model ?? 'sonnet';
  }

  async analyze(request: AnalysisRequest): Promise<AnalysisResponse> {
    // Use compact prompt for multi-category (much smaller → avoids timeouts)
    const prompt = request.allCategories
      ? buildCompactAnalysisPrompt(request.allCategories, request.files, request.context)
      : buildAnalysisPrompt(request.category, request.files, request.context);

    const safePrompt = this.truncatePrompt(prompt);

    try {
      const result = await this.callClaude(safePrompt);
      return request.allCategories
        ? this.parseMultiCategoryResponse(result, request.allCategories)
        : this.parseResponse(result, request.category);
    } catch (err) {
      if (err instanceof RateLimitError) throw err;
      if (err instanceof LLMError) throw err;
      throw new LLMError(`Claude Code error: ${(err as Error).message}`, err as Error);
    }
  }

  private async callClaude(prompt: string): Promise<string> {
    logger.debug(`Claude -p --model ${this.model} (${Math.round(prompt.length / 1000)}k chars)`);

    const fs = await import('node:fs');
    const path = await import('node:path');
    const os = await import('node:os');

    const tmpFile = path.join(os.tmpdir(), `cacode-prompt-${Date.now()}.txt`);
    fs.writeFileSync(tmpFile, prompt, 'utf-8');

    let stdout: string;
    let stderr: string;

    try {
      const cmd = `claude -p --output-format json --model ${this.model} --no-session-persistence --max-turns 1 < "${tmpFile}"`;
      const childEnv = { ...process.env };
      delete childEnv['CLAUDECODE'];

      const result = await execAsync(cmd, {
        timeout: PROCESS_TIMEOUT,
        maxBuffer: 10 * 1024 * 1024,
        env: childEnv,
      });
      stdout = result.stdout;
      stderr = result.stderr;
    } catch (err: unknown) {
      const e = err as { killed?: boolean; code?: string | number; stderr?: string; stdout?: string };

      if (e.killed) throw new LLMError('Claude Code timed out');

      if (e.code === 'ENOENT' || (e.stderr && /not recognized|not found/i.test(e.stderr))) {
        throw new LLMError('Claude Code CLI not found.');
      }

      const errText = e.stdout ?? e.stderr ?? (err as Error).message;
      if (isRateLimitText(errText)) throw new RateLimitError('Rate limit');

      throw new LLMError(`Claude Code failed: ${e.stderr ?? (err as Error).message}`);
    } finally {
      try { (await import('node:fs')).unlinkSync(tmpFile); } catch { /* ok */ }
    }

    if (stderr) logger.debug(`stderr: ${stderr.slice(0, 200)}`);
    if (!stdout || stdout.trim().length === 0) throw new LLMError('Empty output.');
    if (isRateLimitText(stdout)) throw new RateLimitError('Rate limit');

    return stdout;
  }

  private truncatePrompt(prompt: string): string {
    if (prompt.length <= MAX_PROMPT_SIZE) return prompt;

    logger.debug(`Truncating ${prompt.length} → ${MAX_PROMPT_SIZE} chars`);

    const codeStart = prompt.indexOf('=== SOURCE CODE ===');
    const responseStart = prompt.lastIndexOf('Respond with a JSON object');
    if (codeStart === -1) return prompt.slice(0, MAX_PROMPT_SIZE);

    const header = prompt.slice(0, codeStart);
    const footer = responseStart !== -1 ? '\n\n' + prompt.slice(responseStart) : '';
    const code = prompt.slice(codeStart, responseStart !== -1 ? responseStart : undefined);
    const remaining = MAX_PROMPT_SIZE - header.length - footer.length;

    if (remaining <= 200) return (header + footer).slice(0, MAX_PROMPT_SIZE);
    return header + code.slice(0, remaining) + footer;
  }

  /**
   * Parse response for multi-category prompt (all categories in one call).
   */
  private parseMultiCategoryResponse(rawOutput: string, categories: AnalysisCategory[]): AnalysisResponse {
    try {
      const claudeResp = JSON.parse(rawOutput);
      const resultText = claudeResp.result ?? claudeResp.text ?? rawOutput;

      if (claudeResp.is_error) throw new LLMError(`Error: ${resultText}`);
      if (claudeResp.total_cost_usd !== undefined) {
        logger.debug(`Cost: $${claudeResp.total_cost_usd}`);
      }

      // If result is already a parsed object with results/issues, use it directly
      if (typeof resultText === 'object' && resultText !== null) {
        if (Array.isArray(resultText.results) || Array.isArray(resultText.issues)) {
          return this.extractFromParsed(resultText, categories);
        }
      }

      const text = typeof resultText === 'string' ? resultText : JSON.stringify(resultText);
      return this.extractMultiCategory(text, categories);
    } catch (err) {
      if (err instanceof RateLimitError || err instanceof LLMError) throw err;
      logger.debug('Not JSON wrapper, trying direct multi-cat parse');
      return this.extractMultiCategory(rawOutput, categories);
    }
  }

  /**
   * Try to extract JSON from text using multiple strategies.
   */
  private extractJSON(text: string): any {
    // Strategy 1: Direct JSON parse
    try { return JSON.parse(text); } catch { /* not pure JSON */ }

    // Strategy 2: Strip markdown code fences (```json ... ``` or ``` ... ```)
    const fenceMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)```/);
    if (fenceMatch) {
      try { return JSON.parse(fenceMatch[1]!.trim()); } catch { /* bad JSON in fence */ }
    }

    // Strategy 3: Find JSON object starting with {"results" (non-greedy balanced)
    const resultsStart = text.indexOf('{"results"');
    if (resultsStart !== -1) {
      const candidate = this.extractBalancedJSON(text, resultsStart);
      if (candidate) try { return JSON.parse(candidate); } catch { /* bad */ }
    }

    // Strategy 4: Find JSON object starting with {"issues"
    const issuesStart = text.indexOf('{"issues"');
    if (issuesStart !== -1) {
      const candidate = this.extractBalancedJSON(text, issuesStart);
      if (candidate) try { return JSON.parse(candidate); } catch { /* bad */ }
    }

    // Strategy 5: Find any JSON object (first { to its matching })
    const firstBrace = text.indexOf('{');
    if (firstBrace !== -1) {
      const candidate = this.extractBalancedJSON(text, firstBrace);
      if (candidate) try { return JSON.parse(candidate); } catch { /* bad */ }
    }

    return null;
  }

  /**
   * Extract a balanced JSON object starting at position `start`.
   * Counts braces to find the matching closing brace.
   */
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
      else if (ch === '}') {
        depth--;
        if (depth === 0) return text.slice(start, i + 1);
      }
    }

    return null; // unbalanced
  }

  private extractMultiCategory(text: string, categories: AnalysisCategory[]): AnalysisResponse {
    const parsed = this.extractJSON(text);

    if (!parsed) {
      logger.warn(`Could not parse multi-category response (${text.length} chars)`);
      logger.warn(`Response preview: ${text.slice(0, 300).replace(/\n/g, '\\n')}`);
      return { issues: [], summary: '', score: 50 };
    }

    return this.extractFromParsed(parsed, categories);
  }

  private extractFromParsed(parsed: any, categories: AnalysisCategory[]): AnalysisResponse {

    // Unwrap Claude Code JSON wrapper: {"type":"result","result":"..."} or {"result":"...","is_error":false}
    if (parsed.result !== undefined && !Array.isArray(parsed.results) && (parsed.type === 'result' || parsed.is_error !== undefined)) {
      const inner = typeof parsed.result === 'string'
        ? this.extractJSON(parsed.result)
        : parsed.result;
      if (inner && typeof inner === 'object') {
        return this.extractFromParsed(inner, categories);
      }
    }

    // Multi-category format: { results: [{ category, score, issues }, ...] }
    if (Array.isArray(parsed.results)) {
      const allIssues: Issue[] = [];
      let totalScore = 0;
      let scoreCount = 0;

      for (const r of parsed.results) {
        const cat = r.category as AnalysisCategory;
        const score = Number(r.score) || 50;
        totalScore += score;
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

    // Fallback: single-category format { issues: [...] }
    if (Array.isArray(parsed.issues)) {
      const issues: Issue[] = parsed.issues.map((issue: any, idx: number) => ({
        id: issue.id ?? `llm-${idx}`,
        category: issue.category ?? 'best-practices',
        severity: issue.severity ?? 'info',
        title: issue.title ?? 'Issue',
        description: issue.description ?? '',
        suggestion: issue.suggestion ?? '',
        filePath: issue.filePath ?? '',
        startLine: issue.startLine,
        endLine: issue.endLine,
        codeSnippet: issue.codeSnippet,
        source: 'llm' as const,
      }));

      return {
        issues,
        summary: (parsed.summary as string) ?? '',
        score: Math.max(0, Math.min(100, Number(parsed.score) || 50)),
      };
    }

    return { issues: [], summary: '', score: 50 };
  }

  private parseResponse(rawOutput: string, category: string): AnalysisResponse {
    try {
      const claudeResp = JSON.parse(rawOutput);
      const resultText = claudeResp.result ?? claudeResp.text ?? rawOutput;
      if (claudeResp.is_error) throw new LLMError(`Error: ${resultText}`);

      const text = typeof resultText === 'string' ? resultText : JSON.stringify(resultText);
      return this.parseSingleCategory(text, category);
    } catch (err) {
      if (err instanceof RateLimitError || err instanceof LLMError) throw err;
      return this.parseSingleCategory(rawOutput, category);
    }
  }

  private parseSingleCategory(text: string, category: string): AnalysisResponse {
    const parsed = this.extractJSON(text);
    if (!parsed) return { issues: [], summary: '', score: 100 };

    const issues: Issue[] = (parsed.issues ?? []).map((issue: any, idx: number) => ({
      id: issue.id ?? `${category}-${idx}`,
      category,
      severity: issue.severity ?? 'info',
      title: issue.title ?? 'Issue',
      description: issue.description ?? '',
      suggestion: issue.suggestion ?? '',
      filePath: issue.filePath ?? '',
      startLine: issue.startLine,
      endLine: issue.endLine,
      codeSnippet: issue.codeSnippet,
      source: 'llm' as const,
    }));

    return {
      issues,
      summary: (parsed.summary as string) ?? '',
      score: Math.max(0, Math.min(100, Number(parsed.score) || 50)),
    };
  }

  async dispose(): Promise<void> {}
}
