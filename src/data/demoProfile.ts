/**
 * 示例资料（来自用户 ima 知识库「风无情@义的知识库 / 项目经验」4 篇架构报告）
 * 用途：一键填充，方便快速体验匹配流程。不参与引擎逻辑，不影响冻结契约。
 * 说明：
 *  - 可识别技能使用 skill-dictionary 中的真实 id（canonicalId），引擎可归一化命中；
 *  - 词典未收录的 .NET/WinForm/GDS 等作为自定义技能（canonicalId=null），
 *    正好用于演示"真实技术栈可能被漏掉"这一测试观察点。
 */
import type { UserProfile, WorkExperience, UserSkill } from '../contracts';
import { createEmptyProfile } from '../contracts';

const now = () => new Date().toISOString();
const uid = () => (typeof crypto !== 'undefined' && crypto.randomUUID)
  ? crypto.randomUUID()
  : `demo-${Math.random().toString(36).slice(2)}-${Date.now()}`;

function skill(rawName: string, canonicalId: string | null, proficiency: number): UserSkill {
  return {
    id: uid(),
    rawName,
    canonicalId,
    category: null,
    proficiency: proficiency as UserSkill['proficiency'],
    source: 'manual',
  };
}

const EXPERIENCES: WorkExperience[] = [
  {
    id: uid(),
    company: '广州市中航服商务管理有限公司（一起飞）',
    title: '.NET 全栈开发工程师',
    startDate: '2018-03',
    endDate: null,
    description:
      '负责国际机票业务管理系统（Yiqifei.com BMS）研发，基于 .NET Framework 与 WinForm 开发桌面客户端，' +
      '深度集成中航信 GDS（Eterm）接口完成预订、出票、退改签全流程；使用 C# 与 SQL Server 实现 23 个业务模块与 13 类报表；' +
      '采用 JavaScript 维护前端交互，通过企业微信 OAuth2.0 实现扫码登录，并引入 N8N 工作流引擎实现财务报表与行程单自动化。',
  },
  {
    id: uid(),
    company: '一起飞',
    title: '消息服务 / 后端开发工程师',
    startDate: '2021-06',
    endDate: null,
    description:
      '基于 .NET Framework 4.0 与 WinForm 开发企业级实时消息推送服务，使用 C#、TCP Socket 自定义二进制协议实现毫秒级推送；' +
      '采用 SQL Server 2008、DevExpress、log4net，通过 ConcurrentDictionary 实现并发连接、心跳检测与断线重连，支持 43 种业务消息类型。',
  },
  {
    id: uid(),
    company: '一起飞',
    title: '移动端 / 前端开发工程师',
    startDate: '2023-01',
    endDate: null,
    description:
      '使用 uni-app + Vue 2 开发旅睿 H5 移动应用与微信小程序，一套代码覆盖 H5、小程序、App 多端；采用 uni-ui 组件库与 HTML、CSS、JavaScript；' +
      '通过 ASP.NET Core 3.1 Web API 与 C# 后端交互，集成 OpenAI GPT-4 大语言模型与 Prompt 工程实现 AI 客服；使用 Docker、Nginx 部署与 Git 版本管理。',
  },
  {
    id: uid(),
    company: '一起飞',
    title: '前端开发（N8N 工作台）',
    startDate: '2024-11',
    endDate: null,
    description:
      '使用原生 HTML5、CSS3、JavaScript 开发 N8N 服务管理工作台，通过 WebView2 嵌入 WinForm 桌面端；' +
      '基于 Docker + Nginx 容器化部署，localStorage 实现本地数据持久化，实现多标签 iframe 管理与基于角色的权限白名单。',
  },
];

const SKILLS: UserSkill[] = [
  // 引擎可识别（canonicalId 命中词典）
  skill('JavaScript', 'javascript', 4),
  skill('Vue', 'vue', 4),
  skill('uni-app', 'uniapp', 4),
  skill('微信小程序', 'miniprogram', 4),
  skill('SQL Server', 'sqlserver', 4),
  skill('SQL', 'sql', 3),
  skill('HTML', 'html', 3),
  skill('CSS', 'css', 3),
  skill('Docker', 'docker', 3),
  skill('Nginx', 'nginx', 3),
  skill('Git', 'git', 3),
  skill('Android', 'android', 2),
  skill('iOS', 'ios', 2),
  skill('大语言模型', 'llm', 2),
  skill('Prompt 工程', 'prompt', 2),
  // 词典未收录 → 自定义技能（演示漏识别观察点）
  skill('C#', null, 5),
  skill('.NET Framework', null, 4),
  skill('ASP.NET Core', null, 4),
  skill('WinForm', null, 4),
  skill('DevExpress', null, 3),
  skill('N8N', null, 3),
  skill('GDS', null, 2),
  skill('企业微信 OAuth', null, 2),
];

/** 生成一份基于 ima 真实履历的示例档案（保留传入档案的 id/时间戳/主题/LLM 设置由调用方决定） */
export function buildDemoProfile(): UserProfile {
  const p = createEmptyProfile();
  p.basics = {
    city: '广州',
    targetRole: '全栈开发工程师',
    yearsOfExperience: 8,
    education: 'bachelor',
  };
  p.experiences = EXPERIENCES.map(e => ({ ...e, id: uid() }));
  p.skills = SKILLS.map(s => ({ ...s, id: uid() }));
  p.preferences.employmentType = 'full_time';
  p.preferences.city = '广州';
  p.updatedAt = now();
  return p;
}
