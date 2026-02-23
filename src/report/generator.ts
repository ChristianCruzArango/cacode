import fs from 'node:fs';
import path from 'node:path';
import Handlebars from 'handlebars';
import type { AnalysisReport, Issue, CategoryScore, DatabaseSchema, TableInfo } from '../types/index.js';
import type { ReportConfig } from '../config/types.js';
import { logger } from '../utils/logger.js';
import { REPORT_CSS } from './embedded-styles.js';
import { REPORT_JS } from './embedded-scripts.js';

function getScoreColor(score: number): string {
  if (score >= 80) return '#3fb950';
  if (score >= 60) return '#58a6ff';
  if (score >= 40) return '#d29922';
  return '#f85149';
}

function getScoreLabel(score: number): string {
  if (score >= 80) return 'Excellent';
  if (score >= 60) return 'Good';
  if (score >= 40) return 'Fair';
  return 'Needs Work';
}

function generateDonutSVG(score: number): string {
  const radius = 80;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const color = getScoreColor(score);

  return `<svg viewBox="0 0 200 200" width="200" height="200">
    <circle cx="100" cy="100" r="${radius}" fill="none" stroke="var(--bg-tertiary)" stroke-width="12"/>
    <circle class="donut-progress" cx="100" cy="100" r="${radius}" fill="none"
      stroke="${color}" stroke-width="12" stroke-linecap="round"
      stroke-dasharray="${circumference}" stroke-dashoffset="${circumference}"
      data-target="${offset}"/>
  </svg>`;
}

function generateERDiagramSVG(schema: DatabaseSchema): string {
  if (schema.tables.length === 0) return '';

  const tableWidth = 220;
  const tableHeaderHeight = 32;
  const columnHeight = 22;
  const padding = 40;
  const cols = Math.ceil(Math.sqrt(schema.tables.length));

  const positions: Map<string, { x: number; y: number; height: number }> = new Map();

  let maxHeight = 0;
  schema.tables.forEach((table, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const height = tableHeaderHeight + table.columns.length * columnHeight + 8;
    const x = padding + col * (tableWidth + padding);
    const y = padding + row * (200 + padding);
    positions.set(table.name, { x, y, height });
    maxHeight = Math.max(maxHeight, y + height);
  });

  const svgWidth = padding + cols * (tableWidth + padding);
  const svgHeight = maxHeight + padding;

  let svg = `<svg viewBox="0 0 ${svgWidth} ${svgHeight}" xmlns="http://www.w3.org/2000/svg" style="font-family: var(--font-mono); font-size: 11px;">`;

  // Draw relations
  for (const rel of schema.relations) {
    const from = positions.get(rel.fromTable);
    const to = positions.get(rel.toTable);
    if (from && to) {
      const x1 = from.x + tableWidth;
      const y1 = from.y + tableHeaderHeight + 10;
      const x2 = to.x;
      const y2 = to.y + tableHeaderHeight + 10;
      svg += `<path d="M${x1},${y1} C${x1 + 40},${y1} ${x2 - 40},${y2} ${x2},${y2}"
        fill="none" stroke="var(--accent-blue)" stroke-width="1.5" opacity="0.5"
        marker-end="url(#arrowhead)"/>`;
    }
  }

  // Arrow marker
  svg += `<defs><marker id="arrowhead" markerWidth="10" markerHeight="7" refX="10" refY="3.5" orient="auto">
    <polygon points="0 0, 10 3.5, 0 7" fill="var(--accent-blue)" opacity="0.5"/>
  </marker></defs>`;

  // Draw tables
  for (const table of schema.tables) {
    const pos = positions.get(table.name);
    if (!pos) continue;
    const { x, y } = pos;
    const height = tableHeaderHeight + table.columns.length * columnHeight + 8;

    svg += `<rect x="${x}" y="${y}" width="${tableWidth}" height="${height}" rx="6"
      fill="var(--bg-secondary)" stroke="var(--border-color)" stroke-width="1"/>`;
    svg += `<rect x="${x}" y="${y}" width="${tableWidth}" height="${tableHeaderHeight}" rx="6"
      fill="var(--accent-blue)" opacity="0.15"/>`;
    svg += `<text x="${x + 12}" y="${y + 21}" fill="var(--text-primary)" font-weight="600" font-size="12">${table.name}</text>`;

    table.columns.forEach((col, ci) => {
      const cy = y + tableHeaderHeight + ci * columnHeight + 16;
      const prefix = col.isPrimaryKey ? 'PK ' : col.isForeignKey ? 'FK ' : '   ';
      const color = col.isPrimaryKey ? 'var(--accent-purple)' : col.isForeignKey ? 'var(--accent-blue)' : 'var(--text-secondary)';
      svg += `<text x="${x + 12}" y="${cy}" fill="${color}" font-size="10">
        <tspan font-weight="${col.isPrimaryKey ? '600' : '400'}">${prefix}${col.name}</tspan>
        <tspan fill="var(--text-muted)" dx="4">${col.type}</tspan>
      </text>`;
    });
  }

  svg += '</svg>';
  return svg;
}

function buildHTML(report: AnalysisReport): string {
  const css = REPORT_CSS;
  const js = REPORT_JS;
  const score = report.overallScore;
  const donut = generateDonutSVG(score);
  const scoreColor = getScoreColor(score);
  const scoreLabel = getScoreLabel(score);

  const criticals = report.issues.filter(i => i.severity === 'critical').length;
  const warnings = report.issues.filter(i => i.severity === 'warning').length;
  const infos = report.issues.filter(i => i.severity === 'info').length;

  const categoriesHTML = report.categories.map(cat => buildCategoryHTML(cat)).join('');
  const dbSectionHTML = report.dbAnalysis ? buildDBSectionHTML(report.dbAnalysis.schema, report.dbAnalysis.issues) : '';

  const timestamp = new Date(report.timestamp).toLocaleString();
  const langsList = report.detection.languages.slice(0, 5).map(l => `${l.language} (${l.percentage}%)`).join(', ');

  // Build executive summary
  const executiveSummaryHTML = buildExecutiveSummaryHTML(report);

  return `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CACode Report - ${timestamp}</title>
  <style>${css}</style>
</head>
<body>
  <button class="theme-toggle" title="Toggle theme">☀️ Light</button>

  <div class="container">
    <header class="report-header">
      <h1>CACode Report</h1>
      <p class="subtitle">${report.projectPath} &middot; ${timestamp} &middot; ${report.metadata.provider}/${report.metadata.model}</p>
      <p class="subtitle">Languages: ${langsList} &middot; ${report.metadata.analyzedFiles} files analyzed in ${(report.metadata.duration / 1000).toFixed(1)}s</p>
    </header>

    <!-- Score Section -->
    <section class="score-section">
      <div class="donut-container">
        ${donut}
        <div class="score-text">
          <div class="score-number" data-score="${score}" style="color: ${scoreColor}">0</div>
          <div class="score-label">${scoreLabel}</div>
        </div>
      </div>
      <div class="score-breakdown">
        ${report.categories.map(cat => `
          <div class="score-card">
            <div class="category-name">${cat.category.replace('-', ' ')}</div>
            <div class="category-score" style="color: ${getScoreColor(cat.score)}">${cat.score}</div>
            <div class="category-bar">
              <div class="category-bar-fill" data-width="${cat.score}" style="width: 0%; background: ${getScoreColor(cat.score)}"></div>
            </div>
          </div>
        `).join('')}
      </div>
    </section>

    <!-- Summary Chips -->
    <div class="summary-chips">
      <span class="chip critical">● ${criticals} Critical</span>
      <span class="chip warning">● ${warnings} Warning</span>
      <span class="chip info">● ${infos} Info</span>
    </div>

    <!-- Executive Summary -->
    ${executiveSummaryHTML}

    <!-- Filters -->
    <div class="filters">
      <button class="filter-btn" data-severity="critical">Critical</button>
      <button class="filter-btn" data-severity="warning">Warning</button>
      <button class="filter-btn" data-severity="info">Info</button>
      <span style="color: var(--text-muted); margin: 0 8px;">|</span>
      ${report.categories.map(cat => `
        <button class="filter-btn" data-category="${cat.category}">${cat.category.replace('-', ' ')}</button>
      `).join('')}
      <input type="text" class="search-input" placeholder="Search issues...">
    </div>

    <!-- Categories -->
    ${categoriesHTML}

    <!-- Database Section -->
    ${dbSectionHTML}

    <!-- Footer -->
    <footer class="report-footer">
      <p>Generated by CACode v1.0.0</p>
      <p>Provider: ${report.metadata.provider} &middot; Model: ${report.metadata.model}</p>
    </footer>
  </div>

  <script>${js}</script>
</body>
</html>`;
}

function buildExecutiveSummaryHTML(report: AnalysisReport): string {
  const issues = report.issues;
  const criticals = issues.filter(i => i.severity === 'critical');
  const warnings = issues.filter(i => i.severity === 'warning');

  if (issues.length === 0) {
    return `
      <section class="executive-summary">
        <h2>Executive Summary</h2>
        <p class="summary-text">No issues were detected in the analyzed code. This could mean the code follows best practices,
        or the analysis was limited to static rules only (no LLM provider was available).</p>
      </section>`;
  }

  // Group by category for summary
  const catCounts = new Map<string, number>();
  for (const issue of issues) {
    catCounts.set(issue.category, (catCounts.get(issue.category) ?? 0) + 1);
  }

  // Get top critical issues
  const topIssues = criticals.slice(0, 3);
  const topIssuesHTML = topIssues.map(issue => `
    <div class="top-issue">
      <span class="severity-dot critical"></span>
      <div>
        <strong>${escapeHTML(issue.title)}</strong>
        <span class="top-issue-location">${escapeHTML(issue.filePath)}${issue.startLine ? `:${issue.startLine}` : ''}</span>
      </div>
    </div>
  `).join('');

  // Build insights
  const insights: string[] = [];

  if (criticals.length > 0) {
    insights.push(`<strong>${criticals.length}</strong> critical issue${criticals.length > 1 ? 's' : ''} require${criticals.length === 1 ? 's' : ''} immediate attention.`);
  }
  if (warnings.length > 0) {
    insights.push(`<strong>${warnings.length}</strong> warning${warnings.length > 1 ? 's' : ''} should be reviewed and addressed.`);
  }

  const worstCategory = report.categories.reduce((a, b) => a.score < b.score ? a : b);
  if (worstCategory.score < 80) {
    insights.push(`<strong>${worstCategory.category.replace('-', ' ')}</strong> is the weakest area with a score of <strong>${worstCategory.score}/100</strong>.`);
  }

  // Sources breakdown
  const sourceRules = issues.filter(i => i.source === 'rule').length;
  const sourceLLM = issues.filter(i => i.source === 'llm').length;
  const sourceMCP = issues.filter(i => i.source === 'mcp').length;
  let sourceText = '';
  if (sourceRules > 0) sourceText += `${sourceRules} from static rules`;
  if (sourceLLM > 0) sourceText += `${sourceText ? ', ' : ''}${sourceLLM} from LLM analysis`;
  if (sourceMCP > 0) sourceText += `${sourceText ? ', ' : ''}${sourceMCP} from MCP tools`;

  return `
    <section class="executive-summary">
      <h2>Executive Summary</h2>
      <div class="summary-grid">
        <div class="summary-insights">
          <h3>Key Findings</h3>
          <ul class="insights-list">
            ${insights.map(i => `<li>${i}</li>`).join('')}
          </ul>
          ${sourceText ? `<p class="source-breakdown">Sources: ${sourceText}.</p>` : ''}
        </div>
        ${topIssuesHTML ? `
          <div class="summary-top-issues">
            <h3>Top Critical Issues</h3>
            ${topIssuesHTML}
          </div>
        ` : ''}
      </div>
    </section>`;
}

function buildCategoryHTML(cat: CategoryScore): string {
  const categoryTitle = cat.category.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase());

  if (cat.issues.length === 0) {
    return `
    <section class="category-section" data-category="${cat.category}">
      <div class="category-header">
        <h2>
          <span class="collapse-arrow">▼</span>
          ${categoryTitle}
          <span class="badge" style="background: ${getScoreColor(cat.score)}20; color: ${getScoreColor(cat.score)}">0 issues</span>
        </h2>
        <span style="color: ${getScoreColor(cat.score)}; font-weight: 600">${cat.score}/100</span>
      </div>
      <div class="category-content">
        <p class="no-issues-msg">No issues detected in this category.</p>
      </div>
    </section>`;
  }

  const issuesHTML = cat.issues.map(issue => buildIssueHTML(issue)).join('');

  return `
    <section class="category-section" data-category="${cat.category}">
      <div class="category-header">
        <h2>
          <span class="collapse-arrow">▼</span>
          ${categoryTitle}
          <span class="badge" style="background: ${getScoreColor(cat.score)}20; color: ${getScoreColor(cat.score)}">${cat.issues.length} issues</span>
        </h2>
        <span style="color: ${getScoreColor(cat.score)}; font-weight: 600">${cat.score}/100</span>
      </div>
      <div class="category-content">
        ${issuesHTML}
      </div>
    </section>`;
}

function buildIssueHTML(issue: Issue): string {
  return `
    <div class="issue-card" data-severity="${issue.severity}" data-category="${issue.category}">
      <div class="issue-card-header">
        <span class="severity-dot ${issue.severity}"></span>
        <span class="issue-title">${escapeHTML(issue.title)}</span>
        <span class="issue-source">${issue.source}</span>
      </div>
      <div class="issue-body">
        <p class="issue-description">${escapeHTML(issue.description)}</p>
        ${issue.suggestion ? `
          <div class="issue-suggestion">
            <div class="issue-suggestion-label">Suggestion</div>
            <p>${escapeHTML(issue.suggestion)}</p>
          </div>
        ` : ''}
        ${issue.codeSnippet ? `<pre class="code-snippet">${escapeHTML(issue.codeSnippet)}</pre>` : ''}
        <div class="issue-location">
          ${escapeHTML(issue.filePath)}${issue.startLine ? `:${issue.startLine}` : ''}
          ${issue.tableName ? ` | Table: ${escapeHTML(issue.tableName)}` : ''}
        </div>
      </div>
    </div>`;
}

function buildDBSectionHTML(schema: DatabaseSchema, issues: Issue[]): string {
  if (schema.tables.length === 0 && issues.length === 0) return '';

  const erDiagram = generateERDiagramSVG(schema);
  const tablesHTML = schema.tables.map(table => buildTableCardHTML(table)).join('');
  const issuesHTML = issues.map(i => buildIssueHTML(i)).join('');

  return `
    <section class="db-section">
      <h2>Database Analysis (${schema.type})</h2>
      <div class="db-content">
        ${erDiagram ? `
          <h3 style="margin-bottom: 12px; color: var(--text-secondary)">Entity Relationship Diagram</h3>
          <div class="er-diagram">${erDiagram}</div>
        ` : ''}

        <h3 style="margin: 24px 0 12px; color: var(--text-secondary)">Tables (${schema.tables.length})</h3>
        <div class="table-grid">${tablesHTML}</div>

        ${issues.length > 0 ? `
          <h3 style="margin: 24px 0 12px; color: var(--text-secondary)">Database Issues (${issues.length})</h3>
          ${issuesHTML}
        ` : ''}
      </div>
    </section>`;
}

function buildTableCardHTML(table: TableInfo): string {
  return `
    <div class="table-card">
      <div class="table-card-header">${escapeHTML(table.name)}</div>
      <div class="table-card-body">
        ${table.columns.map(col => `
          <div class="column-row">
            <span class="column-name">${escapeHTML(col.name)}</span>
            <span>
              <span class="column-type">${escapeHTML(col.type)}</span>
              <span class="column-badges">
                ${col.isPrimaryKey ? '<span class="column-badge pk">PK</span>' : ''}
                ${col.isForeignKey ? '<span class="column-badge fk">FK</span>' : ''}
                ${col.nullable ? '<span class="column-badge nullable">NULL</span>' : ''}
              </span>
            </span>
          </div>
        `).join('')}
      </div>
    </div>`;
}

function escapeHTML(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export async function generateReport(report: AnalysisReport, config: ReportConfig): Promise<string> {
  const outputDir = path.resolve(config.outputDir);
  fs.mkdirSync(outputDir, { recursive: true });

  if (config.format === 'json') {
    const jsonPath = path.join(outputDir, `report-${new Date().toISOString().slice(0, 10)}.json`);
    fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2), 'utf-8');
    return jsonPath;
  }

  const html = buildHTML(report);
  const htmlPath = path.join(outputDir, `report-${new Date().toISOString().slice(0, 10)}.html`);
  fs.writeFileSync(htmlPath, html, 'utf-8');

  logger.debug(`Report written to ${htmlPath} (${(html.length / 1024).toFixed(1)} KB)`);
  return htmlPath;
}
