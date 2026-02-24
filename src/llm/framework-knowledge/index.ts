import type { FrameworkResult } from '../../types/index.js';
import { LARAVEL_KNOWLEDGE } from './laravel.js';
import { ANGULAR_KNOWLEDGE } from './angular.js';
import { REACT_KNOWLEDGE } from './react.js';
import { DJANGO_KNOWLEDGE } from './django.js';
import { NESTJS_KNOWLEDGE } from './nestjs.js';
import { EXPRESS_KNOWLEDGE } from './express.js';

const FRAMEWORK_GUIDES: Record<string, string> = {
  'laravel': LARAVEL_KNOWLEDGE,
  'angular': ANGULAR_KNOWLEDGE,
  'react': REACT_KNOWLEDGE,
  'next.js': REACT_KNOWLEDGE,
  'django': DJANGO_KNOWLEDGE,
  'nestjs': NESTJS_KNOWLEDGE,
  'express': EXPRESS_KNOWLEDGE,
  'fastify': EXPRESS_KNOWLEDGE, // Similar Node.js backend patterns
};

/**
 * Returns concatenated framework-specific review guidelines for detected frameworks.
 * The knowledge is injected into LLM prompts so the AI reviewer applies
 * framework-specific best practices instead of generic advice.
 */
export function getFrameworkKnowledge(frameworks: FrameworkResult[]): string {
  const parts: string[] = [];
  const seen = new Set<string>();

  for (const fw of frameworks) {
    const key = fw.name.toLowerCase();
    const guide = FRAMEWORK_GUIDES[key];
    if (guide && !seen.has(guide)) {
      seen.add(guide);
      parts.push(guide);
    }
  }

  return parts.join('\n\n');
}
