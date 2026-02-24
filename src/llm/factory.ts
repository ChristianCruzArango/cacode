import type { LLMProvider, LLMProviderName } from '../types/index.js';
import type { LLMConfig } from '../config/types.js';
import { AnthropicProvider } from './providers/anthropic.js';
import { OpenAIProvider } from './providers/openai.js';
import { OllamaProvider } from './providers/ollama.js';
import { GeminiProvider } from './providers/gemini.js';
import { ClaudeCodeProvider, isClaudeCodeAvailable } from './providers/claude-code.js';
import { LLMError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

// Auto-detect provider from model name
function inferProvider(model: string): string {
  // OpenRouter-style models use "org/model" format (e.g. "anthropic/claude-sonnet-4", "meta-llama/llama-3")
  if (model.includes('/')) return 'openrouter';
  if (model.startsWith('claude') || model.startsWith('anthropic')) return 'anthropic';
  if (model.startsWith('gpt') || model.startsWith('o1') || model.startsWith('o3')) return 'openai';
  if (model.startsWith('gemini')) return 'gemini';
  if (model.startsWith('llama') || model.startsWith('mistral') || model.startsWith('codellama') || model.startsWith('deepseek')) return 'ollama';
  return 'anthropic'; // default
}

/**
 * Detect which API keys are available in the environment.
 * Returns the best provider to use based on available keys.
 */
export function detectAvailableProvider(): { provider: LLMProviderName; apiKey: string; model: string } | null {
  const anthropicKey = process.env['ANTHROPIC_API_KEY'];
  if (anthropicKey) {
    return { provider: 'anthropic', apiKey: anthropicKey, model: 'claude-sonnet-4-20250514' };
  }
  const openaiKey = process.env['OPENAI_API_KEY'];
  if (openaiKey) {
    return { provider: 'openai', apiKey: openaiKey, model: 'gpt-4o' };
  }
  const geminiKey = process.env['GEMINI_API_KEY'];
  if (geminiKey) {
    return { provider: 'gemini', apiKey: geminiKey, model: 'gemini-2.0-flash' };
  }
  const openrouterKey = process.env['OPENROUTER_API_KEY'];
  if (openrouterKey) {
    // Detect misplaced keys: sk-proj- and sk- without sk-or- are OpenAI keys
    if (!openrouterKey.startsWith('sk-or-') && (openrouterKey.startsWith('sk-proj-') || openrouterKey.startsWith('sk-'))) {
      logger.warn('OPENROUTER_API_KEY parece ser una clave de OpenAI. Usando como OpenAI provider.');
      return { provider: 'openai', apiKey: openrouterKey, model: 'gpt-4o' };
    }
    return { provider: 'openrouter', apiKey: openrouterKey, model: 'anthropic/claude-sonnet-4' };
  }
  return null;
}

/**
 * Check if Claude Code CLI is available on this machine.
 * Exported so the CLI can use it to prompt the user.
 */
export { isClaudeCodeAvailable } from './providers/claude-code.js';

export function createProvider(config: LLMConfig): LLMProvider {
  let provider = config.provider ?? inferProvider(config.model);

  // Auto-upgrade: if claude-code was selected but an API key is available,
  // use the API directly (much more reliable than CLI subprocess).
  if (provider === 'claude-code') {
    const available = detectAvailableProvider();
    if (available) {
      logger.info(`Auto-upgrade: usando ${available.provider} API en vez de Claude Code CLI (más estable y rápido).`);
      return createProvider({
        ...config,
        provider: available.provider,
        apiKey: available.apiKey,
        model: available.model,
      });
    }
  }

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

    case 'openrouter': {
      // Detect common mistake: OpenAI key in OPENROUTER_API_KEY
      if (config.apiKey && (config.apiKey.startsWith('sk-proj-') || config.apiKey.startsWith('sk-'))) {
        if (!config.apiKey.startsWith('sk-or-')) {
          logger.warn(
            'Tu OPENROUTER_API_KEY parece ser una clave de OpenAI (empieza con "sk-proj-" o "sk-"), no de OpenRouter (debe empezar con "sk-or-").',
          );
          logger.warn('Opciones: 1) Mueve la clave a OPENAI_API_KEY  2) Obtén una clave en https://openrouter.ai');
        }
      }
      return new OpenAIProvider({
        apiKey: config.apiKey,
        model: config.model || 'anthropic/claude-sonnet-4',
        maxTokens: config.maxTokens,
        temperature: config.temperature,
        baseUrl: 'https://openrouter.ai/api/v1',
      });
    }

    case 'openai-compatible':
      if (!config.baseUrl) {
        throw new LLMError(
          'Provider "openai-compatible" requires a baseUrl. Set it in .cacode.yml under llm.baseUrl',
        );
      }
      return new OpenAIProvider({
        apiKey: config.apiKey,
        model: config.model,
        maxTokens: config.maxTokens,
        temperature: config.temperature,
        baseUrl: config.baseUrl,
      });

    default:
      throw new LLMError(`Unknown LLM provider: ${provider}. Supported: claude-code, anthropic, openai, ollama, gemini, openrouter, openai-compatible`);
  }
}
