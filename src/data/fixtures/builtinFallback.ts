/**
 * 内置精简副本（打包进 bundle）：断网 / file:// fetch 失败时兜底，保证核心引擎可运行。
 * 数据取自 public/data 的子集（QA F9 会断言真实数据确实被加载而非此副本）。
 */
import type { StaticDataBundle } from '../../contracts';

export const builtinFallback: StaticDataBundle = {
  skillDictionary: [
    { id:'javascript', canonical:'JavaScript', aliases:['js','ecmascript'], category:'language' },
    { id:'typescript', canonical:'TypeScript', aliases:['ts'], category:'language' },
    { id:'java', canonical:'Java', aliases:[], category:'language' },
    { id:'python', canonical:'Python', aliases:['py'], category:'language' },
    { id:'react', canonical:'React', aliases:['react.js','reactjs'], category:'frontend' },
    { id:'vue', canonical:'Vue', aliases:['vue.js'], category:'frontend' },
    { id:'html', canonical:'HTML', aliases:['html5'], category:'frontend' },
    { id:'css', canonical:'CSS', aliases:['css3'], category:'frontend' },
    { id:'spring', canonical:'Spring', aliases:['spring boot','springboot'], category:'backend' },
    { id:'nodejs', canonical:'Node.js', aliases:['node'], category:'backend' },
    { id:'sql', canonical:'SQL', aliases:[], category:'data' },
    { id:'android', canonical:'Android', aliases:['安卓'], category:'mobile' },
  ],
  roleCatalog: [
    { id:'frontend', name:'前端开发工程师', aliases:['前端开发','前端工程师'], category:'frontend',
      coreSkills:[{skillId:'javascript',weight:3},{skillId:'html',weight:3},{skillId:'css',weight:3},{skillId:'react',weight:2}],
      bonusSkills:[{skillId:'typescript',weight:2},{skillId:'vue',weight:2}],
      searchKeywords:['前端开发','前端工程师'], typicalTitles:['前端工程师'],
      salaryBand:{fresh:[8,13],junior:[13,20],mid:[20,30],senior:[30,45],expert:[45,70]},
      typicalYears:[1,5], updatedAt:'2026-11-27' },
    { id:'backend', name:'后端开发工程师', aliases:['后端开发','Java开发'], category:'backend',
      coreSkills:[{skillId:'java',weight:3},{skillId:'spring',weight:3},{skillId:'sql',weight:2}],
      bonusSkills:[{skillId:'nodejs',weight:1}],
      searchKeywords:['后端开发','Java开发'], typicalTitles:['后端工程师'],
      salaryBand:{fresh:[9,14],junior:[14,22],mid:[22,35],senior:[35,55],expert:[55,85]},
      typicalYears:[2,6], updatedAt:'2026-11-27' },
  ],
  platforms: [
    { id:'boss', name:'Boss直聘', homepage:'https://www.zhipin.com/',
      template:'https://www.zhipin.com/web/geek/job?query={keyword}&city={cityCode}',
      placeholders:['keyword','cityCode'], cityCodeMap:{'深圳':'101280600','北京':'101010100','上海':'101020100','全国':'100010000'},
      cityUsesName:false, queryEncoding:'uriComponent', optionalParams:[{key:'salary',mapsFrom:'minSalaryK'}],
      status:'community', templateVersion:'v1', updatedAt:'2026-11-27' },
  ],
  salaryCityFactors: { '深圳':1.12,'北京':1.15,'上海':1.15,'全国':1.0 },
  engineConfig: {
    engineVersion:'1.0.0',
    scoreWeights:{ core:0.50, bonus:0.15, experience:0.15, education:0.10, intent:0.10 },
    maxMatches:6, maxGapSkills:5, gapThreshold:0.4,
    seniorityYears:{ fresh:[0,1], junior:[1,3], mid:[3,5], senior:[5,10], expert:[10,50] },
    matchScoreCap:100,
    strengthParams:{
      manualBase:0.5, manualProficiencyFactor:0.1, manualYearsFactor:0.05, manualYearsCap:5,
      extractedBase:0.3, extractedFrequencyFactor:0.1, extractedTitleBonus:0.2,
    },
    categoryLearningCost:{
      language:2, frontend:2, backend:3, mobile:3, data:3, ai:5, devops:3, database:2,
      cloud:3, testing:2, product:2, design:3, soft:1,
    },
    seniorityBoostTitles:['架构师','资深','Staff','Principal','专家','高级'],
    defaultRoleTypicalYears:[1,5],
  },
};
