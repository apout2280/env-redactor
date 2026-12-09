import { createHash } from 'node:crypto';

export type RedactOptions = {
  keys: Set<string>;
  replacement?: string;
};

const LF = String.fromCharCode(10);
const DOUBLE_QUOTE = String.fromCharCode(34);
const SINGLE_QUOTE = String.fromCharCode(39);
const ENV_LINE = /^([ ]*(?:export[ ]+)?)([A-Za-z_][A-Za-z0-9_]*)([ ]*=[ ]*)(.*)$/;
const DEFAULT_REPLACEMENT = '[REDACTED]';

export function parseKeys(raw: string | undefined): Set<string> {
  const keys = new Set<string>();
  if (!raw) return keys;
  for (const part of raw.split(',')) {
    const key = part.trim();
    if (key) keys.add(key.toLowerCase());
  }
  return keys;
}

export function secretKeyHint(key: string): boolean {
  return /(token|secret|passwd|password|api[_-]?key|auth|cookie|session|private[_-]?key)/i.test(key);
}

function replacementFor(value: string, replacement: string): string {
  const quote = value[0];
  if ((quote === DOUBLE_QUOTE || quote === SINGLE_QUOTE) && value.endsWith(quote) && value.length >= 2) {
    return quote + replacement + quote;
  }
  return replacement;
}

export function redactEnv(text: string, keys: Set<string>, replacement = DEFAULT_REPLACEMENT): string {
  return text
    .split(LF)
    .map((line) => {
      const match = line.match(ENV_LINE);
      if (!match) return line;
      const [, prefix, key, sep, value] = match;
      if (!keys.has(key.toLowerCase())) return line;
      return prefix + key + sep + replacementFor(value, replacement);
    })
    .join(LF);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function redactJson(value: unknown, keys: Set<string>, replacement = DEFAULT_REPLACEMENT): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactJson(item, keys, replacement));
  }
  if (!isRecord(value)) return value;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    out[key] = keys.has(key.toLowerCase())
      ? replacement
      : redactJson(item, keys, replacement);
  }
  return out;
}

export function redactJsonText(text: string, keys: Set<string>, replacement = DEFAULT_REPLACEMENT): string {
  const parsed: unknown = JSON.parse(text);
  return JSON.stringify(redactJson(parsed, keys, replacement), null, 2);
}

export function redactJsonl(text: string, keys: Set<string>, replacement = DEFAULT_REPLACEMENT): string {
  return text
    .split(LF)
    .map((line) => {
      if (!line.trim()) return line;
      const parsed: unknown = JSON.parse(line);
      return JSON.stringify(redactJson(parsed, keys, replacement));
    })
    .join(LF);
}

export function formatFingerprint(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 12);
}

export function detectFormat(path: string, explicit?: string): 'env' | 'json' | 'jsonl' {
  if (explicit === 'env' || explicit === 'json' || explicit === 'jsonl') return explicit;
  const lower = path.toLowerCase();
  if (lower.endsWith('.jsonl') || lower.endsWith('.ndjson')) return 'jsonl';
  if (lower.endsWith('.json')) return 'json';
  return 'env';
}

export function redactText(
  text: string,
  format: 'env' | 'json' | 'jsonl',
  keys: Set<string>,
  replacement = DEFAULT_REPLACEMENT,
): string {
  if (format === 'json') return redactJsonText(text, keys, replacement);
  if (format === 'jsonl') return redactJsonl(text, keys, replacement);
  return redactEnv(text, keys, replacement);
}
