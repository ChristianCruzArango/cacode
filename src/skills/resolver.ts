import fs from 'node:fs';
import path from 'node:path';
import { logger } from '../utils/logger.js';

export interface SkillEntry {
  name: string;
  repo: string;
  path: string;
  compiledPath?: string;
  description: string;
  tags: string[];
}

interface SkillsMapRaw {
  [key: string]: SkillEntry[] | Record<string, SkillEntry[]>;
}

interface SkillsMap {
  frameworks: Record<string, SkillEntry[]>;
  common: Record<string, SkillEntry[]>;
}

function parseSkillsMap(raw: SkillsMapRaw): SkillsMap {
  const frameworks: Record<string, SkillEntry[]> = {};
  let common: Record<string, SkillEntry[]> = {};

  for (const [key, value] of Object.entries(raw)) {
    if (key === '_common') {
      common = value as Record<string, SkillEntry[]>;
    } else {
      frameworks[key] = value as SkillEntry[];
    }
  }

  return { frameworks, common };
}

/**
 * Resolves which skills to fetch based on detected frameworks, languages, and analysis categories.
 */
export function resolveSkills(
  detection: {
    languages: Array<{ language: string }>;
    frameworks: Array<{ name: string }>;
    database?: { type: string };
  },
  categories: string[],
): SkillEntry[] {
  const raw = loadSkillsMap();
  if (!raw) return [];

  const map = parseSkillsMap(raw);
  const skills: SkillEntry[] = [];
  const seen = new Set<string>();

  // By framework
  for (const fw of detection.frameworks) {
    const fwSkills = map.frameworks[fw.name] ?? [];
    for (const skill of fwSkills) {
      if (!seen.has(skill.name)) {
        seen.add(skill.name);
        skills.push(skill);
      }
    }
  }

  // By language (from _common)
  for (const lang of detection.languages) {
    const langKey = lang.language.toLowerCase();
    const langSkills = map.common[langKey] ?? [];
    for (const skill of langSkills) {
      if (!seen.has(skill.name)) {
        seen.add(skill.name);
        skills.push(skill);
      }
    }
  }

  // By analysis category (security, database, architecture)
  for (const cat of categories) {
    const catSkills = map.common[cat] ?? [];
    for (const skill of catSkills) {
      if (!seen.has(skill.name)) {
        seen.add(skill.name);
        skills.push(skill);
      }
    }
  }

  // Limit to 5 skills max to keep prompt reasonable
  return skills.slice(0, 5);
}

function loadSkillsMap(): SkillsMapRaw | null {
  const paths = [
    path.join(import.meta.dirname ?? __dirname, '..', 'mcp-registry', 'skills-map.json'),
    path.join(import.meta.dirname ?? __dirname, '..', '..', 'mcp-registry', 'skills-map.json'),
    path.join(process.cwd(), 'mcp-registry', 'skills-map.json'),
  ];

  for (const p of paths) {
    try {
      const data = JSON.parse(fs.readFileSync(p, 'utf-8'));
      logger.debug(`Loaded skills-map from: ${p}`);
      return data;
    } catch { /* next */ }
  }

  logger.debug('skills-map.json not found');
  return null;
}
