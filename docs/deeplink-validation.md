# 深链校验记录（架构 §11.1 / QA §5）

> 每季度或平台改版传闻时，用**无痕浏览器人工**逐平台校验（禁止自动化访问平台——红线）。
> 校验后更新 `public/data/platform-config.json` 的 `template` / `cityCodeMap` / `status` / `templateVersion`，
> 重跑 `npm run data:manifest`，并在此记录。

## 校验清单（5 平台）

| 平台 | 样例深链（关键词=前端开发，城市=深圳） | 落搜索页 | 关键词回填 | 城市正确 | 强制登录 | status | 校验日期 | 校验人 |
|---|---|---|---|---|---|---|---|---|
| Boss直聘 | `https://www.zhipin.com/web/geek/job?query=前端开发&city=101280600` | ☐ | ☐ | ☐ | ☐ | community | 待校验 | — |
| 拉勾 | `https://www.lagou.com/wn/jobs?kd=前端开发&city=深圳` | ☐ | ☐ | ☐ | ☐ | community | 待校验 | — |
| 智联招聘 | `https://www.zhaopin.com/jobs/?kw=前端开发&jl=765` | ☐ | ☐ | ☐ | ☐ | community | 待校验 | — |
| 前程无忧 | `https://we.51job.com/pc/search?keyword=前端开发&searchType=2&jobArea=040000` | ☐ | ☐ | ☐ | ☐ | community | 待校验 | — |
| 猎聘 | `https://www.liepin.com/zhaopin/?key=前端开发&dqs=050090&curPage=1` | ☐ | ☐ | ☐ | ☐ | community | 待校验 | — |

## 处理规则
- 全部通过 → status 改 `verified`。
- 模板失效但可修复 → 更新 template/城市码，templateVersion 递增，status=`verified`。
- 不可修复 → status=`stale`，保留 homepage 首页兜底 + 页面提示可复制关键词。
- 城市码置信度为 community（公开资料整理），平台错误时通常回退"全国"，不会白屏。
