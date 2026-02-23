import type { LLMProvider } from '../types/index.js';
import type { LLMConfig } from '../config/types.js';
import { AnthropicProvider } from './providers/anthropic.js';
import { OpenAIProvider } from './providers/openai.js';
import { OllamaProvider } from './providers/ollama.js';
import { GeminiProvider } from './providers/gemini.js';
import { ClaudeCodeProvider, isClaudeCodeAvailable } from './providers/claude-code.js';
import { LLMError } from '../utils/errors.js';

// Auto-detect provider from model name
function inferProvider(model: string): string {
  if (model.startsWith('claude') || model.startsWith('anthropic')) return 'anthropic';
  if (model.startsWith('gpt') || model.startsWith('o1') || model.startsWith('o3')) return 'openai';
  if (model.startsWith('gemini')) return 'gemini';
  if (model.startsWith('llama') || model.startsWith('mistral') || model.startsWith('codellama') || model.startsWith('deepseek')) return 'ollama';
  return 'anthropic'; // default
}

/**
 * Check if Claude Code CLI is available on this machine.
 * Exported so the CLI can use it to prompt the user.
 */
export { isClaudeCodeAvailable } from './providers/claude-code.js';

export function createProvider(config: LLMConfig): LLMProvider {
  const provider = config.provider ?? inferProvider(config.model);

  switch (provider) {
    case 'claude-code':
      return new ClaudeCodeProvider({
        model: config.model,
      });

    case 'anthropic':
      return new AnthropicProvider({
        apiKey: config.apiKey,
        model: config.model,
        maxTokens: config.maxTokens,
        temperature: config.temperature,
      });

    case 'openai':
      return new OpenAIProvider({
        apiKey: config.apiKey,
        model: config.model,
        maxTokens: config.maxTokens,
        temperature: config.temperature,
        baseUrl: config.baseUrl,
      });

    case 'ollama':
      return new OllamaProvider({
        model: config.model,
        maxTokens: config.maxTokens,
        temperature: config.temperature,
        baseUrl: config.baseUrl,
      });

    case 'gemini':
      return new GeminiProvider({
        apiKey: config.apiKey,
        model: config.model,
        maxTokens: config.maxTokens,
        temperature: config.temperature,
      });

    default:
      throw new LLMError(`Unknown LLM provider: ${provider}. Supported: claude-code, anthropic, openai, ollama, gemini`);
  }
}
