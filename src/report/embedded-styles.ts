// Auto-generated: embedded CSS for self-contained HTML reports
// Source: src/report/assets/styles.css
export const REPORT_CSS = `:root {
  --bg-primary: #0d1117;
  --bg-secondary: #161b22;
  --bg-tertiary: #21262d;
  --text-primary: #e6edf3;
  --text-secondary: #8b949e;
  --text-muted: #484f58;
  --border-color: #30363d;
  --accent-blue: #58a6ff;
  --accent-green: #3fb950;
  --accent-yellow: #d29922;
  --accent-red: #f85149;
  --accent-purple: #bc8cff;
  --score-excellent: #3fb950;
  --score-good: #58a6ff;
  --score-fair: #d29922;
  --score-poor: #f85149;
  --shadow: 0 1px 3px rgba(0,0,0,0.3);
  --radius: 8px;
  --font-mono: 'SF Mono', 'Monaco', 'Menlo', 'Consolas', monospace;
  --font-sans: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif;
}
[data-theme="light"] {
  --bg-primary: #ffffff;
  --bg-secondary: #f6f8fa;
  --bg-tertiary: #eaeef2;
  --text-primary: #1f2328;
  --text-secondary: #656d76;
  --text-muted: #8b949e;
  --border-color: #d0d7de;
  --shadow: 0 1px 3px rgba(0,0,0,0.1);
}
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  font-family: var(--font-sans);
  background: var(--bg-primary);
  color: var(--text-primary);
  line-height: 1.6;
  min-height: 100vh;
}
.container { max-width: 1200px; margin: 0 auto; padding: 24px; }
.report-header { padding: 32px; border: 1px solid var(--border-color); border-radius: var(--radius); background: var(--bg-secondary); margin-bottom: 32px; }
.header-top { display: flex; align-items: center; gap: 16px; margin-bottom: 20px; flex-wrap: wrap; }
.header-top h1 { font-size: 1.8rem; margin: 0; }
.header-project { font-size: 1rem; color: var(--accent-blue); background: rgba(88,166,255,0.1); padding: 4px 14px; border-radius: 20px; font-weight: 600; }
.header-meta { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; padding: 16px 0; border-top: 1px solid var(--border-color); border-bottom: 1px solid var(--border-color); }
.meta-item { display: flex; flex-direction: column; gap: 2px; }
.meta-label { font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600; }
.meta-value { font-size: 0.9rem; color: var(--text-primary); }
.header-tags { display: flex; gap: 24px; padding-top: 16px; flex-wrap: wrap; }
.tag-group { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.tag-group-label { font-size: 0.8rem; color: var(--text-muted); font-weight: 600; }
.tag { display: inline-flex; align-items: center; gap: 4px; padding: 4px 12px; border-radius: 14px; font-size: 0.8rem; font-weight: 500; }
.tag-lang { background: rgba(88,166,255,0.1); color: var(--accent-blue); }
.tag-lang .tag-pct { opacity: 0.7; font-size: 0.7rem; }
.tag-framework { background: rgba(188,140,255,0.15); color: var(--accent-purple); font-weight: 600; }
.score-section { display: flex; align-items: center; justify-content: center; gap: 48px; margin: 32px 0; flex-wrap: wrap; }
.donut-container { position: relative; width: 200px; height: 200px; }
.donut-container svg { width: 100%; height: 100%; transform: rotate(-90deg); }
.donut-container .score-text { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); text-align: center; }
.donut-container .score-number { font-size: 3rem; font-weight: 700; }
.donut-container .score-label { color: var(--text-secondary); font-size: 0.85rem; }
.score-breakdown { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; flex: 1; min-width: 300px; }
.score-card { background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: var(--radius); padding: 16px; }
.score-card .category-name { font-size: 0.85rem; color: var(--text-secondary); text-transform: capitalize; margin-bottom: 4px; }
.score-card .category-score { font-size: 1.5rem; font-weight: 600; }
.score-card .category-bar { height: 4px; background: var(--bg-tertiary); border-radius: 2px; margin-top: 8px; overflow: hidden; }
.score-card .category-bar-fill { height: 100%; border-radius: 2px; transition: width 0.5s ease; }
.summary-chips { display: flex; gap: 16px; justify-content: center; margin: 24px 0; flex-wrap: wrap; }
.chip { display: flex; align-items: center; gap: 6px; padding: 8px 16px; border-radius: 20px; font-weight: 600; font-size: 0.9rem; }
.chip.critical { background: rgba(248,81,73,0.15); color: var(--accent-red); }
.chip.warning { background: rgba(210,153,34,0.15); color: var(--accent-yellow); }
.chip.info { background: rgba(88,166,255,0.15); color: var(--accent-blue); }
.filters { display: flex; gap: 8px; margin: 24px 0; flex-wrap: wrap; align-items: center; }
.filter-btn { padding: 6px 14px; border: 1px solid var(--border-color); border-radius: 20px; background: var(--bg-secondary); color: var(--text-secondary); cursor: pointer; font-size: 0.85rem; transition: all 0.2s; }
.filter-btn:hover, .filter-btn.active { background: var(--accent-blue); color: #fff; border-color: var(--accent-blue); }
.search-input { padding: 6px 14px; border: 1px solid var(--border-color); border-radius: 20px; background: var(--bg-secondary); color: var(--text-primary); font-size: 0.85rem; flex: 1; min-width: 200px; }
.search-input:focus { outline: none; border-color: var(--accent-blue); }
.executive-summary { margin: 32px 0; border: 1px solid var(--border-color); border-radius: var(--radius); padding: 24px; background: var(--bg-secondary); }
.executive-summary h2 { font-size: 1.2rem; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid var(--border-color); }
.summary-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
@media (max-width: 768px) { .summary-grid { grid-template-columns: 1fr; } }
.summary-insights h3, .summary-top-issues h3 { font-size: 0.95rem; color: var(--text-secondary); margin-bottom: 12px; }
.insights-list { list-style: none; padding: 0; }
.insights-list li { padding: 6px 0; color: var(--text-secondary); font-size: 0.9rem; border-bottom: 1px solid var(--border-color); }
.insights-list li:last-child { border-bottom: none; }
.insights-list li strong { color: var(--text-primary); }
.source-breakdown { margin-top: 12px; font-size: 0.8rem; color: var(--text-muted); }
.summary-text { color: var(--text-secondary); font-size: 0.95rem; line-height: 1.7; }
.top-issue { display: flex; align-items: flex-start; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--border-color); }
.top-issue:last-child { border-bottom: none; }
.top-issue .severity-dot { margin-top: 5px; }
.top-issue strong { font-size: 0.9rem; display: block; }
.top-issue-location { font-family: var(--font-mono); font-size: 0.75rem; color: var(--text-muted); }
.no-issues-msg { color: var(--text-secondary); font-style: italic; padding: 12px 0; font-size: 0.9rem; }
.category-section { margin: 24px 0; border: 1px solid var(--border-color); border-radius: var(--radius); overflow: hidden; }
.category-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; background: var(--bg-secondary); cursor: pointer; user-select: none; }
.category-header:hover { background: var(--bg-tertiary); }
.category-header h2 { font-size: 1.1rem; display: flex; align-items: center; gap: 8px; }
.category-header .badge { padding: 2px 8px; border-radius: 12px; font-size: 0.75rem; font-weight: 600; }
.category-content { padding: 16px 20px; }
.category-content.collapsed { display: none; }
.issue-card { border: 1px solid var(--border-color); border-radius: var(--radius); margin: 12px 0; overflow: hidden; transition: box-shadow 0.2s; }
.issue-card:hover { box-shadow: var(--shadow); }
.issue-card-header { display: flex; align-items: center; gap: 12px; padding: 12px 16px; background: var(--bg-secondary); }
.severity-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
.severity-dot.critical { background: var(--accent-red); }
.severity-dot.warning { background: var(--accent-yellow); }
.severity-dot.info { background: var(--accent-blue); }
.issue-title { font-weight: 600; flex: 1; }
.issue-source { font-size: 0.75rem; padding: 2px 8px; border-radius: 4px; background: var(--bg-tertiary); color: var(--text-secondary); }
.issue-body { padding: 16px; }
.issue-description { color: var(--text-secondary); margin-bottom: 12px; }
.issue-suggestion { background: var(--bg-secondary); border-left: 3px solid var(--accent-green); padding: 12px; border-radius: 0 var(--radius) var(--radius) 0; margin-top: 8px; }
.issue-suggestion-label { font-size: 0.8rem; color: var(--accent-green); font-weight: 600; margin-bottom: 4px; }
.issue-location { font-family: var(--font-mono); font-size: 0.8rem; color: var(--text-muted); margin-top: 8px; }
.code-snippet { background: var(--bg-tertiary); padding: 12px; border-radius: var(--radius); font-family: var(--font-mono); font-size: 0.85rem; overflow-x: auto; margin-top: 8px; white-space: pre-wrap; word-break: break-all; }
.db-section { margin: 24px 0; border: 1px solid var(--border-color); border-radius: var(--radius); }
.db-section h2 { padding: 16px 20px; background: var(--bg-secondary); border-bottom: 1px solid var(--border-color); display: flex; align-items: center; gap: 8px; }
.db-content { padding: 20px; }
.table-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; margin: 16px 0; }
.table-card { border: 1px solid var(--border-color); border-radius: var(--radius); overflow: hidden; }
.table-card-header { padding: 10px 16px; background: var(--bg-secondary); font-weight: 600; font-size: 0.9rem; border-bottom: 1px solid var(--border-color); }
.table-card-body { padding: 8px 0; }
.column-row { display: flex; justify-content: space-between; padding: 4px 16px; font-size: 0.85rem; }
.column-row:hover { background: var(--bg-secondary); }
.column-name { font-family: var(--font-mono); }
.column-type { color: var(--text-secondary); font-family: var(--font-mono); font-size: 0.8rem; }
.column-badges { display: flex; gap: 4px; }
.column-badge { font-size: 0.65rem; padding: 1px 6px; border-radius: 4px; font-weight: 600; }
.column-badge.pk { background: rgba(188,140,255,0.2); color: var(--accent-purple); }
.column-badge.fk { background: rgba(88,166,255,0.2); color: var(--accent-blue); }
.column-badge.nullable { background: rgba(139,148,158,0.2); color: var(--text-secondary); }
.er-diagram { background: var(--bg-secondary); border-radius: var(--radius); padding: 20px; overflow-x: auto; margin: 16px 0; }
.er-diagram svg { max-width: 100%; }
.theme-toggle { position: fixed; top: 16px; right: 16px; padding: 8px 12px; border: 1px solid var(--border-color); border-radius: var(--radius); background: var(--bg-secondary); color: var(--text-primary); cursor: pointer; font-size: 0.85rem; z-index: 100; }
.report-footer { text-align: center; padding: 32px 0; color: var(--text-muted); font-size: 0.85rem; border-top: 1px solid var(--border-color); margin-top: 48px; }
@media print { body { background: #fff; color: #000; } .theme-toggle, .filters, .filter-btn, .search-input { display: none !important; } .category-content.collapsed { display: block !important; } .issue-card { break-inside: avoid; } }
@media (max-width: 768px) { .score-section { flex-direction: column; } .container { padding: 16px; } .summary-chips { flex-direction: column; align-items: center; } }`;
