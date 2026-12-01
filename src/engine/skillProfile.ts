/**
 * Step1-4：文本/别名归一化、技能画像、资历推导（C5/C6 改读 config）
 */
import type {
  UserProfile, SkillDictEntry, SkillProfile, ProfileSkill, EvidenceItem,
  SeniorityLevel, SkillSource, EngineConfig,
} from '../contracts';
import { clamp, normalizeText, parseYears, yearsToSeniority, bumpOneLevel } from './utils';

/** 具名内部推导类型（v1.1 补遗 11.2）——非冻结契约，不暴露 UI/QA */
export interface StrengthInput {
  source: SkillSource;
  proficiency: number;
  yearsUsed: number;
  frequency: number;
  inTitle: boolean;
}

/** Step3 技能强度：系数全部读 config.strengthParams（C6） */
export function computeStrength(input: StrengthInput, config: EngineConfig): number {
  const p = config.strengthParams;
  if (input.source === 'manual') {
    return clamp(
      p.manualBase + input.proficiency * p.manualProficiencyFactor +
      Math.min(input.yearsUsed, p.manualYearsCap) * p.manualYearsFactor, 0, 1);
  }
  return clamp(
    p.extractedBase + input.frequency * p.extractedFrequencyFactor +
    (input.inTitle ? p.extractedTitleBonus : 0), 0, 1);
}

/** Step4 资历：title 命中关键词表→上调一档（C5，词表读 config） */
export function deriveSeniority(years: number, titles: string[], config: EngineConfig): SeniorityLevel {
  let level = yearsToSeniority(years, config.seniorityYears);
  if (titles.some(t => config.seniorityBoostTitles.some(k => normalizeText(t).includes(normalizeText(k))))) {
    level = bumpOneLevel(level);
  }
  return level;
}

/** 别名→规范 ID（最大长度优先，避免 'js' 抢先命中 'javascript' 的短别名歧义） */
export function buildAliasIndex(dict: SkillDictEntry[]): Map<string, SkillDictEntry> {
  const entries: Array<{ alias: string; entry: SkillDictEntry }> = [];
  for (const e of dict) {
    for (const a of [e.canonical, ...e.aliases]) entries.push({ alias: normalizeText(a), entry: e });
  }
  entries.sort((a, b) => b.alias.length - a.alias.length);
  const map = new Map<string, SkillDictEntry>();
  for (const { alias, entry } of entries) if (alias && !map.has(alias)) map.set(alias, entry);
  return map;
}

export function matchSkillId(text: string, aliasIndex: Map<string, SkillDictEntry>): SkillDictEntry | null {
  const norm = normalizeText(text);
  // 精确匹配优先：输入文本本身就是一个别名（如 'js' → javascript）
  const exact = aliasIndex.get(norm);
  if (exact) return exact;
  // 最长别名包含匹配（≥3 字符，避免经历文本中短别名误命中）
  let best: SkillDictEntry | null = null;
  let bestLen = 0;
  for (const [alias, entry] of aliasIndex) {
    if (alias.length >= 3 && norm.includes(alias) && alias.length > bestLen) { best = entry; bestLen = alias.length; }
  }
  return best;
}

export function buildSkillProfile(
  profile: UserProfile, dict: SkillDictEntry[], config: EngineConfig, roles: import('../contracts').RoleTemplate[] = []
): SkillProfile {
  const aliasIndex = buildAliasIndex(dict);
  const evidence: EvidenceItem[] = [];
  const byId = new Map<string, { weight: number; confidence: number; sources: Set<SkillSource>; refs: string[]; canonical: string; category: string }>();

  const upsert = (skillId: string, strength: number, source: SkillSource, evId: string, canonical: string, category: string) => {
    const cur = byId.get(skillId) ?? { weight: 0, confidence: 0, sources: new Set<SkillSource>(), refs: [], canonical, category };
    cur.weight = clamp(Math.max(cur.weight, strength), 0, 1);
    cur.sources.add(source);
    cur.refs.push(evId);
    cur.confidence = clamp(cur.confidence + 0.25, 0, 1);
    byId.set(skillId, cur);
  };

  // manual 技能
  for (const s of profile.skills) {
    const resolved = s.canonicalId
      ? dict.find(d => d.id === s.canonicalId)
      : matchSkillId(s.rawName, aliasIndex);
    const id = resolved?.id ?? (normalizeText(s.rawName) || 'unknown');
    const evId = `ev-manual-${s.id}`;
    evidence.push({
      id: evId, kind: 'manual_skill', refId: s.id,
      snippet: s.rawName.slice(0, 120), skillId: id,
    });
    upsert(id,
      computeStrength({ source:'manual', proficiency:s.proficiency, yearsUsed:s.yearsUsed ?? 0, frequency:0, inTitle:false }, config),
      'manual', evId, resolved?.canonical ?? s.rawName, resolved?.category ?? 'soft');
  }

  // 经历文本 + title 抽取
  for (const exp of profile.experiences) {
    const text = `${exp.title} ${exp.description} ${exp.achievements ?? ''}`;
    const norm = normalizeText(text);
    const hits = new Map<string, number>();
    for (const [alias, entry] of aliasIndex) {
      if (alias.length >= 2 && norm.includes(alias)) hits.set(entry.id, (hits.get(entry.id) ?? 0) + 1);
    }
    for (const [skillId, freq] of hits) {
      const entry = dict.find(d => d.id === skillId)!;
      const inTitle = normalizeText(exp.title).includes(normalizeText(entry.canonical));
      const evId = `ev-exp-${exp.id}-${skillId}`;
      evidence.push({
        id: evId, kind: inTitle ? 'title_text' : 'experience_text', refId: exp.id,
        snippet: text.slice(0, 120), skillId,
      });
      upsert(skillId,
        computeStrength({ source:'extracted', proficiency:0, yearsUsed:0, frequency:Math.min(freq,5), inTitle }, config),
        'extracted', evId, entry.canonical, entry.category);
    }
  }

  // targetRole 抽取
  if (profile.basics.targetRole) {
    const hit = matchSkillId(profile.basics.targetRole, aliasIndex);
    if (hit) {
      const evId = 'ev-target-role';
      evidence.push({ id:evId, kind:'target_role', snippet:profile.basics.targetRole.slice(0,120), skillId:hit.id });
      upsert(hit.id, 0.5, 'extracted', evId, hit.canonical, hit.category);
    }
  }

  const skills: ProfileSkill[] = [...byId.entries()].map(([skillId, v]) => ({
    skillId,
    canonical: v.canonical,
    category: v.category as ProfileSkill['category'],
    weight: clamp(v.weight, 0, 1),
    confidence: clamp(v.confidence, 0, 1),
    sources: [...v.sources],
    evidenceRefs: v.refs,
  }));

  // Step5 岗位聚类（affinity = 核心技能加权覆盖率）
  const roleClusters = buildRoleClusters(profile, skills, roles);

  const totalYears = parseYears(profile.basics.yearsOfExperience);
  const seniority = deriveSeniority(totalYears, profile.experiences.map(e => e.title), config);

  return {
    profileId: profile.profileId,
    generatedAt: new Date().toISOString(),
    engineVersion: config.engineVersion,
    skills, roleClusters, totalYears, seniority, evidence,
  };
}

import type { RoleTemplate, RoleClusterHint } from '../contracts';
function buildRoleClusters(
  profile: UserProfile, skills: ProfileSkill[], roles: RoleTemplate[]
): RoleClusterHint[] {
  const strength = new Map(skills.map(s => [s.skillId, s.weight]));
  const target = normalizeText(profile.basics.targetRole ?? '');
  return roles.map(role => {
    const totalW = role.coreSkills.reduce((a, w) => a + w.weight, 0) || 1;
    const covered = role.coreSkills.reduce((a, w) => a + (strength.get(w.skillId) ?? 0) * w.weight, 0);
    let affinity = covered / totalW;
    const nameHit = role.aliases.some(a => target.includes(normalizeText(a))) || target.includes(normalizeText(role.name));
    if (nameHit) affinity += 0.3;
    return {
      roleId: role.id,
      affinity: clamp(affinity, 0, 1),
      reasons: [nameHit ? '目标岗位匹配' : '技能覆盖', `覆盖率 ${(covered / totalW * 100).toFixed(0)}%`],
    };
  }).sort((a, b) => b.affinity - a.affinity);
}
