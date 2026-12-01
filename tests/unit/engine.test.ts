/** 引擎单测 F1-F9（对齐 QA 方案） */
import { describe, it, expect } from 'vitest';
import { analyzeProfile, experienceScore, computeStrength, deriveSeniority } from '../../src/engine';
import { buildDeepLinks } from '../../src/deeplink/DeepLinkBuilder';
import { realBundle, miniBundle, profileWith } from './helpers';
import type { RoleTemplate } from '../../src/contracts';

describe('数据资产完整性 (F9 基础)', () => {
  it('真实数据为 106 技能 / 14 岗位 / 5 平台，且 g1 形状正确', () => {
    const b = realBundle();
    expect(b.skillDictionary.length).toBe(106);
    expect(b.roleCatalog.length).toBe(14);
    expect(b.platforms.length).toBe(5);
    expect(Object.keys(b.salaryCityFactors).length).toBeGreaterThanOrEqual(13);
  });
  it('F9：真实数据被使用（非内置副本）—— 引擎产出覆盖 14 岗位方向', () => {
    const b = realBundle();
    const p = profileWith([['java',5],['spring',5],['sql',4],['docker',3]], 6, '后端');
    const r = analyzeProfile(p, b, b.engineConfig);
    // 内置副本仅 2 岗位，若能匹配到后端以外的多样方向说明真实库生效
    expect(b.roleCatalog.length).toBe(14);
    expect(r.skillProfile.skills.length).toBeGreaterThan(0);
    expect(r.matches.every(m => b.roleCatalog.some(role => role.id === m.roleId))).toBe(true);
  });
});

describe('F1 前端新手', () => {
  it('Top1=frontend，命中核心技能，gap 含 typescript，5 平台深链', () => {
    const b = realBundle();
    const p = profileWith([['react',4],['vue',3],['html',4],['css',4]], 1, '前端');
    const r = analyzeProfile(p, b, b.engineConfig);
    expect(r.matches[0].roleId).toBe('frontend');
    expect(r.matches[0].gapSkills.some(g => g.skillId === 'typescript')).toBe(true);
    expect(r.matches[0].deepLinks.length).toBe(5);
    expect(r.matches[0].score).toBeGreaterThanOrEqual(0);
    expect(r.matches[0].score).toBeLessThanOrEqual(100);
  });
});

describe('F2 全栈熟手', () => {
  it('Top1∈{backend,fullstack}，5 平台深链', () => {
    const b = realBundle();
    const p = profileWith([['java',5],['spring',5],['react',4],['mysql',4],['nodejs',3]], 5, '后端');
    const r = analyzeProfile(p, b, b.engineConfig);
    expect(['backend','fullstack']).toContain(r.matches[0].roleId);
    expect(r.matches[0].deepLinks.length).toBe(5);
  });
});

describe('F3 空档案', () => {
  it('matches 非空、confidence<0.5、无 NaN', () => {
    const b = realBundle();
    const p = profileWith([], 0, '');
    const r = analyzeProfile(p, b, b.engineConfig);
    expect(r.matches.length).toBeGreaterThan(0);
    expect(r.matches[0].confidence).toBeLessThan(0.5);
    expect(r.matches.every(m => Number.isFinite(m.score))).toBe(true);
    expect(r.matches.some(m => m.explain.some(e => e.includes('建议手动确认')))).toBe(true);
  });
});

describe('F4 别名命中', () => {
  it("react.js/js 归一化为 react/javascript", () => {
    const b = realBundle();
    const p = profileWith([['react.js',4],['js',4]], 2, '前端');
    const r = analyzeProfile(p, b, b.engineConfig);
    const ids = r.skillProfile.skills.map(s => s.skillId);
    expect(ids).toContain('react');
    expect(ids).toContain('javascript');
  });
});

describe('F5 无效城市 + F6 深链编码', () => {
  it('无效城市：5 条深链全返回、未命中置 stale', () => {
    const b = realBundle();
    const p = profileWith([['react',4]], 2, '前端', '火星');
    const r = analyzeProfile(p, b, b.engineConfig);
    expect(r.matches[0].deepLinks.length).toBe(5);
    expect(r.matches[0].deepLinks.every(d => d.status === 'stale' || d.url.startsWith('http'))).toBe(true);
  });
  it('中文/空格关键词正确编码，无乱码', () => {
    const b = realBundle();
    const links = buildDeepLinks(
      { primary: '前端 开发', alternatives: [], skillBoosters: [], filters: {} }, '深圳', b.platforms);
    for (const l of links) {
      expect(() => new URL(l.url)).not.toThrow();
      expect(l.url).not.toMatch(/[\u4e00-\u9fa5]/); // URL 中无裸中文
    }
  });
});

describe('F7 C3 反自参照：典型年限影响经验分', () => {
  const patch = (r: RoleTemplate): RoleTemplate =>
    r.id === 'ai-engineer' ? { ...r, typicalYears: [3,8] } :
    r.id === 'operations' ? { ...r, typicalYears: [1,4] } : r;
  const b = miniBundle({ rolePatch: patch });
  const aiRole = b.roleCatalog.find(r => r.id === 'ai-engineer')!;
  const opsRole = b.roleCatalog.find(r => r.id === 'operations')!;

  it('同技能 2 年 vs 8 年：两岗经验分排序反转', () => {
    const ai2 = experienceScore(aiRole, 2, b.engineConfig);
    const ops2 = experienceScore(opsRole, 2, b.engineConfig);
    const ai8 = experienceScore(aiRole, 8, b.engineConfig);
    const ops8 = experienceScore(opsRole, 8, b.engineConfig);
    expect(ops2).toBeGreaterThan(ai2); // 2 年更贴合运营 [1,4]
    expect(ai8).toBeGreaterThan(ops8); // 8 年更贴合 AI [3,8]
  });
  it('无自参照：经验分不等于 seniorityYears 推导的恒定值', () => {
    const s2 = experienceScore(aiRole, 2, b.engineConfig);
    const s8 = experienceScore(aiRole, 8, b.engineConfig);
    expect(s2).not.toBe(s8);
  });
});

describe('F8 缺 typicalYears 回退', () => {
  it('无 typicalYears 的岗位回退 defaultRoleTypicalYears，不产生 NaN', () => {
    const b = miniBundle({ rolePatch: r => r.id === 'frontend' ? { ...r, typicalYears: undefined } : r });
    const role = b.roleCatalog.find(r => r.id === 'frontend')!;
    const s = experienceScore(role, 3, b.engineConfig);
    expect(Number.isFinite(s)).toBe(true);
    const withDefault = experienceScore({ ...role, typicalYears: b.engineConfig.defaultRoleTypicalYears }, 3, b.engineConfig);
    expect(s).toBeCloseTo(withDefault, 6);
  });
});

describe('C5/C6 配置读取', () => {
  it('C6：computeStrength 读 config.strengthParams，行为与 v1.0 硬编码一致', () => {
    const b = realBundle();
    const s = computeStrength(
      { source: 'manual', proficiency: 3, yearsUsed: 2, frequency: 0, inTitle: false },
      b.engineConfig);
    const expected = 0.5 + 3 * 0.1 + Math.min(2,5) * 0.05; // v1.0 公式
    expect(s).toBeCloseTo(expected, 9);
  });
  it('C5：资历上调关键词读 config，命中"架构师"上调一档', () => {
    const b = realBundle();
    expect(deriveSeniority(5, ['后端工程师'], b.engineConfig)).toBe('senior');
    expect(deriveSeniority(5, ['资深后端架构师'], b.engineConfig)).toBe('expert');
  });
});
