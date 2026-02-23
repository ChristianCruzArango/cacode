import type { DetectionResult } from '../types/index.js';
import type { MCPRegistryEntry } from './types.js';
import { MCPRegistry } from './registry.js';
import { logger } from '../utils/logger.js';

/**
 * Searches npm registry for MCP servers matching a query.
 * Returns packages that look like real MCP servers.
 */
async function searchNpmForMCP(query: string): Promise<MCPRegistryEntry[]> {
  const results: MCPRegistryEntry[] = [];
  try {
    const url = `https://registry.npmjs.org/-/v1/search?text=mcp+server+${encodeURIComponent(query)}&size=5`;
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return [];

    const data = await response.json() as {
      objects?: Array<{
        package: {
          name: string;
          description?: string;
          keywords?: string[];
        };
        score?: { final?: number };
      }>;
    };

    for (const obj of data.objects ?? []) {
      const pkg = obj.package;
      const name = pkg.name;
      const desc = (pkg.description ?? '').toLowerCase();
      const keywords = (pkg.keywords ?? []).map(k => k.toLowerCase());

      // Only include packages that are actually MCP servers
      const isMCP =
        name.includes('mcp') ||
        keywords.some(k => k.includes('mcp') || k.includes('model-context-protocol')) ||
        desc.includes('mcp') ||
        desc.includes('model context protocol');

      if (!isMCP) continue;

      // Skip test/demo/example packages
      if (name.includes('example') || name.includes('demo') || name.includes('test')) continue;

      results.push({
        name: name,
        description: pkg.description ?? '',
        command: 'npx',
        args: ['-y', name],
        tags: pkg.keywords ?? [],
      });
    }
  } catch (err) {
    logger.debug(`npm search failed for "${query}": ${(err as Error).message}`);
  }
  return results;
}

export class MCPResolver {
  private registry: MCPRegistry;

  constructor() {
    this.registry = new MCPRegistry();
  }

  async resolve(detection: DetectionResult): Promise<MCPRegistryEntry[]> {
    const servers: MCPRegistryEntry[] = [];
    const seen = new Set<string>();

    // 1. Check local bundled registry first (verified working packages)
    for (const lang of detection.languages) {
      const langServers = await this.registry.getForLanguage(lang.language);
      for (const server of langServers) {
        if (!seen.has(server.name)) {
          seen.add(server.name);
          servers.push(server);
        }
      }
    }

    // Resolve by database
    if (detection.database) {
      const dbServers = await this.registry.getForDatabase(detection.database.type);
      for (const server of dbServers) {
        if (!seen.has(server.name)) {
          seen.add(server.name);
          servers.push(server);
        }
      }
    }

    // 2. Search npm for MCP servers matching detected frameworks
    if (detection.frameworks.length > 0) {
      for (const fw of detection.frameworks) {
        logger.debug(`Searching npm for MCP servers: ${fw.name}`);
        const npmResults = await searchNpmForMCP(fw.name);
        for (const server of npmResults) {
          if (!seen.has(server.name)) {
            seen.add(server.name);
            servers.push(server);
            logger.debug(`Found MCP via npm: ${server.name} - ${server.description}`);
          }
        }
      }
    }

    // 3. If still no results, search npm by primary language
    if (servers.length === 0 && detection.primaryLanguage) {
      logger.debug(`No local MCP matches, searching npm for: ${detection.primaryLanguage}`);
      const npmResults = await searchNpmForMCP(detection.primaryLanguage);
      for (const server of npmResults) {
        if (!seen.has(server.name)) {
          seen.add(server.name);
          servers.push(server);
        }
      }
    }

    logger.debug(`Resolved ${servers.length} MCP servers for project`);
    return servers;
  }
}
