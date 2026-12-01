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
const files = {};
for (const name of FILES) {
  const buf = readFileSync(resolve(DATA, name));
  const sha256 = createHash('sha256').update(buf).digest('hex');
  let version = sha256.slice(0, 8);
  if (name === 'engine-config.json') {
    version = JSON.parse(buf.toString('utf8')).engineVersion ?? version;
  }
  files[name] = { version, bytes: buf.length, sha256 };
}
const manifest = { schemaVersion: 1, generatedAt: new Date().toISOString(), files };
writeFileSync(resolve(DATA, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log('manifest written:', Object.keys(files).length, 'files');
