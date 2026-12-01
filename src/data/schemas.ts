/** 轻量运行时 type guard（不引 zod，手写；架构 §7.3 / R9 兜底） */
import type {
  SkillDictEntry, RoleTemplate, PlatformConfig, EngineConfig,
  Manifest, SkillCategory,
} from '../contracts';

const SKILL_CATS: SkillCategory[] = ['language','frontend','backend','mobile','data','ai','devops','database','cloud','testing','product','design','soft'];
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isStrArr = (x: unknown): x is string[] => Array.isArray(x) && x.every(v => typeof v === 'string');

export function isSkillDictionary(x: unknown): x is SkillDictEntry[] {
  return Array.isArray(x) && x.length > 0 && x.every(e =>
    isObj(e) && typeof e.id === 'string' && typeof e.canonical === 'string' &&
    isStrArr(e.aliases) && SKILL_CATS.includes(e.category as SkillCategory));
}

export function isRoleCatalog(x: unknown): x is RoleTemplate[] {
  return Array.isArray(x) && x.length > 0 && x.every(e => {
    if (!isObj(e) || typeof e.id !== 'string' || typeof e.name !== 'string') return false;
    if (!isObj(e.salaryBand)) return false;
    if (e.typicalYears !== undefined) {
      if (!Array.isArray(e.typicalYears) || e.typicalYears.length !== 2 || !e.typicalYears.every(isNum)) return false;
    }
    if (e.minEducation !== undefined && typeof e.minEducation !== 'string') return false;
    return Array.isArray(e.coreSkills) && Array.isArray(e.bonusSkills) && isStrArr(e.searchKeywords);
  });
}

export function isPlatformConfig(x: unknown): x is PlatformConfig[] {
  return Array.isArray(x) && x.length > 0 && x.every(e =>
    isObj(e) && typeof e.id === 'string' && typeof e.template === 'string' &&
    typeof e.homepage === 'string' && isObj(e.cityCodeMap) && isStrArr(e.placeholders));
}

export function isSalaryCityFactors(x: unknown): x is Record<string, number> {
  return isObj(x) && Object.values(x).every(isNum);
}

export function isEngineConfig(x: unknown): x is EngineConfig {
  if (!isObj(x) || x.engineVersion !== '1.0.0' || !isObj(x.scoreWeights)) return false;
  const w = x.scoreWeights;
  for (const k of ['core','bonus','experience','education','intent']) if (!isNum(w[k])) return false;
  const sp = x.strengthParams;
  if (!isObj(sp)) return false;
  for (const k of ['manualBase','manualProficiencyFactor','manualYearsFactor','manualYearsCap','extractedBase','extractedFrequencyFactor','extractedTitleBonus'])
    if (!isNum((sp as Record<string, unknown>)[k])) return false;
  const cost = x.categoryLearningCost;
  if (!isObj(cost) || !SKILL_CATS.every(c => isNum((cost as Record<string, unknown>)[c]))) return false;
  return isNum(x.maxMatches) && isObj(x.seniorityYears) &&
    isStrArr(x.seniorityBoostTitles) && Array.isArray(x.defaultRoleTypicalYears);
}

/** 逐键兜底：新常量缺失时用默认值，防 undefined 参与运算（V4） */
export function withEngineConfigDefaults(raw: unknown): EngineConfig {
  const fallback = (raw && isEngineConfig(raw))
    ? raw as EngineConfig
    : null;
  const base: EngineConfig = fallback ?? {
    engineVersion:'1.0.0',
    scoreWeights:{ core:0.50, bonus:0.15, experience:0.15, education:0.10, intent:0.10 },
    maxMatches:6, maxGapSkills:5, gapThreshold:0.4,
    seniorityYears:{ fresh:[0,1], junior:[1,3], mid:[3,5], senior:[5,10], expert:[10,50] },
    matchScoreCap:100,
    strengthParams:{ manualBase:0.5, manualProficiencyFactor:0.1, manualYearsFactor:0.05, manualYearsCap:5, extractedBase:0.3, extractedFrequencyFactor:0.1, extractedTitleBonus:0.2 },
    categoryLearningCost:{ language:2, frontend:2, backend:3, mobile:3, data:3, ai:5, devops:3, database:2, cloud:3, testing:2, product:2, design:3, soft:1 },
    seniorityBoostTitles:['架构师','资深','Staff','Principal','专家','高级'],
    defaultRoleTypicalYears:[1,5],
  };
  // 兜底填充（即便部分字段缺失也不崩溃）
  return {
    ...base,
    strengthParams: { ...base.strengthParams, ...(raw && isObj(raw) && isObj(raw.strengthParams) ? raw.strengthParams : {}) },
    categoryLearningCost: { ...base.categoryLearningCost, ...(raw && isObj(raw) && isObj(raw.categoryLearningCost) ? raw.categoryLearningCost : {}) },
  };
}

export function isManifest(x: unknown): x is Manifest {
  if (!isObj(x) || !isNum(x.schemaVersion) || typeof x.generatedAt !== 'string' || !isObj(x.files)) return false;
  return Object.values(x.files).every(v =>
    isObj(v) && typeof v.version === 'string' && isNum(v.bytes) && typeof v.sha256 === 'string');
}
