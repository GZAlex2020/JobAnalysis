/** 平台动态扫描：按档案生成平台入口 + 公开源关键词推导（无网络请求） */
import { describe, it, expect } from 'vitest';
import { analyzeProfile } from '../../src/engine';
import { buildPlatformScans, keywordForPublicSource } from '../../src/platformscan/PlatformScanner';
import { realBundle, profileWith } from './helpers';

describe('平台动态扫描', () => {
  it('为全部平台按当前城市与关键词生成搜索入口', () => {
    const b = realBundle();
    const p = profileWith([['JavaScript', 5], ['Vue', 4]], 5, '前端开发工程师', '深圳');
    const r = analyzeProfile(p, b, b.engineConfig);
    const scans = buildPlatformScans(r.matches, '深圳', b.platforms, 3);

    expect(scans.length).toBe(b.platforms.length);
    expect(scans.every(s => s.directions.length > 0 && s.directions.length <= 3)).toBe(true);
    const first = scans[0].directions[0];
    expect(first.keyword).toBe(r.matches[0].keywordSet.primary);
    expect(first.deepLink.city).toBe('深圳');
    expect(first.deepLink.url.startsWith('https://')).toBe(true);
  });

  it('.NET 技术栈映射为公开源 dotnet 关键词', () => {
    const b = realBundle();
    const p = profileWith([['C#', 5], ['.NET Framework', 4]], 8, '全栈开发工程师', '广州');
    const r = analyzeProfile(p, b, b.engineConfig);
    expect(keywordForPublicSource(r.matches[0], p)).toBe('dotnet');
  });

  it('Java 技术栈映射为 java，避免因目标岗位泛化而丢失技术栈', () => {
    const b = realBundle();
    const p = profileWith([['Java', 5], ['Spring Boot', 4]], 5, '后端开发工程师', '深圳');
    const r = analyzeProfile(p, b, b.engineConfig);
    expect(keywordForPublicSource(r.matches[0], p)).toBe('java');
  });
});
