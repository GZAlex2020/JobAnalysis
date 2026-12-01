/**
 * 精选职位样例展示模块（UI 用，非引擎契约）。
 * 数据来源：public/data/job-showcase.json（人工录入的静态职位示例，非实时抓取）。
 * 每个职位配 5 大主流平台的精准搜索深链（复用 DeepLinkBuilder，合规）。
 */
import type { ShowcaseJob, PlatformConfig, DeepLink } from '../contracts';
import { buildDeepLink } from '../deeplink/DeepLinkBuilder';

export interface ShowcaseView {
  job: ShowcaseJob;
  platformLinks: DeepLink[];
}

const FALLBACK: ShowcaseJob[] = [
  {
    id: 'showcase-1', title: '.NET 架构师', company: '深圳科脉', salary: '20-35K/月',
    location: '深圳南山', city: '深圳',
    requirements: '6年以上；Socket、ASP.NET MVC、WCF、Web API、Redis、RabbitMQ',
    keywords: [], searchKeyword: '.NET架构师', source: 'job1001',
    sourceUrl: 'https://yjs.job1001.com/job_detail/52907495.html',
  },
];

function isShowcaseJob(x: unknown): x is ShowcaseJob {
  const j = x as ShowcaseJob;
  return !!j && typeof j.title === 'string' && typeof j.sourceUrl === 'string'
    && typeof j.city === 'string' && typeof j.searchKeyword === 'string';
}

export async function loadShowcase(): Promise<{ jobs: ShowcaseJob[]; usedFallback: boolean }> {
  try {
    const res = await fetch('data/job-showcase.json');
    if (!res.ok) throw new Error(String(res.status));
    const json = await res.json();
    const arr = Array.isArray(json) ? json : [];
    const valid = arr.filter(isShowcaseJob);
    if (!valid.length) throw new Error('empty');
    return { jobs: valid, usedFallback: false };
  } catch {
    return { jobs: FALLBACK, usedFallback: true };
  }
}

/** 为每个职位按当前匹配主关键词生成 5 平台深链 */
export function buildShowcaseViews(
  jobs: ShowcaseJob[], platforms: PlatformConfig[]
): ShowcaseView[] {
  return jobs.map(job => ({
    job,
    platformLinks: platforms.map(p =>
      buildDeepLink(p, job.searchKeyword || job.title, job.city || '全国', {})
    ),
  }));
}
