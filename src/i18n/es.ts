import type { Translations } from './en.js';

export const es: Translations = {
  // Score labels
  scoreExcellent: 'Excelente',
  scoreGood: 'Bueno',
  scoreFair: 'Regular',
  scoreNeedsWork: 'Necesita Mejoras',

  // Report header
  reportTitle: 'Reporte CACode',
  languages: 'Lenguajes',
  frameworks: 'Frameworks',
  project: 'Proyecto',
  date: 'Fecha',
  duration: 'Duración',
  files: 'archivos',
  filesAnalyzed: 'archivos analizados en',

  // Severity
  critical: 'Cr\u00edtico',
  warning: 'Advertencia',
  info: 'Info',

  // Executive summary
  executiveSummary: 'Resumen Ejecutivo',
  noIssuesDetected: 'No se detectaron problemas en el c\u00f3digo analizado. Esto puede significar que el c\u00f3digo sigue buenas pr\u00e1cticas, o que el an\u00e1lisis se limit\u00f3 a reglas est\u00e1ticas (no hab\u00eda un proveedor LLM disponible).',
  keyFindings: 'Hallazgos Clave',
  topCriticalIssues: 'Problemas Cr\u00edticos Principales',
  sources: 'Fuentes',
  fromStaticRules: 'de reglas est\u00e1ticas',
  fromLLMAnalysis: 'de an\u00e1lisis LLM',
  fromMCPTools: 'de herramientas MCP',

  // Issues
  suggestion: 'Sugerencia',
  issues: 'problemas',
  noIssuesInCategory: 'No se detectaron problemas en esta categor\u00eda.',

  // Filters
  searchIssues: 'Buscar problemas...',

  // Footer
  generatedBy: 'Generado por CACode v1.0.0',
  provider: 'Proveedor',
  model: 'Modelo',

  // Theme
  themeLight: 'Claro',

  // Dynamic strings
  criticalIssuesRequireAttention: (count: number) =>
    `<strong>${count}</strong> problema${count > 1 ? 's' : ''} cr\u00edtico${count > 1 ? 's' : ''} requiere${count > 1 ? 'n' : ''} atenci\u00f3n inmediata.`,
  warningsShouldBeReviewed: (count: number) =>
    `<strong>${count}</strong> advertencia${count > 1 ? 's' : ''} debe${count > 1 ? 'n' : ''} ser revisada${count > 1 ? 's' : ''}.`,
  weakestArea: (category: string, score: number) =>
    `<strong>${category}</strong> es el \u00e1rea m\u00e1s d\u00e9bil con un puntaje de <strong>${score}/100</strong>.`,

  // Categories
  categoryNames: {
    'best-practices': 'Mejores Pr\u00e1cticas',
    'performance': 'Rendimiento',
    'security': 'Seguridad',
    'rendering': 'Renderizado',
    'architecture': 'Arquitectura',
    'database': 'Base de Datos',
  },

  // Database section
  dbAnalysis: 'An\u00e1lisis de Base de Datos',
  dbERDiagram: 'Diagrama Entidad-Relaci\u00f3n',
  dbTables: 'Tablas',
  dbIssues: 'Problemas de Base de Datos',
  table: 'Tabla',

  // Static-only analysis
  staticOnlyTitle: 'An\u00e1lisis limitado a reglas est\u00e1ticas',
  staticOnlySuggestion: 'Configura ANTHROPIC_API_KEY, OPENAI_API_KEY o GEMINI_API_KEY para an\u00e1lisis profundo de l\u00f3gica y patrones.',
  staticOnlySummary: 'El an\u00e1lisis se limit\u00f3 a reglas est\u00e1ticas. Configura una API key para revisi\u00f3n profunda.',
  frameworkTipPrefix: 'Tip',
  laravelStaticTip: 'Los proyectos Laravel se benefician enormemente del an\u00e1lisis LLM: patrones Eloquent, Service Providers y l\u00f3gica de middleware requieren revisi\u00f3n profunda.',
  angularStaticTip: 'Los proyectos Angular se benefician del an\u00e1lisis LLM: estrategia de Change Detection, patrones RxJS y arquitectura de m\u00f3dulos requieren revisi\u00f3n profunda.',
  reactStaticTip: 'Los proyectos React se benefician del an\u00e1lisis LLM: dependencias de hooks, patrones de memorizaci\u00f3n y manejo de estado requieren revisi\u00f3n profunda.',
  djangoStaticTip: 'Los proyectos Django se benefician del an\u00e1lisis LLM: patrones ORM, l\u00f3gica de vistas y middleware de seguridad requieren revisi\u00f3n profunda.',
};
