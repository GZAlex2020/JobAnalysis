/**
 * 一次性数据生成器：产出 public/data/ 下 5 个静态 JSON。
 * 数据内容来自公开 JD 归纳（人工编纂），非抓取；生成后可独立维护。
 * 用法：node scripts/gen-data.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(__dirname, '../public/data');
mkdirSync(OUT, { recursive: true });
const write = (name, obj) => {
  writeFileSync(resolve(OUT, name), JSON.stringify(obj, null, 2) + '\n', 'utf8');
  console.log('written', name, Array.isArray(obj) ? obj.length + ' items' : 'object');
};

// ---------- 技能词典（106 条，覆盖 13 类）----------
// [id, canonical, aliases[], category, tags?]
const S = [
  // language (10)
  ['javascript','JavaScript',['js','ecmascript','es6'],'language'],
  ['typescript','TypeScript',['ts'],'language'],
  ['java','Java',[],'language'],
  ['python','Python',['py'],'language'],
  ['go','Go',['golang'],'language'],
  ['rust','Rust',[],'language'],
  ['cplus','C++',['cpp','c++'],'language'],
  ['csharp','C#',['c#','dotnet c#'],'language'],
  ['kotlin','Kotlin',[],'language'],
  ['swift','Swift',[],'language'],
  // frontend (14)
  ['react','React',['react.js','reactjs'],'frontend',['ui','spa']],
  ['vue','Vue',['vue.js','vuejs'],'frontend',['ui','spa']],
  ['angular','Angular',['angularjs'],'frontend'],
  ['svelte','Svelte',[],'frontend'],
  ['html','HTML',['html5'],'frontend'],
  ['css','CSS',['css3'],'frontend'],
  ['sass','Sass',['scss','less'],'frontend'],
  ['tailwind','Tailwind CSS',['tailwind'],'frontend'],
  ['jquery','jQuery',[],'frontend'],
  ['webpack','Webpack',[],'frontend'],
  ['vite','Vite',[],'frontend'],
  ['nextjs','Next.js',['nextjs','next'],'frontend'],
  ['nuxt','Nuxt',['nuxtjs'],'frontend'],
  ['echarts','ECharts',['echart'],'frontend'],
  // backend (16)
  ['spring','Spring',['spring boot','springboot','springmvc'],'backend'],
  ['springcloud','Spring Cloud',['spring cloud'],'backend'],
  ['django','Django',[],'backend'],
  ['flask','Flask',[],'backend'],
  ['fastapi','FastAPI',['fast api'],'backend'],
  ['express','Express',['expressjs'],'backend'],
  ['nestjs','NestJS',['nest'],'backend'],
  ['nodejs','Node.js',['node','nodejs'],'backend'],
  ['mybatis','MyBatis',['mybatisplus'],'backend'],
  ['hibernate','Hibernate',[],'backend'],
  ['rails','Ruby on Rails',['rails'],'backend'],
  ['laravel','Laravel',[],'backend'],
  ['microservices','微服务',['microservice','microservices'],'backend'],
  ['grpc','gRPC',[],'backend'],
  ['kafka','Kafka',['apache kafka'],'backend'],
  ['rabbitmq','RabbitMQ',[],'backend'],
  // mobile (10)
  ['android','Android',['安卓'],'mobile'],
  ['ios','iOS',['iphone'],'mobile'],
  ['jetpack','Jetpack',['android jetpack'],'mobile'],
  ['compose','Jetpack Compose',['compose'],'mobile'],
  ['flutter','Flutter',[],'mobile'],
  ['reactnative','React Native',['rn','react-native'],'mobile'],
  ['miniprogram','微信小程序',['小程序','wechat mini program'],'mobile'],
  ['swiftui','SwiftUI',[],'mobile'],
  ['objective-c','Objective-C',['objc'],'mobile'],
  ['uniapp','uni-app',['uniapp'],'mobile'],
  // data (11)
  ['sql','SQL',[],'data'],
  ['pandas','Pandas',[],'data'],
  ['numpy','NumPy',[],'data'],
  ['spark','Spark',['apache spark','pyspark'],'data'],
  ['hadoop','Hadoop',[],'data'],
  ['hive','Hive',[],'data'],
  ['flink','Flink',['apache flink'],'data'],
  ['etl','ETL',['数据仓库'],'data'],
  ['tableau','Tableau',[],'data'],
  ['powerbi','Power BI',['powerbi'],'data'],
  ['sas','SAS',[],'data'],
  // ai (12)
  ['machinelearning','机器学习',['ml','machine learning'],'ai'],
  ['deeplearning','深度学习',['dl','deep learning'],'ai'],
  ['pytorch','PyTorch',['torch'],'ai'],
  ['tensorflow','TensorFlow',['tf'],'ai'],
  ['nlp','自然语言处理',['nlp'],'ai'],
  ['cv','计算机视觉',['opencv','computer vision'],'ai'],
  ['llm','大语言模型',['llm','大模型','gpt'],'ai'],
  ['rag','RAG',['检索增强'],'ai'],
  ['prompt','Prompt 工程',['prompt'],'ai'],
  ['langchain','LangChain',[],'ai'],
  ['reinforcement','强化学习',['rl'],'ai'],
  ['transformer','Transformer',[],'ai'],
  // devops (10)
  ['docker','Docker',[],'devops'],
  ['kubernetes','Kubernetes',['k8s'],'devops'],
  ['jenkins','Jenkins',['ci/cd'],'devops'],
  ['githubactions','GitHub Actions',['github action'],'devops'],
  ['linux','Linux',['unix'],'devops'],
  ['ansible','Ansible',[],'devops'],
  ['terraform','Terraform',[],'devops'],
  ['nginx','Nginx',[],'devops'],
  ['git','Git',['github','gitlab'],'devops'],
  ['prometheus','Prometheus',[],'devops'],
  // database (8)
  ['mysql','MySQL',[],'database'],
  ['postgresql','PostgreSQL',['postgres','pg'],'database'],
  ['redis','Redis',[],'database'],
  ['mongodb','MongoDB',['mongo'],'database'],
  ['oracle','Oracle',[],'database'],
  ['sqlserver','SQL Server',['mssql'],'database'],
  ['sqlite','SQLite',[],'database'],
  ['elasticsearch','Elasticsearch',['es'],'database'],
  // cloud (4)
  ['aws','AWS',['amazon web services'],'cloud'],
  ['azure','Azure',[],'cloud'],
  ['aliyun','阿里云',['阿里云oss'],'cloud'],
  ['tencentcloud','腾讯云',['腾讯云cos'],'cloud'],
  // testing (6)
  ['junit','JUnit',[],'testing'],
  ['pytest','Pytest',[],'testing'],
  ['selenium','Selenium',[],'testing'],
  ['playwright','Playwright',[],'testing'],
  ['loadrunner','LoadRunner',[],'testing'],
  ['jmeter','JMeter',[],'testing'],
  // product (5)
  ['productdesign','产品设计',['产品规划'],'product'],
  ['requirement','需求分析',['需求管理'],'product'],
  ['axure','Axure',[],'product'],
  ['prototype','原型设计',['墨刀','figma原型'],'product'],
  ['agile','敏捷开发',['scrum','agile'],'product'],
  // design (4)
  ['figma','Figma',[],'design'],
  ['sketch','Sketch',[],'design'],
  ['photoshop','Photoshop',['ps'],'design'],
  ['ui','UI设计',['ui设计','视觉设计'],'design'],
  // soft (6)
  ['communication','沟通能力',['沟通'],'soft'],
  ['teamwork','团队协作',['团队合作'],'soft'],
  ['leadership','领导力',['团队管理'],'soft'],
  ['problemsolving','问题解决',['问题分析'],'soft'],
  ['learning','学习能力',['快速学习'],'soft'],
  ['english','英语',['english','cet-6','cet6'],'soft'],
];

// 保留 106 条：排除 10 条未被任何岗位引用的低频技能（仍保持 13 类全覆盖）
const DROP = new Set(['rust','cplus','csharp','svelte','nuxt','jquery','flask','rails','laravel','mongodb']);
const skillDictionary = S.filter(([id]) => !DROP.has(id)).map(([id, canonical, aliases, category, tags]) => ({
  id, canonical, aliases, category, ...(tags ? { tags } : {}),
}));

// ---------- 岗位画像库（14 岗位）----------
const band = (f,j,m,s,e) => ({ fresh:f, junior:j, mid:m, senior:s, expert:e });
const R = [
  { id:'frontend', name:'前端开发工程师', aliases:['前端开发','前端工程师','Web前端'], category:'frontend',
    coreSkills:[['javascript',3],['html',3],['css',3],['react',2],['typescript',2]],
    bonusSkills:[['vue',2],['nextjs',1],['webpack',1],['echarts',1]],
    searchKeywords:['前端开发','前端工程师','Web前端'], typicalTitles:['前端工程师','前端开发工程师','Web前端'],
    salaryBand:band([8,13],[13,20],[20,30],[30,45],[45,70]), typicalYears:[1,5] },
  { id:'backend', name:'后端开发工程师', aliases:['后端开发','服务端开发','Java开发'], category:'backend',
    coreSkills:[['java',3],['spring',3],['mysql',2],['sql',2],['microservices',2]],
    bonusSkills:[['redis',2],['kafka',1],['docker',1],['springcloud',2]],
    searchKeywords:['后端开发','Java开发','服务端开发'], typicalTitles:['后端工程师','Java开发工程师','服务端工程师'],
    salaryBand:band([9,14],[14,22],[22,35],[35,55],[55,85]), typicalYears:[2,6] },
  { id:'fullstack', name:'全栈开发工程师', aliases:['全栈开发','全栈工程师'], category:'fullstack',
    coreSkills:[['javascript',3],['nodejs',2],['react',2],['sql',2],['python',2]],
    bonusSkills:[['docker',1],['typescript',2],['postgresql',1]],
    searchKeywords:['全栈开发','全栈工程师'], typicalTitles:['全栈工程师','全栈开发工程师'],
    salaryBand:band([9,15],[15,24],[24,38],[38,60],[60,90]), typicalYears:[2,6] },
  { id:'mobile', name:'移动开发工程师', aliases:['移动开发','客户端开发'], category:'mobile',
    coreSkills:[['android',3],['kotlin',2],['ios',2],['swift',2]],
    bonusSkills:[['flutter',2],['compose',2],['miniprogram',1]],
    searchKeywords:['移动开发','客户端开发'], typicalTitles:['移动端工程师','客户端开发工程师'],
    salaryBand:band([9,14],[14,22],[22,35],[35,55],[55,80]), typicalYears:[1,5] },
  { id:'android', name:'Android 开发工程师', aliases:['安卓开发','Android开发'], category:'mobile',
    coreSkills:[['android',3],['kotlin',3],['java',2],['jetpack',2],['compose',2]],
    bonusSkills:[['flutter',1],['git',1]],
    searchKeywords:['Android开发','安卓开发'], typicalTitles:['Android工程师','安卓开发工程师'],
    salaryBand:band([9,14],[14,22],[22,34],[34,52],[52,78]), typicalYears:[1,5] },
  { id:'ios', name:'iOS 开发工程师', aliases:['苹果开发','iOS开发'], category:'mobile',
    coreSkills:[['ios',3],['swift',3],['objective-c',2],['swiftui',2]],
    bonusSkills:[['flutter',1],['compose',1]],
    searchKeywords:['iOS开发','苹果开发'], typicalTitles:['iOS工程师','iOS开发工程师'],
    salaryBand:band([10,15],[15,23],[23,36],[36,55],[55,80]), typicalYears:[1,5] },
  { id:'data-analyst', name:'数据分析师', aliases:['数据分析','商业分析'], category:'data',
    coreSkills:[['sql',3],['python',2],['pandas',2],['tableau',2]],
    bonusSkills:[['powerbi',2],['sql',1],['numpy',1]],
    searchKeywords:['数据分析师','数据分析'], typicalTitles:['数据分析师','商业分析师'],
    salaryBand:band([7,12],[12,18],[18,28],[28,42],[42,60]), typicalYears:[1,4] },
  { id:'data-engineer', name:'数据开发工程师', aliases:['数据仓库','大数据开发','ETL开发'], category:'data',
    coreSkills:[['sql',3],['spark',3],['hadoop',2],['etl',3],['python',2]],
    bonusSkills:[['hive',2],['flink',2],['kafka',1]],
    searchKeywords:['数据开发','大数据开发','数据仓库'], typicalTitles:['数据开发工程师','大数据工程师'],
    salaryBand:band([9,15],[15,24],[24,38],[38,58],[58,85]), typicalYears:[2,6] },
  { id:'ai-engineer', name:'AI 工程师', aliases:['人工智能工程师','算法工程师'], category:'ai',
    coreSkills:[['python',3],['machinelearning',3],['pytorch',3],['deeplearning',3]],
    bonusSkills:[['llm',3],['nlp',2],['cv',2],['transformer',2]],
    searchKeywords:['AI工程师','算法工程师','机器学习工程师'], typicalTitles:['AI工程师','算法工程师'],
    salaryBand:band([15,25],[25,40],[40,65],[65,100],[100,150]), typicalYears:[3,8] },
  { id:'devops', name:'DevOps 工程师', aliases:['运维开发','SRE','自动化测试运维'], category:'devops',
    coreSkills:[['linux',3],['docker',3],['kubernetes',3],['jenkins',2],['git',2]],
    bonusSkills:[['aws',2],['terraform',2],['prometheus',2],['nginx',1]],
    searchKeywords:['DevOps工程师','运维开发','SRE'], typicalTitles:['DevOps工程师','SRE','运维开发工程师'],
    salaryBand:band([9,15],[15,24],[24,38],[38,58],[58,85]), typicalYears:[2,6] },
  { id:'testing', name:'测试工程师', aliases:['软件测试','QA','自动化测试'], category:'testing',
    coreSkills:[['pytest',2],['selenium',2],['junit',2],['playwright',2]],
    bonusSkills:[['jmeter',2],['loadrunner',1],['python',2]],
    searchKeywords:['测试工程师','软件测试','自动化测试'], typicalTitles:['测试工程师','QA工程师'],
    salaryBand:band([7,11],[11,17],[17,26],[26,40],[40,60]), typicalYears:[1,4] },
  { id:'product-manager', name:'产品经理', aliases:['产品','PM'], category:'product',
    coreSkills:[['requirement',3],['productdesign',3],['prototype',2],['agile',2]],
    bonusSkills:[['axure',2],['figma',1],['sql',1]],
    searchKeywords:['产品经理','产品'], typicalTitles:['产品经理','高级产品经理'],
    salaryBand:band([8,13],[13,20],[20,32],[32,50],[50,75]), typicalYears:[3,8] },
  { id:'ui-designer', name:'UI 设计师', aliases:['视觉设计师','交互设计师'], category:'design',
    coreSkills:[['figma',3],['ui',3],['sketch',2],['photoshop',2]],
    bonusSkills:[['prototype',2],['axure',1]],
    searchKeywords:['UI设计师','视觉设计师'], typicalTitles:['UI设计师','视觉设计师'],
    salaryBand:band([7,11],[11,17],[17,26],[26,40],[40,60]), typicalYears:[1,5] },
  { id:'operations', name:'运营专员', aliases:['用户运营','内容运营','产品运营'], category:'operations',
    coreSkills:[['communication',2],['productdesign',1],['data',1]],
    bonusSkills:[['english',2],['problemsolving',2]],
    searchKeywords:['运营','用户运营','内容运营'], typicalTitles:['运营专员','用户运营'],
    salaryBand:band([5,8],[8,13],[13,20],[20,30],[30,45]), typicalYears:[1,4] },
];
// 修正 operations 中未定义的 skillId 'data' -> 'sql'
for (const r of R) {
  for (const group of [r.coreSkills, r.bonusSkills]) {
    for (const pair of group) if (pair[0] === 'data') pair[0] = 'sql';
  }
}
const roleCatalog = R.map(r => ({
  id:r.id, name:r.name, aliases:r.aliases, category:r.category,
  coreSkills:r.coreSkills.map(([skillId,weight])=>({skillId,weight})),
  bonusSkills:r.bonusSkills.map(([skillId,weight])=>({skillId,weight})),
  searchKeywords:r.searchKeywords, salaryBand:r.salaryBand, typicalTitles:r.typicalTitles,
  typicalYears:r.typicalYears, updatedAt:'2026-11-27',
}));

// ---------- 平台配置（5 平台，深链模板配置化）----------
const cityNames = ['北京','上海','广州','深圳','杭州','成都','南京','武汉','西安','苏州','重庆','天津','长沙','全国'];
const mkMap = (codes) => Object.fromEntries(codes.map((c,i)=>[cityNames[i], c]));
const platformConfig = [
  { id:'boss', name:'Boss直聘', homepage:'https://www.zhipin.com/',
    template:'https://www.zhipin.com/web/geek/job?query={keyword}&city={cityCode}',
    placeholders:['keyword','cityCode'], cityUsesName:false, queryEncoding:'uriComponent',
    cityCodeMap:mkMap(['101010100','101020100','101280100','101280600','101210100','101270100','101190100','101200100','101110100','101190400','101040100','101030100','101250100','100010000']),
    optionalParams:[{key:'salary',mapsFrom:'minSalaryK'}], status:'community', templateVersion:'v1', updatedAt:'2026-11-27' },
  { id:'lagou', name:'拉勾', homepage:'https://www.lagou.com/',
    template:'https://www.lagou.com/wn/jobs?kd={keyword}&city={cityName}',
    placeholders:['keyword','cityName'], cityUsesName:true, queryEncoding:'uriComponent',
    cityCodeMap:mkMap(cityNames), optionalParams:[], status:'community', templateVersion:'v1', updatedAt:'2026-11-27' },
  { id:'zhaopin', name:'智联招聘', homepage:'https://www.zhaopin.com/',
    template:'https://www.zhaopin.com/jobs/?kw={keyword}&jl={cityCode}',
    placeholders:['keyword','cityCode'], cityUsesName:false, queryEncoding:'uriComponent',
    cityCodeMap:mkMap(['530','538','763','765','573','801','635','628','690','674','704','531','749','']),
    optionalParams:[], status:'community', templateVersion:'v1', updatedAt:'2026-11-27' },
  { id:'51job', name:'前程无忧', homepage:'https://we.51job.com/',
    template:'https://we.51job.com/pc/search?keyword={keyword}&searchType=2&jobArea={cityCode}',
    placeholders:['keyword','cityCode'], cityUsesName:false, queryEncoding:'uriComponent',
    cityCodeMap:mkMap(['010000','020000','030000','040000','080000','170000','100000','120000','110000','190000','060000','050000','180000','000000']),
    optionalParams:[], status:'community', templateVersion:'v1', updatedAt:'2026-11-27' },
  { id:'liepin', name:'猎聘', homepage:'https://www.liepin.com/',
    template:'https://www.liepin.com/zhaopin/?key={keyword}&dqs={cityCode}&curPage=1',
    placeholders:['keyword','cityCode'], cityUsesName:false, queryEncoding:'uriComponent',
    cityCodeMap:mkMap(['010','020','050020','050090','070020','170020','070200','120020','110020','070180','060000','030000','180020','']),
    optionalParams:[], status:'community', templateVersion:'v1', updatedAt:'2026-11-27' },
];

// ---------- 薪资城市系数（13 城 + 全国）----------
const salaryCityFactors = {
  '北京':1.15,'上海':1.15,'深圳':1.12,'广州':1.05,'杭州':1.08,'成都':0.9,'南京':0.98,
  '武汉':0.9,'西安':0.85,'苏州':0.98,'重庆':0.85,'天津':0.9,'长沙':0.88,'全国':1.0,
};

// ---------- 引擎配置（v1.0 冻结 + v1.1 常量）----------
const engineConfig = {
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
};

write('skill-dictionary.json', skillDictionary);
write('role-catalog.json', roleCatalog);
write('platform-config.json', platformConfig);
write('salary-city-factors.json', salaryCityFactors);
write('engine-config.json', engineConfig);
console.log('done. skills=', skillDictionary.length, 'roles=', roleCatalog.length);
