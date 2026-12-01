/** 测试辅助：加载真实静态数据资产（Node 环境） */
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { StaticDataBundle, UserProfile, SkillDictEntry, RoleTemplate } from '../../src/contracts';
import { createEmptyProfile } from '../../src/contracts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA = resolve(__dirname, '../../public/data');
const read = (n: string) => JSON.parse(readFileSync(resolve(DATA, n), 'utf8'));

export function realBundle(): StaticDataBundle {
  return {
    skillDictionary: read('skill-dictionary.json'),
    roleCatalog: read('role-catalog.json'),
    platforms: read('platform-config.json'),
    salaryCityFactors: read('salary-city-factors.json'),
    engineConfig: read('engine-config.json'),
  };
}

export function profileWith(skills: Array<[string, number]>, years: number, target: string, city = '深圳'): UserProfile {
  const p = createEmptyProfile();
  p.profileId = 'test-profile';
  p.basics.yearsOfExperience = years;
  p.basics.targetRole = target;
  p.basics.city = city;
  p.preferences.city = city;
  p.skills = skills.map(([rawName, proficiency], i) => ({
    id: `s${i}`, rawName, canonicalId: null, category: null,
    proficiency: proficiency as 1|2|3|4|5, source: 'manual',
  }));
  return p;
}

export function miniBundle(overrides?: {
  rolePatch?: (r: RoleTemplate) => RoleTemplate;
  skills?: SkillDictEntry[];
}): StaticDataBundle {
  const b = realBundle();
  if (overrides?.rolePatch) b.roleCatalog = b.roleCatalog.map(overrides.rolePatch);
  if (overrides?.skills) b.skillDictionary = overrides.skills;
  return b;
}
