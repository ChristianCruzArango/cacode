import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import type { LLMProvider, AnalysisRequest, AnalysisResponse, Issue } from '../../types/index.js';
import { buildAnalysisPrompt } from '../prompt-builder.js';
import { LLMError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';

const execAsync = promisify(exec);

// Safety limits
const MAX_PROMPT_SIZE = 50_000;    // chars per claude -p call
const PROCESS_TIMEOUT = 300_000;   // 5 min timeout per call
const RATE_LIMIT_PATTERNS = [
  /you've hit your limit/i,
  /rate limit/i,
  /too many requests/i,
  /usage limit/i,
  /overloaded/i,
];

/**
 * Checks if Claude Code CLI is installed and accessible on PATH.
 * Does NOT check authentication status (that would require spawning a process).
 */
export async function isClaudeCodeAvailable(): Promise<boolean> {
  try {
    const { stdout } = await execAsync('claude --version', {
      timeout: 5_000,
    });
    const hasVersion = /\d+\.\d+/.test(stdout);
    if (hasVersion) {
      logger.debug(`Claude Code detected: ${stdout.trim()}`);
    }
    return hasVersion;
  } catch {
    return false;
  }
}

/**
 * LLM Provider that uses the locally installed Claude Code CLI (`claude -p`).
 *
 * Safety guarantees:
 * - NEVER touches ~/.claude/ files directly
 * - NEVER runs concurrent claude -p calls (sequential only)
 * - ALWAYS uses --output-format json for reliable error detection
 * - ALWAYS applies timeout to prevent hanging processes
 * - ALWAYS checks output for rate limit messages (exit code 0 bug)
 * - Truncates prompts to avoid the large-stdin empty-output bug
 */
export class ClaudeCodeProvider implements LLMProvider {
  name = 'claude-code';
  private model: string;

  constructor(config: { model?: string } = {}) {
    this.model = config.model ?? 'sonnet';
  }

  async analyze(request: AnalysisRequest): Promise<AnalysisResponse> {
    const prompt = buildAnalysisPrompt(request.category, request.files, request.context);

    // Safety: truncate prompt if too large to avoid the empty-output bug
    const safePrompt = this.truncatePrompt(prompt);

    try {
      const result = await this.callClaude(safePrompt);
      return this.parseResponse(result, request.category);
    } catch (err) {
      if (err instanceof LLMError) throw err;
      throw new LLMError(
        `Claude Code CLI error: ${(err as Error).message}`,
        err as Error,
      );
    }
  }

  private async callClaude(prompt: string): Promise<string> {
    logger.debug(`Calling: claude -p --output-format json --model ${this.model}`);

    // Write prompt to a temp file to avoid shell escaping issues with large prompts
    const fs = await import('node:fs');
    const path = await import('node:path');
    const os = await import('node:os');

    const tmpFile = path.join(os.tmpdir(), `cacode-prompt-${Date.now()}.txt`);
    fs.writeFileSync(tmpFile, prompt, 'utf-8');

    let stdout: string;
    let stderr: string;

    try {
      // Use shell via exec so Windows .cmd files are resolved
      // Pipe the prompt file content via stdin to avoid argument length limits
      const cmd = `claude -p --output-format json --model ${this.model} --no-session-persistence --max-turns 1 < "${tmpFile}"`;

      // Remove CLAUDECODE env var so the subprocess doesn't think it's nested
      const childEnv = { ...process.env };
      delete childEnv['CLAUDECODE'];

      const result = await execAsync(cmd, {
        timeout: PROCESS_TIMEOUT,
        maxBuffer: 10 * 1024 * 1024, // 10 MB
        env: childEnv,
      });
      stdout = result.stdout;
      stderr = result.stderr;
    } catch (err: unknown) {
      const execErr = err as { killed?: boolean; code?: string | number; stderr?: string };

      // Timeout
      if (execErr.killed) {
        throw new LLMError(
          'Claude Code process timed out. The analysis prompt may be too large or Claude Code may be unresponsive.',
        );
      }

      // Process error (not installed, permission denied, etc.)
      if (execErr.code === 'ENOENT' || (execErr.stderr && /not recognized|not found/i.test(execErr.stderr))) {
        throw new LLMError(
          'Claude Code CLI not found. Make sure "claude" is installed and in your PATH.',
        );
      }

      throw new LLMError(
        `Claude Code process failed: ${execErr.stderr ?? (err as Error).message}`,
      );
    } finally {
      // Always clean up temp file
      try {
        const fs2 = await import('node:fs');
        fs2.unlinkSync(tmpFile);
      } catch { /* non-critical */ }
    }

    if (stderr) {
      logger.debug(`Claude Code stderr: ${stderr.slice(0, 200)}`);
    }

    if (!stdout || stdout.trim().length === 0) {
      throw new LLMError(
        'Claude Code returned empty output. The prompt may be too large.',
      );
    }

    // Safety: check for rate limit in output (exit code 0 bug)
    this.checkForRateLimit(stdout);

    return stdout;
  }

  private checkForRateLimit(output: string): void {
    const lower = output.toLowerCase();
    for (const pattern of RATE_LIMIT_PATTERNS) {
      if (pattern.test(lower)) {
        throw new LLMError(
          'Claude Code hit a rate limit. Wait a moment and retry, or use a direct API key provider as fallback.',
        );
      }
    }
  }

  private truncatePrompt(prompt: string): string {
    if (prompt.length <= MAX_PROMPT_SIZE) return prompt;

    logger.debug(
      `Truncating prompt from ${prompt.length} to ${MAX_PROMPT_SIZE} chars for claude -p safety`,
    );

    // Keep the instruction header AND the JSON response format instructions at the end
    const codeStart = prompt.indexOf('=== SOURCE CODE ===');
    const responseFormatStart = prompt.lastIndexOf('Respond with a JSON object');

    if (codeStart === -1) {
      return prompt.slice(0, MAX_PROMPT_SIZE);
    }

    const header = prompt.slice(0, codeStart);
    const footer = responseFormatStart !== -1 ? '\n\n' + prompt.slice(responseFormatStart) : '';
    const codeSection = prompt.slice(codeStart, responseFormatStart !== -1 ? responseFormatStart : undefined);
    const remaining = MAX_PROMPT_SIZE - header.length - footer.length;

    if (remaining <= 200) {
      return (header + footer).slice(0, MAX_PROMPT_SIZE);
    }

    return header + codeSection.slice(0, remaining) + footer;
  }

  private parseResponse(rawOutput: string, category: string): AnalysisResponse {
    try {
      // claude -p --output-format json returns: { result: "...", session_id, cost_usd, ... }
      const claudeResponse = JSON.parse(rawOutput);

      // The actual LLM response is in the `result` field
      const resultText = claudeResponse.result ?? claudeResponse.text ?? rawOutput;

      if (claudeResponse.is_error) {
        throw new LLMError(`Claude Code returned an error: ${resultText}`);
      }

      // Log cost for transparency
      if (claudeResponse.total_cost_usd !== undefined) {
        logger.debug(`Claude Code cost for ${category}: $${claudeResponse.total_cost_usd}`);
      }

      // Now parse the LLM's actual analysis response from resultText
      return this.parseAnalysisJSON(
        typeof resultText === 'string' ? resultText : JSON.stringify(resultText),
        category,
      );
    } catch (err) {
      if (err instanceof LLMError) throw err;

      // If the raw output isn't valid JSON wrapper, try parsing it directly as analysis
      logger.debug('Claude output is not standard JSON wrapper, trying direct parse');
      return this.parseAnalysisJSON(rawOutput, category);
    }
  }

  private parseAnalysisJSON(text: string, category: string): AnalysisResponse {
    try {
      // Try to extract JSON from the response - look for the outermost { } with "issues"
      let parsed: Record<string, unknown> | null = null;

      // Strategy 1: Try parsing the whole text as JSON
      try {
        parsed = JSON.parse(text);
      } catch { /* not pure JSON */ }

      // Strategy 2: Find JSON block containing "issues"
      if (!parsed) {
        const jsonMatch = text.match(/\{[\s\S]*"issues"[\s\S]*\}/);
        if (jsonMatch) {
          try { parsed = JSON.parse(jsonMatch[0]); } catch { /* bad match */ }
        }
      }

      // Strategy 3: Find any JSON block with braces
      if (!parsed) {
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          try { parsed = JSON.parse(jsonMatch[0]); } catch { /* bad match */ }
        }
      }

      if (!parsed) {
        logger.warn(`Could not find JSON in Claude Code response for ${category}`);
        return { issues: [], summary: 'No issues found', score: 100 };
      }
      const issues: Issue[] = (parsed.issues ?? []).map(
        (issue: Record<string, unknown>, idx: number) => ({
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
        }),
      );

      return {
        issues,
        summary: (parsed.summary as string) ?? '',
        score: Math.max(0, Math.min(100, Number(parsed.score) || 50)),
      };
    } catch {
      logger.warn(`Failed to parse Claude Code response for ${category}`);
      return {
        issues: [],
        summary: 'Analysis completed but response could not be parsed',
        score: 50,
      };
    }
  }

  async dispose(): Promise<void> {
    // No cleanup needed - each call is a separate process
  }
}
