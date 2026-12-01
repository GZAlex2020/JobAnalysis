/**
 * 功能②：粘贴 JD → 本地解析匹配（纯本地，零网络，复用引擎别名归一化）。
 * 从任意 JD 文本中抽取：职位标题 / 技能（命中技能词典）/ 薪资 / 年限，
 * 并与当前用户档案技能对比，给出覆盖率与匹配/缺失清单，最后生成 5 平台深链。
 * 非引擎冻结契约——不修改 analyzeProfile，独立纯函数。
 */
import type {
  ParsedJD, JDCompare, JDAnalysis, UserProfile, SkillDictEntry, PlatformConfig,
} from '../contracts';
import { normalizeText } from '../engine/utils';
import { buildAliasIndex } from '../engine/skillProfile';
import { buildDeepLinks } from '../deeplink/DeepLinkBuilder';

/** 从 JD 文本抽取结构化信息（复用技能词典别名，最大长度优先） */
export function parseJDText(text: string, dict: SkillDictEntry[]): ParsedJD {
  const raw = String(text ?? '').trim();
  const norm = normalizeText(raw);
  const aliasIndex = buildAliasIndex(dict);

  // 技能：遍历别名索引，命中即收集规范技能（按 canonicalId 去重）
  const hit = new Map<string, SkillDictEntry>();
  for (const [alias, entry] of aliasIndex) {
    if (alias.length >= 2 && norm.includes(alias) && !hit.has(entry.id)) hit.set(entry.id, entry);
  }
  const entries = [...hit.values()];

  // 标题：取首个非空行，去掉常见的"职位描述/岗位职责"标题前缀
  const firstLine = raw.split(/\r?\n/).map(s => s.trim()).find(Boolean) ?? '';
  const title = firstLine.replace(/^[\s\-—:*：]*(职位名称|岗位名称|职位|岗位|招聘)?[:：\s]*/, '').slice(0, 60);

  // 薪资：匹配 "20-35K" / "20k-35k" / "2-3万" / "面议" 等
  let salaryText: string | null = null;
  const salMatch = raw.match(/(\d{1,3}\s*[-~—至]\s*\d{1,3}\s*[kK千万])|(\d{1,3}\s*[kK]\s*[-~—至]\s*\d{1,3})|(\d{1,3}\s*万\s*[-~—至]\s*\d{1,3}\s*万)/);
  if (salMatch) salaryText = salMatch[0].trim();
  else if (/面议|薪资面议|待遇面议/.test(raw)) salaryText = '面议';

  // 年限：匹配 "3-5年" / "3年以上" / "5年经验"
  let years: number | null = null;
  const yr = raw.match(/(\d{1,2})\s*[-~—至]\s*(\d{1,2})\s*年|(\d{1,2})\s*年以上|(\d{1,2})\s*年(?:以上|工作|相关|经验)/);
  if (yr) years = yr[1] && yr[2] ? (Number(yr[1]) + Number(yr[2])) / 2 : Number(yr[3] ?? yr[4]);

  return {
    title: title || '（未识别到职位标题）',
    skillIds: entries.map(e => e.id),
    skillNames: entries.map(e => e.canonical),
    salaryText,
    years,
    rawLength: raw.length,
  };
}

/** 用户档案技能 → { id: 强度 }（canonicalId 优先，rawName 别名归一化兜底） */
function userSkillMap(profile: UserProfile, dict: SkillDictEntry[]): Map<string, number> {
  const m = new Map<string, number>();
  const aliasIndex = buildAliasIndex(dict);
  for (const s of profile.skills) {
    // canonicalId 缺失时，用 rawName 走别名归一化（兼容自定义录入/测试档案）
    const id = s.canonicalId ?? (() => {
      const hit = aliasIndex.get(normalizeText(s.rawName));
      return hit?.id ?? null;
    })();
    if (!id) continue;
    const strength = Math.min(1, 0.5 + 0.1 * s.proficiency + 0.05 * Math.min(s.yearsUsed ?? 0, 5));
    m.set(id, Math.max(m.get(id) ?? 0, strength));
  }
  return m;
}

/** JD 技能 vs 用户技能对比：覆盖率 + 已具备 / 缺失 */
export function compareJD(parsed: ParsedJD, profile: UserProfile, dict: SkillDictEntry[]): JDCompare {
  const byId = new Map(dict.map(d => [d.id, d]));
  const user = userSkillMap(profile, dict);
  const matched: JDCompare['matched'] = [];
  const missing: JDCompare['missing'] = [];
  for (const id of parsed.skillIds) {
    const d = byId.get(id);
    if (!d) continue;
    const item = { id: d.id, canonical: d.canonical, category: d.category };
    if (user.has(id) && (user.get(id) ?? 0) >= 0.4) matched.push(item);
    else missing.push(item);
  }
  const total = matched.length + missing.length;
  const coverage = total ? Math.round((matched.length / total) * 100) : 0;
  const grade: JDCompare['grade'] = total === 0 ? '未知' : coverage >= 70 ? '高' : coverage >= 40 ? '中' : '低';
  return { matched, missing, coverage, grade };
}

/** 完整分析：解析 + 对比 + 5 平台深链 */
export function analyzeJD(
  text: string, profile: UserProfile, dict: SkillDictEntry[], platforms: PlatformConfig[]
): JDAnalysis {
  const parsed = parseJDText(text, dict);
  const compare = compareJD(parsed, profile, dict);
  const kw = parsed.title && parsed.title !== '（未识别到职位标题）' ? parsed.title : (parsed.skillNames[0] ?? '岗位');
  const deepLinks = buildDeepLinks(
    { primary: kw, alternatives: parsed.skillNames.slice(0, 3), skillBoosters: [], filters: {} },
    profile.preferences.city || profile.basics.city, platforms
  );
  return { parsed, compare, deepLinks };
}
