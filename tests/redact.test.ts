import assert from 'node:assert/strict';
import test from 'node:test';
import { detectFormat, parseKeys, redactEnv, redactJson, redactJsonl, redactText } from '../src/redact.ts';

const LF = String.fromCharCode(10);

test('parseKeys trims and lowercases', () => {
  const keys = parseKeys(' TOKEN, Secret,,api_key ');
  assert.deepEqual([...keys].sort(), ['api_key', 'secret', 'token']);
});

test('redacts matching env lines and keeps comments', () => {
  const input = '# archive dump' + LF + 'export TOKEN=abc123' + LF + `SECRET='s3cr3t'` + LF + 'PLAIN=ok' + LF;
  const expected = '# archive dump' + LF + 'export TOKEN=[REDACTED]' + LF + `SECRET='[REDACTED]'` + LF + 'PLAIN=ok' + LF;
  assert.equal(redactEnv(input, parseKeys('TOKEN,SECRET')), expected);
});

test('redacts nested json fields', () => {
  const input = { token: 'abc', nested: { secret: 's3', keep: 1 }, list: [{ password: 'pw' }] };
  const output = redactJson(input, parseKeys('token,secret,password'));
  assert.deepEqual(output, { token: '[REDACTED]', nested: { secret: '[REDACTED]', keep: 1 }, list: [{ password: '[REDACTED]' }] });
});

test('redacts jsonl while preserving blank lines', () => {
  const first = JSON.stringify({ token: 'abc', n: 1 });
  const second = JSON.stringify({ secret: 's3', n: 2 });
  const input = first + LF + LF + second + LF;
  const expected = JSON.stringify({ token: '[REDACTED]', n: 1 }) + LF + LF + JSON.stringify({ secret: '[REDACTED]', n: 2 }) + LF;
  assert.equal(redactJsonl(input, parseKeys('token,secret')), expected);
});

test('detects format from path and override', () => {
  assert.equal(detectFormat('dump.jsonl'), 'jsonl');
  assert.equal(detectFormat('dump.ndjson'), 'jsonl');
  assert.equal(detectFormat('dump.json'), 'json');
  assert.equal(detectFormat('dump.env'), 'env');
  assert.equal(detectFormat('dump.env', 'json'), 'json');
});

test('redacts json text with indentation', () => {
  const output = redactText(JSON.stringify({ api_key: 'abc', keep: true }), 'json', parseKeys('api_key'));
  assert.equal(output, JSON.stringify({ api_key: '[REDACTED]', keep: true }, null, 2));
});
