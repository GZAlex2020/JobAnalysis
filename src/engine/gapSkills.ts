/** Step7 缺口技能（C4：categoryCost 读 config.categoryLearningCost） */
import type { GapSkill, RoleTemplate, SkillProfile, EngineConfig, SkillDictEntry } from '../contracts';
import { clamp } from './utils';

export function learnPriority(gap: GapSkill, config: EngineConfig): number {
  const cost = config.categoryLearningCost[gap.category] ?? 3; // 缺失兜底，防 undefined
  return clamp(gap.importance * 20 + cost, 1, 5);
}

export function buildGapSkills(
  sp: SkillProfile, role: RoleTemplate, dict: SkillDictEntry[], config: EngineConfig
): GapSkill[] {
  const strength = new Map(sp.skills.map(s => [s.skillId, s.weight]));
  const byId = new Map(dict.map(d => [d.id, d]));
  const gaps: GapSkill[] = [];
  for (const w of role.coreSkills) {
    const s = strength.get(w.skillId) ?? 0;
    if (s < config.gapThreshold) {
      const entry = byId.get(w.skillId);
      gaps.push({
        skillId: w.skillId,
        canonical: entry?.canonical ?? w.skillId,
        category: entry?.category ?? 'soft',
        importance: w.weight,
        learnPriority: 0,
        reason: '核心技能未覆盖',
      });
    }
  }
  for (const g of gaps) g.learnPriority = learnPriority(g, config);
  return gaps.sort((a, b) => b.learnPriority - a.learnPriority).slice(0, config.maxGapSkills);
}
