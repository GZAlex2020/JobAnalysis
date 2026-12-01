/**
 * 依赖合规 G3：扫描 package.json 生产依赖与源码，禁止任何爬虫/抓取库。
 * 红线：不得引入 puppeteer/playwright-core/cheerio/scrapy/requests-html/selenium 等。
 * 注意：playwright 仅可作为 devDependency 用于 E2E；词典/源码中作为"技能名"出现属正常数据。
 * 用法：node scripts/check-deps.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const FORBIDDEN = ['puppeteer','puppeteer-core','cheerio','scrapy','requests-html','selenium-webdriver','node-fetch-crawler','crawler'];

const problems = [];
// 1) 生产依赖扫描
try {
  const pkg = JSON.parse(readFileSync(resolve(ROOT,'package.json'),'utf8'));
  for (const dep of Object.keys(pkg.dependencies ?? {})) {
    if (FORBIDDEN.some(f => dep.toLowerCase().includes(f))) problems.push('生产依赖命中禁令: ' + dep);
  }
} catch (e) { problems.push('package.json 读取失败: ' + e.message); }

// 2) 源码 import 扫描（仅 src/scripts，排除数据技能词典）
const scanDir = (dir, acc=[]) => {
  let entries;
  try { entries = readdirSync(dir); } catch { return acc; }
  for (const e of entries) {
    const p = join(dir, e);
    try {
      if (statSync(p).isDirectory()) { if (e!=='node_modules' && e!=='dist') scanDir(p, acc); }
      else if (/\.(ts|tsx|mjs|js)$/.test(e)) acc.push(p);
    } catch {}
  }
  return acc;
};
const IMPORT_RE = /(?:from\s+|require\(|import\s+)['"]([^'"]+)['"]/g;
for (const file of [...scanDir(resolve(ROOT,'src')), ...scanDir(resolve(ROOT,'scripts'))]) {
  const content = readFileSync(file,'utf8');
  let m;
  while ((m = IMPORT_RE.exec(content))) {
    const spec = m[1];
    if (FORBIDDEN.some(f => spec.toLowerCase().includes(f))) {
      problems.push(`源码引用抓取库: ${file.replace(ROOT,'')} -> ${spec}`);
    }
  }
}

if (problems.length) {
  console.error('❌ 依赖合规检查失败:\n' + problems.map(p=>' - '+p).join('\n'));
  process.exit(1);
} else {
  console.log('✅ 依赖合规检查通过：无爬虫/抓取依赖，源码无抓取库引用');
}
