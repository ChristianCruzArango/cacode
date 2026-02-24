import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { logger } from '../utils/logger.js';

/**
 * Supports two modes:
 * 1. Local path: cacode analyze ./my-project
 * 2. Git remote: cacode analyze https://github.com/user/repo.git
 *
 * For Git remotes, clones to a temp directory and returns that path.
 */

const GIT_URL_PATTERNS = [
  /^https?:\/\/.+\.git$/,
  /^git@.+:.+\.git$/,
  /^https?:\/\/github\.com\/.+\/.+/,
  /^https?:\/\/gitlab\.com\/.+\/.+/,
  /^https?:\/\/bitbucket\.org\/.+\/.+/,
];

export function isGitUrl(input: string): boolean {
  return GIT_URL_PATTERNS.some(p => p.test(input));
}

export interface GitSourceResult {
  localPath: string;
  isTemporary: boolean;
  repoUrl?: string;
  branch?: string;
  /** When the user passes a single file instead of a directory */
  singleFile?: string;
}

export async function resolveSource(input: string, branch?: string): Promise<GitSourceResult> {
  if (!isGitUrl(input)) {
    // Local path
    const resolved = path.resolve(input);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Path does not exist: ${resolved}`);
    }

    // Check if it's a single file
    const stat = fs.statSync(resolved);
    if (stat.isFile()) {
      return {
        localPath: path.dirname(resolved),
        isTemporary: false,
        singleFile: resolved,
      };
    }

    return { localPath: resolved, isTemporary: false };
  }

  // Git remote - clone to temp directory
  logger.info(`Cloning repository: ${input}`);
  const tmpDir = path.join(os.tmpdir(), `cacode-${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });

  try {
    const branchArg = branch ? `--branch ${branch}` : '';
    const depthArg = '--depth 1'; // Shallow clone for speed

    execSync(
      `git clone ${depthArg} ${branchArg} "${input}" "${tmpDir}"`,
      { stdio: 'pipe', timeout: 120_000 },
    );

    logger.success(`Repository cloned to ${tmpDir}`);
    return {
      localPath: tmpDir,
      isTemporary: true,
      repoUrl: input,
      branch,
    };
  } catch (err) {
    // Cleanup on failure
    fs.rmSync(tmpDir, { recursive: true, force: true });
    throw new Error(`Failed to clone repository: ${(err as Error).message}`);
  }
}

export function cleanupSource(result: GitSourceResult): void {
  if (result.isTemporary) {
    try {
      fs.rmSync(result.localPath, { recursive: true, force: true });
      logger.debug(`Cleaned up temporary directory: ${result.localPath}`);
    } catch {
      logger.warn(`Could not cleanup: ${result.localPath}`);
    }
  }
}

/**
 * Gets changed files since a git ref (for diff/delta mode)
 */
export function getChangedFilesSince(projectPath: string, ref: string): string[] {
  try {
    const output = execSync(`git diff --name-only ${ref}`, {
      cwd: projectPath,
      encoding: 'utf-8',
      timeout: 10_000,
    });
    return output.trim().split('\n').filter(Boolean);
  } catch (err) {
    logger.warn(`Could not get changed files since ${ref}: ${(err as Error).message}`);
    return [];
  }
}
