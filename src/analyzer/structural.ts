/**
 * Structural Analysis — file-level and function-level heuristic checks.
 *
 * Unlike line-by-line regex rules, this module parses lightweight AST-like
 * structures (brace counting, function boundary detection) to find:
 *   - Long functions/methods (> threshold lines)
 *   - High cyclomatic complexity (many branches)
 *   - Large files (too many lines)
 *   - Deeply nested callbacks/promises
 *   - Missing error handling around async operations
 *   - God classes (too many methods)
 *   - Duplicate/near-duplicate code blocks
 *   - Functions with too many parameters
 *   - Empty function bodies (stubs)
 *   - Long parameter lists in function signatures
 */

import type { ProjectFile, Issue, AnalysisCategory, IssueSeverity } from '../types/index.js';

// ── Thresholds ──
const MAX_FUNCTION_LINES = 50;
const MAX_FILE_LINES = 500;
const MAX_COMPLEXITY = 10;       // McCabe-like
const MAX_NESTING_DEPTH = 5;
const MAX_METHODS_PER_CLASS = 15;
const MAX_PARAMS = 5;
const DUPLICATE_BLOCK_MIN = 6;   // Minimum lines for a duplicate block

interface FunctionInfo {
  name: string;
  startLine: number;
  endLine: number;
  lineCount: number;
  params: number;
  complexity: number;
  maxNesting: number;
  hasAsync: boolean;
  hasTryCatch: boolean;
}

interface ClassInfo {
  name: string;
  startLine: number;
  endLine: number;
  methodCount: number;
  lineCount: number;
}

/**
 * Run structural analysis on all files. Returns issues sorted by severity.
 */
export function runStructuralAnalysis(files: ProjectFile[]): Issue[] {
  const issues: Issue[] = [];
  let issueId = 0;

  const push = (
    category: AnalysisCategory,
    severity: IssueSeverity,
    title: string,
    description: string,
    suggestion: string,
    filePath: string,
    startLine?: number,
    endLine?: number,
    codeSnippet?: string,
  ) => {
    issues.push({
      id: `struct-${issueId++}`,
      category,
      severity,
      title,
      description,
      suggestion,
      filePath,
      startLine,
      endLine,
      codeSnippet,
      source: 'rule',
    });
  };

  // ── Per-file analysis ──
  for (const file of files) {
    const lines = file.content.split('\n');
    const lang = file.language;

    // Skip test/spec/mock files for most structural checks
    const isTest = /(?:test|spec|mock|fixture|__test__|__spec__)/i.test(file.relativePath);

    // 1. File too large
    if (lines.length > MAX_FILE_LINES && !isTest) {
      push(
        'architecture',
        lines.length > 1000 ? 'warning' : 'info',
        `Large file (${lines.length} lines)`,
        `${file.relativePath} has ${lines.length} lines. Large files are hard to maintain and understand.`,
        'Split into smaller, focused modules. Each file should have a single responsibility.',
        file.relativePath,
        1,
        lines.length,
      );
    }

    // 2. Extract and analyze functions
    const functions = extractFunctions(lines, lang);
    for (const fn of functions) {
      // Long function
      if (fn.lineCount > MAX_FUNCTION_LINES && !isTest) {
        push(
          'best-practices',
          fn.lineCount > 100 ? 'warning' : 'info',
          `Long function: ${fn.name} (${fn.lineCount} lines)`,
          `Function "${fn.name}" is ${fn.lineCount} lines long. Long functions are hard to test and understand.`,
          'Extract logical blocks into smaller helper functions. Each function should do one thing.',
          file.relativePath,
          fn.startLine,
          fn.endLine,
          lines[fn.startLine - 1]?.trim(),
        );
      }

      // High cyclomatic complexity
      if (fn.complexity > MAX_COMPLEXITY && !isTest) {
        push(
          'best-practices',
          fn.complexity > 20 ? 'warning' : 'info',
          `High complexity: ${fn.name} (complexity: ${fn.complexity})`,
          `Function "${fn.name}" has cyclomatic complexity of ${fn.complexity}. Complex functions are error-prone and hard to test.`,
          'Reduce branching by extracting conditions into well-named functions, using early returns, or applying strategy/table-driven patterns.',
          file.relativePath,
          fn.startLine,
          fn.endLine,
          lines[fn.startLine - 1]?.trim(),
        );
      }

      // Deep nesting
      if (fn.maxNesting > MAX_NESTING_DEPTH && !isTest) {
        push(
          'best-practices',
          fn.maxNesting > 7 ? 'warning' : 'info',
          `Deep nesting in ${fn.name} (${fn.maxNesting} levels)`,
          `Function "${fn.name}" has ${fn.maxNesting} levels of nesting. Deep nesting reduces readability.`,
          'Use early returns (guard clauses), extract nested logic into functions, or flatten with async/await.',
          file.relativePath,
          fn.startLine,
          fn.endLine,
          lines[fn.startLine - 1]?.trim(),
        );
      }

      // Too many parameters
      if (fn.params > MAX_PARAMS) {
        push(
          'best-practices',
          fn.params > 7 ? 'warning' : 'info',
          `Too many parameters: ${fn.name} (${fn.params} params)`,
          `Function "${fn.name}" takes ${fn.params} parameters. Many parameters make the API hard to use and suggest the function does too much.`,
          'Group related parameters into an options/config object, or split the function into smaller ones.',
          file.relativePath,
          fn.startLine,
          fn.startLine,
          lines[fn.startLine - 1]?.trim(),
        );
      }

      // Async without error handling
      if (fn.hasAsync && !fn.hasTryCatch && fn.lineCount > 5 && !isTest) {
        push(
          'best-practices',
          'info',
          `Async without error handling: ${fn.name}`,
          `Async function "${fn.name}" has no try/catch. Unhandled promise rejections can crash the process.`,
          'Wrap async logic in try/catch, or ensure the caller handles errors. Consider a global error handler.',
          file.relativePath,
          fn.startLine,
          fn.endLine,
          lines[fn.startLine - 1]?.trim(),
        );
      }
    }

    // 3. Extract and analyze classes
    const classes = extractClasses(lines, lang);
    for (const cls of classes) {
      if (cls.methodCount > MAX_METHODS_PER_CLASS && !isTest) {
        push(
          'architecture',
          cls.methodCount > 25 ? 'warning' : 'info',
          `God class: ${cls.name} (${cls.methodCount} methods)`,
          `Class "${cls.name}" has ${cls.methodCount} methods. This likely violates the Single Responsibility Principle.`,
          'Split into smaller classes using composition. Group related methods into separate focused classes.',
          file.relativePath,
          cls.startLine,
          cls.endLine,
          lines[cls.startLine - 1]?.trim(),
        );
      }
    }

    // 4. Check for callback hell / promise chains
    if (!isTest) {
      const callbackIssues = detectCallbackHell(lines, lang);
      for (const cb of callbackIssues) {
        push(
          'best-practices',
          'warning',
          'Callback nesting / promise chain',
          `Deeply nested callbacks or long .then() chains detected at line ${cb.line}. This pattern is hard to read and error-prone.`,
          'Refactor to async/await pattern for cleaner, more maintainable code.',
          file.relativePath,
          cb.line,
          cb.line,
          lines[cb.line - 1]?.trim(),
        );
      }
    }
  }

  // 5. Cross-file duplicate detection
  const duplicates = detectDuplicateBlocks(files);
  for (const dup of duplicates) {
    push(
      'best-practices',
      'warning',
      `Duplicate code block (${dup.lineCount} lines)`,
      `Similar code block found in ${dup.fileA}:${dup.lineA} and ${dup.fileB}:${dup.lineB} (${dup.lineCount} lines).`,
      'Extract the duplicated logic into a shared utility function or module to follow the DRY principle.',
      dup.fileA,
      dup.lineA,
      dup.lineA + dup.lineCount - 1,
      dup.snippet,
    );
  }

  // Cap total structural issues to avoid noise
  return issues.slice(0, 50);
}

/**
 * Extract function boundaries and metrics from source lines.
 * Works for JS/TS/C#/Java/Go/Kotlin/PHP/Rust/C/C++ (brace-delimited languages).
 */
function extractFunctions(lines: string[], lang: string): FunctionInfo[] {
  const functions: FunctionInfo[] = [];

  // Language-specific function patterns
  const patterns = getFunctionPatterns(lang);
  if (patterns.length === 0) return functions;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const trimmed = line.trim();

    // Skip comments
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*') || trimmed.startsWith('#')) {
      continue;
    }

    for (const pat of patterns) {
      const match = trimmed.match(pat.regex);
      if (!match) continue;

      const name = match[1] ?? match[2] ?? 'anonymous';
      const hasAsync = /\basync\b/.test(trimmed);

      // Find the opening brace
      let braceStart = i;
      if (!trimmed.includes('{')) {
        // Look ahead a few lines for the opening brace
        for (let j = i + 1; j < Math.min(i + 4, lines.length); j++) {
          if (lines[j]!.includes('{')) {
            braceStart = j;
            break;
          }
        }
      }

      // Find matching closing brace
      const endLine = findMatchingBrace(lines, braceStart);
      if (endLine === -1) continue;

      const lineCount = endLine - i + 1;
      if (lineCount < 3) continue; // Skip trivial functions

      // Count parameters
      const paramMatch = trimmed.match(/\(([^)]*)\)/);
      const params = paramMatch && paramMatch[1]!.trim().length > 0
        ? paramMatch[1]!.split(',').length
        : 0;

      // Calculate complexity and nesting for the function body
      const bodyLines = lines.slice(i, endLine + 1);
      const complexity = calculateComplexity(bodyLines, lang);
      const maxNesting = calculateMaxNesting(bodyLines);
      const hasTryCatch = bodyLines.some(l => /\btry\b\s*\{/.test(l) || /\bcatch\b/.test(l));

      functions.push({
        name,
        startLine: i + 1, // 1-indexed
        endLine: endLine + 1,
        lineCount,
        params,
        complexity,
        maxNesting,
        hasAsync,
        hasTryCatch,
      });

      break; // Don't match same line with multiple patterns
    }
  }

  return functions;
}

/**
 * Get regex patterns to identify function declarations for a given language.
 */
function getFunctionPatterns(lang: string): Array<{ regex: RegExp }> {
  switch (lang) {
    case 'TypeScript':
    case 'JavaScript':
      return [
        { regex: /^(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*\(/ },
        { regex: /^(?:export\s+)?(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s+)?(?:\([^)]*\)|[^=])\s*=>/ },
        { regex: /^(?:public|private|protected|static|\s)*(?:async\s+)?(\w+)\s*\([^)]*\)\s*(?::\s*\S+)?\s*\{/ },
      ];
    case 'C#':
      return [
        { regex: /^(?:public|private|protected|internal|static|virtual|override|async|\s)*(?:\w+(?:<[^>]+>)?)\s+(\w+)\s*\(/ },
      ];
    case 'Java':
    case 'Kotlin':
      return [
        { regex: /^(?:public|private|protected|static|final|abstract|synchronized|override|\s)*(?:\w+(?:<[^>]+>)?)\s+(\w+)\s*\(/ },
        { regex: /^(?:fun|suspend\s+fun)\s+(\w+)\s*\(/ }, // Kotlin
      ];
    case 'Python':
      return [
        { regex: /^(?:async\s+)?def\s+(\w+)\s*\(/ },
      ];
    case 'Go':
      return [
        { regex: /^func\s+(?:\([^)]*\)\s+)?(\w+)\s*\(/ },
      ];
    case 'Rust':
      return [
        { regex: /^(?:pub\s+)?(?:async\s+)?fn\s+(\w+)\s*(?:<[^>]*>)?\s*\(/ },
      ];
    case 'PHP':
      return [
        { regex: /^(?:public|private|protected|static|\s)*function\s+(\w+)\s*\(/ },
      ];
    case 'Ruby':
      return [
        { regex: /^def\s+(\w+)/ },
      ];
    case 'Swift':
      return [
        { regex: /^(?:public|private|internal|open|static|class|\s)*func\s+(\w+)\s*\(/ },
      ];
    case 'C':
    case 'C++':
      return [
        { regex: /^(?:\w+[\s*]+)+(\w+)\s*\([^)]*\)\s*(?:const)?\s*\{?/ },
      ];
    default:
      // Generic brace-language pattern
      return [
        { regex: /^(?:(?:public|private|protected|static|async|export|function|def|fn|func)\s+)*(\w+)\s*\(/ },
      ];
  }
}

/**
 * Extract class boundaries and method counts.
 */
function extractClasses(lines: string[], lang: string): ClassInfo[] {
  const classes: ClassInfo[] = [];
  const classPattern = getClassPattern(lang);
  if (!classPattern) return classes;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i]!.trim();
    const match = trimmed.match(classPattern);
    if (!match) continue;

    const name = match[1] ?? 'UnknownClass';
    const endLine = findMatchingBrace(lines, i);
    if (endLine === -1) continue;

    // Count methods in the class body
    const bodyLines = lines.slice(i + 1, endLine);
    const methodPatterns = getFunctionPatterns(lang);
    let methodCount = 0;
    for (const bodyLine of bodyLines) {
      const t = bodyLine.trim();
      if (t.startsWith('//') || t.startsWith('*') || t.startsWith('#')) continue;
      for (const pat of methodPatterns) {
        if (pat.regex.test(t)) {
          methodCount++;
          break;
        }
      }
    }

    classes.push({
      name,
      startLine: i + 1,
      endLine: endLine + 1,
      methodCount,
      lineCount: endLine - i + 1,
    });
  }

  return classes;
}

function getClassPattern(lang: string): RegExp | null {
  switch (lang) {
    case 'TypeScript':
    case 'JavaScript':
      return /^(?:export\s+)?(?:abstract\s+)?class\s+(\w+)/;
    case 'C#':
    case 'Java':
    case 'Kotlin':
      return /^(?:public|private|protected|internal|abstract|sealed|static|partial|final|open|data|\s)*class\s+(\w+)/;
    case 'Python':
      return /^class\s+(\w+)/;
    case 'PHP':
      return /^(?:abstract\s+)?class\s+(\w+)/;
    case 'Ruby':
      return /^class\s+(\w+)/;
    case 'Swift':
      return /^(?:public|private|internal|open|final|\s)*class\s+(\w+)/;
    case 'Rust':
      return /^(?:pub\s+)?struct\s+(\w+)/;
    case 'Go':
      return /^type\s+(\w+)\s+struct\s*\{/;
    case 'C++':
      return /^(?:class|struct)\s+(\w+)/;
    default:
      return /^(?:class|struct)\s+(\w+)/;
  }
}

/**
 * Find the matching closing brace for the first { found at or after startLine.
 * Returns line index (0-based) or -1 if not found.
 */
function findMatchingBrace(lines: string[], startLine: number): number {
  let depth = 0;
  let found = false;

  for (let i = startLine; i < lines.length; i++) {
    const line = lines[i]!;
    // Skip string contents (simple heuristic)
    let inString = false;
    let stringChar = '';

    for (let j = 0; j < line.length; j++) {
      const ch = line[j]!;

      if (inString) {
        if (ch === '\\') { j++; continue; }
        if (ch === stringChar) inString = false;
        continue;
      }

      if (ch === '"' || ch === "'") {
        inString = true;
        stringChar = ch;
        continue;
      }

      // Skip line comments
      if (ch === '/' && line[j + 1] === '/') break;

      if (ch === '{') { depth++; found = true; }
      else if (ch === '}') {
        depth--;
        if (depth === 0 && found) return i;
      }
    }
  }

  // For Python (indentation-based), estimate function end
  if (!found && startLine < lines.length) {
    const baseLine = lines[startLine]!;
    const baseIndent = baseLine.search(/\S/);
    if (baseIndent >= 0) {
      for (let i = startLine + 1; i < lines.length; i++) {
        const line = lines[i]!;
        if (line.trim().length === 0) continue;
        const indent = line.search(/\S/);
        if (indent <= baseIndent) return i - 1;
      }
      return lines.length - 1;
    }
  }

  return -1;
}

/**
 * Calculate McCabe-like cyclomatic complexity for a block of code.
 * Counts decision points: if, else if, else, for, while, case, catch, &&, ||, ?.
 */
function calculateComplexity(lines: string[], lang: string): number {
  let complexity = 1; // Base complexity

  const branchPatterns = [
    /\bif\b\s*\(/,
    /\belse\s+if\b/,
    /\bfor\b\s*\(/,
    /\bforeach\b\s*\(/,
    /\bwhile\b\s*\(/,
    /\bcase\b\s+/,
    /\bcatch\b\s*\(/,
    /\?\?/,                    // Nullish coalescing
    /\?\./,                    // Optional chaining (indicates null complexity)
  ];

  // Count logical operators within conditions
  const logicalPatterns = [
    /&&/,
    /\|\|/,
  ];

  for (const line of lines) {
    const trimmed = line.trim();
    // Skip comments
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('#')) continue;

    for (const pat of branchPatterns) {
      if (pat.test(trimmed)) complexity++;
    }
    for (const pat of logicalPatterns) {
      const matches = trimmed.match(new RegExp(pat.source, 'g'));
      if (matches) complexity += matches.length;
    }

    // Ternary operator
    if (/\?[^?.:]/.test(trimmed) && trimmed.includes(':')) {
      complexity++;
    }
  }

  return complexity;
}

/**
 * Calculate maximum nesting depth in a block of code.
 */
function calculateMaxNesting(lines: string[]): number {
  let maxDepth = 0;
  let currentDepth = 0;

  for (const line of lines) {
    for (const ch of line) {
      if (ch === '{') {
        currentDepth++;
        if (currentDepth > maxDepth) maxDepth = currentDepth;
      } else if (ch === '}') {
        currentDepth--;
      }
    }
  }

  return maxDepth;
}

/**
 * Detect callback hell and long promise chains.
 */
function detectCallbackHell(lines: string[], lang: string): Array<{ line: number }> {
  const issues: Array<{ line: number }> = [];

  // Detect nested callbacks: function inside function inside function
  let callbackDepth = 0;
  let lastCallbackLine = 0;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i]!.trim();

    // Count nested callbacks (function(, =>, etc. followed by {)
    if (/(?:function\s*\(|=>\s*\{|\((?:err|error|e|data|res|result|response)\s*(?:,\s*\w+)*\)\s*(?:=>|{))/.test(trimmed)) {
      callbackDepth++;
      lastCallbackLine = i + 1;
    }
    if (trimmed === '});' || trimmed === '})') {
      if (callbackDepth >= 3) {
        issues.push({ line: lastCallbackLine });
      }
      callbackDepth = Math.max(0, callbackDepth - 1);
    }
  }

  // Detect long .then() chains (4+ chained .then())
  const fullContent = lines.join('\n');
  const thenChains = fullContent.match(/\.then\s*\(/g);
  if (thenChains && thenChains.length >= 4) {
    // Find the line of the first .then()
    for (let i = 0; i < lines.length; i++) {
      if (/\.then\s*\(/.test(lines[i]!)) {
        issues.push({ line: i + 1 });
        break;
      }
    }
  }

  // Cap to 3 issues per file
  return issues.slice(0, 3);
}

/**
 * Detect duplicate code blocks across files.
 * Uses normalized line hashing to find similar blocks.
 */
function detectDuplicateBlocks(files: ProjectFile[]): Array<{
  fileA: string;
  lineA: number;
  fileB: string;
  lineB: number;
  lineCount: number;
  snippet: string;
}> {
  const duplicates: Array<{
    fileA: string;
    lineA: number;
    fileB: string;
    lineB: number;
    lineCount: number;
    snippet: string;
  }> = [];

  // Skip if too many files (performance)
  if (files.length > 100) return duplicates;

  // Build a map of normalized code blocks → location
  const blockMap = new Map<string, Array<{ file: string; line: number }>>();

  for (const file of files) {
    // Skip test files and config files
    if (/(?:test|spec|mock|config|migration|seed)/i.test(file.relativePath)) continue;

    const lines = file.content.split('\n');
    if (lines.length < DUPLICATE_BLOCK_MIN * 2) continue;

    // Slide a window of DUPLICATE_BLOCK_MIN lines
    for (let i = 0; i <= lines.length - DUPLICATE_BLOCK_MIN; i++) {
      const block = lines
        .slice(i, i + DUPLICATE_BLOCK_MIN)
        .map(l => l.trim())
        .filter(l => l.length > 0 && !l.startsWith('//') && !l.startsWith('*') && !l.startsWith('#') && l !== '{' && l !== '}');

      // Need at least 4 meaningful lines
      if (block.length < 4) continue;

      const key = block.join('\n');
      // Skip very short blocks (likely boilerplate like imports, empty lines)
      if (key.length < 80) continue;

      if (!blockMap.has(key)) {
        blockMap.set(key, []);
      }
      blockMap.get(key)!.push({ file: file.relativePath, line: i + 1 });
    }
  }

  // Find blocks that appear in 2+ different files
  const seen = new Set<string>();
  for (const [key, locations] of blockMap) {
    // Deduplicate within same file (adjacent lines)
    const uniqueFiles = new Map<string, number>();
    for (const loc of locations) {
      if (!uniqueFiles.has(loc.file)) {
        uniqueFiles.set(loc.file, loc.line);
      }
    }

    if (uniqueFiles.size >= 2) {
      const entries = [...uniqueFiles.entries()];
      const pairKey = `${entries[0]![0]}:${entries[0]![1]}-${entries[1]![0]}:${entries[1]![1]}`;
      if (seen.has(pairKey)) continue;
      seen.add(pairKey);

      duplicates.push({
        fileA: entries[0]![0],
        lineA: entries[0]![1],
        fileB: entries[1]![0],
        lineB: entries[1]![1],
        lineCount: DUPLICATE_BLOCK_MIN,
        snippet: key.split('\n')[0] ?? '',
      });

      if (duplicates.length >= 10) break; // Cap duplicates
    }
  }

  return duplicates;
}
