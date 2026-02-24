import fs from 'node:fs';
import path from 'node:path';
import type { FrameworkResult } from '../types/index.js';

interface FrameworkSignature {
  name: string;
  language: string;
  indicators: {
    file?: string;
    packageDep?: string;
    pythonDep?: string;
    composerDep?: string;
    fileContent?: { file: string; pattern: RegExp };
  }[];
}

const FRAMEWORK_SIGNATURES: FrameworkSignature[] = [
  // JavaScript/TypeScript
  { name: 'React', language: 'TypeScript', indicators: [
    { packageDep: 'react' }, { packageDep: 'next' },
  ]},
  { name: 'Vue', language: 'TypeScript', indicators: [
    { packageDep: 'vue' }, { packageDep: 'nuxt' },
  ]},
  { name: 'Angular', language: 'TypeScript', indicators: [
    { packageDep: '@angular/core' },
  ]},
  { name: 'Svelte', language: 'TypeScript', indicators: [
    { packageDep: 'svelte' },
  ]},
  { name: 'Express', language: 'TypeScript', indicators: [
    { packageDep: 'express' },
  ]},
  { name: 'NestJS', language: 'TypeScript', indicators: [
    { packageDep: '@nestjs/core' },
  ]},
  { name: 'Fastify', language: 'TypeScript', indicators: [
    { packageDep: 'fastify' },
  ]},
  { name: 'Next.js', language: 'TypeScript', indicators: [
    { packageDep: 'next' }, { file: 'next.config.js' }, { file: 'next.config.mjs' },
  ]},
  // Python
  { name: 'Django', language: 'Python', indicators: [
    { pythonDep: 'django' }, { file: 'manage.py' },
  ]},
  { name: 'Flask', language: 'Python', indicators: [
    { pythonDep: 'flask' },
  ]},
  { name: 'FastAPI', language: 'Python', indicators: [
    { pythonDep: 'fastapi' },
  ]},
  // ORM Detection
  { name: 'Prisma', language: 'TypeScript', indicators: [
    { packageDep: 'prisma' }, { packageDep: '@prisma/client' }, { file: 'prisma/schema.prisma' },
  ]},
  { name: 'TypeORM', language: 'TypeScript', indicators: [
    { packageDep: 'typeorm' },
  ]},
  { name: 'Sequelize', language: 'TypeScript', indicators: [
    { packageDep: 'sequelize' },
  ]},
  { name: 'Drizzle', language: 'TypeScript', indicators: [
    { packageDep: 'drizzle-orm' },
  ]},
  { name: 'SQLAlchemy', language: 'Python', indicators: [
    { pythonDep: 'sqlalchemy' },
  ]},
  // PHP
  { name: 'Laravel', language: 'PHP', indicators: [
    { file: 'artisan' },
    { composerDep: 'laravel/framework' },
  ]},
  { name: 'Symfony', language: 'PHP', indicators: [
    { composerDep: 'symfony/framework-bundle' },
  ]},
];

function readJsonSafe(filePath: string): Record<string, unknown> | null {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return null;
  }
}

function readFileSafe(filePath: string): string | null {
  try {
    return fs.readFileSync(filePath, 'utf-8');
  } catch {
    return null;
  }
}

export function detectFrameworks(projectPath: string): FrameworkResult[] {
  const results: FrameworkResult[] = [];

  // Read package.json for Node.js deps
  const pkgJson = readJsonSafe(path.join(projectPath, 'package.json'));
  const allDeps = new Set<string>();
  if (pkgJson) {
    for (const key of ['dependencies', 'devDependencies', 'peerDependencies']) {
      const deps = pkgJson[key];
      if (deps && typeof deps === 'object') {
        Object.keys(deps as object).forEach(d => allDeps.add(d));
      }
    }
  }

  // Read composer.json for PHP deps
  const composerJson = readJsonSafe(path.join(projectPath, 'composer.json'));
  const composerDeps = new Set<string>();
  if (composerJson) {
    for (const key of ['require', 'require-dev']) {
      const deps = composerJson[key];
      if (deps && typeof deps === 'object') {
        Object.keys(deps as object).forEach(d => composerDeps.add(d));
      }
    }
  }

  // Read Python deps
  const pythonDeps = new Set<string>();
  const reqFiles = ['requirements.txt', 'requirements.in', 'Pipfile'];
  for (const rf of reqFiles) {
    const content = readFileSafe(path.join(projectPath, rf));
    if (content) {
      content.split('\n').forEach(line => {
        const dep = line.trim().split(/[=<>!~[\]]/)[0]?.trim().toLowerCase();
        if (dep) pythonDeps.add(dep);
      });
    }
  }
  const pyprojectContent = readFileSafe(path.join(projectPath, 'pyproject.toml'));
  if (pyprojectContent) {
    const depMatches = pyprojectContent.match(/"([^"]+)"/g);
    if (depMatches) {
      depMatches.forEach(m => {
        const dep = m.replace(/"/g, '').split(/[=<>!~[\]]/)[0]?.trim().toLowerCase();
        if (dep) pythonDeps.add(dep);
      });
    }
  }

  for (const sig of FRAMEWORK_SIGNATURES) {
    let matches = 0;
    const total = sig.indicators.length;

    for (const ind of sig.indicators) {
      if (ind.packageDep && allDeps.has(ind.packageDep)) {
        matches++;
      }
      if (ind.pythonDep && pythonDeps.has(ind.pythonDep)) {
        matches++;
      }
      if (ind.composerDep && composerDeps.has(ind.composerDep)) {
        matches++;
      }
      if (ind.file && fs.existsSync(path.join(projectPath, ind.file))) {
        matches++;
      }
      if (ind.fileContent) {
        const content = readFileSafe(path.join(projectPath, ind.fileContent.file));
        if (content && ind.fileContent.pattern.test(content)) {
          matches++;
        }
      }
    }

    if (matches > 0) {
      results.push({
        name: sig.name,
        confidence: matches / total,
        language: sig.language,
      });
    }
  }

  return results.sort((a, b) => b.confidence - a.confidence);
}
