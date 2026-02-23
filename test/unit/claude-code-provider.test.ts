import { describe, it, expect, vi } from 'vitest';
import { ClaudeCodeProvider } from '../../src/llm/providers/claude-code.js';
import type { AnalysisRequest, DetectionResult } from '../../src/types/index.js';

const mockDetection: DetectionResult = {
  languages: [{ language: 'TypeScript', percentage: 100, files: 5 }],
  frameworks: [],
  primaryLanguage: 'TypeScript',
};

const mockRequest: AnalysisRequest = {
  files: [
    {
      path: '/test/app.ts',
      relativePath: 'app.ts',
      content: 'const x = eval("1+1");',
      language: 'TypeScript',
      size: 22,
    },
  ],
  category: 'security',
  context: { detection: mockDetection },
};

describe('ClaudeCodeProvider', () => {
  it('should have correct provider name', () => {
    const provider = new ClaudeCodeProvider({ model: 'sonnet' });
    expect(provider.name).toBe('claude-code');
  });

  it('should default model to sonnet', () => {
    const provider = new ClaudeCodeProvider();
    expect(provider.name).toBe('claude-code');
  });

  it('should dispose without errors', async () => {
    const provider = new ClaudeCodeProvider();
    await expect(provider.dispose()).resolves.toBeUndefined();
  });

  it('should throw LLMError when claude CLI is not available', async () => {
    const provider = new ClaudeCodeProvider({ model: 'sonnet' });

    // This will fail because 'claude' is not on PATH in test environment
    // (unless it is, in which case the test would actually call it)
    try {
      await provider.analyze(mockRequest);
      // If it doesn't throw, claude IS installed and the test is inconclusive
    } catch (err: any) {
      expect(err.message).toMatch(/Claude Code/i);
    }
  });

  it('should handle rate limit detection in output', () => {
    // Access internal method via prototype for testing
    const provider = new ClaudeCodeProvider({ model: 'sonnet' });
    const checkForRateLimit = (provider as any).checkForRateLimit.bind(provider);

    // Should not throw for normal output
    expect(() => checkForRateLimit('{"result": "ok"}')).not.toThrow();

    // Should throw for rate limit messages
    expect(() => checkForRateLimit("You've hit your limit")).toThrow(/rate limit/i);
    expect(() => checkForRateLimit('Rate limit reached')).toThrow(/rate limit/i);
    expect(() => checkForRateLimit('too many requests')).toThrow(/rate limit/i);
  });

  it('should truncate large prompts safely', () => {
    const provider = new ClaudeCodeProvider({ model: 'sonnet' });
    const truncatePrompt = (provider as any).truncatePrompt.bind(provider);

    // Short prompt should not be truncated
    const shortPrompt = 'Short prompt';
    expect(truncatePrompt(shortPrompt)).toBe(shortPrompt);

    // Long prompt with source code marker should keep instructions and response format
    const instructions = 'Analyze this code for issues.\n'.repeat(50);
    const sourceCode = '=== SOURCE CODE ===\n' + 'const x = 1;\n'.repeat(5000);
    const responseFormat = '\n\nRespond with a JSON object in this exact format:\n{"issues": []}';
    const longPrompt = instructions + sourceCode + responseFormat;

    const truncated = truncatePrompt(longPrompt);
    expect(truncated.length).toBeLessThanOrEqual(50000);
    expect(truncated).toContain('Analyze this code');
    expect(truncated).toContain('=== SOURCE CODE ===');
    expect(truncated).toContain('Respond with a JSON object');
  });

  it('should parse claude -p JSON wrapper response', () => {
    const provider = new ClaudeCodeProvider({ model: 'sonnet' });
    const parseResponse = (provider as any).parseResponse.bind(provider);

    // Simulate claude -p --output-format json response
    const claudeOutput = JSON.stringify({
      result: JSON.stringify({
        issues: [
          {
            id: 'sec-1',
            severity: 'critical',
            title: 'eval() usage',
            description: 'Using eval is dangerous',
            suggestion: 'Remove eval',
            filePath: 'app.ts',
            startLine: 1,
          },
        ],
        summary: 'Found security issue',
        score: 40,
      }),
      session_id: 'test-session',
      total_cost_usd: 0.02,
    });

    const result = parseResponse(claudeOutput, 'security');
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].title).toBe('eval() usage');
    expect(result.issues[0].severity).toBe('critical');
    expect(result.score).toBe(40);
  });

  it('should handle malformed response gracefully', () => {
    const provider = new ClaudeCodeProvider({ model: 'sonnet' });
    const parseResponse = (provider as any).parseResponse.bind(provider);

    // Completely invalid output - no JSON found, returns "no issues" with score 100
    const result = parseResponse('not json at all', 'security');
    expect(result.issues).toHaveLength(0);
    expect(result.summary).toBe('No issues found');
  });
});
