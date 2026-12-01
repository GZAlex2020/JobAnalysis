/**
 * Step5-6：岗位候选筛选与打分。
 * ★ C3：experienceScore 参照 role.typicalYears ?? config.defaultRoleTypicalYears，
 *   严禁用 seniorityYears[sp.seniority]（自参照会让经验分恒满分）。
 */
import type {
  UserProfile, RoleTemplate, SkillProfile, MatchResult, ScoreBreakdown,
  MatchedSkillView, EngineConfig,
} from '../contracts';
import { clamp, gaussian } from './utils';

/** C3 经验分（独立导出供 F7/F8 断言） */
export function experienceScore(role: RoleTemplate, years: number, config: EngineConfig): number {
  const [lo, hi] = role.typicalYears ?? config.defaultRoleTypicalYears; // F8：缺字段不产生 NaN
  const peak = (lo + hi) / 2;
  return clamp(gaussian(years, peak, Math.max((hi - lo) / 2, 1)) * config.matchScoreCap, 0, config.matchScoreCap);
}

function skillScore(role: RoleTemplate, strength: Map<string, number>, group: 'coreSkills' | 'bonusSkills'): number {
  const list = role[group];
  if (!list.length) return 80;
  const total = list.reduce((a, w) => a + w.weight, 0);
  const got = list.reduce((a, w) => a + (strength.get(w.skillId) ?? 0) * w.weight, 0);
  return clamp((got / total) * 100, 0, 100);
}

function educationScore(role: RoleTemplate, edu: string): number {
  const order = ['high_school','vocational','college','bachelor','master','doctor'];
  if (!role.minEducation) return 80; // C7 缺省
  return order.indexOf(edu) >= order.indexOf(role.minEducation) ? 100 : 60;
}

function intentScore(role: RoleTemplate, target: string): number {
  const t = target.trim();
  if (!t) return 60;
  if (role.aliases.some(a => t.includes(a)) || t.includes(role.name)) return 100;
  return 30;
}

export function matchRoles(
  profile: UserProfile, sp: SkillProfile, candidates: RoleTemplate[], config: EngineConfig
): MatchResult[] {
  const strength = new Map(sp.skills.map(s => [s.skillId, s.weight]));
  const evidenceRefs = new Map(sp.skills.map(s => [s.skillId, s.evidenceRefs]));
  const canonicalOf = new Map(sp.skills.map(s => [s.skillId, s.canonical]));
  const W = config.scoreWeights;

  return candidates.map(role => {
    const coreScore = skillScore(role, strength, 'coreSkills');
    const bonusScore = skillScore(role, strength, 'bonusSkills');
    const experience = experienceScore(role, sp.totalYears, config);
    const education = educationScore(role, profile.basics.education);
    const intent = intentScore(role, profile.basics.targetRole ?? '');
    const score = Math.round(
      W.core * coreScore + W.bonus * bonusScore + W.experience * experience +
      W.education * education + W.intent * intent
    );
    const breakdown: ScoreBreakdown = {
      coreScore: Math.round(coreScore), bonusScore: Math.round(bonusScore),
      experienceScore: Math.round(experience), educationScore: Math.round(education),
      intentScore: Math.round(intent), weights: { ...W },
    };
    const matchedSkills: MatchedSkillView[] = role.coreSkills
      .filter(w => (strength.get(w.skillId) ?? 0) >= 0.4)
      .map(w => ({
        skillId: w.skillId,
        canonical: canonicalOf.get(w.skillId) ?? w.skillId,
        matchedWeight: w.weight,
        userStrength: strength.get(w.skillId) ?? 0,
        evidenceRefs: evidenceRefs.get(w.skillId) ?? [],
      }));
    const confidence = clamp(
      sp.skills.reduce((a, s) => a + s.confidence, 0) / Math.max(sp.skills.length, 1), 0, 1);

    return {
      matchId: `${profile.profileId}-${role.id}`,
      roleId: role.id, roleName: role.name, category: role.category,
      score, confidence, breakdown, matchedSkills,
      gapSkills: [], // 由 index.ts Step7 填充
      salaryReference: null as never, // 由 index.ts Step8 填充
      keywordSet: null as never,      // 由 index.ts Step9 填充
      deepLinks: [], explain: [],
      computedAt: new Date().toISOString(), engineVersion: config.engineVersion,
    } as MatchResult;
  });
}
