/** 深链生成器：架构 6.1 六步（编码→城市码→占位符→筛选→校验兜底→版本） */
import type { KeywordSet, DeepLink, PlatformConfig } from '../contracts';

export function buildDeepLinks(
  kw: KeywordSet, city: string, platforms: PlatformConfig[]
): DeepLink[] {
  return platforms.map(p => buildDeepLink(p, kw.primary, city, kw.filters));
}

export function buildDeepLink(
  p: PlatformConfig, keyword: string, city: string, filters?: KeywordSet['filters']
): DeepLink {
  let status = p.status;
  const q = p.queryEncoding === 'uriComponent' ? encodeURIComponent(keyword) : keyword;
  const cityName = encodeURIComponent(city);

  const cityCode = p.cityCodeMap[city] ?? '';
  if (!cityCode && !p.cityUsesName) status = 'stale'; // 城市码未命中（拉勾用名称，不算未命中）

  let params: Record<string, string> = {};
  let url = p.template
    .replaceAll('{keyword}', q)
    .replaceAll('{cityCode}', encodeURIComponent(cityCode))
    .replaceAll('{cityName}', cityName);

  for (const opt of p.optionalParams) {
    let v: string | undefined;
    if (opt.mapsFrom === 'employmentType' && filters?.employmentType)
      v = opt.valueMap?.[filters.employmentType] ?? filters.employmentType;
    if (opt.mapsFrom === 'minSalaryK' && filters?.minSalaryK != null)
      v = opt.valueMap?.[String(filters.minSalaryK)] ?? String(filters.minSalaryK);
    if (v) { params[opt.key] = v; url += `&${opt.key}=${encodeURIComponent(v)}`; }
  }

  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) throw new Error('bad protocol');
  } catch {
    url = p.homepage; status = 'stale'; params = {};
  }

  return {
    platformId: p.id, platformName: p.name, url, keyword, city, params,
    status, templateVersion: p.templateVersion, generatedAt: new Date().toISOString(),
  };
}
