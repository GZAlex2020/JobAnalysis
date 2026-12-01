/**
 * 平台动态扫描（UI 展示层，非引擎冻结契约）
 *
 * 合规边界：
 *  - 不抓取、不解析任何招聘平台的站内接口或页面；
 *  - 根据当前匹配结果，为国内主流平台动态生成「关键词 + 城市」站内搜索深链，
 *    用户点击后看到的是平台自己的实时职位结果；
 *  - 公开职位 API 只使用官方免费端点（见 jobsources），失败静默降级。
 */
import type {
  MatchResult, PlatformConfig, DeepLink, JobCategory, UserProfile,
} from '../contracts';
import { buildDeepLink } from '../deeplink/DeepLinkBuilder';

export interface ScanDirection {
  roleName: string;
  keyword: string;
  deepLink: DeepLink;
}

export interface PlatformScan {
  platformId: PlatformConfig['id'];
  platformName: string;
  city: string;
  directions: ScanDirection[];
  generatedAt: string;
}

const CATEGORY_KEYWORD: Record<JobCategory, string> = {
  frontend: 'frontend', backend: 'backend', fullstack: 'fullstack',
  mobile: 'mobile', data: 'data', ai: 'ai', devops: 'devops',
  testing: 'qa', product: 'product', design: 'design',
  operations: 'operations', sales: 'sales',
};

/** 优先具体技术栈，再按岗位类别兜底；全部为公开源更常见的英文关键词 */
export function keywordForPublicSource(match: MatchResult, profile?: UserProfile): string {
  const hay = [
    match.roleName,
    match.keywordSet.primary,
    ...match.matchedSkills.map(s => s.canonical),
    ...match.keywordSet.alternatives,
    profile?.basics.targetRole ?? '',
    ...(profile?.skills.map(s => s.rawName) ?? []),
  ].join(' ').toLowerCase();

  const rules: Array<[RegExp, string]> = [
    [/(?:\.net|dotnet|c#|asp\.net)/i, 'dotnet'],
    [/\bjava\b|java开发/i, 'java'],
    [/\bpython\b/i, 'python'],
    [/\bphp\b/i, 'php'],
    [/前端|frontend|react|vue|typescript/i, 'frontend'],
    [/android|安卓/i, 'android'],
    [/\bios\b|苹果/i, 'ios'],
    [/devops|运维|\bsre\b/i, 'devops'],
    [/测试|自动化测试|qa|software test/i, 'qa'],
    [/\bai\b|算法|机器学习|machine learning/i, 'ai'],
    [/数据|data|数据仓库/i, 'data'],
  ];
  for (const [pattern, keyword] of rules) {
    if (pattern.test(hay)) return keyword;
  }
  return CATEGORY_KEYWORD[match.category] ?? 'developer';
}

/**
 * 按当前匹配方向与城市，为全部平台生成动态搜索入口。
 * 平台数量、关键词条数都来自运行时数据，不写死在 UI 中。
 */
export function buildPlatformScans(
  matches: MatchResult[], city: string, platforms: PlatformConfig[], maxDirections = 3
): PlatformScan[] {
  const top = matches.slice(0, Math.max(1, maxDirections));
  const generatedAt = new Date().toISOString();
  return platforms.map(p => ({
    platformId: p.id,
    platformName: p.name,
    city,
    directions: top.map(m => ({
      roleName: m.roleName,
      keyword: m.keywordSet.primary,
      deepLink: buildDeepLink(p, m.keywordSet.primary, city, m.keywordSet.filters),
    })),
    generatedAt,
  }));
}
