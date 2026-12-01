/**
 * 冻结契约 v1.1 —— 逐字映射架构设计文档 §4（唯一真相源）
 * 禁止随意改动：scoreWeights 五项权重 / maxMatches / 枚举值 / localStorage Key / ENGINE_VERSION
 * 变更必须先改架构文档并升版本，再同步此处。
 */

// ============ §4.1 枚举（冻结）============
export type PlatformId = 'boss' | 'lagou' | 'zhaopin' | '51job' | 'liepin';
export type EducationLevel =
  | 'high_school' | 'vocational' | 'college'
  | 'bachelor' | 'master' | 'doctor';
export type SkillCategory =
  | 'language' | 'frontend' | 'backend' | 'mobile' | 'data'
  | 'ai' | 'devops' | 'database' | 'cloud' | 'testing'
  | 'product' | 'design' | 'soft';
export type JobCategory =
  | 'frontend' | 'backend' | 'fullstack' | 'mobile' | 'data'
  | 'ai' | 'devops' | 'testing' | 'product' | 'design'
  | 'operations' | 'sales';
export type SeniorityLevel = 'fresh' | 'junior' | 'mid' | 'senior' | 'expert';
export type EmploymentType = 'full_time' | 'internship' | 'part_time';
export type DeepLinkStatus = 'verified' | 'community' | 'stale';
export type SkillSource = 'manual' | 'extracted';
export const ENGINE_VERSION = '1.0.0';

// ============ §4.2 用户输入档案 ============
export interface UserProfile {
  profileId: string;
  schemaVersion: number;         // =1
  createdAt: string;
  updatedAt: string;
  basics: Basics;
  experiences: WorkExperience[];
  skills: UserSkill[];
  preferences: Preferences;
}
export interface Basics {
  displayName?: string;
  city: string;
  targetRole?: string;
  yearsOfExperience: number;     // 0-50, 允许 0.5
  education: EducationLevel;
  expectedSalaryMin?: number;    // K/月
  expectedSalaryMax?: number;
}
export interface WorkExperience {
  id: string;
  company?: string;
  title: string;
  startDate: string;             // YYYY-MM
  endDate: string | null;        // null=至今
  description: string;
  achievements?: string;
}
export interface UserSkill {
  id: string;
  rawName: string;
  canonicalId: string | null;
  category: SkillCategory | null;
  proficiency: 1 | 2 | 3 | 4 | 5;
  yearsUsed?: number;
  source: SkillSource;
}
export interface Preferences {
  employmentType: EmploymentType;
  city: string;
  enableSalaryFilter: boolean;
  minSalaryK?: number;
  llmEnabled: boolean;
  llmProvider?: 'openai_compatible' | 'custom';
  llmEndpoint?: string;
  theme: 'light' | 'dark' | 'auto';
}

// ============ §4.3 技能词典 ============
export interface SkillDictEntry {
  id: string;
  canonical: string;
  aliases: string[];
  category: SkillCategory;
  tags?: string[];
}

// ============ §4.4 技能画像（引擎中间产物）============
export interface SkillProfile {
  profileId: string;
  generatedAt: string;
  engineVersion: string;
  skills: ProfileSkill[];
  roleClusters: RoleClusterHint[];
  totalYears: number;
  seniority: SeniorityLevel;
  evidence: EvidenceItem[];
}
export interface ProfileSkill {
  skillId: string;
  canonical: string;
  category: SkillCategory;
  weight: number;                // 0-1
  confidence: number;            // 0-1
  sources: SkillSource[];
  evidenceRefs: string[];
}
export interface RoleClusterHint {
  roleId: string;
  affinity: number;
  reasons: string[];
}
export interface EvidenceItem {
  id: string;
  kind: 'manual_skill' | 'experience_text' | 'title_text' | 'target_role';
  refId?: string;
  snippet: string;
  skillId: string;
}

// ============ §4.5 岗位画像库（v1.1 C3/C7 增可选字段）============
export interface RoleTemplate {
  id: string;
  name: string;
  aliases: string[];
  category: JobCategory;
  coreSkills: WeightedSkill[];
  bonusSkills: WeightedSkill[];
  searchKeywords: string[];
  salaryBand: SalaryBand;
  typicalTitles: string[];
  typicalYears?: [number, number];   // C3
  minEducation?: EducationLevel;     // C7
  updatedAt: string;
}
export interface WeightedSkill { skillId: string; weight: number; }  // 1=了解 2=熟练 3=核心
export interface SalaryBand {
  fresh: [number, number]; junior: [number, number]; mid: [number, number];
  senior: [number, number]; expert: [number, number];
}

// ============ §4.6 匹配结果 ============
export interface MatchResult {
  matchId: string;
  roleId: string;
  roleName: string;
  category: JobCategory;
  score: number;                     // 整数 0-100
  confidence: number;                // 0-1
  breakdown: ScoreBreakdown;
  matchedSkills: MatchedSkillView[];
  gapSkills: GapSkill[];
  salaryReference: SalaryReference;
  keywordSet: KeywordSet;
  deepLinks: DeepLink[];
  explain: string[];
  computedAt: string;
  engineVersion: string;
}
export interface ScoreBreakdown {
  coreScore: number; bonusScore: number; experienceScore: number;
  educationScore: number; intentScore: number;
  weights: { core: number; bonus: number; experience: number; education: number; intent: number };
}
export interface MatchedSkillView {
  skillId: string; canonical: string; matchedWeight: number;
  userStrength: number; evidenceRefs: string[];
}
export interface GapSkill {
  skillId: string; canonical: string; category: SkillCategory;
  importance: number; learnPriority: number; reason: string;
}
export interface SalaryReference {
  min: number; max: number; median: number; seniority: SeniorityLevel;
  cityFactor: number; source: 'local_template'; disclaimer: string;
}
export interface KeywordSet {
  primary: string;
  alternatives: string[];
  skillBoosters: string[];
  filters: { employmentType?: string; minSalaryK?: number };
}
export interface DeepLink {
  platformId: PlatformId; platformName: string; url: string; keyword: string;
  city: string; params: Record<string, string>; status: DeepLinkStatus;
  templateVersion: string; generatedAt: string;
}
export interface AnalysisResult {
  profileId: string;
  skillProfile: SkillProfile;
  matches: MatchResult[];
  recommendedRoles: string[];
  generatedAt: string;
  engineVersion: string;
}

// ============ §4.7 平台配置 ============
export interface PlatformConfig {
  id: PlatformId;
  name: string;
  homepage: string;
  template: string;
  placeholders: string[];
  cityCodeMap: Record<string, string>;
  cityUsesName: boolean;
  queryEncoding: 'uriComponent' | 'plain';
  optionalParams: Array<{
    key: string;
    mapsFrom: 'employmentType' | 'minSalaryK' | 'none';
    valueMap?: Record<string, string>;
  }>;
  status: DeepLinkStatus;
  templateVersion: string;
  updatedAt: string;
  notes?: string;
}

// ============ §4.9 补齐接口（v1.1 C2）+ EngineConfig（C3-C6）============
export interface EngineConfig {
  engineVersion: string;
  scoreWeights: { core: number; bonus: number; experience: number; education: number; intent: number };
  maxMatches: number;
  maxGapSkills: number;
  gapThreshold: number;
  seniorityYears: Record<SeniorityLevel, [number, number]>;
  matchScoreCap: number;
  // v1.1 新增常量（默认值 = v1.0 行为，不改变输出）
  strengthParams: {
    manualBase: number; manualProficiencyFactor: number;
    manualYearsFactor: number; manualYearsCap: number;
    extractedBase: number; extractedFrequencyFactor: number; extractedTitleBonus: number;
  };
  categoryLearningCost: Record<SkillCategory, number>;
  seniorityBoostTitles: string[];
  defaultRoleTypicalYears: [number, number];
}
export interface StaticDataBundle {
  skillDictionary: SkillDictEntry[];
  roleCatalog: RoleTemplate[];
  platforms: PlatformConfig[];
  salaryCityFactors: Record<string, number>;
  engineConfig: EngineConfig;
}
export interface AnalyzeRequest { profile: UserProfile; includeLLM?: boolean; }
export interface JobItem { title: string; company?: string; city?: string; salary?: string; url: string; source: string; }
export interface JobSearchResponse { items: JobItem[]; fromRealAPI: boolean; }
export interface ManifestEntry { version: string; bytes: number; sha256: string; }
export interface Manifest {
  schemaVersion: number;
  generatedAt: string;
  files: Record<string, ManifestEntry>;
}

// ============ 默认用户档案（新用户初始态）============
export function createEmptyProfile(): UserProfile {
  const now = new Date().toISOString();
  return {
    profileId: crypto.randomUUID(),
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    basics: { city: '深圳', yearsOfExperience: 1, education: 'bachelor' },
    experiences: [],
    skills: [],
    preferences: {
      employmentType: 'full_time', city: '深圳',
      enableSalaryFilter: false, llmEnabled: false, theme: 'auto',
    },
  };
}

// ============ 精选职位样例（UI 展示用，非引擎冻结契约）============
// 人工录入的静态职位示例，用于演示"带链接的职位列表"，非实时抓取、非平台官方数据。
export interface ShowcaseJob {
  id: string;
  title: string;
  company: string;
  salary: string;
  location: string;
  city: string;
  requirements: string;
  keywords: string[];
  searchKeyword: string;
  source: string;
  sourceUrl: string;
}

// ============ JD 解析 + 实时职位（UI 展示用，非引擎冻结契约）============
/** 从 JD 文本中解析出的结构化信息 */
export interface ParsedJD {
  title: string;            // 职位标题（取首行/标题行）
  skillIds: string[];       // 命中的规范技能 ID（去重）
  skillNames: string[];     // 对应展示名
  salaryText: string | null;
  years: number | null;
  rawLength: number;
}
/** JD 技能 vs 用户技能的对比结果 */
export interface JDCompare {
  matched: Array<{ id: string; canonical: string; category: SkillCategory }>;
  missing: Array<{ id: string; canonical: string; category: SkillCategory }>;
  coverage: number;         // 0-100
  grade: '高' | '中' | '低' | '未知';
}
export interface JDAnalysis {
  parsed: ParsedJD;
  compare: JDCompare;
  deepLinks: DeepLink[];
}
/** 免费公开职位源（UI 展示用） */
export interface JobSourceDef {
  id: 'remotive' | 'arbeitnow' | 'custom';
  name: string;
  note: string;
  attribution: string;
  attributionUrl: string;
}
/** 用户自备的授权职位 API（凭证仅存本机，不导出） */
export interface CustomJobSource {
  enabled: boolean;
  name: string;
  endpoint: string;        // 支持 {keyword} / {city} 占位符
  token: string;           // Bearer Token，仅存 localStorage
  attribution: string;
  attributionUrl: string;
}
/** 实时抓取的职位（含来源署名与解析结果） */
export interface ExternalJob {
  id: string;
  title: string;
  company: string;
  location: string;
  salary: string;
  url: string;
  source: string;
  publishedAt?: string;
  tags?: string[];
  parsed?: ParsedJD;
  compare?: JDCompare;
}

