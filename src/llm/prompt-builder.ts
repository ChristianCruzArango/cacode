import type { AnalysisCategory, DetectionResult, ProjectFile, DatabaseSchema, MCPToolResult, SkillContext } from '../types/index.js';
import { getFrameworkKnowledge } from './framework-knowledge/index.js';

const LANGUAGE_INSTRUCTIONS: Record<string, string> = {
  es: 'IMPORTANTE: Escribe TODOS los campos del JSON (title, description, suggestion, summary) en ESPAÑOL.',
  en: '',
};

function getLanguageInstruction(lang?: string): string {
  if (!lang || lang === 'en') return '';
  return LANGUAGE_INSTRUCTIONS[lang] ?? `IMPORTANT: Write ALL JSON fields (title, description, suggestion, summary) in the language: ${lang}.`;
}

const CATEGORY_PROMPTS: Record<AnalysisCategory, string> = {
  'best-practices': `Analyze the following code for best practices violations.
Focus on:
- Naming conventions and code style consistency
- DRY principle violations (duplicated code)
- SOLID principles adherence
- Error handling patterns
- Code complexity and readability
- Proper use of language features and idioms
- Documentation gaps for complex logic
- Magic numbers and hardcoded values`,

  'performance': `Analyze the following code for performance issues.
Focus on:
- Unnecessary re-renders or computations
- Memory leaks (unclosed resources, event listener cleanup)
- Inefficient algorithms (O(n^2) when O(n) is possible)
- Unnecessary synchronous operations that could be async
- Large bundle size contributors
- Missing caching opportunities
- Inefficient data structures
- N+1 query patterns`,

  'security': `Analyze the following code for security vulnerabilities.
Focus on:
- SQL injection vectors
- XSS (Cross-Site Scripting) vulnerabilities
- CSRF protection gaps
- Insecure authentication/authorization patterns
- Hardcoded secrets, API keys, or credentials
- Insecure data transmission
- Path traversal vulnerabilities
- Improper input validation/sanitization
- Insecure deserialization
- Missing rate limiting on sensitive endpoints`,

  'rendering': `Analyze the following code for UI/rendering optimization issues.
Focus on:
- Unnecessary re-renders in React/Vue/Svelte components
- Missing memoization (useMemo, useCallback, React.memo)
- Large component trees without code splitting
- Missing lazy loading for heavy components
- Inefficient CSS selectors
- Layout thrashing (forced reflows)
- Missing virtual scrolling for large lists
- Unoptimized images and assets`,

  'architecture': `Analyze the following code for architectural issues.
Focus on:
- Separation of concerns violations
- Circular dependencies
- God objects/functions (doing too much)
- Missing abstraction layers
- Tight coupling between modules
- Inconsistent patterns across the codebase
- Missing dependency injection
- Improper layer boundaries (e.g., UI logic in data layer)`,

  'database': `Analyze the following code for database-related issues.
Focus on:
- N+1 query patterns
- Missing database indexes for frequent queries
- Unoptimized queries (SELECT *, missing WHERE, missing LIMIT)
- SQL injection risks
- Missing transactions for multi-table operations
- Improper connection handling (connection leaks)
- Missing data validation before DB operations
- Denormalization issues
- Missing foreign key constraints
- Sensitive data stored without encryption`,
};

/**
 * Compact category descriptions for Claude Code CLI (smaller prompt = faster + no timeout).
 */
const COMPACT_CATEGORY_PROMPTS: Record<AnalysisCategory, string> = {
  'best-practices': 'Naming, DRY, SOLID, error handling, complexity, magic numbers',
  'performance': 'Memory leaks, O(n²), unnecessary re-renders, N+1, missing caching, sync ops',
  'security': 'SQL injection, XSS, CSRF, hardcoded secrets, path traversal, missing validation',
  'rendering': 'Unnecessary re-renders, missing memoization, no code-splitting, no lazy loading',
  'architecture': 'Separation of concerns, circular deps, god objects, tight coupling, layer violations',
  'database': 'N+1 queries, missing indexes, SELECT *, SQL injection, missing transactions',
};

/**
 * Builds a SINGLE prompt that analyzes ALL categories at once.
 * This reduces LLM calls from (categories × chunks) to just (chunks).
 */
export function buildFullAnalysisPrompt(
  categories: AnalysisCategory[],
  files: ProjectFile[],
  context: {
    detection: DetectionResult;
    dbSchema?: DatabaseSchema;
    mcpResults?: MCPToolResult[];
    skills?: SkillContext[];
    language?: string;
  },
): string {
  const { system, user } = buildSplitAnalysisPrompt(categories, files, context);
  return system + '\n\n' + user;
}

/**
 * Compact prompt for Claude Code CLI — ~70% smaller system prompt.
 * Avoids timeouts by keeping the prompt concise.
 */
export function buildCompactAnalysisPrompt(
  categories: AnalysisCategory[],
  files: ProjectFile[],
  context: {
    detection: DetectionResult;
    dbSchema?: DatabaseSchema;
    mcpResults?: MCPToolResult[];
    skills?: SkillContext[];
    language?: string;
  },
): string {
  const parts: string[] = [];

  parts.push('You are a senior code reviewer. Analyze this code for these categories:');
  for (const cat of categories) {
    parts.push(`- ${cat}: ${COMPACT_CATEGORY_PROMPTS[cat]}`);
  }

  const langs = context.detection.languages.map(l => l.language).join(', ');
  parts.push(`\nStack: ${langs}`);
  if (context.detection.frameworks.length > 0) {
    parts.push(`Frameworks: ${context.detection.frameworks.map(f => f.name).join(', ')}`);
  }

  const fwKnowledge = getFrameworkKnowledge(context.detection.frameworks);
  if (fwKnowledge) {
    parts.push('\n=== FRAMEWORK-SPECIFIC REVIEW GUIDELINES ===');
    parts.push(fwKnowledge);
  }

  // MCP context (compact version — summarize resources and tool results)
  if (context.mcpResults && context.mcpResults.length > 0) {
    const resources = context.mcpResults.filter(r => r.toolName.startsWith('resource:'));
    const toolResults = context.mcpResults.filter(r => !r.toolName.startsWith('resource:'));

    if (resources.length > 0) {
      parts.push('\n=== MCP DOCS ===');
      for (const r of resources.slice(0, 3)) {
        const content = typeof r.result === 'string' ? r.result : JSON.stringify(r.result);
        parts.push(`[${r.serverName}]: ${content.slice(0, 1500)}`);
      }
    }
    if (toolResults.length > 0) {
      parts.push('\n=== MCP RESULTS ===');
      for (const r of toolResults.slice(0, 10)) {
        const resultStr = typeof r.result === 'string' ? r.result : JSON.stringify(r.result);
        parts.push(`[${r.toolName}]: ${resultStr.slice(0, 300)}`);
      }
    }
  }

  // Skills context (compact — truncate heavily for Claude Code)
  if (context.skills && context.skills.length > 0) {
    parts.push('\n=== SKILLS (best practices) ===');
    for (const skill of context.skills.slice(0, 3)) {
      parts.push(`[${skill.name}]: ${skill.content.slice(0, 2000)}`);
    }
  }

  parts.push('\n=== SOURCE CODE ===');
  for (const file of files) {
    parts.push(`\n--- ${file.relativePath} (${file.language}) ---`);
    parts.push(file.content);
  }

  const compactLangInst = getLanguageInstruction(context.language);
  if (compactLangInst) parts.push(`\n${compactLangInst}`);

  const categoriesJson = categories.map(c => `"${c}"`).join(' | ');
  parts.push(`\nRespond with JSON only: { "results": [{ "category": ${categoriesJson}, "score": 0-100, "issues": [{ "id": "str", "severity": "critical"|"warning"|"info", "title": "str", "description": "str", "suggestion": "str", "filePath": "str", "startLine": number, "codeSnippet": "str" }] }] }`);

  return parts.join('\n');
}

/**
 * Returns the prompt split into system (cacheable) and user (per-chunk) parts.
 * Used by AnthropicProvider to enable prompt caching — the system part stays
 * identical across chunks so it can be cached (90% cheaper on cache reads).
 */
export function buildSplitAnalysisPrompt(
  categories: AnalysisCategory[],
  files: ProjectFile[],
  context: {
    detection: DetectionResult;
    dbSchema?: DatabaseSchema;
    mcpResults?: MCPToolResult[];
    skills?: SkillContext[];
    language?: string;
  },
): { system: string; user: string } {
  // ── System part (identical across chunks → cacheable) ──
  const sys: string[] = [];

  sys.push(`You are a senior code reviewer. Analyze the following code for ALL these categories simultaneously:`);
  sys.push('');

  for (const cat of categories) {
    sys.push(`## ${cat.toUpperCase()}`);
    sys.push(CATEGORY_PROMPTS[cat]);
    sys.push('');
  }

  sys.push(`Project languages: ${context.detection.languages.map(l => `${l.language} (${l.percentage}%)`).join(', ')}`);

  if (context.detection.frameworks.length > 0) {
    sys.push(`Frameworks: ${context.detection.frameworks.map(f => f.name).join(', ')}`);
  }

  const fwKnowledge = getFrameworkKnowledge(context.detection.frameworks);
  if (fwKnowledge) {
    sys.push('');
    sys.push('=== FRAMEWORK-SPECIFIC REVIEW GUIDELINES ===');
    sys.push(fwKnowledge);
  }

  if (context.detection.database) {
    sys.push(`Database: ${context.detection.database.type}${context.detection.database.orm ? ` (ORM: ${context.detection.database.orm})` : ''}`);
  }

  if (context.mcpResults && context.mcpResults.length > 0) {
    // Separate resources (documentation) from tool results
    const resources = context.mcpResults.filter(r => r.toolName.startsWith('resource:'));
    const toolResults = context.mcpResults.filter(r => !r.toolName.startsWith('resource:'));

    if (resources.length > 0) {
      sys.push('');
      sys.push('=== FRAMEWORK/TOOL DOCUMENTATION (from MCP servers) ===');
      sys.push('Use these guidelines to provide framework-aware analysis:');
      for (const r of resources.slice(0, 5)) {
        const content = typeof r.result === 'string' ? r.result : JSON.stringify(r.result);
        sys.push(`\n[${r.serverName} - ${r.toolName.replace('resource:', '')}]:`);
        sys.push(content.slice(0, 3000));
      }
    }

    if (toolResults.length > 0) {
      sys.push('');
      sys.push('=== MCP TOOL ANALYSIS RESULTS ===');
      sys.push('These are results from specialized analysis tools. Incorporate relevant findings:');
      for (const r of toolResults.slice(0, 15)) {
        const resultStr = typeof r.result === 'string' ? r.result : JSON.stringify(r.result);
        const filePart = r.filePath ? ` (${r.filePath})` : '';
        sys.push(`[${r.serverName}/${r.toolName}${filePart}]: ${resultStr.slice(0, 500)}`);
      }
    }
  }

  if (context.dbSchema && context.dbSchema.tables.length > 0) {
    sys.push('');
    sys.push('Database Schema:');
    sys.push(JSON.stringify(context.dbSchema, null, 2));
  }

  // Skills context — best practices and patterns from skills.sh
  if (context.skills && context.skills.length > 0) {
    sys.push('');
    sys.push('=== COMMUNITY BEST PRACTICES (from skills.sh) ===');
    sys.push('Use these expert guidelines to provide more accurate, framework-aware analysis:');
    for (const skill of context.skills) {
      sys.push(`\n### ${skill.name} — ${skill.description}`);
      sys.push(skill.content);
    }
  }

  const categoriesJson = categories.map(c => `"${c}"`).join(' | ');

  sys.push('');
  const langInst = getLanguageInstruction(context.language);
  if (langInst) {
    sys.push(langInst);
    sys.push('');
  }

  sys.push(`Respond with a JSON object in this exact format:
{
  "results": [
    {
      "category": ${categoriesJson},
      "score": 75,
      "summary": "Brief summary for this category",
      "issues": [
        {
          "id": "unique-id",
          "severity": "critical" | "warning" | "info",
          "title": "Brief issue title",
          "description": "Detailed description",
          "suggestion": "How to fix",
          "filePath": "relative/path/to/file.ts",
          "startLine": 10,
          "codeSnippet": "relevant code"
        }
      ]
    }
  ]
}

Include one entry per category. Score 0-100 (100 = perfect).
Only return valid JSON, no additional text.`);

  // ── User part (changes per chunk) ──
  const usr: string[] = [];
  usr.push('=== SOURCE CODE ===');
  for (const file of files) {
    usr.push(`\n--- ${file.relativePath} (${file.language}) ---`);
    usr.push(file.content);
  }

  return { system: sys.join('\n'), user: usr.join('\n') };
}

export function buildAnalysisPrompt(
  category: AnalysisCategory,
  files: ProjectFile[],
  context: {
    detection: DetectionResult;
    dbSchema?: DatabaseSchema;
    mcpResults?: MCPToolResult[];
    skills?: SkillContext[];
    language?: string;
  },
): string {
  const parts: string[] = [];

  // System context
  parts.push(`You are a senior code reviewer analyzing a software project.`);
  parts.push(`Project languages: ${context.detection.languages.map(l => `${l.language} (${l.percentage}%)`).join(', ')}`);

  if (context.detection.frameworks.length > 0) {
    parts.push(`Frameworks detected: ${context.detection.frameworks.map(f => f.name).join(', ')}`);
  }

  if (context.detection.database) {
    parts.push(`Database: ${context.detection.database.type}${context.detection.database.orm ? ` (ORM: ${context.detection.database.orm})` : ''}`);
  }

  // Category-specific instructions
  parts.push('');
  parts.push(CATEGORY_PROMPTS[category]);

  // MCP results as additional context
  if (context.mcpResults && context.mcpResults.length > 0) {
    const resources = context.mcpResults.filter(r => r.toolName.startsWith('resource:'));
    const toolResults = context.mcpResults.filter(r => !r.toolName.startsWith('resource:'));

    if (resources.length > 0) {
      parts.push('');
      parts.push('Framework/Tool documentation from MCP servers (use for context-aware analysis):');
      for (const r of resources.slice(0, 5)) {
        const content = typeof r.result === 'string' ? r.result : JSON.stringify(r.result);
        parts.push(`[${r.serverName} - ${r.toolName.replace('resource:', '')}]:`);
        parts.push(content.slice(0, 3000));
      }
    }

    if (toolResults.length > 0) {
      parts.push('');
      parts.push('Additional analysis from MCP tools:');
      for (const r of toolResults.slice(0, 15)) {
        const resultStr = typeof r.result === 'string' ? r.result : JSON.stringify(r.result);
        const filePart = r.filePath ? ` (${r.filePath})` : '';
        parts.push(`[${r.serverName}/${r.toolName}${filePart}]: ${resultStr.slice(0, 500)}`);
      }
    }
  }

  // DB Schema context for database category
  if (category === 'database' && context.dbSchema) {
    parts.push('');
    parts.push('Database Schema:');
    parts.push(JSON.stringify(context.dbSchema, null, 2));
  }

  // Skills context
  if (context.skills && context.skills.length > 0) {
    parts.push('');
    parts.push('Community best practices (from skills.sh):');
    for (const skill of context.skills) {
      parts.push(`\n### ${skill.name} — ${skill.description}`);
      parts.push(skill.content);
    }
  }

  // Code files
  parts.push('');
  parts.push('=== SOURCE CODE ===');
  for (const file of files) {
    parts.push(`\n--- ${file.relativePath} (${file.language}) ---`);
    parts.push(file.content);
  }

  // Language instruction
  const singleLangInst = getLanguageInstruction(context.language);
  if (singleLangInst) {
    parts.push('');
    parts.push(singleLangInst);
  }

  // Response format
  parts.push('');
  parts.push(`Respond with a JSON object in this exact format:
{
  "issues": [
    {
      "id": "unique-id",
      "category": "${category}",
      "severity": "critical" | "warning" | "info",
      "title": "Brief issue title",
      "description": "Detailed description of the issue",
      "suggestion": "How to fix this issue with code example if applicable",
      "filePath": "relative/path/to/file.ts",
      "startLine": 10,
      "endLine": 15,
      "codeSnippet": "relevant code snippet"
    }
  ],
  "summary": "Brief summary of findings for this category",
  "score": 75
}

The score should be 0-100 where 100 means perfect.
Only return valid JSON, no additional text.`);

  return parts.join('\n');
}
