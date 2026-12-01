/**
 * 数据校验 G1：结构 schema + 跨文件语义 + 冻结断言 + v1.1 常量全覆盖。
 * 不依赖 npm 包，纯 Node 实现，便于无网络环境 CI 运行。
 * 用法：node scripts/validate-data.mjs  （失败退出码 1）
 */
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA = resolve(__dirname, '../public/data');
const read = (n) => JSON.parse(readFileSync(resolve(DATA, n), 'utf8'));
const errors = [];
const fail = (m) => errors.push(m);

const SKILL_CATS = ['language','frontend','backend','mobile','data','ai','devops','database','cloud','testing','product','design','soft'];
const PLATFORMS = ['boss','lagou','zhaopin','51job','liepin'];
const EDU = ['high_school','vocational','college','bachelor','master','doctor'];

let skills, roles, platforms, factors, cfg;
try {
  skills = read('skill-dictionary.json');
  roles = read('role-catalog.json');
  platforms = read('platform-config.json');
  factors = read('salary-city-factors.json');
  cfg = read('engine-config.json');
} catch (e) { fail('数据文件读取失败: ' + e.message); }

if (!errors.length) {
  if (!Array.isArray(skills)) fail('skill-dictionary.json 必须是数组');
  if (!Array.isArray(roles)) fail('role-catalog.json 必须是数组');
  if (!Array.isArray(platforms)) fail('platform-config.json 必须是数组');
  if (typeof factors !== 'object' || Array.isArray(factors)) fail('salary-city-factors.json 必须是映射');

  // 技能词典
  const skillIds = new Set();
  for (const s of skills) {
    if (!s.id || !s.canonical || !Array.isArray(s.aliases)) fail('技能结构非法: ' + JSON.stringify(s).slice(0,80));
    if (skillIds.has(s.id)) fail('技能 id 重复: ' + s.id);
    skillIds.add(s.id);
    if (!SKILL_CATS.includes(s.category)) fail('技能 category 非法: ' + s.id + '/' + s.category);
  }
  // 别名唯一归属（避免归一化歧义）
  const aliasOwner = new Map();
  for (const s of skills) for (const a of [s.canonical.toLowerCase(), ...s.aliases.map(x=>String(x).toLowerCase())]) {
    if (aliasOwner.has(a) && aliasOwner.get(a) !== s.id) fail(`别名 "${a}" 归属冲突: ${aliasOwner.get(a)} vs ${s.id}`);
    aliasOwner.set(a, s.id);
  }

  // 岗位引用完整
  for (const r of roles) {
    if (!r.id || !r.name || !Array.isArray(r.coreSkills) || !Array.isArray(r.bonusSkills)) fail('岗位结构非法: ' + r.id);
    for (const g of ['coreSkills','bonusSkills']) for (const w of r[g] ?? []) {
      if (!skillIds.has(w.skillId)) fail(`岗位 ${r.id} 引用未定义技能: ${w.skillId}`);
      if (!(w.weight >= 1 && w.weight <= 3)) fail(`岗位 ${r.id}/${w.skillId} weight 越界: ${w.weight}`);
    }
    if (r.typicalYears !== undefined) {
      const [a,b] = r.typicalYears;
      if (!(Array.isArray(r.typicalYears) && r.typicalYears.length===2 && a<=b && a>=0)) fail(`岗位 ${r.id} typicalYears 非法`);
    }
    if (r.minEducation !== undefined && !EDU.includes(r.minEducation)) fail(`岗位 ${r.id} minEducation 非法`);
    for (const k of ['fresh','junior','mid','senior','expert']) {
      const band = r.salaryBand?.[k];
      if (!Array.isArray(band) || band.length!==2 || band[0]>band[1]) fail(`岗位 ${r.id} salaryBand.${k} 非法`);
    }
  }

  // 平台覆盖与模板占位符
  const pids = platforms.map(p=>p.id);
  for (const pid of PLATFORMS) if (!pids.includes(pid)) fail('缺少平台: ' + pid);
  for (const p of platforms) {
    if (!p.template.includes('{keyword}')) fail(`平台 ${p.id} 模板缺 {keyword}`);
    try { new URL(p.template.replace('{keyword}','x').replace('{cityCode}','x').replace('{cityName}','x')); }
    catch { fail(`平台 ${p.id} 模板 URL 非法`); }
    if (!p.homepage?.startsWith('http')) fail(`平台 ${p.id} homepage 非法`);
  }

  // 冻结断言（v1.0 五项权重 / 版本 / maxMatches）
  const W = cfg.scoreWeights;
  const expectW = { core:0.50, bonus:0.15, experience:0.15, education:0.10, intent:0.10 };
  for (const k of Object.keys(expectW)) if (Math.abs((W?.[k] ?? -1) - expectW[k]) > 1e-9) fail(`冻结权重被改动: ${k}=${W?.[k]}`);
  if (cfg.engineVersion !== '1.0.0') fail('engineVersion 被改动: ' + cfg.engineVersion);
  if (cfg.maxMatches !== 6) fail('maxMatches 被改动: ' + cfg.maxMatches);
  if (JSON.stringify(cfg.seniorityYears?.fresh) !== '[0,1]') fail('seniorityYears.fresh 被改动');

  // v1.1 常量全覆盖
  for (const c of SKILL_CATS) {
    const v = cfg.categoryLearningCost?.[c];
    if (!(Number.isInteger(v) && v>=1 && v<=5)) fail(`categoryLearningCost.${c} 非法或缺失: ${v}`);
  }
  const sp = cfg.strengthParams;
  for (const k of ['manualBase','manualProficiencyFactor','manualYearsFactor','manualYearsCap','extractedBase','extractedFrequencyFactor','extractedTitleBonus'])
    if (typeof sp?.[k] !== 'number') fail(`strengthParams.${k} 缺失`);
  if (!Array.isArray(cfg.seniorityBoostTitles) || !cfg.seniorityBoostTitles.length) fail('seniorityBoostTitles 非法');
  if (!Array.isArray(cfg.defaultRoleTypicalYears) || cfg.defaultRoleTypicalYears.length!==2) fail('defaultRoleTypicalYears 非法');
}

if (errors.length) {
  console.error('❌ 数据校验失败 (' + errors.length + '):\n' + errors.map(e=>' - '+e).join('\n'));
  process.exit(1);
} else {
  console.log(`✅ 数据校验通过：${skills.length} 技能 / ${roles.length} 岗位 / ${platforms.length} 平台 / ${SKILL_CATS.length} 类；冻结断言与 v1.1 常量均通过`);
}
