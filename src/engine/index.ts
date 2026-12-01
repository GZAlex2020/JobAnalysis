/** 引擎主入口：analyzeProfile（同步纯函数，九步串联） */
import type {
  UserProfile, StaticDataBundle, EngineConfig, AnalysisResult, MatchResult, RoleTemplate,
} from '../contracts';
import { ENGINE_VERSION } from '../contracts';
import { buildSkillProfile } from './skillProfile';
import { matchRoles } from './matchRoles';
import { buildGapSkills } from './gapSkills';
import { buildSalaryReference } from './salary';
import { buildKeywordSet, buildExplain } from './keywords';
import { buildDeepLinks } from '../deeplink/DeepLinkBuilder';

export function analyzeProfile(
  profile: UserProfile, data: StaticDataBundle, config: EngineConfig
): AnalysisResult {
  // Step1-2 + Step3-4 + Step5（聚类在 buildSkillProfile 内）
  const sp = buildSkillProfile(profile, data.skillDictionary, config, data.roleCatalog);

  // Step5 候选：取 affinity Top 5
  const candidates: RoleTemplate[] = sp.roleClusters
    .slice(0, 5)
    .map(h => data.roleCatalog.find(r => r.id === h.roleId))
    .filter((r): r is RoleTemplate => Boolean(r));

  // Step6 打分
  const scored = matchRoles(profile, sp, candidates, config);

  // Step7-9 + 深链
  const enriched: MatchResult[] = scored.map(m => {
    const role = data.roleCatalog.find(r => r.id === m.roleId)!;
    const gapSkills = buildGapSkills(sp, role, data.skillDictionary, config);
    const salaryReference = buildSalaryReference(
      role, sp.seniority, profile.preferences.city || profile.basics.city, data.salaryCityFactors);
    const keywordSet = buildKeywordSet(role.searchKeywords, sp, profile);
    const deepLinks = buildDeepLinks(keywordSet, profile.preferences.city || profile.basics.city, data.platforms);
    const base = { ...m, gapSkills, salaryReference, keywordSet, deepLinks };
    return { ...base, explain: buildExplain(base, sp, profile) };
  });

  const top = enriched.sort((a, b) => b.score - a.score).slice(0, config.maxMatches);
  return {
    profileId: profile.profileId,
    skillProfile: sp,
    matches: top,
    recommendedRoles: top.slice(0, 3).map(m => m.roleId),
    generatedAt: new Date().toISOString(),
    engineVersion: ENGINE_VERSION,
  };
}

export { experienceScore } from './matchRoles';
export { computeStrength, deriveSeniority, buildAliasIndex } from './skillProfile';
export { learnPriority } from './gapSkills';
