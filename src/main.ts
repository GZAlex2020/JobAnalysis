/** 求职匹配助手 —— 应用入口（原生 TS 渲染，零框架运行时） */
import './styles/styles.css';
import type {
  UserProfile, WorkExperience, UserSkill, AnalysisResult, MatchResult, SkillCategory,
} from './contracts';
import { createEmptyProfile, ENGINE_VERSION } from './contracts';
import { buildDemoProfile } from './data/demoProfile';
import { loadStaticData, versionOf, type LoadResult } from './data/staticData';
import { loadShowcase, buildShowcaseViews, type ShowcaseView } from './data/showcase';
import { analyzeProfile } from './engine';
import { buildDeepLinks } from './deeplink/DeepLinkBuilder';
import { analyzeJD } from './jd/parseJD';
import { JOB_SOURCES, fetchRealJobs, enrichRealJobs } from './jobsources';
import { buildPlatformScans, keywordForPublicSource } from './platformscan/PlatformScanner';
import type { JDAnalysis, ExternalJob } from './contracts';
import {
  loadProfile, saveProfile, clearAllData, loadSettings,
  loadLLMKey, saveLLMKey, exportProfile, importProfile,
  loadCustomSource, saveCustomSource,
} from './persistence/storage';

const app = document.getElementById('app')!;
let loaded: LoadResult;
let showcaseViews: ShowcaseView[] = [];
let profile: UserProfile;
let result: AnalysisResult | null = null;
type Route = 'profile' | 'result' | 'jd' | 'live' | 'settings';
let currentRoute: Route = 'profile';
let jdAnalysis: JDAnalysis | null = null;
let jdText = '';
let liveJobs: ExternalJob[] = [];
let liveSource: 'remotive' | 'arbeitnow' = 'remotive';
let liveKeyword = '';
let liveFetched = false;
let liveLoading = false;
let liveError = '';
// 匹配结果页的动态职位扫描状态
let publicJobs: ExternalJob[] = [];
let publicKeyword = '';
let publicLoading = false;
let publicError = '';
let publicFetchedKey = '';
let publicScannedAt = '';
let publicSource: 'remotive' | 'custom' = 'remotive';
let toastTimer = 0;

const CAT_LABEL: Record<SkillCategory, string> = {
  language:'编程语言', frontend:'前端', backend:'后端', mobile:'移动端', data:'数据',
  ai:'AI/算法', devops:'DevOps', database:'数据库', cloud:'云服务', testing:'测试',
  product:'产品', design:'设计', soft:'软技能',
};
const EDU_OPTIONS: Array<[string,string]> = [
  ['high_school','高中'],['vocational','大专'],['college','专科'],['bachelor','本科'],['master','硕士'],['doctor','博士'],
];
const CITIES = ['北京','上海','广州','深圳','杭州','成都','南京','武汉','西安','苏州','重庆','天津','长沙','全国'];
const PLATFORM_BADGE: Record<string,string> = { boss:'B', lagou:'拉', zhaopin:'智', '51job':'51', liepin:'猎' };

function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
}
function toast(msg: string) {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = msg;
  document.body.appendChild(el);
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.remove(), 2600);
}
function confirmModal(title: string, body: string, onOk: () => void) {
  const mask = document.createElement('div');
  mask.className = 'modal-mask';
  mask.innerHTML = `<div class="modal"><h3>${esc(title)}</h3><p>${esc(body)}</p>
    <div class="btn-row"><button class="btn btn-ghost" data-cancel>取消</button><button class="btn btn-danger" data-ok>确认</button></div></div>`;
  mask.querySelector('[data-cancel]')!.addEventListener('click', () => mask.remove());
  mask.querySelector('[data-ok]')!.addEventListener('click', () => { mask.remove(); onOk(); });
  mask.addEventListener('click', e => { if (e.target === mask) mask.remove(); });
  document.body.appendChild(mask);
}

function applyTheme(theme: 'light'|'dark'|'auto') {
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const actual = theme === 'auto' ? (prefersDark ? 'dark' : 'light') : theme;
  document.documentElement.setAttribute('data-theme', actual);
}

// ============ 路由 ============
function parseHash(): Route {
  const h = location.hash.replace(/^#\/?/, '');
  return h === 'result' || h === 'jd' || h === 'live' || h === 'settings' ? h : 'profile';
}
function navigate(route: Route) {
  location.hash = `#/${route}`;
}
window.addEventListener('hashchange', () => { currentRoute = parseHash(); render(); });

// ============ 壳 ============
function shell(inner: string): string {
  const r = currentRoute;
  const usedFallback = Object.values(loaded.usedFallback).some(Boolean);
  return `<div class="app-shell">
    <header class="header"><div class="header-inner">
      <a class="logo" href="#/profile"><span class="logo-mark">◆</span><span>求职匹配助手</span></a>
      <nav class="nav">
        <a href="#/profile" class="${r==='profile'?'active':''}">填写资料</a>
        <a href="#/result" class="${r==='result'?'active':''}">匹配结果</a>
        <a href="#/jd" class="${r==='jd'?'active':''}">JD 匹配</a>
        <a href="#/live" class="${r==='live'?'active':''}">实时职位</a>
        <a href="#/settings" class="${r==='settings'?'active':''}">设置</a>
      </nav>
      <button class="icon-btn" id="theme-btn" title="切换主题">${profile.preferences.theme==='dark'?'☀':'☾'}</button>
    </div></header>
    <main class="main">
      ${usedFallback ? `<div class="banner banner-warn">⚠️ 部分数据加载失败，已使用内置精简数据。建议通过 HTTP 服务访问以获得完整岗位与技能库。</div>` : ''}
      ${inner}
    </main>
    <footer class="footer">本地规则估算，非任何招聘平台的官方数据 · 与各平台无官方关联 · v1.1 / 引擎 ${ENGINE_VERSION}</footer>
  </div>`;
}

// ============ 录入页 ============
function renderProfile(): string {
  const b = profile.basics;
  const p = profile.preferences;
  return shell(`<div class="card">
      <div class="title">让好岗位找到你</div>
      <div class="subtitle">填写工作经验与技术特长，系统将在本地分析你的岗位匹配度，并一键直达各大招聘平台的精准搜索结果。</div>
      <div class="banner banner-info" style="margin-top:16px">🔒 所有数据仅保存在本机浏览器，不会上传。分析完全在本地完成。</div>
      <div class="demo-fill" style="margin-top:16px;display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:14px 16px;border:1px dashed var(--primary);border-radius:12px;background:var(--primary-50)">
        <div style="flex:1;min-width:220px"><div style="font-weight:600">⚡ 想快速体验？一键填充示例资料</div>
          <div class="hint" style="margin-top:4px">根据 ima 知识库中的真实项目经历预置（一起飞机票系统 · .NET/uni-app/Docker 等）。填入后可直接点下方按钮测试；示例内容均可再修改。</div></div>
        <button type="button" class="btn btn-primary" id="demo-fill-btn">⚡ 一键填充我的资料</button>
      </div>
    </div>

    <form class="card" id="profile-form">
      <div class="section-title"><span class="bar"></span>基本信息</div>
      <div class="grid3">
        <div class="field"><label>目标岗位</label><input name="targetRole" value="${esc(b.targetRole)}" placeholder="如：前端开发工程师"></div>
        <div class="field"><label>工作年限</label><input name="years" type="number" min="0" max="50" step="0.5" value="${b.yearsOfExperience}" placeholder="如：3"></div>
        <div class="field"><label>学历</label><select name="education">${EDU_OPTIONS.map(([v,l])=>`<option value="${v}" ${b.education===v?'selected':''}>${l}</option>`).join('')}</select></div>
        <div class="field"><label>所在城市</label><select name="city">${CITIES.map(c=>`<option value="${c}" ${b.city===c?'selected':''}>${c}</option>`).join('')}</select></div>
        <div class="field"><label>期望薪资下限（K/月）</label><input name="salaryMin" type="number" min="0" value="${b.expectedSalaryMin??''}" placeholder="选填"></div>
        <div class="field"><label>期望薪资上限（K/月）</label><input name="salaryMax" type="number" min="0" value="${b.expectedSalaryMax??''}" placeholder="选填"></div>
      </div>

      <div class="section-title" style="margin-top:8px"><span class="bar"></span>工作经历</div>
      <div id="exp-list">${profile.experiences.map((e,i)=>expItem(e,i)).join('')}</div>
      <button type="button" class="btn btn-ghost btn-sm" id="add-exp" style="margin-top:10px">＋ 添加一段工作经历</button>

      <div class="section-title" style="margin-top:20px"><span class="bar"></span>技术特长</div>
      <div class="skill-input-row">
        <input id="skill-input" placeholder="输入技能名后回车，如 React" autocomplete="off">
        <button type="button" class="btn btn-ghost" id="add-skill">添加</button>
      </div>
      <div class="skill-suggest" id="skill-suggest"></div>
      <div class="chip-list" id="skill-list" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">${renderSkills()}</div>
      <div class="hint" style="margin-top:8px">点击技能可切换熟练度（了解 → 专家）。也可在下方手动添加不在列表中的技能。</div>
      <div class="grid2" style="margin-top:12px">
        <div class="field"><label>自定义技能名</label><input id="custom-skill" placeholder="如：我的专有技能"></div>
        <div class="field"><label>熟练度</label><select id="custom-prof"><option value="3">熟练</option><option value="1">了解</option><option value="2">一般</option><option value="4">精通</option><option value="5">专家</option></select></div>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" id="add-custom-skill">＋ 添加自定义技能</button>

      <div class="section-title" style="margin-top:20px"><span class="bar"></span>求职偏好</div>
      <div class="grid3">
        <div class="field"><label>工作类型</label><select id="emp-type">
          <option value="full_time" ${p.employmentType==='full_time'?'selected':''}>全职</option>
          <option value="internship" ${p.employmentType==='internship'?'selected':''}>实习</option>
          <option value="part_time" ${p.employmentType==='part_time'?'selected':''}>兼职</option>
        </select></div>
        <div class="field"><label>深链附加薪资筛选</label><select id="salary-filter">
          <option value="off" ${!p.enableSalaryFilter?'selected':''}>不附加</option>
          <option value="on" ${p.enableSalaryFilter?'selected':''}>附加期望下限</option>
        </select></div>
      </div>

      <div class="btn-row" style="margin-top:8px">
        <button type="submit" class="btn btn-primary btn-lg">🔍 开始智能匹配分析</button>
      </div>
    </form>`);
}

function expItem(e: WorkExperience, i: number): string {
  return `<div class="exp-item" data-exp="${i}">
    <div class="exp-head"><strong>经历 ${i+1}${e.title?` · ${esc(e.title)}`:''}</strong>
      <div class="btn-row"><button type="button" class="btn btn-ghost btn-sm" data-exp-up>↑</button><button type="button" class="btn btn-ghost btn-sm" data-exp-down>↓</button><button type="button" class="btn btn-danger btn-sm" data-exp-del>删除</button></div></div>
    <div class="grid2">
      <div class="field"><label>岗位名称</label><input data-f="title" value="${esc(e.title)}" placeholder="如：前端工程师"></div>
      <div class="field"><label>公司名称（选填）</label><input data-f="company" value="${esc(e.company??'')}"></div>
      <div class="field"><label>开始时间</label><input data-f="startDate" type="month" value="${esc(e.startDate)}"></div>
      <div class="field"><label>结束时间（留空=至今）</label><input data-f="endDate" type="month" value="${esc(e.endDate??'')}"></div>
    </div>
    <div class="field"><label>工作内容（尽量写具体技术与项目，系统会从中抽取技能）</label><textarea data-f="description" placeholder="如：使用 React + TypeScript 开发后台管理系统，负责性能优化...">${esc(e.description)}</textarea></div>
  </div>`;
}

function renderSkills(): string {
  return profile.skills.map(s => {
    const disp = loaded.data.skillDictionary.find(d => d.id === s.canonicalId)?.canonical ?? s.rawName;
    return `<span class="chip" data-skill="${esc(s.id)}" title="点击切换熟练度（当前 ${s.proficiency}/5）">${esc(disp)} · ${s.proficiency}/5 <span class="x">×</span></span>`;
  }).join('');
}

// ============ 结果页 ============
function scoreRing(score: number): string {
  const r = 30, c = 2 * Math.PI * r, off = c * (1 - score / 100);
  const color = score >= 75 ? 'var(--success)' : score >= 55 ? 'var(--primary)' : 'var(--warn)';
  return `<div class="score-ring"><svg width="72" height="72"><circle cx="36" cy="36" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="6"/><circle cx="36" cy="36" r="${r}" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}"/></svg><div class="val">${score}</div></div>`;
}

function matchCard(m: MatchResult, idx: number): string {
  const bd = m.breakdown;
  const bdItems: Array<[string,number]> = [
    ['核心技能',bd.coreScore],['加分技能',bd.bonusScore],['经验契合',bd.experienceScore],['学历',bd.educationScore],['意向',bd.intentScore],
  ];
  const links = m.deepLinks.map(dl => `<button class="dl-btn" data-dl="${esc(dl.url)}" title="${esc(dl.url)}"><span class="dot ${dl.status==='stale'?'stale':''}"></span>${esc(dl.platformName)}</button>`).join('');
  const alts = m.keywordSet.alternatives.map(k=>`<button data-alt="${idx}" data-kw="${esc(k)}">${esc(k)}</button>`).join('');
  return `<div class="card match-card" data-match="${idx}">
    <div class="match-head">
      <div style="display:flex;gap:12px;align-items:flex-start"><span class="match-rank">${idx+1}</span>
        <div><div class="match-name">${esc(m.roleName)}</div><div class="match-meta">匹配度 ${m.score} 分 · 证据置信度 ${(m.confidence*100).toFixed(0)}%</div></div>
      </div>
      ${scoreRing(m.score)}
    </div>
    <div class="breakdown">${bdItems.map(([l,v])=>`<div class="bd-item"><div class="lbl">${l}</div><div class="num">${v}</div><div class="bd-bar"><i style="width:${v}%"></i></div></div>`).join('')}</div>
    ${m.matchedSkills.length?`<div><span class="tag">命中技能</span><div class="match-list">${m.matchedSkills.map(s=>`<span class="chip">${esc(s.canonical)}</span>`).join('')}</div></div>`:''}
    ${m.gapSkills.length?`<div style="margin-top:12px"><span class="tag">待补技能</span><div class="gap-list">${m.gapSkills.map(g=>`<span class="chip chip-warn" title="${esc(g.reason)}">${esc(g.canonical)} · 优先级 ${g.learnPriority}</span>`).join('')}</div></div>`:''}
    <div class="salary-box"><div><div class="hint">薪资参考（${CITIES.includes(profile.preferences.city)?profile.preferences.city:profile.basics.city}）</div>
      <div class="salary-num">¥${m.salaryReference.min}K – ${m.salaryReference.max}K</div>
      <div class="disclaimer">⚠ ${esc(m.salaryReference.disclaimer)}</div></div></div>
    <details class="explainer"><summary>▸ 为什么推荐这个岗位？（${m.explain.length} 条依据）</summary>
      <ul class="explain-list">${m.explain.map(e=>`<li>${esc(e)}</li>`).join('')}</ul></details>
    <div class="keyword-alt">主关键词：<span class="chip chip-neutral">${esc(m.keywordSet.primary)}</span> 备选：${alts}</div>
    <div class="deeplinks"><span class="hint" style="width:100%">一键跳转平台查看实时职位（本站不存储职位数据）：</span>${links}</div>
  </div>`;
}

/** 精选职位样例表格（人工录入的静态示例 + 主流平台搜索深链，非实时抓取） */
function renderShowcase(): string {
  if (!showcaseViews.length) return '';
  const rows = showcaseViews.map(v => {
    const j = v.job;
    const plats = v.platformLinks.map(dl =>
      `<button class="dl-btn" data-dl="${esc(dl.url)}" title="${esc(dl.url)}"><span class="dot ${dl.status==='stale'?'stale':''}"></span>${esc(dl.platformName)}</button>`
    ).join('');
    return `<tr>
      <td><div class="show-title">${esc(j.title)}</div><div class="show-company">${esc(j.company)}</div></td>
      <td><div class="show-salary">${esc(j.salary)}</div><div class="show-company">${esc(j.location)}</div></td>
      <td class="show-req">${esc(j.requirements)}</td>
      <td><a class="show-source" href="${esc(j.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(j.source)} 查看详情 ↗</a>
        <div class="show-plats">${plats}</div></td>
    </tr>`;
  }).join('');
  return `<div class="card" style="margin-top:18px">
    <div class="title">精选职位参考</div>
    <div class="subtitle">以下为人工整理的静态职位示例（非实时抓取、非平台官方数据），点击来源可查看详情；或用平台按钮搜索同类最新职位。</div>
    <div class="banner banner-warn" style="margin-top:12px">⚠ 职位链接来自第三方招聘站，可能已失效；请以各平台实际页面为准。深链为按关键词+城市的搜索入口，非下方职位的官方链接。</div>
    <div class="show-table-wrap" style="margin-top:14px"><table class="show-table">
      <thead><tr><th style="width:20%">职位 / 公司</th><th style="width:14%">薪资 / 地点</th><th style="width:36%">技能要求</th><th>查看 / 平台搜索</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
  </div>`;
}

function fmtTime(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString('zh-CN', { hour12: false });
}

/** 匹配结果页顶部：按当前档案动态扫描各平台 + 公开源真实岗位 */
function renderDynamicScan(): string {
  if (!result || !result.matches.length) return '';
  const city = profile.preferences.city || profile.basics.city || '全国';
  const scans = buildPlatformScans(result.matches, city, loaded.data.platforms);
  const cards = scans.map(s => {
    const kws = [...new Set(s.directions.map(d => d.keyword))].join(' / ');
    const links = s.directions.map(d =>
      `<button class="dl-btn dl-btn-sm" data-dl="${esc(d.deepLink.url)}" title="${esc(d.deepLink.url)}"><span class="dot ${d.deepLink.status==='stale'?'stale':''}"></span>${esc(d.roleName)} ↗</button>`
    ).join('');
    return `<div class="ps-card">
      <div class="ps-head"><span class="ps-badge">${esc(PLATFORM_BADGE[s.platformId] ?? '◆')}</span>
        <strong>${esc(s.platformName)}</strong><span class="ps-count">${s.directions.length} 个方向</span></div>
      <div class="ps-meta">城市 ${esc(city)} · 关键词：${esc(kws)}</div>
      <div class="ps-links">${links}</div>
    </div>`;
  }).join('');

  let jobBlock = '';
  if (publicLoading) {
    jobBlock = `<div class="empty" style="padding:28px 10px"><div class="icon" style="font-size:32px">⏳</div><div>正在从公开职位接口拉取「${esc(publicKeyword)}」实时岗位…</div></div>`;
  } else if (publicError) {
    jobBlock = `<div class="banner banner-warn">⚠ 公开源暂不可用：${esc(publicError)}。这不影响上方平台入口——点击即可查看各平台的实时职位。</div>`;
  } else if (publicJobs.length) {
    const rows = publicJobs.slice(0, 8).map(j => {
      const c = j.compare;
      const grade = !c || c.grade === '未知' ? '—' : `${c.grade} ${c.coverage}%`;
      const gc = !c || c.grade === '未知' ? 'mid' : c.grade === '高' ? 'ok' : c.grade === '中' ? 'mid' : 'bad';
      const skills = (j.parsed?.skillNames ?? []).slice(0, 5)
        .map(n => `<span class="chip">${esc(n)}</span>`).join('') || '<span class="hint">未识别</span>';
      return `<tr>
        <td><div class="show-title"><a href="${esc(j.url)}" target="_blank" rel="noopener noreferrer">${esc(j.title)} ↗</a></div>
          <div class="show-company">${esc(j.company)}${j.publishedAt ? ` · ${esc(j.publishedAt)}` : ''}</div></td>
        <td><div class="show-salary">${esc(j.salary)}</div><div class="show-company">${esc(j.location)}</div></td>
        <td><div class="chip-wrap">${skills}</div></td>
        <td><span class="grade grade-${gc}">${esc(grade)}</span></td>
      </tr>`;
    }).join('');
    jobBlock = `<div class="show-table-wrap" style="margin-top:12px"><table class="show-table">
      <thead><tr><th style="width:32%">实时职位 / 公司</th><th style="width:18%">薪资 / 地点</th><th style="width:36%">识别技能</th><th>匹配</th></tr></thead>
      <tbody>${rows}</tbody></table></div>`;
  } else {
    jobBlock = `<div class="empty" style="padding:28px 10px"><div class="icon" style="font-size:32px">🌐</div><div>暂无公开源职位</div>
      <div class="hint" style="margin-top:6px">可修改关键词后重新拉取，或点击上方平台按钮查看国内实时岗位</div></div>`;
  }
  const src = JOB_SOURCES.find(s => s.id === publicSource) ?? JOB_SOURCES[0];
  const cfg = loadCustomSource();
  const attrText = publicSource === 'custom' ? cfg.attribution : src.attribution;
  const attrUrl = publicSource === 'custom' ? cfg.attributionUrl : src.attributionUrl;
  const attribution = publicJobs.length
    ? `<div class="hint" style="margin-top:10px">📌 ${esc(attrText)}${attrUrl ? ` · <a href="${esc(attrUrl)}" target="_blank" rel="noopener noreferrer">访问来源站 ↗</a>` : ''}</div>` : '';

  return `<div class="card" style="margin-top:18px">
    <div class="title">各平台动态职位扫描 <span class="scan-badge">动态生成</span></div>
    <div class="subtitle">根据本次分析结果（${result.matches.length} 个方向）实时生成 ${scans.length} 个平台的精准搜索入口；扫描时间 ${fmtTime(publicScannedAt)}。</div>
    <div class="banner banner-info" style="margin-top:12px">🔎 国内平台不开放公开职位 API，本站不抓取平台数据。上方按钮直达平台站内「关键词 + 城市」实时搜索结果；下方如配置了授权 API，可直接展示真实岗位与原始链接。</div>
    <div class="platform-scan-grid">${cards}</div>
    <div class="live-scan">
      <div class="section-title" style="margin-top:22px"><span class="bar"></span>实时职位列表（按数据源拉取）</div>
      <div class="tab-row">
        <button class="tab-btn ${publicSource==='remotive'?'active':''}" data-public-src="remotive">公开源 Remotive</button>
        <button class="tab-btn ${publicSource==='custom'?'active':''}" data-public-src="custom">授权职位 API${cfg.enabled?'': '（未配置）'}</button>
      </div>
      <div class="inline-form" style="margin-top:12px">
        <input id="public-kw" type="text" value="${esc(publicKeyword)}" placeholder="${publicSource==='custom'?'关键词，如 .NET 开发工程师':'英文关键词，如 dotnet / java / frontend'}" style="flex:1">
        <button class="btn btn-primary" id="public-fetch" ${publicLoading ? 'disabled' : ''}>${publicLoading ? '拉取中…' : '拉取实时职位'}</button>
        <button class="btn btn-ghost" id="public-refresh">↻ 重新扫描</button>
      </div>
      <div class="hint" style="margin-top:8px">关键词由最高匹配岗位与技术栈自动推导，可手动修改后重新拉取；失败会保留平台搜索入口。授权 API 需在「设置」页填写 endpoint 与 Token。</div>
      ${jobBlock}${attribution}
    </div>
  </div>`;
}

function renderResult(): string {
  if (!result) {
    return shell(`<div class="card"><div class="title">匹配结果</div>
      <div class="empty"><div class="icon">🎯</div><div>还没有分析结果</div>
      <div class="hint" style="margin:8px 0 18px">请先填写资料并完成一次分析</div>
      <button class="btn btn-primary" id="go-profile">去填写资料</button></div></div>`);
  }
  return shell(`<div class="card">
      <div class="title">你的岗位匹配分析</div>
      <div class="subtitle">基于 ${result.skillProfile.skills.length} 项技能画像，为你匹配到 ${result.matches.length} 个岗位方向。推荐优先关注：${result.matches.slice(0,3).map(m=>esc(m.roleName)).join('、')}</div>
      <div class="banner banner-info" style="margin-top:14px">💡 匹配度由本地规则引擎估算，仅供求职参考；点击平台按钮查看实时职位。薪资为静态参考值。</div>
    </div>
    ${renderDynamicScan()}
    ${result.matches.map((m,i)=>matchCard(m,i)).join('')}
    ${renderShowcase()}`);
}

// ============ JD 匹配页（功能②，纯本地）============
function renderJD(): string {
  const gradeCls: Record<string,string> = { '高':'ok', '中':'mid', '低':'bad', '未知':'mid' };
  let analysis = '';
  if (jdAnalysis) {
    const a = jdAnalysis;
    const chips = (arr: Array<{canonical:string}>, cls: string) =>
      arr.length ? arr.map(s=>`<span class="chip ${cls}">${esc(s.canonical)}</span>`).join('') : '<span class="hint">无</span>';
    const plats = a.deepLinks.map(dl=>
      `<button class="dl-btn" data-dl="${esc(dl.url)}" title="${esc(dl.url)}"><span class="dot ${dl.status==='stale'?'stale':''}"></span>${esc(dl.platformName)}</button>`).join('');
    analysis = `<div class="card" style="margin-top:16px">
      <div class="title">解析结果 <span class="grade grade-${gradeCls[a.compare.grade]}">${a.compare.grade}匹配 · ${a.compare.coverage}%</span></div>
      <div class="subtitle">识别职位「${esc(a.parsed.title)}」· 命中 ${a.parsed.skillIds.length} 项技能${a.parsed.salaryText?` · 薪资 ${esc(a.parsed.salaryText)}`:''}${a.parsed.years!=null?` · ${a.parsed.years}年经验`:''}</div>
      <div class="jd-cmp">
        <div class="jd-col"><div class="jd-col-title ok">✓ 你已具备（${a.compare.matched.length}）</div><div class="chip-wrap">${chips(a.compare.matched,'ok')}</div></div>
        <div class="jd-col"><div class="jd-col-title bad">✗ 你还需补充（${a.compare.missing.length}）</div><div class="chip-wrap">${chips(a.compare.missing,'bad')}</div></div>
      </div>
      <div class="section-title" style="margin-top:18px"><span class="bar"></span>按此职位去各平台搜索实时岗位</div>
      <div class="show-plats" style="margin-top:10px">${plats}</div>
      <div class="hint" style="margin-top:10px">覆盖率由「JD 命中技能 ∩ 你的技能」本地计算，仅作参考；深链按职位标题跳转平台搜索页。</div>
    </div>`;
  }
  return shell(`<div class="card">
    <div class="title">粘贴 JD，本地解析匹配</div>
    <div class="subtitle">把招聘平台上的职位描述粘贴进来，系统本地识别技能、薪资、年限，与你的资料对比——不抓取平台、不上传数据。</div>
    <div class="field" style="margin-top:14px"><label>职位描述（JD 文本）</label>
      <textarea id="jd-input" rows="9" placeholder="示例：\n.NET 高级开发工程师\n20-35K·深圳南山·5年以上\n岗位职责：负责 ASP.NET Core 微服务开发，使用 C#、SQL Server、Redis、Docker..." style="width:100%;font-family:inherit">${esc(jdText)}</textarea>
    </div>
    <div class="btn-row" style="margin-top:12px">
      <button class="btn btn-primary" id="jd-analyze">🔍 解析并匹配</button>
      <button class="btn btn-ghost" id="jd-fill">填入 .NET 架构师示例 JD</button>
    </div>
    <div class="banner banner-info" style="margin-top:12px">💡 提示：JD 里的技能会与技能词典（106 项）比对。若 C#、.NET、WinForm 等未被识别，属正常——词典偏互联网栈，可自行补充。</div>
  </div>${analysis}`);
}

// ============ 实时职位页（功能①，免费公开源）============
function renderLive(): string {
  const srcBtns = JOB_SOURCES.filter(s => s.id !== 'custom').map(s=>
    `<button class="tab-btn ${liveSource===s.id?'active':''}" data-src="${s.id}">${esc(s.name)}</button>`).join('');
  const cur = JOB_SOURCES.find(s=>s.id===liveSource)!;
  let table = '';
  if (liveLoading) {
    table = `<div class="empty"><div class="icon">⏳</div><div>正在从 ${esc(cur.name)} 拉取职位…</div></div>`;
  } else if (liveError) {
    table = `<div class="banner banner-warn">⚠ ${esc(liveError)}。这是免费公开源，国内网络可能不可达；不影响站内分析与深链搜索功能。</div>`;
  } else if (liveFetched && liveJobs.length === 0) {
    table = `<div class="empty"><div class="icon">🔎</div><div>该关键词下暂无结果</div><div class="hint" style="margin-top:6px">试试英文关键词（如 java、frontend、python）或切换来源</div></div>`;
  } else if (liveJobs.length) {
    const rows = liveJobs.slice(0, 20).map(j=>{
      const c = j.compare;
      const grade = !c || c.grade==='未知' ? '—' : `${c.grade} ${c.coverage}%`;
      const gc = c?.grade==='高'?'ok':c?.grade==='中'?'mid':'bad';
      return `<tr>
        <td><div class="show-title"><a href="${esc(j.url)}" target="_blank" rel="noopener noreferrer">${esc(j.title)} ↗</a></div><div class="show-company">${esc(j.company)}</div></td>
        <td><div class="show-salary">${esc(j.salary)}</div><div class="show-company">${esc(j.location)}</div></td>
        <td><div class="chip-wrap">${(j.parsed?.skillNames ?? []).slice(0,6).map(n=>`<span class="chip">${esc(n)}</span>`).join('')||'<span class="hint">未识别</span>'}</div></td>
        <td><span class="grade grade-${gc}">${esc(grade)}</span></td>
      </tr>`;
    }).join('');
    table = `<div class="show-table-wrap" style="margin-top:14px"><table class="show-table">
      <thead><tr><th style="width:30%">职位 / 公司</th><th style="width:18%">薪资 / 地点</th><th style="width:38%">识别技能</th><th>匹配</th></tr></thead>
      <tbody>${rows}</tbody></table></div>`;
  } else {
    table = `<div class="empty"><div class="icon">🌐</div><div>尚未拉取实时职位</div><div class="hint" style="margin-top:6px">输入关键词后点击「拉取职位」，从免费公开源获取真实岗位并按你的技能匹配</div></div>`;
  }
  const attribution = liveJobs.length
    ? `<div class="banner banner-info" style="margin-top:12px">📌 ${esc(cur.attribution)} · <a href="${esc(cur.attributionUrl)}" target="_blank" rel="noopener noreferrer">访问来源站 ↗</a> · 点击职位标题跳转原始页面投递。</div>` : '';
  return shell(`<div class="card">
    <div class="title">实时职位（免费公开源）</div>
    <div class="subtitle">按需从官方免费职位接口拉取真实岗位，本地解析技能并与你的资料匹配。默认关闭、失败静默回退。</div>
    <div class="banner banner-warn" style="margin-top:12px">⚠ 合规说明：这些是海外/远程岗位源（非 Boss/智联等国内平台），数据延迟约 24 小时、职位以英文为主。本站不抓取任何国内招聘平台。国内 .NET 岗位请用「匹配结果」页的深链搜索。</div>
    <div class="tab-row" style="margin-top:14px">${srcBtns}</div>
    <div class="hint" style="margin:8px 0 14px">${esc(cur.note)}</div>
    <div class="inline-form">
      <input id="live-kw" type="text" value="${esc(liveKeyword)}" placeholder="关键词（建议英文，如 dotnet / java / frontend）" style="flex:1">
      <button class="btn btn-primary" id="live-fetch" ${liveLoading?'disabled':''}>${liveLoading?'拉取中…':'拉取职位'}</button>
    </div>
    ${table}${attribution}
  </div>`);
}

// ============ 设置页 ============
function renderSettings(): string {
  const s = loadSettings();
  const cs = loadCustomSource();
  return shell(`<div class="card">
    <div class="title">设置与数据管理</div>
    <div class="subtitle">主题、隐私与本地数据管理</div>
    <div class="section-title" style="margin-top:20px"><span class="bar"></span>外观</div>
    <div class="field"><label>主题模式</label><select id="set-theme">
      <option value="auto" ${profile.preferences.theme==='auto'?'selected':''}>跟随系统</option>
      <option value="light" ${profile.preferences.theme==='light'?'selected':''}>浅色</option>
      <option value="dark" ${profile.preferences.theme==='dark'?'selected':''}>暗色</option>
    </select></div>
    <div class="section-title" style="margin-top:20px"><span class="bar"></span>AI 增强（可选，默认关闭）</div>
    <div class="banner banner-warn">⚠ 启用后将使用你自带的 API Key 调用大模型做文本抽取增强。Key 仅存本机、不上传；请求只发送技能描述文本，不含姓名/公司等个人信息。</div>
    <div class="field"><label>启用 LLM 增强</label><select id="set-llm"><option value="off" ${!profile.preferences.llmEnabled?'selected':''}>关闭（推荐）</option><option value="on" ${profile.preferences.llmEnabled?'selected':''}>开启</option></select></div>
    <div class="field"><label>API Key（type=password，仅存本地，导出不含）</label><input id="set-key" type="password" value="${esc(loadLLMKey())}" placeholder="sk-..." autocomplete="off"></div>

    <div class="section-title" style="margin-top:20px"><span class="bar"></span>授权职位 API（国内真实岗位，可选）</div>
    <div class="banner banner-warn">⚠ 只填写你有合法使用权的职位接口（自有服务或已授权的第三方 API）。本站不抓取、不绕过任何招聘平台的登录或反爬机制。Token 仅存本机，导出数据不含。</div>
    <div class="grid2">
      <div class="field"><label>启用该数据源</label><select id="cs-enabled">
        <option value="off" ${!cs.enabled?'selected':''}>关闭</option><option value="on" ${cs.enabled?'selected':''}>开启</option>
      </select></div>
      <div class="field"><label>来源名称</label><input id="cs-name" value="${esc(cs.name)}" placeholder="如：我的授权职位 API"></div>
    </div>
    <div class="field"><label>接口地址模板（GET）</label><input id="cs-endpoint" value="${esc(cs.endpoint)}" placeholder="https://api.example.com/jobs?q={keyword}&city={city}" autocomplete="off"></div>
    <div class="hint">支持 {keyword} 与 {city} 占位符；响应需含 data / jobs / items / results / list 数组，每条职位至少要有标题与 http(s) 原始链接。</div>
    <div class="field" style="margin-top:12px"><label>Bearer Token（选填，仅存本地）</label><input id="cs-token" type="password" value="${esc(cs.token)}" placeholder="无鉴权可留空" autocomplete="off"></div>
    <div class="grid2">
      <div class="field"><label>来源署名</label><input id="cs-attribution" value="${esc(cs.attribution)}"></div>
      <div class="field"><label>来源主页（选填）</label><input id="cs-attr-url" value="${esc(cs.attributionUrl)}" placeholder="https://..."></div>
    </div>
    <div class="btn-row"><button class="btn btn-ghost" id="cs-test">测试连接</button><button class="btn btn-ghost" id="cs-save">保存配置</button></div>
    <div class="section-title" style="margin-top:20px"><span class="bar"></span>数据管理</div>
    <div class="banner banner-info">数据版本：manifest ${esc(versionOf(loaded.manifest,'engine-config.json'))||'-'} · 数据文件版本见 manifest.json。导入/导出用于换设备备份。</div>
    <div class="btn-row">
      <button class="btn btn-ghost" id="export-btn">导出数据（不含 Key）</button>
      <button class="btn btn-ghost" id="import-btn">导入数据</button>
      <button class="btn btn-danger" id="clear-btn">清除全部本地数据</button>
    </div>
    <input type="file" id="import-file" accept=".json,application/json" style="display:none">
    <div class="hint" style="margin-top:12px">当前保存的偏好：${esc(JSON.stringify(s)).slice(0,120)}</div>
  </div>`);
}

// ============ 渲染调度 ============
function render() {
  applyTheme(profile.preferences.theme);
  const html = currentRoute === 'profile' ? renderProfile()
    : currentRoute === 'result' ? renderResult()
    : currentRoute === 'jd' ? renderJD()
    : currentRoute === 'live' ? renderLive()
    : renderSettings();
  app.innerHTML = html;
  bindCommon();
  if (currentRoute === 'profile') bindProfile();
  if (currentRoute === 'result') bindResult();
  if (currentRoute === 'jd') bindJD();
  if (currentRoute === 'live') bindLive();
  if (currentRoute === 'settings') bindSettings();
}

function bindCommon() {
  document.getElementById('theme-btn')?.addEventListener('click', () => {
    const order: Array<'light'|'dark'|'auto'> = ['auto','light','dark'];
    const i = order.indexOf(profile.preferences.theme);
    profile.preferences.theme = order[(i+1)%3];
    saveProfile(profile); render();
  });
  document.getElementById('go-profile')?.addEventListener('click', () => navigate('profile'));
}

function collectForm() {
  const f = document.getElementById('profile-form') as HTMLFormElement;
  if (!f) return;
  const fd = new FormData(f);
  profile.basics.targetRole = String(fd.get('targetRole') ?? '');
  profile.basics.yearsOfExperience = Number(fd.get('years') ?? 0) || 0;
  profile.basics.education = String(fd.get('education')) as UserProfile['basics']['education'];
  profile.basics.city = String(fd.get('city') ?? '深圳');
  profile.basics.expectedSalaryMin = fd.get('salaryMin') ? Number(fd.get('salaryMin')) : undefined;
  profile.basics.expectedSalaryMax = fd.get('salaryMax') ? Number(fd.get('salaryMax')) : undefined;
  profile.preferences.city = profile.basics.city;
  profile.preferences.employmentType = (document.getElementById('emp-type') as HTMLSelectElement)?.value as UserProfile['preferences']['employmentType'] ?? 'full_time';
  profile.preferences.enableSalaryFilter = (document.getElementById('salary-filter') as HTMLSelectElement)?.value === 'on';
  profile.preferences.minSalaryK = profile.basics.expectedSalaryMin;
  // 经历字段
  document.querySelectorAll<HTMLElement>('.exp-item').forEach((el, i) => {
    const exp = profile.experiences[i];
    if (!exp) return;
    el.querySelectorAll<HTMLInputElement|HTMLTextAreaElement>('[data-f]').forEach(inp => {
      const key = inp.dataset.f as keyof WorkExperience;
      (exp as unknown as Record<string, unknown>)[key] = (inp as HTMLInputElement).value;
    });
  });
}

function bindProfile() {
  const form = document.getElementById('profile-form') as HTMLFormElement;

  // ⚡ 一键填充示例资料（来自 ima 真实履历）——保留用户当前的主题/LLM 设置
  document.getElementById('demo-fill-btn')?.addEventListener('click', () => {
    const apply = () => {
      const demo = buildDemoProfile();
      demo.profileId = profile.profileId;
      demo.createdAt = profile.createdAt;
      demo.preferences.theme = profile.preferences.theme;
      demo.preferences.llmEnabled = profile.preferences.llmEnabled;
      profile = demo;
      result = null;
      saveProfile(profile);
      try { localStorage.removeItem('jobmatch.cache.v1'); } catch { /* 忽略 */ }
      render();
      toast('已填充示例资料，点击「开始智能匹配分析」即可测试');
    };
    const hasExisting = profile.skills.length > 0 || profile.experiences.some(x => x.description?.trim());
    if (hasExisting) {
      confirmModal('覆盖当前资料？', '一键填充将用示例资料替换你当前填写的内容（主题与 AI 设置会保留）。确定继续吗？', apply);
    } else {
      apply();
    }
  });

  form?.addEventListener('submit', e => {
    e.preventDefault();
    collectForm();
    if (!profile.skills.length && !profile.experiences.some(x => x.description?.trim())) {
      toast('请至少填写一项技术特长或一段工作内容'); return;
    }
    saveProfile(profile);
    result = analyzeProfile(profile, loaded.data, loaded.data.engineConfig);
    publicJobs = []; publicKeyword = ''; publicError = ''; publicFetchedKey = '';
    publicSource = loadCustomSource().enabled ? 'custom' : 'remotive';
    publicScannedAt = new Date().toISOString();
    navigate('result');
  });

  document.getElementById('add-exp')?.addEventListener('click', () => {
    collectForm();
    profile.experiences.push({ id: crypto.randomUUID(), title:'', startDate:'', endDate:null, description:'' });
    saveProfile(profile); render();
  });
  document.querySelectorAll<HTMLElement>('.exp-item').forEach(el => {
    const i = Number(el.dataset.exp);
    el.querySelectorAll<HTMLInputElement>('[data-f]').forEach(inp => inp.addEventListener('change', collectForm));
    el.querySelector('[data-exp-del]')?.addEventListener('click', () => { collectForm(); profile.experiences.splice(i,1); saveProfile(profile); render(); });
    el.querySelector('[data-exp-up]')?.addEventListener('click', () => { collectForm(); if(i>0){[profile.experiences[i-1],profile.experiences[i]]=[profile.experiences[i],profile.experiences[i-1]];saveProfile(profile);render();} });
    el.querySelector('[data-exp-down]')?.addEventListener('click', () => { collectForm(); if(i<profile.experiences.length-1){[profile.experiences[i+1],profile.experiences[i]]=[profile.experiences[i],profile.experiences[i+1]];saveProfile(profile);render();} });
  });

  const skillInput = document.getElementById('skill-input') as HTMLInputElement;
  const suggest = document.getElementById('skill-suggest')!;
  const renderSuggest = () => {
    const q = skillInput.value.trim().toLowerCase();
    if (!q) { suggest.innerHTML=''; return; }
    const matches = loaded.data.skillDictionary
      .filter(d => (d.canonical.toLowerCase().includes(q) || d.aliases.some(a=>a.toLowerCase().includes(q))) && !profile.skills.some(s=>s.canonicalId===d.id))
      .slice(0,8);
    suggest.innerHTML = matches.map(d=>`<button data-id="${esc(d.id)}">${esc(d.canonical)} <small style="color:var(--text-3)">${CAT_LABEL[d.category]}</small></button>`).join('');
    suggest.querySelectorAll<HTMLButtonElement>('button').forEach(btn=>btn.addEventListener('click',()=>{
      collectForm(); addSkillById(btn.dataset.id!); skillInput.value=''; suggest.innerHTML=''; render();
    }));
  };
  skillInput?.addEventListener('input', renderSuggest);
  skillInput?.addEventListener('keydown', e => { if (e.key==='Enter'){ e.preventDefault(); collectForm(); addByText(skillInput.value); skillInput.value=''; render(); } });
  document.getElementById('add-skill')?.addEventListener('click', () => { collectForm(); addByText(skillInput.value); skillInput.value=''; render(); });
  document.getElementById('add-custom-skill')?.addEventListener('click', () => {
    collectForm();
    const el = document.getElementById('custom-skill') as HTMLInputElement;
    const prof = Number((document.getElementById('custom-prof') as HTMLSelectElement).value) as UserSkill['proficiency'];
    if (el.value.trim()) { profile.skills.push({ id:crypto.randomUUID(), rawName:el.value.trim(), canonicalId:null, category:null, proficiency:prof, source:'manual' }); saveProfile(profile); render(); }
  });
  document.getElementById('skill-list')?.addEventListener('click', e => {
    const chip = (e.target as HTMLElement).closest<HTMLElement>('[data-skill]');
    if (!chip) return;
    collectForm();
    const id = chip.dataset.skill!;
    if ((e.target as HTMLElement).classList.contains('x')) {
      profile.skills = profile.skills.filter(s=>s.id!==id);
    } else {
      const s = profile.skills.find(x=>x.id===id);
      if (s) s.proficiency = (s.proficiency%5)+1 as UserSkill['proficiency'];
    }
    saveProfile(profile); render();
  });

  function addSkillById(id: string) {
    const d = loaded.data.skillDictionary.find(x=>x.id===id);
    if (d && !profile.skills.some(s=>s.canonicalId===id)) {
      profile.skills.push({ id:crypto.randomUUID(), rawName:d.canonical, canonicalId:d.id, category:d.category, proficiency:3, source:'manual' });
      saveProfile(profile);
    }
  }
  function addByText(text: string) {
    const q = text.trim().toLowerCase();
    if (!q) return;
    const d = loaded.data.skillDictionary.find(x => x.canonical.toLowerCase()===q || x.aliases.some(a=>a.toLowerCase()===q));
    if (d) addSkillById(d.id);
    else profile.skills.push({ id:crypto.randomUUID(), rawName:text.trim(), canonicalId:null, category:null, proficiency:3, source:'manual' });
    saveProfile(profile);
  }
}

function bindJD() {
  document.querySelectorAll<HTMLElement>('[data-dl]').forEach(btn=>btn.addEventListener('click',()=>{
    window.open(btn.dataset.dl!, '_blank', 'noopener,noreferrer');
  }));
  document.getElementById('jd-analyze')?.addEventListener('click', ()=>{
    const text = (document.getElementById('jd-input') as HTMLTextAreaElement)?.value ?? '';
    jdText = text;
    if (text.trim().length < 10) { toast('请粘贴更完整的职位描述（至少 10 个字）'); return; }
    jdAnalysis = analyzeJD(text, profile, loaded.data.skillDictionary, loaded.data.platforms);
    render();
    toast(`解析完成：识别 ${jdAnalysis.parsed.skillIds.length} 项技能`);
  });
  document.getElementById('jd-fill')?.addEventListener('click', ()=>{
    const sample = `.NET 高级开发工程师\n20-35K · 深圳南山 · 5年以上经验\n岗位职责：\n负责 ASP.NET Core 微服务架构设计与开发，使用 C#、SQL Server、Redis、RabbitMQ；\n使用 Vue 和 TypeScript 开发管理后台，通过 Docker + Nginx 部署；\n对接企业微信 OAuth2.0，使用 Git 进行版本管理，编写单元测试。`;
    (document.getElementById('jd-input') as HTMLTextAreaElement).value = sample;
    jdText = sample;
    toast('已填入示例 JD，点击「解析并匹配」查看效果');
  });
}

function bindLive() {
  document.querySelectorAll<HTMLElement>('[data-dl]').forEach(btn=>btn.addEventListener('click',()=>{
    window.open(btn.dataset.dl!, '_blank', 'noopener,noreferrer');
  }));
  document.querySelectorAll<HTMLButtonElement>('[data-src]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      liveSource = btn.dataset.src as 'remotive' | 'arbeitnow';
      liveJobs = []; liveFetched = false; liveError = ''; render();
    });
  });
  document.getElementById('live-fetch')?.addEventListener('click', async ()=>{
    liveKeyword = (document.getElementById('live-kw') as HTMLInputElement)?.value?.trim() ?? '';
    if (!liveKeyword) { toast('请输入搜索关键词（建议英文）'); return; }
    liveLoading = true; liveError = ''; liveJobs = []; render();
    const res = await fetchRealJobs(liveSource, liveKeyword);
    liveLoading = false; liveFetched = true;
    if (res.fromRealAPI) {
      liveJobs = enrichRealJobs(res.items, profile, loaded.data.skillDictionary);
      toast(`拉取到 ${liveJobs.length} 个真实职位`);
    } else {
      liveError = res.error ?? '未知错误';
    }
    render();
  });
}

/** 从免费公开源拉取真实岗位，并与当前档案做本地技能对比 */
async function fetchPublicJobs(kw: string) {
  publicLoading = true; publicError = ''; publicJobs = [];
  render();
  const city = profile.preferences.city || profile.basics.city;
  const res = await fetchRealJobs(publicSource, kw, city, 9000);
  publicLoading = false;
  publicFetchedKey = `${result?.generatedAt ?? ''}|${publicSource}|${kw}`;
  if (res.fromRealAPI) {
    publicJobs = enrichRealJobs(res.items, profile, loaded.data.skillDictionary);
    publicScannedAt = new Date().toISOString();
    toast(publicJobs.length ? `已拉取 ${publicJobs.length} 个实时职位` : '接口返回 0 个职位，可用平台入口继续搜索');
  } else {
    publicError = res.error ?? '未知错误';
  }
  render();
}

/** 每次分析结果只自动拉取一次，避免重复渲染时反复请求 */
function maybeAutoFetchResultJobs() {
  if (!result || publicLoading || publicFetchedKey) return;
  const kw = publicKeyword || keywordForPublicSource(result.matches[0], profile) || 'developer';
  publicKeyword = kw;
  void fetchPublicJobs(kw);
}

function bindResult() {
  document.querySelectorAll<HTMLElement>('[data-dl]').forEach(btn=>btn.addEventListener('click',()=>{
    window.open(btn.dataset.dl!, '_blank', 'noopener,noreferrer');
  }));
  document.querySelectorAll<HTMLButtonElement>('[data-alt]').forEach(btn=>btn.addEventListener('click',()=>{
    const idx = Number(btn.dataset.alt);
    const kw = btn.dataset.kw!;
    const m = result!.matches[idx];
    const city = profile.preferences.city || profile.basics.city;
    m.deepLinks = buildDeepLinks({ ...m.keywordSet, primary: kw }, city, loaded.data.platforms);
    m.keywordSet.primary = kw;
    publicFetchedKey = '';
    render();
  }));

  document.querySelectorAll<HTMLButtonElement>('[data-public-src]').forEach(btn => {
    btn.addEventListener('click', () => {
      const s = btn.dataset.publicSrc as 'remotive' | 'custom';
      if (s === publicSource) return;
      publicSource = s; publicFetchedKey = ''; publicJobs = []; publicError = '';
      render();
    });
  });
  const kwInput = document.getElementById('public-kw') as HTMLInputElement | null;
  document.getElementById('public-fetch')?.addEventListener('click', () => {
    const kw = kwInput?.value.trim() ?? '';
    if (!kw) { toast('请输入搜索关键词（建议英文）'); return; }
    publicKeyword = kw;
    void fetchPublicJobs(kw);
  });
  kwInput?.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); document.getElementById('public-fetch')?.click(); }
  });
  document.getElementById('public-refresh')?.addEventListener('click', () => {
    publicFetchedKey = ''; publicError = ''; publicJobs = [];
    publicScannedAt = new Date().toISOString();
    render();
    toast('已按当前匹配结果重新生成平台入口');
  });
  maybeAutoFetchResultJobs();
}

function bindSettings() {
  document.getElementById('set-theme')?.addEventListener('change', e=>{
    profile.preferences.theme = (e.target as HTMLSelectElement).value as 'light'|'dark'|'auto';
    saveProfile(profile); applyTheme(profile.preferences.theme); toast('主题已更新');
  });
  document.getElementById('set-llm')?.addEventListener('change', e=>{
    profile.preferences.llmEnabled = (e.target as HTMLSelectElement).value==='on';
    saveProfile(profile); toast(profile.preferences.llmEnabled?'LLM 增强已开启（本期为预留接口，核心打分不受影响）':'LLM 增强已关闭');
  });
  document.getElementById('set-key')?.addEventListener('change', e=>{
    saveLLMKey((e.target as HTMLInputElement).value); toast('Key 已保存到本机');
  });

  const collectCustom = () => {
    const val = (id: string) => (document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null)?.value ?? '';
    const cfg = {
      ...loadCustomSource(),
      enabled: val('cs-enabled') === 'on',
      name: val('cs-name').trim() || '授权职位 API',
      endpoint: val('cs-endpoint').trim(),
      token: val('cs-token'),
      attribution: val('cs-attribution').trim() || '数据来源：你配置的授权职位 API',
      attributionUrl: val('cs-attr-url').trim(),
    };
    saveCustomSource(cfg);
    return cfg;
  };
  ['cs-enabled','cs-name','cs-endpoint','cs-token','cs-attribution','cs-attr-url'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', () => { collectCustom(); toast('授权 API 配置已保存到本机'); });
  });
  document.getElementById('cs-save')?.addEventListener('click', () => { collectCustom(); toast('已保存'); });
  document.getElementById('cs-test')?.addEventListener('click', async () => {
    const cfg = collectCustom();
    if (!cfg.enabled || !cfg.endpoint) { toast('请先填写接口地址并启用'); return; }
    toast('正在测试连接…');
    const res = await fetchRealJobs('custom', 'java', profile.preferences.city || profile.basics.city, 9000);
    toast(res.fromRealAPI ? `连接成功，返回 ${res.items.length} 个职位` : `连接失败：${res.error ?? '未知错误'}`);
  });

  document.getElementById('export-btn')?.addEventListener('click', ()=>{
    const blob = new Blob([exportProfile(false)], {type:'application/json'});
    const a = document.createElement('a'); a.href=URL.createObjectURL(blob);
    a.download=`jobmatch-backup-${new Date().toISOString().slice(0,10)}.json`; a.click();
    URL.revokeObjectURL(a.href); toast('已导出（不含 API Key）');
  });
  document.getElementById('import-btn')?.addEventListener('click', ()=>{
    (document.getElementById('import-file') as HTMLInputElement).click();
  });
  document.getElementById('import-file')?.addEventListener('change', async e=>{
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const r = importProfile(await file.text());
    if (r.ok) { profile = loadProfile() ?? profile; toast('导入成功'); render(); }
    else toast('导入失败：'+(r.error??'未知错误'));
  });
  document.getElementById('clear-btn')?.addEventListener('click', ()=>{
    confirmModal('清除全部本地数据','这会删除本机保存的资料与结果，且不可恢复。确定继续吗？',()=>{
      clearAllData(); profile = createEmptyProfile(); result = null; navigate('profile'); render(); toast('已清除全部本地数据');
    });
  });
}

// ============ 启动 ============
async function boot() {
  profile = loadProfile() ?? createEmptyProfile();
  publicSource = loadCustomSource().enabled ? 'custom' : 'remotive';
  applyTheme(profile.preferences.theme);
  loaded = await loadStaticData();
  const sc = await loadShowcase();
  showcaseViews = buildShowcaseViews(sc.jobs, loaded.data.platforms);
  try { result = JSON.parse(localStorage.getItem('jobmatch.cache.v1') ?? 'null'); } catch { result = null; }
  currentRoute = parseHash();
  render();
  // 缓存结果
  const origAnalyze = analyzeProfile;
  void origAnalyze; // 保持引用（结果在 submit 时赋值）
  window.addEventListener('beforeunload', ()=>{ if(result) try{localStorage.setItem('jobmatch.cache.v1',JSON.stringify(result));}catch{} });
}
boot();
