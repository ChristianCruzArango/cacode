import fs from 'node:fs';
import path from 'node:path';
import { logger } from '../utils/logger.js';
import type { MCPRegistryEntry } from './types.js';

interface RegistryCache {
  timestamp: number;
  entries: MCPRegistryEntry[];
}

const CACHE_TTL = 60 * 60 * 1000; // 1 hour

export class MCPRegistry {
  private cache: RegistryCache | null = null;
  private cacheDir: string;

  constructor() {
    this.cacheDir = path.join(process.env['HOME'] ?? process.env['USERPROFILE'] ?? '.', '.cacode', 'cache');
  }

  async search(query: string): Promise<MCPRegistryEntry[]> {
    if (!query) return [];
    const all = await this.listAll();
    const q = query.toLowerCase();
    return all.filter(entry =>
      (entry.name ?? '').toLowerCase().includes(q) ||
      (entry.description ?? '').toLowerCase().includes(q) ||
      entry.languages?.some(l => (l ?? '').toLowerCase().includes(q)) ||
      entry.databases?.some(d => (d ?? '').toLowerCase().includes(q)) ||
      entry.tags?.some(t => (t ?? '').toLowerCase().includes(q)),
    );
  }

  async listAll(): Promise<MCPRegistryEntry[]> {
    // Check memory cache
    if (this.cache && Date.now() - this.cache.timestamp < CACHE_TTL) {
      return this.cache.entries;
    }

    // Try remote registry first
    try {
      const entries = await this.fetchRemote();
      this.cache = { timestamp: Date.now(), entries };
      this.saveDiskCache(entries);
      return entries;
    } catch (err) {
      logger.debug(`Remote registry unavailable: ${(err as Error).message}`);
    }

    // Fall back to disk cache
    const diskCache = this.loadDiskCache();
    if (diskCache) {
      this.cache = { timestamp: Date.now(), entries: diskCache };
      return diskCache;
    }

    // Fall back to bundled registry
    return this.loadBundledRegistry();
  }

  async getForLanguage(language: string): Promise<MCPRegistryEntry[]> {
    const bundled = this.loadLanguageMap();
    return bundled[language] ?? [];
  }

  async getForDatabase(dbType: string): Promise<MCPRegistryEntry[]> {
    const bundled = this.loadDatabaseMap();
    return bundled[dbType] ?? [];
  }

  private async fetchRemote(): Promise<MCPRegistryEntry[]> {
    const response = await fetch('https://registry.modelcontextprotocol.io/v0.1/servers', {
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      throw new Error(`Registry HTTP ${response.status}`);
    }
    const data = await response.json() as { servers?: MCPRegistryEntry[] };
    return data.servers ?? [];
  }

  private loadBundledRegistry(): MCPRegistryEntry[] {
    const langMap = this.loadLanguageMap();
    const dbMap = this.loadDatabaseMap();
    const entries: MCPRegistryEntry[] = [];

    for (const [lang, servers] of Object.entries(langMap)) {
      for (const server of servers) {
        if (!entries.find(e => e.name === server.name)) {
          entries.push({ ...server, languages: [lang] });
        }
      }
    }

    for (const [db, servers] of Object.entries(dbMap)) {
      for (const server of servers) {
        if (!entries.find(e => e.name === server.name)) {
          entries.push({ ...server, databases: [db] });
        }
      }
    }

    return entries;
  }

  private loadLanguageMap(): Record<string, MCPRegistryEntry[]> {
    // Try file paths first, then fall back to embedded defaults
    const paths = [
      path.join(import.meta.dirname ?? __dirname, '..', 'mcp-registry', 'language-map.json'),
      path.join(import.meta.dirname ?? __dirname, '..', '..', 'mcp-registry', 'language-map.json'),
      path.join(process.cwd(), 'mcp-registry', 'language-map.json'),
    ];
    for (const p of paths) {
      try { return JSON.parse(fs.readFileSync(p, 'utf-8')); } catch { /* next */ }
    }
    // Embedded fallback with verified real packages
    return {
      TypeScript: [{ name: 'eslint-mcp', description: 'ESLint linting via MCP', command: 'npx', args: ['-y', '-p', '@eslint/mcp@latest', 'mcp'], tags: ['linting'] }],
      JavaScript: [{ name: 'eslint-mcp', description: 'ESLint linting via MCP', command: 'npx', args: ['-y', '-p', '@eslint/mcp@latest', 'mcp'], tags: ['linting'] }],
      Python: [],
    };
  }

  private loadDatabaseMap(): Record<string, MCPRegistryEntry[]> {
    const paths = [
      path.join(import.meta.dirname ?? __dirname, '..', 'mcp-registry', 'database-map.json'),
      path.join(import.meta.dirname ?? __dirname, '..', '..', 'mcp-registry', 'database-map.json'),
      path.join(process.cwd(), 'mcp-registry', 'database-map.json'),
    ];
    for (const p of paths) {
      try { return JSON.parse(fs.readFileSync(p, 'utf-8')); } catch { /* next */ }
    }
    // Embedded fallback
    return {
      postgresql: [{ name: 'postgres-mcp', description: 'PostgreSQL via MCP', command: 'npx', args: ['-y', '-p', '@modelcontextprotocol/server-postgres', 'mcp-server-postgres'], tags: ['database'] }],
    };
  }

  private saveDiskCache(entries: MCPRegistryEntry[]): void {
    try {
      fs.mkdirSync(this.cacheDir, { recursive: true });
      fs.writeFileSync(
        path.join(this.cacheDir, 'registry.json'),
        JSON.stringify({ timestamp: Date.now(), entries }),
        'utf-8',
      );
    } catch {
      // Non-critical
    }
  }

  private loadDiskCache(): MCPRegistryEntry[] | null {
    try {
      const cachePath = path.join(this.cacheDir, 'registry.json');
      const raw = JSON.parse(fs.readFileSync(cachePath, 'utf-8'));
      if (Date.now() - raw.timestamp < CACHE_TTL) {
        return raw.entries;
      }
    } catch {
      // No cache
    }
    return null;
  }
}
