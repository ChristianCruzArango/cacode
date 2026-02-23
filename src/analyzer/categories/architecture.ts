import type { AnalysisCategory } from '../../types/index.js';
import type { StaticRule } from './best-practices.js';

export const CATEGORY: AnalysisCategory = 'architecture';

export const DESCRIPTION = 'Analyzes code for architectural patterns, separation of concerns, and design quality.';

export const STATIC_RULES: StaticRule[] = [
  // ─── JavaScript / TypeScript ───
  {
    id: 'arch-circular-import',
    pattern: /(?:import|require)\s*.*from\s*['"]\.\.\//,
    title: 'Relative parent import detected',
    description: 'Excessive relative parent imports may indicate circular dependencies or poor module structure.',
    suggestion: 'Use path aliases (e.g., @/utils/helper) or restructure modules to avoid deep parent references.',
    severity: 'info',
    languages: ['TypeScript', 'JavaScript'],
  },
  {
    id: 'arch-god-function',
    pattern: /(?:function|const\s+\w+\s*=\s*(?:async\s+)?\([^)]*\)\s*(?::\s*\w+)?\s*=>)\s*\{/,
    title: 'Potentially large function',
    description: 'Very large functions may be doing too much. Consider splitting into smaller, focused functions.',
    suggestion: 'Extract logical blocks into separate helper functions. Each function should have a single responsibility.',
    severity: 'info',
    languages: ['TypeScript', 'JavaScript'],
  },
  {
    id: 'arch-mixed-concerns',
    pattern: /(?:fetch|axios|http)\s*\(.*\)[\s\S]*(?:document\.|getElementById|querySelector)/,
    title: 'Mixed API and DOM concerns',
    description: 'API calls and DOM manipulation in the same function violates separation of concerns.',
    suggestion: 'Separate API calls into a service/api layer and DOM manipulation into a view/component layer.',
    severity: 'warning',
    languages: ['TypeScript', 'JavaScript'],
  },
  {
    id: 'arch-env-direct',
    pattern: /process\.env\.\w+/,
    title: 'Direct process.env access',
    description: 'Direct process.env access scattered throughout code. Centralize environment config in a config module.',
    suggestion: 'Create a centralized config.ts that reads all env vars and exports typed constants.',
    severity: 'info',
    languages: ['TypeScript', 'JavaScript'],
  },
  // ─── Python / Django ───
  {
    id: 'arch-python-circular',
    pattern: /(?:from\s+\.\.\s+import|from\s+\.[\w.]+\s+import).*(?:#.*circular|#.*avoid)/i,
    title: 'Circular import indication',
    description: 'Comments about circular imports suggest an architectural coupling problem.',
    suggestion: 'Refactor to use dependency injection, move shared types to a separate module, or use lazy imports.',
    severity: 'warning',
    languages: ['Python'],
  },
  {
    id: 'arch-django-fat-view',
    pattern: /(?:class\s+\w+(?:View|ViewSet|APIView)[\s\S]{2000,})/,
    title: 'Fat view/viewset detected',
    description: 'Very large view classes should move business logic to services/managers.',
    suggestion: 'Extract business logic into a services.py module: class UserService with methods the view calls.',
    severity: 'warning',
    languages: ['Python'],
  },
  {
    id: 'arch-django-logic-in-serializer',
    pattern: /class\s+\w+Serializer[\s\S]*?def\s+(?:create|update)\s*\([\s\S]{500,}/,
    title: 'Business logic in serializer',
    description: 'Serializers should handle validation and serialization, not complex business logic.',
    suggestion: 'Move create/update logic to a service layer or model manager, call it from the serializer.',
    severity: 'info',
    languages: ['Python'],
  },
  {
    id: 'arch-python-god-class',
    pattern: /class\s+\w+[\s\S]*?(?:def\s+\w+\s*\(self){15,}/,
    title: 'God class with too many methods',
    description: 'Classes with many methods likely violate Single Responsibility Principle.',
    suggestion: 'Split into smaller classes using composition. Group related methods into separate classes.',
    severity: 'warning',
    languages: ['Python'],
  },
  {
    id: 'arch-django-import-settings',
    pattern: /from\s+django\.conf\s+import\s+settings/,
    title: 'Direct Django settings import',
    description: 'Accessing django.settings directly throughout code creates tight coupling.',
    suggestion: 'Pass configuration as parameters or use a centralized config helper for non-Django settings.',
    severity: 'info',
    languages: ['Python'],
  },
];
