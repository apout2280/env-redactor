# env-redactor

Share log archives without leaking env values. Reads `.env`, JSON, or JSONL and replaces values for keys you name.

## Behavior

- `--keys TOKEN,SECRET` matches case-insensitively.
- `.env` lines keep comments, `export`, spacing, and quote style.
- JSON objects recurse through arrays and nested records.
- JSONL keeps blank lines and processes one record per line.
- Format is inferred from `.json`, `.jsonl`, `.ndjson`, or defaults to env.

## Usage

```sh
node --experimental-strip-types src/cli.ts archive.env --keys TOKEN,SECRET
node --experimental-strip-types src/cli.ts dump.jsonl --keys token,secret --format jsonl
cat dump.json | node --experimental-strip-types src/cli.ts - --keys api_key
```

Sample env output:

```text
TOKEN=[REDACTED]
SECRET='[REDACTED]'
PLAIN=ok
```

## Limits

- Redacts by key name, not by value shape.
- Invalid JSON or JSONL exits 2 and prints usage.
- No hashing or reversible tokens; `--replacement` changes the marker.

## Tests

```sh
node --experimental-strip-types --test tests/*.test.ts
```
