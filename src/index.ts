export interface GuardOptions {
  /** Maximum allowed tokens before smart truncation kicks in (default: 4000) */
  maxTokens?: number;
  /** Remove null, undefined, and empty strings/arrays from JSON objects (default: true) */
  stripEmpty?: boolean;
  /** Deduplicate repeated consecutive lines in logs/text (default: true) */
  dedupeLogs?: boolean;
  /** Model pricing per 1M input tokens in USD (default: 2.50 for GPT-4o / Claude Sonnet tier) */
  costPerMillionTokens?: number;
}

export interface GuardResult {
  /** Safe, compressed, and budget-compliant text ready to send to an LLM/MCP */
  safeText: string;
  /** Token count before optimization */
  originalTokens: number;
  /** Token count after optimization & truncation */
  finalTokens: number;
  /** Percentage of tokens saved */
  savedPercent: number;
  /** Estimated USD cost for this payload */
  estimatedCostUSD: number;
  /** Whether the output had to be truncated to fit maxTokens */
  wasTruncated: boolean;
}

/**
 * Fast, zero-dependency token estimator (~4 chars per token rule adjusted for code/JSON punctuation)
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  // Code and JSON have higher token density due to brackets, quotes, and colons
  const punctuationMatches = text.match(/[{}\[\]":;,=<>()\/\\]/g);
  const punctuationCount = punctuationMatches ? punctuationMatches.length : 0;
  const baseTokens = Math.ceil(text.length / 4);
  return baseTokens + Math.ceil(punctuationCount * 0.15);
}

/**
 * Recursively strips null, undefined, empty strings, and empty objects/arrays
 */
function cleanJsonObject(value: unknown): unknown {
  if (Array.isArray(value)) {
    const cleaned = value
      .map(cleanJsonObject)
      .filter((item) => item !== null && item !== undefined && item !== '');
    return cleaned.length > 0 ? cleaned : undefined;
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      const cleanedVal = cleanJsonObject(v);
      if (cleanedVal !== null && cleanedVal !== undefined && cleanedVal !== '') {
        result[k] = cleanedVal;
      }
    }
    return Object.keys(result).length > 0 ? result : undefined;
  }
  return value;
}

/**
 * Collapses repeated log lines into a single line with a repeat counter
 */
function compressLogLines(text: string): string {
  const lines = text.split('\n');
  if (lines.length <= 1) return text;

  const compressed: string[] = [];
  let prevLine = lines[0];
  let count = 1;

  for (let i = 1; i < lines.length; i++) {
    const current = lines[i];
    if (current.trim() !== '' && current.trim() === prevLine.trim()) {
      count++;
    } else {
      compressed.push(count > 1 ? `${prevLine} [x${count} repeated]` : prevLine);
      prevLine = current;
      count = 1;
    }
  }
  compressed.push(count > 1 ? `${prevLine} [x${count} repeated]` : prevLine);
  return compressed.join('\n');
}

/**
 * Main Guard Function: Compresses JSON/Logs, enforces token limits, and returns cost & savings metrics.
 */
export function guardContext(input: unknown, options: GuardOptions = {}): GuardResult {
  const {
    maxTokens = 4000,
    stripEmpty = true,
    dedupeLogs = true,
    costPerMillionTokens = 2.5,
  } = options;

  const rawString = typeof input === 'string' ? input : JSON.stringify(input, null, 2);
  const originalTokens = estimateTokens(rawString);

  let processed = rawString;

  // 1. Smart JSON Minification & Empty Field Stripping
  if (typeof input !== 'string') {
    const cleaned = stripEmpty ? cleanJsonObject(input) : input;
    processed = JSON.stringify(cleaned ?? {});
  } else {
    try {
      const parsed = JSON.parse(rawString);
      const cleaned = stripEmpty ? cleanJsonObject(parsed) : parsed;
      processed = JSON.stringify(cleaned ?? {});
    } catch {
      // Not JSON — treat as raw text / server logs
      if (dedupeLogs) {
        processed = compressLogLines(processed);
      }
    }
  }

  let finalTokens = estimateTokens(processed);
  let wasTruncated = false;

  // 2. Hard Token Budget Enforcement (Prevents LLM Crash & Bill Spikes)
  if (finalTokens > maxTokens) {
    wasTruncated = true;
    const notice = `\n... [TRUNCATED by mcp-token-guard: Exceeded ${maxTokens} token budget. Original ~${originalTokens} tokens]`;
    const targetChars = Math.max(100, (maxTokens - estimateTokens(notice)) * 3.5);
    processed = processed.slice(0, Math.floor(targetChars)) + notice;
    finalTokens = estimateTokens(processed);
  }

  const savedTokens = Math.max(0, originalTokens - finalTokens);
  const savedPercent = originalTokens > 0 ? Math.round((savedTokens / originalTokens) * 100) : 0;
  const estimatedCostUSD = Number(((finalTokens / 1_000_000) * costPerMillionTokens).toFixed(6));

  return {
    safeText: processed,
    originalTokens,
    finalTokens,
    savedPercent,
    estimatedCostUSD,
    wasTruncated,
  };
}
