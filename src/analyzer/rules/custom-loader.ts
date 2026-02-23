import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import type { Issue, AnalysisCategory, IssueSeverity, ProjectFile } from '../../types/index.js';
import { logger } from '../../utils/logger.js';

interface CustomRule {
  id: string;
  category: AnalysisCategory;
  severity: IssueSeverity;
  title: string;
  description: string;
  suggestion?: string;
  pattern: string;
  languages?: string[];
  filePattern?: string;
}

interface CustomRuleFile {
  rules: CustomRule[];
}

export class CustomRuleLoader {
  private rules: CustomRule[] = [];

  async loadFromDirectory(rulesDir: string): Promise<void> {
    if (!fs.existsSync(rulesDir)) {
      logger.debug(`No custom rules directory found at ${rulesDir}`);
      return;
    }

    const files = fs.readdirSync(rulesDir).filter(f => f.endsWith('.yml') || f.endsWith('.yaml'));

    for (const file of files) {
      try {
        const content = fs.readFileSync(path.join(rulesDir, file), 'utf-8');
        const parsed = yaml.load(content) as CustomRuleFile;
        if (parsed?.rules) {
          this.rules.push(...parsed.rules);
          logger.debug(`Loaded ${parsed.rules.length} custom rules from ${file}`);
        }
      } catch (err) {
        logger.warn(`Failed to load custom rules from ${file}: ${(err as Error).message}`);
      }
    }
  }

  async loadFromExtends(extendsConfig: string[]): Promise<void> {
    for (const ext of extendsConfig) {
      try {
        // Try to resolve as npm package
        const resolved = require.resolve(ext);
        const content = fs.readFileSync(resolved, 'utf-8');
        const parsed = JSON.parse(content) as CustomRuleFile;
        if (parsed?.rules) {
          this.rules.push(...parsed.rules);
          logger.debug(`Loaded ${parsed.rules.length} rules from ${ext}`);
        }
      } catch (err) {
        logger.warn(`Could not load rules from ${ext}: ${(err as Error).message}`);
      }
    }
  }

  runRules(files: ProjectFile[]): Issue[] {
    const issues: Issue[] = [];
    let issueId = 0;

    for (const rule of this.rules) {
      const pattern = new RegExp(rule.pattern, 'gm');

      for (const file of files) {
        // Check language filter
        if (rule.languages && rule.languages.length > 0) {
          if (!rule.languages.includes(file.language)) continue;
        }

        // Check file pattern filter
        if (rule.filePattern) {
          const filePatternRegex = new RegExp(rule.filePattern);
          if (!filePatternRegex.test(file.relativePath)) continue;
        }

        const lines = file.content.split('\n');
        for (let i = 0; i < lines.length; i++) {
          if (pattern.test(lines[i]!)) {
            issues.push({
              id: `custom-${rule.id}-${issueId++}`,
              category: rule.category,
              severity: rule.severity,
              title: rule.title,
              description: rule.description,
              suggestion: rule.suggestion ?? '',
              filePath: file.relativePath,
              startLine: i + 1,
              endLine: i + 1,
              codeSnippet: lines[i]!.trim(),
              source: 'rule',
            });
          }
          // Reset regex lastIndex for next line
          pattern.lastIndex = 0;
        }
      }
    }

    return issues;
  }

  getRuleCount(): number {
    return this.rules.length;
  }
}
