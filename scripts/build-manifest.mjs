/**
 * 生成 public/data/manifest.json（版本 sidecar，C1 正式化）。
 * 顶层数组/Record 数据文件版本 = SHA-256 前 8 位；engine-config.json 用其 engineVersion。
 * 用法：node scripts/build-manifest.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA = resolve(__dirname, '../public/data');
const FILES = [
  'skill-dictionary.json', 'role-catalog.json', 'platform-config.json',
  'salary-city-factors.json', 'engine-config.json',
];
const MANIFEST_PATH = resolve(DATA, 'manifest.json');
let previous = null;
try { previous = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')); } catch { /* 首次生成 */ }

const files = {};
let dataChanged = false;
for (const name of FILES) {
  const buf = readFileSync(resolve(DATA, name));
  const sha256 = createHash('sha256').update(buf).digest('hex');
  let version = sha256.slice(0, 8);
  if (name === 'engine-config.json') {
    version = JSON.parse(buf.toString('utf8')).engineVersion ?? version;
  }
  files[name] = { version, bytes: buf.length, sha256 };
  if (previous?.files?.[name]?.sha256 !== sha256) dataChanged = true;
}
// 仅当数据文件真正变化时更新时间戳，保证 CI 的 git diff --exit-code 稳定通过
const generatedAt = (!dataChanged && previous?.generatedAt) ? previous.generatedAt : new Date().toISOString();
const manifest = { schemaVersion: 1, generatedAt, files };
writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log('manifest written:', Object.keys(files).length, 'files', dataChanged ? '(data changed)' : '(unchanged)');
