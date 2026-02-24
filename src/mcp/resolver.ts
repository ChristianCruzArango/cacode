import type { DetectionResult } from '../types/index.js';
import type { MCPRegistryEntry } from './types.js';
import { MCPRegistry } from './registry.js';
import { logger } from '../utils/logger.js';

export class MCPResolver {
  private registry: MCPRegistry;

  constructor() {
    this.registry = new MCPRegistry();
  }

  async resolve(detection: DetectionResult): Promise<MCPRegistryEntry[]> {
    const servers: MCPRegistryEntry[] = [];
    const seen = new Set<string>();

    // Resolve by detected languages (from local verified registry only)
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

    logger.debug(`Resolved ${servers.length} MCP servers for project`);
    return servers;
  }
}
