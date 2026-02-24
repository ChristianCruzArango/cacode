export class CACodeError extends Error {
  constructor(
    message: string,
    public code: string,
    public cause?: Error,
  ) {
    super(message);
    this.name = 'CACodeError';
  }
}

export class ConfigError extends CACodeError {
  constructor(message: string, cause?: Error) {
    super(message, 'CONFIG_ERROR', cause);
    this.name = 'ConfigError';
  }
}

export class LLMError extends CACodeError {
  constructor(message: string, cause?: Error) {
    super(message, 'LLM_ERROR', cause);
    this.name = 'LLMError';
  }
}

export class MCPError extends CACodeError {
  constructor(message: string, cause?: Error) {
    super(message, 'MCP_ERROR', cause);
    this.name = 'MCPError';
  }
}

export class DatabaseError extends CACodeError {
  constructor(message: string, cause?: Error) {
    super(message, 'DB_ERROR', cause);
    this.name = 'DatabaseError';
  }
}

export class AnalysisError extends CACodeError {
  constructor(message: string, cause?: Error) {
    super(message, 'ANALYSIS_ERROR', cause);
    this.name = 'AnalysisError';
  }
}

export class RateLimitError extends LLMError {
  constructor(message: string, cause?: Error) {
    super(message, cause);
    this.code = 'RATE_LIMIT';
    this.name = 'RateLimitError';
  }
}
