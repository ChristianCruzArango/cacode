import fs from 'node:fs';
import path from 'node:path';
import { logger } from '../utils/logger.js';
import type { MCPRegistryEntry } from './types.js';

export class MCPRegistry {
  constructor() {}

  async getForLanguage(language: string): Promise<MCPRegistryEntry[]> {
    const map = this.loadLanguageMap();
    return map[language] ?? [];
  }

  async getForFramework(framework: string): Promise<MCPRegistryEntry[]> {
    const map = this.loadFrameworkMap();
    return map[framework] ?? [];
  }

  async getForDatabase(dbType: string): Promise<MCPRegistryEntry[]> {
    const map = this.loadDatabaseMap();
    return map[dbType] ?? [];
  }

  async search(query: string): Promise<MCPRegistryEntry[]> {
    if (!query) return [];
    const all = this.loadAllBundled();
    const q = query.toLowerCase();
    return all.filter(entry =>
      (entry.name ?? '').toLowerCase().includes(q) ||
      (entry.description ?? '').toLowerCase().includes(q) ||
      entry.tags?.some(t => (t ?? '').toLowerCase().includes(q)),
    );
  }

  private loadAllBundled(): MCPRegistryEntry[] {
    const langMap = this.loadLanguageMap();
    const dbMap = this.loadDatabaseMap();
    const entries: MCPRegistryEntry[] = [];
    const seen = new Set<string>();

    for (const servers of Object.values(langMap)) {
      for (const server of servers) {
        if (!seen.has(server.name)) {
          seen.add(server.name);
          entries.push(server);
        }
      }
    }

    for (const servers of Object.values(dbMap)) {
      for (const server of servers) {
        if (!seen.has(server.name)) {
          seen.add(server.name);
          entries.push(server);
        }
      }
    }

    return entries;
  }

  loadLanguageMap(): Record<string, MCPRegistryEntry[]> {
    const paths = [
      path.join(import.meta.dirname ?? __dirname, '..', 'mcp-registry', 'language-map.json'),
      path.join(import.meta.dirname ?? __dirname, '..', '..', 'mcp-registry', 'language-map.json'),
      path.join(process.cwd(), 'mcp-registry', 'language-map.json'),
    ];
    for (const p of paths) {
      try {
        const data = JSON.parse(fs.readFileSync(p, 'utf-8'));
        logger.debug(`Loaded language-map from: ${p}`);
        return data;
      } catch { /* next */ }
    }
    // Embedded fallback — only verified packages
    return {
      TypeScript: [{ name: 'eslint-mcp', description: 'ESLint linting via MCP', command: 'npx', args: ['-y', '@eslint/mcp@latest'], tags: ['linting'] }],
      JavaScript: [{ name: 'eslint-mcp', description: 'ESLint linting via MCP', command: 'npx', args: ['-y', '@eslint/mcp@latest'], tags: ['linting'] }],
      Python: [],
    };
  }

  loadFrameworkMap(): Record<string, MCPRegistryEntry[]> {
    const paths = [
      path.join(import.meta.dirname ?? __dirname, '..', 'mcp-registry', 'framework-map.json'),
      path.join(import.meta.dirname ?? __dirname, '..', '..', 'mcp-registry', 'framework-map.json'),
      path.join(process.cwd(), 'mcp-registry', 'framework-map.json'),
    ];
    for (const p of paths) {
      try {
        const data = JSON.parse(fs.readFileSync(p, 'utf-8'));
        logger.debug(`Loaded framework-map from: ${p}`);
        return data;
      } catch { /* next */ }
    }
    return {};
  }

  loadDatabaseMap(): Record<string, MCPRegistryEntry[]> {
    const paths = [
      path.join(import.meta.dirname ?? __dirname, '..', 'mcp-registry', 'database-map.json'),
      path.join(import.meta.dirname ?? __dirname, '..', '..', 'mcp-registry', 'database-map.json'),
      path.join(process.cwd(), 'mcp-registry', 'database-map.json'),
    ];
    for (const p of paths) {
      try {
        const data = JSON.parse(fs.readFileSync(p, 'utf-8'));
        logger.debug(`Loaded database-map from: ${p}`);
        return data;
      } catch { /* next */ }
    }
    // Embedded fallback
    return {
      postgresql: [{ name: 'postgres-mcp', description: 'PostgreSQL via MCP', command: 'npx', args: ['-y', '@modelcontextprotocol/server-postgres'], tags: ['database'] }],
    };
  }
}
