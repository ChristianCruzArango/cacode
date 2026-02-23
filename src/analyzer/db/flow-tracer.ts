import type { ProjectFile, QueryInstance, DataFlowTrace } from '../../types/index.js';

// Patterns for detecting HTTP endpoints
const ENDPOINT_PATTERNS: { pattern: RegExp; methodExtractor: (match: RegExpMatchArray) => string }[] = [
  // Express
  { pattern: /(?:app|router)\.(get|post|put|patch|delete)\s*\(\s*['"`]([^'"`]+)['"`]/, methodExtractor: m => m[1]?.toUpperCase() ?? 'GET' },
  // NestJS
  { pattern: /@(Get|Post|Put|Patch|Delete)\s*\(\s*['"`]?([^'"`)]*)['"`]?\s*\)/, methodExtractor: m => m[1]?.toUpperCase() ?? 'GET' },
  // FastAPI
  { pattern: /@app\.(get|post|put|patch|delete)\s*\(\s*['"`]([^'"`]+)['"`]/, methodExtractor: m => m[1]?.toUpperCase() ?? 'GET' },
  // Fastify
  { pattern: /fastify\.(get|post|put|patch|delete)\s*\(\s*['"`]([^'"`]+)['"`]/, methodExtractor: m => m[1]?.toUpperCase() ?? 'GET' },
];

// Patterns for detecting service/controller function calls
const SERVICE_CALL_PATTERNS: RegExp[] = [
  /(?:this\.)?(\w+Service)\.\w+\s*\(/,
  /(?:this\.)?(\w+Repository)\.\w+\s*\(/,
  /(?:this\.)?(\w+Controller)\.\w+\s*\(/,
  /await\s+(\w+)\.\w+\s*\(/,
];

interface EndpointInfo {
  endpoint: string;
  httpMethod: string;
  filePath: string;
  line: number;
  functionBody: string;
}

export class FlowTracer {
  trace(files: ProjectFile[], queries: QueryInstance[]): DataFlowTrace[] {
    const traces: DataFlowTrace[] = [];
    const endpoints = this.findEndpoints(files);

    for (const ep of endpoints) {
      // Find queries that are in the same file or in files referenced by service calls
      const services = this.findServiceCalls(ep.functionBody);
      const relatedQueries = this.findRelatedQueries(ep, queries, files);

      if (relatedQueries.length > 0) {
        traces.push({
          endpoint: ep.endpoint,
          httpMethod: ep.httpMethod,
          filePath: ep.filePath,
          line: ep.line,
          services,
          queries: relatedQueries,
          tables: [...new Set(relatedQueries.flatMap(q => q.estimatedTables ?? []))],
        });
      }
    }

    return traces;
  }

  private findEndpoints(files: ProjectFile[]): EndpointInfo[] {
    const endpoints: EndpointInfo[] = [];

    for (const file of files) {
      const lines = file.content.split('\n');

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]!;

        for (const { pattern, methodExtractor } of ENDPOINT_PATTERNS) {
          const match = line.match(pattern);
          if (match) {
            // Extract the function body (next ~50 lines or until next endpoint)
            const bodyLines: string[] = [];
            let depth = 0;
            let started = false;

            for (let j = i; j < Math.min(i + 100, lines.length); j++) {
              const bodyLine = lines[j]!;
              bodyLines.push(bodyLine);

              for (const char of bodyLine) {
                if (char === '{') { depth++; started = true; }
                else if (char === '}') depth--;
              }

              if (started && depth <= 0) break;
            }

            endpoints.push({
              endpoint: match[2] ?? match[1] ?? 'unknown',
              httpMethod: methodExtractor(match),
              filePath: file.relativePath,
              line: i + 1,
              functionBody: bodyLines.join('\n'),
            });
            break;
          }
        }
      }
    }

    return endpoints;
  }

  private findServiceCalls(functionBody: string): string[] {
    const services: string[] = [];
    const seen = new Set<string>();

    for (const pattern of SERVICE_CALL_PATTERNS) {
      const matches = functionBody.matchAll(new RegExp(pattern, 'g'));
      for (const match of matches) {
        const name = match[1];
        if (name && !seen.has(name)) {
          seen.add(name);
          services.push(name);
        }
      }
    }

    return services;
  }

  private findRelatedQueries(
    endpoint: EndpointInfo,
    queries: QueryInstance[],
    files: ProjectFile[],
  ): QueryInstance[] {
    const related: QueryInstance[] = [];

    // Direct queries in the same file
    for (const q of queries) {
      if (q.filePath === endpoint.filePath) {
        related.push(q);
      }
    }

    // Queries in service files referenced by the endpoint
    const serviceNames = this.findServiceCalls(endpoint.functionBody);
    for (const serviceName of serviceNames) {
      const serviceFile = files.find(f =>
        f.relativePath.toLowerCase().includes(serviceName.toLowerCase().replace(/service|repository|controller/i, '')),
      );
      if (serviceFile) {
        for (const q of queries) {
          if (q.filePath === serviceFile.relativePath) {
            related.push(q);
          }
        }
      }
    }

    return related;
  }
}
