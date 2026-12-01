/**
 * 功能①：免费公开职位源适配器（可插拔 JobSourceAdapter，本期 UI 层实现）。
 * 默认关闭、按需拉取、失败静默回退（返回 fromRealAPI=false），强制署名。
 * 合规：只请求官方免费公开端点，不爬取招聘平台站内接口；
 *       Remotive 数据延迟 24h、必须链接回原 URL 并注明来源。
 */
import type {
  JobSourceDef, ExternalJob, ParsedJD, JDCompare, SkillDictEntry,
} from '../contracts';
import { parseJDText, compareJD } from '../jd/parseJD';
import { loadCustomSource } from '../persistence/storage';

export const JOB_SOURCES: JobSourceDef[] = [
  {
    id: 'remotive',
    name: 'Remotive（全球远程岗位）',
    note: '免 Key 公开接口 · 数据延迟 24 小时 · 以海外/远程技术岗为主，国内 .NET 岗位较少',
    attribution: '数据来源：Remotive（需链接回原职位并注明来源）',
    attributionUrl: 'https://remotive.com/',
  },
  {
    id: 'arbeitnow',
    name: 'Arbeitnow（欧洲/远程岗位）',
    note: '免 Key 公开接口 · 以欧洲岗位为主 · 部分地区网络不可达，失败将自动跳过',
    attribution: '数据来源：Arbeitnow',
    attributionUrl: 'https://www.arbeitnow.com/',
  },
  {
    id: 'custom',
    name: '授权职位 API（国内岗位）',
    note: '在设置页填入你有使用权的职位 API；凭证只存本机，结果按原始链接展示',
    attribution: '数据来源：你配置的授权职位 API',
    attributionUrl: '',
  },
];

export interface FetchResult {
  items: ExternalJob[];
  fromRealAPI: boolean;   // false = 失败降级（UI 应提示并保留深链入口）
  error?: string;
  source: JobSourceDef;
}

/** 从 Remotive JSON 映射为 ExternalJob */
function mapRemotive(raw: Record<string, unknown>): ExternalJob {
  return {
    id: String(raw.id ?? raw.url ?? crypto.randomUUID()),
    title: String(raw.title ?? ''),
    company: String(raw.company_name ?? ''),
    location: String(raw.candidate_required_location ?? '远程'),
    salary: String(raw.salary ?? '未标注'),
    url: String(raw.url ?? ''),
    source: 'Remotive',
    publishedAt: raw.publication_date ? String(raw.publication_date).slice(0, 10) : undefined,
    tags: Array.isArray(raw.tags) ? (raw.tags as unknown[]).slice(0, 8).map(String) : [],
  };
}

/** 从 Arbeitnow JSON 映射为 ExternalJob */
function mapArbeitnow(raw: Record<string, unknown>): ExternalJob {
  return {
    id: String(raw.slug ?? raw.url ?? crypto.randomUUID()),
    title: String(raw.title ?? ''),
    company: String(raw.company_name ?? ''),
    location: raw.remote ? '远程' : String(raw.location ?? ''),
    salary: '未标注',
    url: String(raw.url ?? ''),
    source: 'Arbeitnow',
    publishedAt: raw.created_at ? String(Math.floor(Number(raw.created_at))) : undefined,
    tags: Array.isArray(raw.tags) ? (raw.tags as unknown[]).slice(0, 8).map(String) : [],
  };
}

/** 通用授权 API 响应归一化：兼容常见的 data/jobs/items/results/list 包装 */
function firstString(o: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (typeof v === 'number') return String(v);
    if (v && typeof v === 'object') {
      const d = (v as Record<string, unknown>).display ?? (v as Record<string, unknown>).text;
      if (typeof d === 'string' && d.trim()) return d.trim();
    }
  }
  return '';
}
function companyOf(o: Record<string, unknown>): string {
  const c = o.company ?? o.companyName ?? o.company_name ?? o.employer;
  if (typeof c === 'string') return c;
  if (c && typeof c === 'object') return firstString(c as Record<string, unknown>, ['name', 'companyName', 'title']);
  return '';
}
export function normalizeCustomJobs(json: unknown, sourceName: string): ExternalJob[] {
  const root = json as Record<string, unknown>;
  const candidate = Array.isArray(root) ? root
    : ['data', 'jobs', 'items', 'results', 'list', 'records'].map(k => root?.[k]).find(Array.isArray);
  if (!Array.isArray(candidate)) return [];
  return candidate
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .map(raw => {
      const tagsRaw = raw.tags ?? raw.skills ?? raw.labels;
      return {
        id: firstString(raw, ['id', 'jobId', 'job_id', 'slug']) || firstString(raw, ['url', 'jobUrl', 'link']),
        title: firstString(raw, ['title', 'jobName', 'job_title', 'positionName', 'position', 'name']),
        company: companyOf(raw),
        location: firstString(raw, ['location', 'city', 'workPlace', 'workplace', 'address', 'area']),
        salary: firstString(raw, ['salary', 'salaryDesc', 'salary_desc', 'salaryText', 'salaryRange', 'pay']) || '未标注',
        url: firstString(raw, ['url', 'jobUrl', 'job_url', 'link', 'applyUrl', 'apply_url', 'jobLink', 'detailUrl', 'sourceUrl', 'source_url']),
        source: firstString(raw, ['source', 'platform', 'site', 'sourceName']) || sourceName,
        publishedAt: firstString(raw, ['publishedAt', 'publication_date', 'publishDate', 'createTime', 'created_at', 'date']) || undefined,
        tags: Array.isArray(tagsRaw) ? tagsRaw.slice(0, 8).map(String) : [],
      };
    })
    .filter(j => j.title && /^https?:\/\//i.test(j.url));
}

/** 调用用户自备的授权职位 API（凭证仅存本机，不写入日志/导出） */
async function fetchCustomJobs(
  keyword: string, city: string, source: JobSourceDef, timeoutMs: number
): Promise<FetchResult> {
  const cfg = loadCustomSource();
  if (!cfg.enabled || !cfg.endpoint.trim()) {
    return { items: [], fromRealAPI: false, error: '尚未在设置页配置授权职位 API', source };
  }
  const url = cfg.endpoint
    .replaceAll('{keyword}', encodeURIComponent(keyword))
    .replaceAll('{city}', encodeURIComponent(city || ''));
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (cfg.token) headers.Authorization = `Bearer ${cfg.token}`;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, headers });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json() as unknown;
    return { items: normalizeCustomJobs(json, cfg.name || '授权职位 API'), fromRealAPI: true, source };
  } catch (e) {
    const msg = (e as Error).name === 'AbortError'
      ? '授权 API 请求超时'
      : `请求失败：${(e as Error).message}`;
    return { items: [], fromRealAPI: false, error: msg, source };
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * 按来源拉取真实职位（带超时）。失败返回 fromRealAPI=false，不抛错给 UI。
 * 关键词用英文效果更佳（免费海外源以英文岗位为主）。
 */
export async function fetchRealJobs(
  sourceId: JobSourceDef['id'], keyword: string, city = '', timeoutMs = 12000
): Promise<FetchResult> {
  const source = JOB_SOURCES.find(s => s.id === sourceId) ?? JOB_SOURCES[0];
  if (source.id === 'custom') return fetchCustomJobs(keyword, city, source, timeoutMs);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    let url: string;
    let map: (r: Record<string, unknown>) => ExternalJob;
    let pick: (json: Record<string, unknown>) => unknown[];
    if (source.id === 'remotive') {
      url = `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(keyword)}&limit=30`;
      map = mapRemotive; pick = j => (j.jobs as unknown[]) ?? [];
    } else {
      url = `https://www.arbeitnow.com/api/job-board-api?search=${encodeURIComponent(keyword)}`;
      map = mapArbeitnow; pick = j => (j.data as unknown[]) ?? [];
    }
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json() as Record<string, unknown>;
    const items = pick(json)
      .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
      .map(map)
      .filter(j => j.title && j.url);
    return { items, fromRealAPI: true, source };
  } catch (e) {
    const msg = (e as Error).name === 'AbortError'
      ? '请求超时（该来源在当前网络下不可达）'
      : `请求失败：${(e as Error).message}`;
    return { items: [], fromRealAPI: false, error: msg, source };
  } finally {
    window.clearTimeout(timer);
  }
}

/** 对每条真实职位做本地解析 + 与用户技能对比（纯函数，不额外请求） */
export function enrichRealJobs(
  items: ExternalJob[], profile: import('../contracts').UserProfile,
  dict: SkillDictEntry[]
): ExternalJob[] {
  return items.map(job => {
    const desc = `${job.title} ${(job.tags ?? []).join(' ')} ${job.salary ?? ''}`;
    const parsed: ParsedJD = parseJDText(desc, dict);
    // 用职位标题补齐标题字段（解析用拼接文本，首行即标题）
    parsed.title = job.title;
    const compare: JDCompare = compareJD(parsed, profile, dict);
    return { ...job, parsed, compare };
  });
}
