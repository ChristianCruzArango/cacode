import type { AnalysisCategory } from '../../types/index.js';

export const CATEGORY: AnalysisCategory = 'best-practices';

export const DESCRIPTION = 'Analyzes code for adherence to best practices, naming conventions, DRY principles, and code quality patterns.';

// Static rules that can be checked without LLM
export interface StaticRule {
  id: string;
  pattern: RegExp;
  title: string;
  description: string;
  suggestion: string;
  severity: 'critical' | 'warning' | 'info';
  languages: string[];
}

export const STATIC_RULES: StaticRule[] = [
  // ─── JavaScript / TypeScript ───
  {
    id: 'bp-console-log',
    pattern: /console\.(log|debug|info)\(/,
    title: 'Console log statement found',
    description: 'Console statements should not be left in production code. Use a proper logging library instead.',
    suggestion: 'Replace with a logging library like winston, pino, or remove the console statement.',
    severity: 'warning',
    languages: ['TypeScript', 'JavaScript'],
  },
  {
    id: 'bp-any-type',
    pattern: /:\s*any\b/,
    title: 'Use of `any` type',
    description: 'Using `any` defeats TypeScript type checking. Use a specific type or `unknown` instead.',
    suggestion: 'Replace `any` with a specific type, `unknown`, or a generic type parameter.',
    severity: 'warning',
    languages: ['TypeScript'],
  },
  {
    id: 'bp-empty-catch',
    pattern: /catch\s*\([^)]*\)\s*\{\s*\}/,
    title: 'Empty catch block',
    description: 'Empty catch blocks silently swallow errors. At minimum, log the error.',
    suggestion: 'Add error logging: catch (err) { logger.error(err); } or re-throw the error.',
    severity: 'warning',
    languages: ['TypeScript', 'JavaScript', 'Java'],
  },
  {
    id: 'bp-var-declaration',
    pattern: /\bvar\s+\w/,
    title: 'Use of `var` keyword',
    description: 'Use `const` or `let` instead of `var` for proper block scoping.',
    suggestion: 'Replace `var` with `const` (if not reassigned) or `let` (if reassigned).',
    severity: 'warning',
    languages: ['TypeScript', 'JavaScript'],
  },
  // ─── Python ───
  {
    id: 'bp-python-print',
    pattern: /\bprint\s*\(/,
    title: 'print() statement found',
    description: 'print() statements should not be in production code. Use the logging module instead.',
    suggestion: "Replace with: import logging; logger = logging.getLogger(__name__); logger.info('message')",
    severity: 'warning',
    languages: ['Python'],
  },
  {
    id: 'bp-python-bare-except',
    pattern: /except\s*:/,
    title: 'Bare except clause',
    description: 'Catching all exceptions with bare `except:` hides bugs. Catch specific exceptions.',
    suggestion: 'Use except Exception as e: or catch specific exceptions like except ValueError as e:',
    severity: 'warning',
    languages: ['Python'],
  },
  {
    id: 'bp-python-pass-except',
    pattern: /except.*:\s*\n\s*pass/,
    title: 'Exception silenced with pass',
    description: 'Silencing exceptions with `pass` hides errors. At least log the exception.',
    suggestion: 'Replace `pass` with logging: except Exception as e: logger.error(f"Error: {e}")',
    severity: 'warning',
    languages: ['Python'],
  },
  {
    id: 'bp-python-star-import',
    pattern: /from\s+\S+\s+import\s+\*/,
    title: 'Wildcard import (from x import *)',
    description: 'Wildcard imports pollute the namespace and make it unclear where names come from.',
    suggestion: 'Import specific names: from module import ClassName, function_name',
    severity: 'warning',
    languages: ['Python'],
  },
  {
    id: 'bp-python-mutable-default',
    pattern: /def\s+\w+\s*\([^)]*(?:=\s*\[\]|=\s*\{\}|=\s*set\(\))/,
    title: 'Mutable default argument',
    description: 'Mutable default arguments (list, dict, set) are shared between calls, causing subtle bugs.',
    suggestion: 'Use None as default and create inside function: def func(items=None): items = items or []',
    severity: 'critical',
    languages: ['Python'],
  },
  {
    id: 'bp-python-global',
    pattern: /\bglobal\s+\w/,
    title: 'Use of global keyword',
    description: 'Global variables make code hard to test and reason about. Pass values as parameters instead.',
    suggestion: 'Refactor to pass the value as a function parameter or use a class attribute.',
    severity: 'warning',
    languages: ['Python'],
  },
  // ─── Django ───
  {
    id: 'bp-django-debug-true',
    pattern: /DEBUG\s*=\s*True/,
    title: 'DEBUG = True in settings',
    description: 'DEBUG should never be True in production. It exposes detailed error pages and sensitive info.',
    suggestion: "Use environment variable: DEBUG = os.environ.get('DEBUG', 'False') == 'True'",
    severity: 'critical',
    languages: ['Python'],
  },
  {
    id: 'bp-django-secret-key-hardcoded',
    pattern: /SECRET_KEY\s*=\s*['"][^'"]{8,}['"]/,
    title: 'Hardcoded SECRET_KEY',
    description: 'Django SECRET_KEY should not be hardcoded. Use environment variables.',
    suggestion: "Use: SECRET_KEY = os.environ.get('SECRET_KEY') or use django-environ.",
    severity: 'critical',
    languages: ['Python'],
  },
  {
    id: 'bp-django-allowed-hosts-star',
    pattern: /ALLOWED_HOSTS\s*=\s*\[\s*['"]?\*['"]?\s*\]/,
    title: "ALLOWED_HOSTS = ['*']",
    description: 'Allowing all hosts makes the app vulnerable to HTTP Host header attacks.',
    suggestion: "Set specific hosts: ALLOWED_HOSTS = ['yourdomain.com', 'www.yourdomain.com']",
    severity: 'critical',
    languages: ['Python'],
  },
  // ─── General ───
  {
    id: 'bp-todo-comment',
    pattern: /(?:\/\/|#)\s*(TODO|FIXME|HACK|XXX)/i,
    title: 'TODO/FIXME comment found',
    description: 'Outstanding TODO or FIXME comment indicates incomplete work.',
    suggestion: 'Address the TODO item or create a ticket/issue to track it.',
    severity: 'info',
    languages: ['TypeScript', 'JavaScript', 'Python', 'Go', 'Rust', 'Java'],
  },
  {
    id: 'bp-magic-number',
    pattern: /(?<![.\w])(?:if|return|===?|!==?|[<>]=?)\s*\d{2,}/,
    title: 'Magic number detected',
    description: 'Magic numbers reduce readability. Extract to a named constant.',
    suggestion: 'Create a named constant: MAX_RETRIES = 3, TIMEOUT_MS = 5000, etc.',
    severity: 'info',
    languages: ['TypeScript', 'JavaScript', 'Python', 'Go', 'Java'],
  },
];
