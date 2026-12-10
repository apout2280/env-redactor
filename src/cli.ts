import { readFile } from 'node:fs/promises';
import { stdin as input, stdout as output } from 'node:process';
import { parseKeys, redactText, detectFormat } from './redact.ts';

type CliOptions = {
  file: string;
  keys: Set<string>;
  format?: 'env' | 'json' | 'jsonl';
  replacement: string;
};

const LF = String.fromCharCode(10);
const USAGE = 'usage: redact <file|-> [--keys TOKEN,SECRET] [--format env|json|jsonl] [--replacement TEXT]' + LF;

export function parseArgs(argv: string[]): CliOptions {
  const args = [...argv];
  let file = '';
  let keysRaw = '';
  let format: CliOptions['format'];
  let replacement = '[REDACTED]';
  while (args.length > 0) {
    const arg = args.shift();
    if (arg === undefined) break;
    if (arg === '--keys') {
      keysRaw = args.shift() ?? '';
    } else if (arg === '--format') {
      const next = args.shift();
      if (next === 'env' || next === 'json' || next === 'jsonl') format = next;
      else throw new Error('invalid format');
    } else if (arg === '--replacement') {
      replacement = args.shift() ?? '';
    } else if (arg.startsWith('--')) {
      throw new Error('unknown flag: ' + arg);
    } else if (!file) {
      file = arg;
    } else {
      throw new Error('unexpected argument: ' + arg);
    }
  }
  if (!file) file = '-';
  return { file, keys: parseKeys(keysRaw), format, replacement };
}

async function readInput(file: string): Promise<string> {
  if (file === '-') {
    const chunks: Buffer[] = [];
    for await (const chunk of input) chunks.push(Buffer.from(chunk));
    return Buffer.concat(chunks).toString('utf8');
  }
  return readFile(file, 'utf8');
}

export async function run(argv: string[]): Promise<number> {
  try {
    const options = parseArgs(argv);
    const text = await readInput(options.file);
    const format = detectFormat(options.file === '-' ? '' : options.file, options.format);
    output.write(redactText(text, format, options.keys, options.replacement));
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    output.write('redact: ' + message + LF + USAGE);
    return 2;
  }
}

const entry = process.argv[1] ?? '';
if (entry && import.meta.url.endsWith(entry)) {
  run(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
