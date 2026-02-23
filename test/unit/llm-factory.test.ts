import { describe, it, expect } from 'vitest';
import { createProvider } from '../../src/llm/factory.js';
import type { LLMConfig } from '../../src/config/types.js';

describe('LLM Factory', () => {
  it('should create Anthropic provider', () => {
    const config: LLMConfig = {
      provider: 'anthropic',
      model: 'claude-sonnet-4-20250514',
      apiKey: 'test-key',
      maxTokens: 4096,
      temperature: 0.2,
    };
    const provider = createProvider(config);
    expect(provider.name).toBe('anthropic');
  });

  it('should create OpenAI provider', () => {
    const config: LLMConfig = {
      provider: 'openai',
      model: 'gpt-4o',
      apiKey: 'test-key',
      maxTokens: 4096,
      temperature: 0.2,
    };
    const provider = createProvider(config);
    expect(provider.name).toBe('openai');
  });

  it('should create Ollama provider', () => {
    const config: LLMConfig = {
      provider: 'ollama',
      model: 'llama3',
      maxTokens: 4096,
      temperature: 0.2,
    };
    const provider = createProvider(config);
    expect(provider.name).toBe('ollama');
  });

  it('should create Claude Code provider', () => {
    const config: LLMConfig = {
      provider: 'claude-code',
      model: 'sonnet',
      maxTokens: 4096,
      temperature: 0.2,
    };
    const provider = createProvider(config);
    expect(provider.name).toBe('claude-code');
  });

  it('should throw for unknown provider', () => {
    const config: LLMConfig = {
      provider: 'unknown' as any,
      model: 'test',
      maxTokens: 4096,
      temperature: 0.2,
    };
    expect(() => createProvider(config)).toThrow('Unknown LLM provider');
  });
});
