/** 新增功能单测：JD 解析匹配 + 真实源数据映射（不发起真实网络请求） */
import { describe, it, expect } from 'vitest';
import { parseJDText, compareJD, analyzeJD } from '../../src/jd/parseJD';
import { normalizeCustomJobs } from '../../src/jobsources';
import { realBundle, profileWith } from './helpers';

describe('JD 文本解析', () => {
  it('识别标题 / 技能 / 薪资 / 年限', () => {
    const b = realBundle();
    const jd = `Java 后端开发工程师\n25-40K · 深圳 · 5年以上\n使用 Java、Spring Boot、MySQL、Redis、Docker 开发微服务，编写单元测试。`;
    const p = parseJDText(jd, b.skillDictionary);
    expect(p.title).toContain('Java');
    expect(p.salaryText).toMatch(/25-40K/);
    expect(p.years).toBe(5);
    expect(p.skillIds).toContain('java');
    expect(p.skillIds).toContain('spring');
    expect(p.skillIds).toContain('mysql');
  });

  it('别名归一化：js → javascript，react.js → react', () => {
    const b = realBundle();
    const p = parseJDText('前端工程师 要求 React.js 与 JS，熟悉 TypeScript', b.skillDictionary);
    expect(p.skillIds).toContain('react');
    expect(p.skillIds).toContain('javascript');
  });

  it('空文本不抛错，返回未知', () => {
    const b = realBundle();
    const p = parseJDText('', b.skillDictionary);
    expect(p.skillIds.length).toBe(0);
    expect(p.rawLength).toBe(0);
  });
});

describe('JD 与用户技能对比', () => {
  it('覆盖率：用户具备 java/spring，缺失 docker', () => {
    const b = realBundle();
    const p = profileWith([['java', 5], ['spring', 5]], 5, '后端');
    const parsed = parseJDText('Java Spring Docker 微服务', b.skillDictionary);
    const cmp = compareJD(parsed, p, b.skillDictionary);
    expect(cmp.matched.some(s => s.id === 'java')).toBe(true);
    expect(cmp.matched.some(s => s.id === 'spring')).toBe(true);
    expect(cmp.missing.some(s => s.id === 'docker')).toBe(true);
    expect(cmp.coverage).toBeGreaterThan(0);
    expect(cmp.coverage).toBeLessThanOrEqual(100);
  });

  it('analyzeJD 产出 5 平台深链', () => {
    const b = realBundle();
    const p = profileWith([['java', 5]], 5, '后端');
    const a = analyzeJD('Java 开发工程师 要求 Java Spring', p, b.skillDictionary, b.platforms);
    expect(a.deepLinks.length).toBe(5);
    expect(a.compare.grade).toMatch(/^(高|中|低|未知)$/);
  });
});

describe('授权职位 API 响应归一化', () => {
  it('从 data 数组中提取职位、公司与原始链接', () => {
    const jobs = normalizeCustomJobs({
      data: [
        { jobName: '.NET 架构师', company: { name: '某某科技' }, city: '深圳', salary: '25-40K', jobUrl: 'https://www.zhipin.com/job_detail/abc.html', tags: ['C#', 'Redis'] },
        { title: '无链接职位', url: '' },
      ],
    }, '授权职位 API');
    expect(jobs.length).toBe(1);
    expect(jobs[0].title).toBe('.NET 架构师');
    expect(jobs[0].company).toBe('某某科技');
    expect(jobs[0].url).toContain('zhipin.com');
  });

  it('兼容 jobs 包装与 display 薪资字段', () => {
    const jobs = normalizeCustomJobs({
      jobs: [{ title: 'Java 工程师', companyName: 'A 公司', location: '广州', salary: { display: '¥20K-30K' }, link: 'https://example.com/job/1' }],
    }, '测试源');
    expect(jobs.length).toBe(1);
    expect(jobs[0].salary).toBe('¥20K-30K');
    expect(jobs[0].source).toBe('测试源');
  });
});
