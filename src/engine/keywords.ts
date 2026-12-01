/** Step9 关键词集合 + 可解释文本 */
import type { KeywordSet, MatchResult, SkillProfile, UserProfile } from '../contracts';

export function buildKeywordSet(
  roleSearchKeywords: string[], sp: SkillProfile, profile: UserProfile
): KeywordSet {
  const kws = [...roleSearchKeywords];
  const primary = kws[0] ?? '开发';
  const alternatives = kws.slice(1, 4);
  // 用户高强度且属于岗位方向的技能作为加权词（最多2）
  const skillBoosters = sp.skills
    .filter(s => s.weight >= 0.6)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 2)
    .map(s => s.canonical);
  return {
    primary,
    alternatives,
    skillBoosters,
    filters: {
      employmentType: profile.preferences.employmentType,
      minSalaryK: profile.preferences.enableSalaryFilter ? profile.preferences.minSalaryK : undefined,
    },
  };
}

export function buildExplain(
  m: MatchResult, sp: SkillProfile, profile: UserProfile
): string[] {
  const out: string[] = [];
  if (m.matchedSkills.length) {
    out.push(`你覆盖了 ${m.roleName} 的核心技能：${m.matchedSkills.slice(0,4).map(s=>s.canonical).join('、')}（${m.matchedSkills.length}项）`);
  }
  if (m.gapSkills.length) {
    out.push(`建议补充 ${m.gapSkills.slice(0,2).map(g=>g.canonical).join('、')}，可显著提升匹配度`);
  }
  out.push(`该岗位常见经验区间约 ${(sp.roleClusters.find(r=>r.roleId===m.roleId)?.reasons[1] ?? '')}`);
  if (profile.basics.targetRole && m.breakdown.intentScore >= 100) {
    out.push(`与你的目标岗位「${profile.basics.targetRole}」高度一致`);
  }
  if (m.confidence < 0.5) {
    out.push('部分技能来自描述文本推断，建议手动确认技术特长');
  }
  return out.filter(Boolean).slice(0, 6);
}
