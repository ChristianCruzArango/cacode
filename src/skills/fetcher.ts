import { logger } from '../utils/logger.js';

export interface SkillContent {
  name: string;
  repo: string;
  description: string;
  content: string;
}

const GITHUB_RAW_BASE = 'https://raw.githubusercontent.com';
const FETCH_TIMEOUT = 10_000; // 10s per skill
const MAX_SKILL_SIZE = 8_000; // chars — keep prompt manageable

/**
 * In-memory cache to avoid re-fetching during a single analysis run.
 */
const cache = new Map<string, string | null>();

/**
 * Fetches a single skill's markdown content from GitHub.
 * Returns null if fetch fails (network, 404, timeout).
 */
export async function fetchSkillContent(
  repo: string,
  path: string,
): Promise<string | null> {
  const cacheKey = `${repo}/${path}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey) ?? null;

  const url = `${GITHUB_RAW_BASE}/${repo}/main/${path}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT);

    const response = await fetch(url, {
      signal: controller.signal,
      headers: { 'Accept': 'text/plain' },
    });

    clearTimeout(timer);

    if (!response.ok) {
      // Try 'master' branch as fallback
      const fallbackUrl = `${GITHUB_RAW_BASE}/${repo}/master/${path}`;
      const fallbackResponse = await fetch(fallbackUrl, {
        signal: AbortSignal.timeout(FETCH_TIMEOUT),
        headers: { 'Accept': 'text/plain' },
      });

      if (!fallbackResponse.ok) {
        logger.debug(`Skill fetch failed: ${repo}/${path} (${response.status})`);
        cache.set(cacheKey, null);
        return null;
      }

      const text = await fallbackResponse.text();
      const trimmed = trimSkill(text);
      cache.set(cacheKey, trimmed);
      return trimmed;
    }

    const text = await response.text();
    const trimmed = trimSkill(text);
    cache.set(cacheKey, trimmed);
    return trimmed;
  } catch (err) {
    logger.debug(`Skill fetch error: ${repo}/${path}: ${(err as Error).message}`);
    cache.set(cacheKey, null);
    return null;
  }
}

/**
 * Fetches multiple skills in parallel, returns successfully fetched ones.
 */
export async function fetchSkills(
  skills: Array<{ name: string; repo: string; path: string; compiledPath?: string; description: string }>,
): Promise<SkillContent[]> {
  const results: SkillContent[] = [];

  const promises = skills.map(async (skill) => {
    // Prefer compiledPath (AGENTS.md) over SKILL.md if available
    const pathToFetch = skill.compiledPath ?? skill.path;
    const content = await fetchSkillContent(skill.repo, pathToFetch);

    // Fallback to SKILL.md if AGENTS.md failed
    if (!content && skill.compiledPath) {
      const fallback = await fetchSkillContent(skill.repo, skill.path);
      if (fallback) {
        return { name: skill.name, repo: skill.repo, description: skill.description, content: fallback };
      }
    }

    if (content) {
      return { name: skill.name, repo: skill.repo, description: skill.description, content };
    }
    return null;
  });

  const settled = await Promise.allSettled(promises);
  for (const result of settled) {
    if (result.status === 'fulfilled' && result.value) {
      results.push(result.value);
    }
  }

  return results;
}

/**
 * Trim skill content to fit token budget.
 * Strips YAML frontmatter, keeps the markdown body, truncates if needed.
 */
function trimSkill(raw: string): string {
  let content = raw;

  // Strip YAML frontmatter
  const fmMatch = content.match(/^---\n[\s\S]*?\n---\n([\s\S]*)$/);
  if (fmMatch) {
    content = fmMatch[1]!;
  }

  // Truncate if too large
  if (content.length > MAX_SKILL_SIZE) {
    content = content.slice(0, MAX_SKILL_SIZE) + '\n\n[... truncated for token budget]';
  }

  return content.trim();
}
