import fs from 'node:fs';
import path from 'node:path';
import Handlebars from 'handlebars';
import type { AnalysisReport, Issue, CategoryScore, DatabaseSchema, TableInfo } from '../types/index.js';
import type { ReportConfig } from '../config/types.js';
import { logger } from '../utils/logger.js';
import { REPORT_CSS } from './embedded-styles.js';
import { REPORT_JS } from './embedded-scripts.js';
import { getTranslations } from '../i18n/index.js';
import type { Translations } from '../i18n/index.js';

function getScoreColor(score: number): string {
  if (score >= 80) return '#3fb950';
  if (score >= 60) return '#58a6ff';
  if (score >= 40) return '#d29922';
  return '#f85149';
}

function getScoreLabel(score: number, t: Translations): string {
  if (score >= 80) return t.scoreExcellent;
  if (score >= 60) return t.scoreGood;
  if (score >= 40) return t.scoreFair;
  return t.scoreNeedsWork;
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

function buildHTML(report: AnalysisReport, t: Translations, language: string): string {
  const css = REPORT_CSS;
  const js = REPORT_JS;
  const score = report.overallScore;
  const donut = generateDonutSVG(score);
  const scoreColor = getScoreColor(score);
  const scoreLabel = getScoreLabel(score, t);

  const criticals = report.issues.filter(i => i.severity === 'critical').length;
  const warnings = report.issues.filter(i => i.severity === 'warning').length;
  const infos = report.issues.filter(i => i.severity === 'info').length;

  const categoriesHTML = report.categories.map(cat => buildCategoryHTML(cat, t)).join('');
  const dbSectionHTML = report.dbAnalysis ? buildDBSectionHTML(report.dbAnalysis.schema, report.dbAnalysis.issues, t) : '';

  const timestamp = new Date(report.timestamp).toLocaleString(language === 'es' ? 'es-ES' : 'en-US');
  const durationSec = (report.metadata.duration / 1000).toFixed(1);

  // Extract clean project name from path
  const projectName = path.basename(report.projectPath) || report.projectPath;

  // Build language tags
  const langTags = report.detection.languages.slice(0, 5).map(l =>
    `<span class="tag tag-lang">${escapeHTML(l.language)} <span class="tag-pct">${l.percentage}%</span></span>`
  ).join('');

  // Build framework tags
  const frameworkTags = report.detection.frameworks.map(f =>
    `<span class="tag tag-framework">${escapeHTML(f.name)}</span>`
  ).join('');

  // Build executive summary
  const executiveSummaryHTML = buildExecutiveSummaryHTML(report, t);

  return `<!DOCTYPE html>
<html lang="${language}" data-theme="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${t.reportTitle} - ${projectName}</title>
  <style>${css}</style>
</head>
<body>
  <button class="theme-toggle" title="Toggle theme">\u2600\uFE0F ${t.themeLight}</button>

  <div class="container">
    <header class="report-header">
      <div class="header-top">
        <h1>${t.reportTitle}</h1>
        <span class="header-project">${escapeHTML(projectName)}</span>
      </div>
      <div class="header-meta">
        <div class="meta-item">
          <span class="meta-label">${t.provider}</span>
          <span class="meta-value">${report.metadata.provider}/${report.metadata.model}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">${t.date}</span>
          <span class="meta-value">${timestamp}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">${t.files}</span>
          <span class="meta-value">${report.metadata.analyzedFiles} ${t.filesAnalyzed} ${durationSec}s</span>
        </div>
      </div>
      <div class="header-tags">
        ${langTags ? `<div class="tag-group">
          <span class="tag-group-label">${t.languages}</span>
          ${langTags}
        </div>` : ''}
        ${frameworkTags ? `<div class="tag-group">
          <span class="tag-group-label">${t.frameworks}</span>
          ${frameworkTags}
        </div>` : ''}
      </div>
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
            <div class="category-name">${t.categoryNames[cat.category] ?? cat.category.replace('-', ' ')}</div>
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
      <span class="chip critical">\u25CF ${criticals} ${t.critical}</span>
      <span class="chip warning">\u25CF ${warnings} ${t.warning}</span>
      <span class="chip info">\u25CF ${infos} ${t.info}</span>
    </div>

    <!-- Executive Summary -->
    ${executiveSummaryHTML}

    <!-- Filters -->
    <div class="filters">
      <button class="filter-btn" data-severity="critical">${t.critical}</button>
      <button class="filter-btn" data-severity="warning">${t.warning}</button>
      <button class="filter-btn" data-severity="info">${t.info}</button>
      <span style="color: var(--text-muted); margin: 0 8px;">|</span>
      ${report.categories.map(cat => `
        <button class="filter-btn" data-category="${cat.category}">${t.categoryNames[cat.category] ?? cat.category.replace('-', ' ')}</button>
      `).join('')}
      <input type="text" class="search-input" placeholder="${t.searchIssues}">
    </div>

    <!-- Categories -->
    ${categoriesHTML}

    <!-- Database Section -->
    ${dbSectionHTML}

    <!-- Footer -->
    <footer class="report-footer">
      <p>${t.generatedBy}</p>
      <p>${t.provider}: ${report.metadata.provider} &middot; ${t.model}: ${report.metadata.model}</p>
    </footer>
  </div>

  <script>${js}</script>
</body>
</html>`;
}

function buildExecutiveSummaryHTML(report: AnalysisReport, t: Translations): string {
  const issues = report.issues;
  const criticals = issues.filter(i => i.severity === 'critical');
  const warnings = issues.filter(i => i.severity === 'warning');

  if (issues.length === 0) {
    return `
      <section class="executive-summary">
        <h2>${t.executiveSummary}</h2>
        <p class="summary-text">${t.noIssuesDetected}</p>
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
    insights.push(t.criticalIssuesRequireAttention(criticals.length));
  }
  if (warnings.length > 0) {
    insights.push(t.warningsShouldBeReviewed(warnings.length));
  }

  const worstCategory = report.categories.reduce((a, b) => a.score < b.score ? a : b);
  if (worstCategory.score < 80) {
    const catName = t.categoryNames[worstCategory.category] ?? worstCategory.category.replace('-', ' ');
    insights.push(t.weakestArea(catName, worstCategory.score));
  }

  // Static-only insights
  if (report.metadata.provider === 'static-only') {
    insights.push(`<em>${t.staticOnlySummary}</em>`);

    // Framework-specific tips
    const frameworks = report.detection.frameworks.map(f => f.name.toLowerCase());
    if (frameworks.some(f => f === 'laravel')) {
      insights.push(`<strong>${t.frameworkTipPrefix}:</strong> ${t.laravelStaticTip}`);
    } else if (frameworks.some(f => f === 'angular')) {
      insights.push(`<strong>${t.frameworkTipPrefix}:</strong> ${t.angularStaticTip}`);
    } else if (frameworks.some(f => f === 'react' || f === 'next.js')) {
      insights.push(`<strong>${t.frameworkTipPrefix}:</strong> ${t.reactStaticTip}`);
    } else if (frameworks.some(f => f === 'django')) {
      insights.push(`<strong>${t.frameworkTipPrefix}:</strong> ${t.djangoStaticTip}`);
    }
  }

  // Sources breakdown
  const sourceRules = issues.filter(i => i.source === 'rule').length;
  const sourceLLM = issues.filter(i => i.source === 'llm').length;
  const sourceMCP = issues.filter(i => i.source === 'mcp').length;
  let sourceText = '';
  if (sourceRules > 0) sourceText += `${sourceRules} ${t.fromStaticRules}`;
  if (sourceLLM > 0) sourceText += `${sourceText ? ', ' : ''}${sourceLLM} ${t.fromLLMAnalysis}`;
  if (sourceMCP > 0) sourceText += `${sourceText ? ', ' : ''}${sourceMCP} ${t.fromMCPTools}`;

  return `
    <section class="executive-summary">
      <h2>${t.executiveSummary}</h2>
      <div class="summary-grid">
        <div class="summary-insights">
          <h3>${t.keyFindings}</h3>
          <ul class="insights-list">
            ${insights.map(i => `<li>${i}</li>`).join('')}
          </ul>
          ${sourceText ? `<p class="source-breakdown">${t.sources}: ${sourceText}.</p>` : ''}
        </div>
        ${topIssuesHTML ? `
          <div class="summary-top-issues">
            <h3>${t.topCriticalIssues}</h3>
            ${topIssuesHTML}
          </div>
        ` : ''}
      </div>
    </section>`;
}

function buildCategoryHTML(cat: CategoryScore, t: Translations): string {
  const categoryTitle = t.categoryNames[cat.category] ?? cat.category.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase());

  if (cat.issues.length === 0) {
    return `
    <section class="category-section" data-category="${cat.category}">
      <div class="category-header">
        <h2>
          <span class="collapse-arrow">\u25BC</span>
          ${categoryTitle}
          <span class="badge" style="background: ${getScoreColor(cat.score)}20; color: ${getScoreColor(cat.score)}">0 ${t.issues}</span>
        </h2>
        <span style="color: ${getScoreColor(cat.score)}; font-weight: 600">${cat.score}/100</span>
      </div>
      <div class="category-content">
        <p class="no-issues-msg">${t.noIssuesInCategory}</p>
      </div>
    </section>`;
  }

  const issuesHTML = cat.issues.map(issue => buildIssueHTML(issue, t)).join('');

  return `
    <section class="category-section" data-category="${cat.category}">
      <div class="category-header">
        <h2>
          <span class="collapse-arrow">\u25BC</span>
          ${categoryTitle}
          <span class="badge" style="background: ${getScoreColor(cat.score)}20; color: ${getScoreColor(cat.score)}">${cat.issues.length} ${t.issues}</span>
        </h2>
        <span style="color: ${getScoreColor(cat.score)}; font-weight: 600">${cat.score}/100</span>
      </div>
      <div class="category-content">
        ${issuesHTML}
      </div>
    </section>`;
}

function buildIssueHTML(issue: Issue, t: Translations): string {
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
            <div class="issue-suggestion-label">${t.suggestion}</div>
            <p>${escapeHTML(issue.suggestion)}</p>
          </div>
        ` : ''}
        ${issue.codeSnippet ? `<pre class="code-snippet">${escapeHTML(issue.codeSnippet)}</pre>` : ''}
        <div class="issue-location">
          ${escapeHTML(issue.filePath)}${issue.startLine ? `:${issue.startLine}` : ''}
          ${issue.tableName ? ` | ${t.table}: ${escapeHTML(issue.tableName)}` : ''}
        </div>
      </div>
    </div>`;
}

function buildDBSectionHTML(schema: DatabaseSchema, issues: Issue[], t: Translations): string {
  if (schema.tables.length === 0 && issues.length === 0) return '';

  const erDiagram = generateERDiagramSVG(schema);
  const tablesHTML = schema.tables.map(table => buildTableCardHTML(table)).join('');
  const issuesHTML = issues.map(i => buildIssueHTML(i, t)).join('');

  return `
    <section class="db-section">
      <h2>${t.dbAnalysis} (${schema.type})</h2>
      <div class="db-content">
        ${erDiagram ? `
          <h3 style="margin-bottom: 12px; color: var(--text-secondary)">${t.dbERDiagram}</h3>
          <div class="er-diagram">${erDiagram}</div>
        ` : ''}

        <h3 style="margin: 24px 0 12px; color: var(--text-secondary)">${t.dbTables} (${schema.tables.length})</h3>
        <div class="table-grid">${tablesHTML}</div>

        ${issues.length > 0 ? `
          <h3 style="margin: 24px 0 12px; color: var(--text-secondary)">${t.dbIssues} (${issues.length})</h3>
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

  const language = config.language ?? 'en';
  const t = getTranslations(language);
  const html = buildHTML(report, t, language);
  const htmlPath = path.join(outputDir, `report-${new Date().toISOString().slice(0, 10)}.html`);
  fs.writeFileSync(htmlPath, html, 'utf-8');

  logger.debug(`Report written to ${htmlPath} (${(html.length / 1024).toFixed(1)} KB)`);
  return htmlPath;
}
