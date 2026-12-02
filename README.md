# 求职匹配助手（JobMatch）v1.1

填写工作经验与技术特长，本地智能分析岗位匹配度（匹配度 / 缺口技能 / 薪资参考），匹配结果页会按当前档案动态扫描 Boss直聘、拉勾、智联、前程无忧、猎聘的精准搜索入口，并自动拉取免费公开源的真实岗位，一键直达职位详情。

> **合规说明**：本站不抓取、不存储、不转售任何招聘平台的职位数据。分析完全在本地完成，实时职位由各平台自己展示。匹配度为本地规则估算，非平台官方数据；薪资为静态参考值。

## 特性
- 🧠 **9 步可解释规则引擎**：技能归一化 → 画像 → 资历 → 岗位聚类 → 五维打分 → 缺口 → 薪资 → 关键词/深链，全程可解释。
- 🔒 **隐私优先**：所有数据仅存本机 localStorage，不上传；一键清除；LLM 默认关闭且 Key 不落前端。
- 💰 **零成本**：纯前端静态站点，无后端、无数据库，可部署 GitHub Pages（¥0/月）。
- 📴 **离线可用**：内置精简数据副本，断网 / `file://` 打开也能分析。
- 🎨 **现代 UI**：靛蓝主色、响应式（移动优先）、浅/暗/跟随系统三态主题。
- 🔎 **匹配结果动态扫描**：结果页按匹配方向 + 城市实时生成五大平台搜索链接，并自动拉取公开源真实岗位；失败降级为平台入口，不使用爬虫。
- 🔑 **授权职位 API 适配器（可选）**：在设置页填入你有使用权的职位接口（支持 `{keyword}` / `{city}` 占位符与 Bearer Token），即可在结果页直接展示国内平台真实岗位与原始链接；凭证仅存本机、导出不含。

## 本地运行
```bash
npm install
npm run dev        # 开发服务器 http://localhost:5173
npm run build      # 类型检查 + 构建到 dist/
npm run preview    # 预览构建产物
```

> 提示：直接用浏览器打开 `dist/index.html`（`file://`）也能运行，但部分浏览器会限制 `fetch` 本地 JSON，此时自动回退内置精简副本。完整数据请通过 HTTP 服务访问。

## 测试与校验
```bash
npm test              # Vitest：F1-F9 引擎/深链/配置单测
npm run data:validate # G1 数据 schema/语义/冻结断言
npm run deps:check    # G3 依赖合规（无爬虫库）
npm run data:manifest # 数据变更后重生成 manifest.json
```

## 目录结构
- `src/contracts/` 冻结契约 v1.1（枚举/接口，勿随意改）
- `src/engine/` 分析引擎（纯函数，零 DOM）
- `src/deeplink/` 深链生成器
- `src/platformscan/` 匹配结果页平台动态扫描 + 公开源关键词推导
- `src/data/` 静态数据加载 + 内置副本 + type guard
- `src/persistence/` localStorage 版本化持久化
- `public/data/` 5 个静态 JSON + manifest（版本 sidecar）
- `scripts/` 数据生成/校验/manifest/依赖检查
- `tests/unit/` 单元测试
- `.github/workflows/` CI/CD 门禁（G1–G5）

## 数据来源
技能词典（106 条）、岗位画像（14 个）、平台深链模板（5 家）、城市薪资系数均由公开 JD 人工归纳维护，**非爬虫抓取**。数据变更走 `scripts/gen-data.mjs` → `validate-data.mjs` → `build-manifest.mjs` 流程。

## 部署
1. 推送到 `main` 分支后，`deploy.yml` 自动执行数据校验、manifest 新鲜度检查、依赖合规、类型检查、构建与单测；全部通过后将 `dist/` 构建产物发布到 `gh-pages` 分支。
2. 在仓库 **Settings → Pages → Build and deployment → Source** 选择 **Deploy from a branch**，分支选 `gh-pages`，目录选 `/ (root)`，保存。
3. 访问 `https://<用户名>.github.io/JobAnalysis/`。若此前误选 `main` 分支，Pages 会直接发布源码（`index.html` 仍引用 `/src/main.ts`）导致白屏，切到 `gh-pages` 后即恢复。

## 演进路线
v1.1 深链方案 → v2.0 Serverless LLM 代理（文本抽取增强）→ v2.1 第三方聚合 API（需授权/付费）→ v3.0 合规自建岗位库。任一增强失败均回退 L0 深链主路线。

— 研发专家组交付，2026-11-27
