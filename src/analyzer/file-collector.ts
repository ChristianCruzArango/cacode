import fs from 'node:fs';
import path from 'node:path';
import { globby } from 'globby';
import ignore from 'ignore';
import type { ProjectFile } from '../types/index.js';
import type { AnalysisConfig } from '../config/types.js';
import { logger } from '../utils/logger.js';

const LANGUAGE_MAP: Record<string, string> = {
  '.ts': 'TypeScript', '.tsx': 'TypeScript',
  '.js': 'JavaScript', '.jsx': 'JavaScript',
  '.mjs': 'JavaScript', '.cjs': 'JavaScript',
  '.py': 'Python',
  '.rb': 'Ruby',
  '.go': 'Go',
  '.rs': 'Rust',
  '.java': 'Java',
  '.kt': 'Kotlin',
  '.cs': 'C#',
  '.php': 'PHP',
  '.swift': 'Swift',
  '.c': 'C', '.h': 'C',
  '.cpp': 'C++', '.hpp': 'C++',
  '.sql': 'SQL',
  '.html': 'HTML', '.htm': 'HTML',
  '.css': 'CSS', '.scss': 'SCSS', '.less': 'LESS',
  '.vue': 'Vue',
  '.svelte': 'Svelte',
  '.prisma': 'Prisma',
  '.graphql': 'GraphQL', '.gql': 'GraphQL',
  '.yaml': 'YAML', '.yml': 'YAML',
  '.json': 'JSON',
  '.md': 'Markdown',
  '.sh': 'Shell', '.bash': 'Shell',
  '.dockerfile': 'Dockerfile',
};

// Extensions with actual analyzable code (sent to LLM)
const CODE_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
  '.py',
  '.rb',
  '.go',
  '.rs',
  '.java', '.kt',
  '.cs',
  '.php',
  '.swift',
  '.c', '.h', '.cpp', '.hpp',
  '.sql',
  '.vue', '.svelte',
  '.prisma',
  '.graphql', '.gql',
  '.sh', '.bash',
]);

// Files to always skip (never useful for code analysis)
const SKIP_FILES = new Set([
  'requirements.txt', 'pipfile', 'pipfile.lock',
  'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml',
  'readme.md', 'readme.rst', 'changelog.md', 'license', 'license.md',
  '.gitignore', '.gitattributes', '.editorconfig',
  '.prettierrc', '.eslintrc', '.eslintignore',
  'dockerfile', 'docker-compose.yml', 'docker-compose.yaml',
  'makefile', 'procfile', 'manifest.json',
  '.env', '.env.example', '.env.local',
]);

function detectLanguageFromExt(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const basename = path.basename(filePath).toLowerCase();
  if (basename === 'dockerfile') return 'Dockerfile';
  return LANGUAGE_MAP[ext] ?? 'Other';
}

/**
 * Collect a single file for analysis.
 * Used when the user passes a file path instead of a directory.
 */
export function collectSingleFile(filePath: string): ProjectFile | null {
  const absolutePath = path.resolve(filePath);

  if (!fs.existsSync(absolutePath)) {
    logger.warn(`File not found: ${absolutePath}`);
    return null;
  }

  try {
    const stat = fs.statSync(absolutePath);
    if (!stat.isFile() || stat.size === 0) return null;

    const content = fs.readFileSync(absolutePath, 'utf-8');
    if (content.includes('\0')) {
      logger.warn(`Binary file, cannot analyze: ${filePath}`);
      return null;
    }

    return {
      path: absolutePath,
      relativePath: path.basename(absolutePath),
      content,
      language: detectLanguageFromExt(absolutePath),
      size: stat.size,
    };
  } catch {
    logger.warn(`Could not read file: ${filePath}`);
    return null;
  }
}

export async function collectFiles(
  projectPath: string,
  config: AnalysisConfig,
): Promise<ProjectFile[]> {
  const absolutePath = path.resolve(projectPath);

  // Build ignore rules
  const ig = ignore.default();

  // Add default excludes
  ig.add(config.exclude);

  // Read .gitignore if present
  const gitignorePath = path.join(absolutePath, '.gitignore');
  if (fs.existsSync(gitignorePath)) {
    const gitignoreContent = fs.readFileSync(gitignorePath, 'utf-8');
    ig.add(gitignoreContent);
  }

  // Glob files
  const files = await globby(config.include, {
    cwd: absolutePath,
    gitignore: false,
    dot: false,
    onlyFiles: true,
    absolute: false,
  });

  // Filter and collect
  const projectFiles: ProjectFile[] = [];

  for (const relativePath of files) {
    // Check ignore rules
    if (ig.ignores(relativePath)) continue;

    const ext = path.extname(relativePath).toLowerCase();
    const basename = path.basename(relativePath).toLowerCase();

    // Skip non-code files (configs, docs, assets, etc.)
    if (SKIP_FILES.has(basename)) {
      logger.debug(`Skipping non-code file: ${relativePath}`);
      continue;
    }

    // Only collect files with known code extensions
    if (!CODE_EXTENSIONS.has(ext) && basename !== 'dockerfile') {
      logger.debug(`Skipping non-code file: ${relativePath} (${ext || 'no extension'})`);
      continue;
    }

    const fullPath = path.join(absolutePath, relativePath);

    try {
      const stat = fs.statSync(fullPath);
      if (stat.size > config.maxFileSize) {
        logger.debug(`Skipping large file: ${relativePath} (${stat.size} bytes)`);
        continue;
      }
      if (stat.size === 0) continue;

      // Skip binary files
      const content = fs.readFileSync(fullPath, 'utf-8');
      if (content.includes('\0')) {
        logger.debug(`Skipping binary file: ${relativePath}`);
        continue;
      }

      projectFiles.push({
        path: fullPath,
        relativePath,
        content,
        language: detectLanguageFromExt(relativePath),
        size: stat.size,
      });
    } catch {
      logger.debug(`Could not read file: ${relativePath}`);
    }
  }

  logger.debug(`Collected ${projectFiles.length} files from ${absolutePath}`);
  return projectFiles;
}
