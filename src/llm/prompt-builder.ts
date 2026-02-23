import type { AnalysisCategory, DetectionResult, ProjectFile, DatabaseSchema, MCPToolResult } from '../types/index.js';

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

export function buildAnalysisPrompt(
  category: AnalysisCategory,
  files: ProjectFile[],
  context: {
    detection: DetectionResult;
    dbSchema?: DatabaseSchema;
    mcpResults?: MCPToolResult[];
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
    parts.push('');
    parts.push('Additional analysis from MCP tools:');
    for (const result of context.mcpResults) {
      parts.push(`[${result.serverName}/${result.toolName}]: ${JSON.stringify(result.result)}`);
    }
  }

  // DB Schema context for database category
  if (category === 'database' && context.dbSchema) {
    parts.push('');
    parts.push('Database Schema:');
    parts.push(JSON.stringify(context.dbSchema, null, 2));
  }

  // Code files
  parts.push('');
  parts.push('=== SOURCE CODE ===');
  for (const file of files) {
    parts.push(`\n--- ${file.relativePath} (${file.language}) ---`);
    parts.push(file.content);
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
